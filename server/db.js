import { DatabaseSync } from 'node:sqlite';
import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Privacy by omission: no name, e-mail, phone, IP or exact signup time is stored.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  pass_salt BLOB NOT NULL, pass_hash BLOB NOT NULL,
  code_salt BLOB NOT NULL,
  created_month TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recovery_codes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hash BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS codes_user ON recovery_codes(user_id);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash BLOB PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
-- A job is one position of one user; its reports are the salary history.
-- Demo jobs have no user.
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS jobs_user ON jobs(user_id);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  role TEXT NOT NULL, sen TEXT NOT NULL, edu TEXT NOT NULL, reg TEXT NOT NULL DEFAULT '',
  salary REAL NOT NULL, period TEXT NOT NULL, monthly INTEGER NOT NULL,
  created_month TEXT NOT NULL,
  publish_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_job ON reports(job_id);
CREATE INDEX IF NOT EXISTS reports_role ON reports(role);
-- What the public figures are computed from. A role is refreshed only in batches, so that
-- comparing before and after never singles out one report. Rows of a deleted account lose
-- their link at once and leave with the next refresh.
CREATE TABLE IF NOT EXISTS published (
  role TEXT NOT NULL, job_id INTEGER REFERENCES jobs(id) ON DELETE SET NULL, report_id INTEGER,
  sen TEXT NOT NULL, edu TEXT NOT NULL, reg TEXT NOT NULL, gender TEXT NOT NULL, monthly INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS published_role ON published(role);
CREATE INDEX IF NOT EXISTS published_job ON published(job_id);
CREATE TABLE IF NOT EXISTS refreshes (role TEXT PRIMARY KEY, day INTEGER NOT NULL);
`;

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // secure_delete: a deleted account's salary is overwritten, not just unlinked.
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON;');
  db.exec(SCHEMA);
  // Columns added after the first version; existing databases get them here.
  if (!db.prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'gender'").get()) {
    db.exec("ALTER TABLE reports ADD COLUMN gender TEXT NOT NULL DEFAULT ''");
  }
  if (path !== ':memory:') chmodSync(path, 0o600); // WAL files inherit this mode
  return db;
}

export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
