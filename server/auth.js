import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function ensureBootstrapAdmin(db, bootstrapAdmin) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count > 0 || !bootstrapAdmin) return;
  if (!bootstrapAdmin.username?.trim()) throw new Error('Bootstrap administrator username is required');
  if (bootstrapAdmin.password.length < 12) throw new Error('Bootstrap administrator password must be at least 12 characters');
  createUser(db, {
    username: bootstrapAdmin.username,
    password: bootstrapAdmin.password,
    role: 'admin',
  });
}

export function createUser(db, { username, password, role }) {
  const user = {
    id: randomUUID(),
    username: username.trim(),
    role,
  };
  db.prepare(`
    INSERT INTO users(id, username, password_hash, role, active, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(
    user.id,
    user.username,
    hashPassword(password),
    user.role,
    new Date().toISOString(),
  );
  return user;
}

export function authenticate(db, username, password) {
  const user = db.prepare(`
    SELECT id, username, password_hash, role, active
    FROM users WHERE username = ? COLLATE NOCASE
  `).get(username.trim());
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) return null;
  return { id: user.id, username: user.username, role: user.role };
}

export function createSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  db.prepare(`
    INSERT INTO auth_sessions(token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash(token), userId, expiresAt.toISOString(), now.toISOString());
  return { token, expiresAt };
}

export function getSessionUser(db, token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.username, u.role
    FROM auth_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1
  `).get(tokenHash(token), new Date().toISOString());
  return row || null;
}

export function deleteSession(db, token) {
  if (token) db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash(token));
}

export function parseCookies(header = '') {
  return Object.fromEntries(
    header.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
      const separator = part.indexOf('=');
      return [decodeURIComponent(part.slice(0, separator)), decodeURIComponent(part.slice(separator + 1))];
    }),
  );
}
