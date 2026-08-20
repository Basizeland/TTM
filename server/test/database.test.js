import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { openDatabase } from '../database.js';

test('refuses to open a database created by a newer schema version', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ttm-schema-'));
  const databasePath = path.join(directory, 'newer.sqlite');
  const raw = new Database(databasePath);
  raw.exec("CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL); INSERT INTO metadata VALUES ('schema_version', '999');");
  raw.close();
  try {
    assert.throws(() => openDatabase(databasePath), /newer schema version 999/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('creates a consistent backup before upgrading an older SQLite schema', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ttm-schema-backup-'));
  const databasePath = path.join(directory, 'older.sqlite');
  const raw = new Database(databasePath);
  raw.exec('CREATE TABLE legacy_marker(value TEXT); INSERT INTO legacy_marker VALUES (\'before-migration\')');
  raw.close();
  const db = openDatabase(databasePath);
  db.close();
  try {
    const backups = readdirSync(path.join(directory, 'backups'));
    assert.equal(backups.length, 1);
    const backup = new Database(path.join(directory, 'backups', backups[0]), { readonly: true });
    assert.equal(backup.prepare('SELECT value FROM legacy_marker').get().value, 'before-migration');
    backup.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
