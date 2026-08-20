import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createBackup } from '../backup.js';
import { openDatabase } from '../database.js';

test('creates a restorable online SQLite backup', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ttm-backup-'));
  const databasePath = path.join(directory, 'ttm.sqlite');
  const backupDirectory = path.join(directory, 'backups');
  const db = openDatabase(databasePath);
  try {
    db.prepare("UPDATE metadata SET value = '42' WHERE key = 'revision'").run();
    const backupPath = await createBackup(db, backupDirectory, new Date('2026-08-20T01:02:03.000Z'));
    assert.equal(readdirSync(backupDirectory).length, 1);
    const restored = new Database(backupPath, { readonly: true });
    assert.equal(restored.prepare("SELECT value FROM metadata WHERE key = 'revision'").get().value, '42');
    restored.close();
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
