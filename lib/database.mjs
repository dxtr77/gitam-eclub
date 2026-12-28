import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { dataDir } from './config.mjs'

export const sql = new DatabaseSync(join(dataDir, 'club.sqlite'))
sql.exec(`
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS club_content (
    id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, document TEXT NOT NULL, updated INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS club_metrics (key TEXT PRIMARY KEY, visits INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS club_media (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL,
    size INTEGER NOT NULL, created INTEGER NOT NULL, body BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, name TEXT NOT NULL,
    email TEXT NOT NULL, topic TEXT NOT NULL, content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Unread'
  );
  CREATE INDEX IF NOT EXISTS by_date ON messages(created_at DESC);
`)
