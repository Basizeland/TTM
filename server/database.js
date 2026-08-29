import Database from 'better-sqlite3';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { appStateSchema, applyAction, validateStateIntegrity } from './domain.js';

export const INITIAL_STATE = Object.freeze({
  owners: [],
  fish: [],
  sessions: [],
  mortalityLog: [],
  fishSpecies: [],
});

const CURRENT_SCHEMA_VERSION = 2;

const migrations = [
  null,
  (db) => db.exec(`
    CREATE TABLE IF NOT EXISTS entities (
      type TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (type, id)
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('viewer', 'technician', 'manager', 'admin')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id TEXT REFERENCES users(id),
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );
  `),
  // v2: ledger of Telegram reminders already sent, so restarts never re-send
  (db) => db.exec(`
    CREATE TABLE IF NOT EXISTS notifications_sent (
      key TEXT PRIMARY KEY,
      sent_at TEXT NOT NULL
    );
  `),
];

export function openDatabase(databasePath) {
  const existingDatabase = databasePath !== ':memory:' && existsSync(databasePath) && statSync(databasePath).size > 0;
  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  const stored = db.prepare("SELECT value FROM metadata WHERE key = 'schema_version'").get();
  const version = stored ? Number(stored.value) : 0;
  if (!Number.isInteger(version) || version < 0) {
    db.close();
    throw new Error('Invalid database schema version');
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    db.close();
    throw new Error(`Database uses newer schema version ${version}; this server supports ${CURRENT_SCHEMA_VERSION}`);
  }
  if (existingDatabase && version < CURRENT_SCHEMA_VERSION) {
    const backupDirectory = path.join(path.dirname(databasePath), 'backups');
    mkdirSync(backupDirectory, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const destination = path.join(backupDirectory, `pre-migration-v${version}-${timestamp}.sqlite`);
    db.prepare('VACUUM INTO ?').run(destination);
  }
  db.transaction(() => {
    for (let nextVersion = version + 1; nextVersion <= CURRENT_SCHEMA_VERSION; nextVersion += 1) {
      const migrate = migrations[nextVersion];
      if (!migrate) throw new Error(`Missing database migration ${nextVersion}`);
      migrate(db);
      db.prepare(`
        INSERT INTO metadata(key, value) VALUES ('schema_version', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run(String(nextVersion));
    }
    db.prepare("INSERT OR IGNORE INTO metadata(key, value) VALUES ('revision', '0')").run();
  })();
  return db;
}

const TYPE_TO_STATE_KEY = {
  owner: 'owners',
  fish: 'fish',
  session: 'sessions',
  mortality: 'mortalityLog',
  fishSpecies: 'fishSpecies',
};

export function readState(db) {
  const state = structuredClone(INITIAL_STATE);
  for (const row of db.prepare('SELECT type, data FROM entities ORDER BY rowid').all()) {
    const key = TYPE_TO_STATE_KEY[row.type];
    if (key) state[key].push(JSON.parse(row.data));
  }
  return state;
}

export function getRevision(db) {
  return Number(db.prepare("SELECT value FROM metadata WHERE key = 'revision'").get().value);
}

function writeState(db, state) {
  db.prepare('DELETE FROM entities').run();
  const insert = db.prepare('INSERT INTO entities(type, id, data) VALUES (?, ?, ?)');
  for (const [type, key] of Object.entries(TYPE_TO_STATE_KEY)) {
    for (const entity of state[key]) insert.run(type, entity.id, JSON.stringify(entity));
  }
}

function writeStateDiff(db, previous, next) {
  const upsert = db.prepare(`
    INSERT INTO entities(type, id, data) VALUES (?, ?, ?)
    ON CONFLICT(type, id) DO UPDATE SET data = excluded.data
  `);
  const remove = db.prepare('DELETE FROM entities WHERE type = ? AND id = ?');

  for (const [type, key] of Object.entries(TYPE_TO_STATE_KEY)) {
    const before = new Map(previous[key].map((entity) => [entity.id, JSON.stringify(entity)]));
    const after = new Map(next[key].map((entity) => [entity.id, JSON.stringify(entity)]));
    for (const [entityId, data] of after) {
      if (before.get(entityId) !== data) upsert.run(type, entityId, data);
    }
    for (const entityId of before.keys()) {
      if (!after.has(entityId)) remove.run(type, entityId);
    }
  }
}

export function importLegacyData(db, legacyDataPath) {
  if (!legacyDataPath || !existsSync(legacyDataPath)) return false;
  const entityCount = db.prepare('SELECT COUNT(*) AS count FROM entities').get().count;
  const alreadyImported = db.prepare("SELECT value FROM metadata WHERE key = 'legacy_imported'").get();
  if (entityCount > 0 || alreadyImported) return false;

  const raw = JSON.parse(readFileSync(legacyDataPath, 'utf8'));
  const normalized = {
    ...INITIAL_STATE,
    ...raw,
    fish: (raw.fish || []).map((fish) => ({
      ...fish,
      status: fish.status || 'alive',
      isPaid: fish.isPaid ?? false,
    })),
    fishSpecies: raw.fishSpecies || [],
  };
  const parsed = appStateSchema.parse(normalized);
  parsed.fish = parsed.fish.map((fish) => ({
    ...fish,
    initialQuantity: fish.initialQuantity ?? fish.quantity,
  }));
  validateStateIntegrity(parsed);
  copyFileSync(legacyDataPath, `${legacyDataPath}.migrated-backup`);
  db.transaction(() => {
    writeState(db, parsed);
    db.prepare("INSERT INTO metadata(key, value) VALUES ('legacy_imported', ?)").run(new Date().toISOString());
  })();
  return true;
}

function auditTarget(action) {
  switch (action.type) {
    case 'COMPLETE_TRANSFER':
      return { entityType: 'transfer', entityId: action.payload.transferId };
    case 'MARK_FISH_SOLD':
    case 'MARK_FISH_PICKED_UP':
      return { entityType: 'fish', entityId: action.payload.fishId };
    case 'UNMARK_FISH_SOLD':
    case 'UNMARK_FISH_PICKED_UP':
    case 'TOGGLE_FISH_PAID':
      return { entityType: 'fish', entityId: action.payload };
    case 'IMPORT_FISH':
      return { entityType: 'fish', entityId: null };
    case 'ASSIGN_FISH_TO_TUB':
    case 'ADD_FISH_TO_SESSION':
    case 'REMOVE_FISH_FROM_SESSION':
    case 'RESCHEDULE_SESSION':
    case 'ADD_SESSION_NOTE':
      return { entityType: 'session', entityId: action.payload.sessionId };
    case 'ADD_FISH_PHOTO':
    case 'REMOVE_FISH_PHOTO':
      return { entityType: 'fish', entityId: action.payload.fishId };
    case 'RECORD_MORTALITY':
      return { entityType: 'mortality', entityId: action.payload.id };
    case 'DELETE_MORTALITY_LOG':
      return { entityType: 'mortality', entityId: action.payload };
    default: {
      const entityType = action.type.split('_').at(-1).toLowerCase();
      const entityId = typeof action.payload === 'string' ? action.payload : action.payload.id;
      return { entityType, entityId };
    }
  }
}

export function executeCommand(db, expectedRevision, action, actor) {
  return db.transaction(() => {
    const currentRevision = getRevision(db);
    if (currentRevision !== expectedRevision) {
      return { conflict: true, revision: currentRevision, state: readState(db) };
    }
    const previousState = readState(db);
    const state = applyAction(previousState, action, actor);
    validateStateIntegrity(state);
    writeStateDiff(db, previousState, state);
    const revision = currentRevision + 1;
    db.prepare("UPDATE metadata SET value = ? WHERE key = 'revision'").run(String(revision));
    const target = auditTarget(action);
    db.prepare(`
      INSERT INTO audit_log(actor_user_id, action, entity_type, entity_id, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      actor.id,
      action.type,
      target.entityType,
      target.entityId,
      JSON.stringify(action.payload),
      new Date().toISOString(),
    );
    return { conflict: false, revision, state };
  })();
}
