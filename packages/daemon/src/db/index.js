import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { initSchema } from './schema.js';

const DB_DIR = join(homedir(), '.claude-recall');
const DB_PATH = join(DB_DIR, 'recall.db');

let _db = null;

export function getDb() {
  if (_db) return _db;
  mkdirSync(DB_DIR, { recursive: true });
  _db = new DatabaseSync(DB_PATH);
  _db.exec('PRAGMA journal_mode = WAL');
  _db.exec('PRAGMA foreign_keys = ON');
  initSchema(_db);
  return _db;
}
