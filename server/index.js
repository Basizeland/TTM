import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';
import { startBackupScheduler } from './backup.js';

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = process.env.DATA_DIR || path.join(import.meta.dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const adminUsername = process.env.TTM_ADMIN_USERNAME;
const adminPassword = process.env.TTM_ADMIN_PASSWORD;
const bootstrapAdmin = adminUsername && adminPassword
  ? { username: adminUsername, password: adminPassword }
  : undefined;

const instance = createApp({
  databasePath: path.join(DATA_DIR, 'ttm.sqlite'),
  legacyDataPath: path.join(DATA_DIR, 'ttm-data.json'),
  bootstrapAdmin,
  secureCookies: process.env.NODE_ENV === 'production',
});

const userCount = instance.db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (userCount === 0) {
  instance.close();
  throw new Error('No users exist. Set TTM_ADMIN_USERNAME and TTM_ADMIN_PASSWORD for the first startup.');
}

const stopBackups = startBackupScheduler(instance.db, path.join(DATA_DIR, 'backups'));

const server = instance.app.listen(PORT, '0.0.0.0', () => {
  console.log(`TTM Server running on port ${PORT}`);
  console.log(`SQLite database: ${path.join(DATA_DIR, 'ttm.sqlite')}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}; shutting down`);
  stopBackups();
  server.close(() => {
    instance.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
