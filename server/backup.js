import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

function backupFilename(now) {
  return `ttm-${now.toISOString().replace(/[:.]/g, '-')}.sqlite`;
}

export async function createBackup(db, backupDirectory, now = new Date(), retention = 14) {
  mkdirSync(backupDirectory, { recursive: true });
  const destination = path.join(backupDirectory, backupFilename(now));
  await db.backup(destination);

  const backups = readdirSync(backupDirectory)
    .filter((name) => /^ttm-.*\.sqlite$/.test(name))
    .sort()
    .reverse();
  for (const expired of backups.slice(retention)) {
    rmSync(path.join(backupDirectory, expired), { force: true });
  }
  return destination;
}

export function startBackupScheduler(db, backupDirectory, intervalMs = 24 * 60 * 60 * 1000) {
  const run = () => createBackup(db, backupDirectory).catch((error) => {
    console.error('SQLite backup failed:', error);
  });
  void run();
  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
