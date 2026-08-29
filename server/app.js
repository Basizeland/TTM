import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { openDatabase, readState, getRevision, executeCommand, importLegacyData } from './database.js';
import { actionSchema, DomainError, roleCanRunAction } from './domain.js';
import {
  authenticate,
  createSession,
  createUser,
  deleteSession,
  ensureBootstrapAdmin,
  getSessionUser,
  parseCookies,
} from './auth.js';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(500),
}).strict();

const commandSchema = z.object({
  expectedRevision: z.number().int().nonnegative(),
  action: actionSchema,
}).strict();

const createUserSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(500),
  role: z.enum(['viewer', 'technician', 'manager', 'admin']),
}).strict();

export function createApp(options = {}) {
  if (options.bootstrapAdmin?.password?.length < 12) {
    throw new Error('Bootstrap administrator password must be at least 12 characters');
  }
  const db = openDatabase(options.databasePath || ':memory:');
  importLegacyData(db, options.legacyDataPath);
  ensureBootstrapAdmin(db, options.bootstrapAdmin);

  const photosDir = options.photosDir || mkdtempSync(path.join(tmpdir(), 'ttm-photos-'));
  mkdirSync(photosDir, { recursive: true });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(helmet());
  app.use(express.json({ limit: '256kb' }));
  app.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin) {
        try {
          if (new URL(origin).host !== req.get('host')) {
            return res.status(403).json({ error: 'Cross-origin request rejected' });
          }
        } catch {
          return res.status(403).json({ error: 'Cross-origin request rejected' });
        }
      }
    }
    return next();
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.loginRateLimit ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.post('/api/auth/login', loginLimiter, (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid login request' });
    const user = authenticate(db, parsed.data.username, parsed.data.password);
    if (!user) return res.status(401).json({ error: 'Invalid username or password' });
    const session = createSession(db, user.id);
    const secure = options.secureCookies !== false;
    res.cookie('ttm_session', session.token, {
      httpOnly: true,
      sameSite: 'strict',
      secure,
      expires: session.expiresAt,
      path: '/',
    });
    return res.json({ user });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api', (req, res, next) => {
    const token = parseCookies(req.headers.cookie).ttm_session;
    const user = getSessionUser(db, token);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    req.user = user;
    req.sessionToken = token;
    return next();
  });

  app.get('/api/auth/me', (req, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', (req, res) => {
    deleteSession(db, req.sessionToken);
    res.clearCookie('ttm_session', { path: '/' });
    res.status(204).end();
  });

  app.get('/api/data', (_req, res) => {
    res.json({ state: readState(db), revision: getRevision(db) });
  });

  // ---- Fish photos ----
  // Files are stored on disk under DATA_DIR/photos; the application state only
  // holds references (added/removed through the ADD/REMOVE_FISH_PHOTO commands).
  const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const PHOTO_ID_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

  app.post('/api/photos', express.raw({ type: Object.keys(PHOTO_TYPES), limit: '8mb' }), (req, res) => {
    if (req.user.role === 'viewer') return res.status(403).json({ error: 'Read-only account' });
    const ext = PHOTO_TYPES[(req.get('content-type') || '').split(';')[0]];
    if (!ext || !Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Send a JPEG, PNG or WebP image as the request body' });
    }
    const photoId = `${randomUUID()}.${ext}`;
    writeFileSync(path.join(photosDir, photoId), req.body);
    return res.status(201).json({ photoId });
  });

  app.get('/api/photos/:photoId', (req, res) => {
    if (!PHOTO_ID_PATTERN.test(req.params.photoId)) return res.status(400).json({ error: 'Invalid photo id' });
    res.sendFile(req.params.photoId, { root: photosDir, maxAge: '365d', immutable: true }, (error) => {
      if (error && !res.headersSent) res.status(404).json({ error: 'Photo not found' });
    });
  });

  app.delete('/api/photos/:photoId', (req, res) => {
    if (req.user.role === 'viewer') return res.status(403).json({ error: 'Read-only account' });
    if (!PHOTO_ID_PATTERN.test(req.params.photoId)) return res.status(400).json({ error: 'Invalid photo id' });
    const stillReferenced = readState(db).fish.some((fish) =>
      (fish.photos || []).some((photo) => photo.id === req.params.photoId));
    if (stillReferenced) {
      return res.status(409).json({ error: 'Photo is still attached to a fish; detach it first' });
    }
    const filePath = path.join(photosDir, req.params.photoId);
    if (!existsSync(filePath)) return res.status(404).json({ error: 'Photo not found' });
    rmSync(filePath, { force: true });
    return res.status(204).end();
  });

  app.get('/api/activity', (req, res) => {
    const parsedLimit = Number.parseInt(String(req.query.limit ?? ''), 10);
    const limit = Number.isInteger(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 500) : 200;
    const entries = db.prepare(`
      SELECT audit_log.id, audit_log.action, audit_log.entity_type AS entityType,
             audit_log.entity_id AS entityId, audit_log.details, audit_log.created_at AS createdAt,
             users.username AS actorUsername
      FROM audit_log
      LEFT JOIN users ON users.id = audit_log.actor_user_id
      ORDER BY audit_log.id DESC
      LIMIT ?
    `).all(limit).map((entry) => {
      let details = null;
      try {
        details = entry.details ? JSON.parse(entry.details) : null;
      } catch {
        details = null;
      }
      return { ...entry, details };
    });
    res.json({ entries });
  });

  app.get('/api/users', (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator role required' });
    const users = db.prepare(`
      SELECT id, username, role, active, created_at AS createdAt
      FROM users ORDER BY username COLLATE NOCASE
    `).all().map((user) => ({ ...user, active: Boolean(user.active) }));
    res.json({ users });
  });

  app.post('/api/users', (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator role required' });
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid user' });
    try {
      const user = db.transaction(() => {
        const created = createUser(db, parsed.data);
        db.prepare(`
          INSERT INTO audit_log(actor_user_id, action, entity_type, entity_id, details, created_at)
          VALUES (?, 'CREATE_USER', 'user', ?, ?, ?)
        `).run(
          req.user.id,
          created.id,
          JSON.stringify({ username: created.username, role: created.role }),
          new Date().toISOString(),
        );
        return created;
      })();
      return res.status(201).json({ user });
    } catch (error) {
      if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ error: 'Username already exists' });
      }
      throw error;
    }
  });

  app.post('/api/commands', (req, res) => {
    const parsed = commandSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid command', issues: parsed.error.issues });
    if (!roleCanRunAction(req.user.role, parsed.data.action.type)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    try {
      const result = executeCommand(
        db,
        parsed.data.expectedRevision,
        parsed.data.action,
        req.user,
      );
      if (result.conflict) {
        return res.status(409).json({
          error: 'Revision conflict',
          revision: result.revision,
          state: result.state,
        });
      }
      return res.json(result);
    } catch (error) {
      if (error instanceof DomainError) return res.status(error.status).json({ error: error.message });
      throw error;
    }
  });

  return {
    app,
    db,
    close() {
      db.close();
    },
  };
}
