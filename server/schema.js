// The whole database. Safe to run again: it only adds what is missing.
// Everything lives in its own schema, out of reach of Supabase's public data API; row level security
// without any policy is a second lock, should the schema ever be exposed by mistake.
// Privacy by omission: no name, e-mail, phone, address or time of day is stored.
export const SCHEMA = `
CREATE SCHEMA IF NOT EXISTS galui;
CREATE TABLE IF NOT EXISTS galui.users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  pass_salt BYTEA NOT NULL, pass_hash BYTEA NOT NULL,
  code_salt BYTEA NOT NULL,
  created_month TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS galui.recovery_codes (
  user_id INTEGER NOT NULL REFERENCES galui.users(id) ON DELETE CASCADE,
  hash BYTEA NOT NULL
);
CREATE INDEX IF NOT EXISTS codes_user ON galui.recovery_codes(user_id);
CREATE TABLE IF NOT EXISTS galui.sessions (
  token_hash BYTEA PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES galui.users(id) ON DELETE CASCADE,
  expires_day INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON galui.sessions(user_id);
-- A job is one position of one user; its reports are the salary history. Demo jobs have no user.
CREATE TABLE IF NOT EXISTS galui.jobs (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id INTEGER REFERENCES galui.users(id) ON DELETE CASCADE,
  demo BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS jobs_user ON galui.jobs(user_id);
CREATE TABLE IF NOT EXISTS galui.reports (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES galui.jobs(id) ON DELETE CASCADE,
  role TEXT NOT NULL, sen TEXT NOT NULL, edu TEXT NOT NULL, reg TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL DEFAULT '',
  salary DOUBLE PRECISION NOT NULL, period TEXT NOT NULL, monthly INTEGER NOT NULL,
  created_month TEXT NOT NULL,
  publish_day INTEGER NOT NULL -- days since 1970; 0 once published
);
CREATE INDEX IF NOT EXISTS reports_job ON galui.reports(job_id);
CREATE INDEX IF NOT EXISTS reports_role ON galui.reports(role);
-- What the public figures are computed from. A role is refreshed only in batches, so that comparing
-- before and after does not single out one report. Rows of a deleted account lose their link at once
-- and leave with the next batch.
CREATE TABLE IF NOT EXISTS galui.published (
  role TEXT NOT NULL,
  job_id INTEGER REFERENCES galui.jobs(id) ON DELETE SET NULL,
  report_id INTEGER,
  sen TEXT NOT NULL, edu TEXT NOT NULL, reg TEXT NOT NULL, gender TEXT NOT NULL, monthly INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS published_role ON galui.published(role);
CREATE INDEX IF NOT EXISTS published_job ON galui.published(job_id);
CREATE INDEX IF NOT EXISTS published_report ON galui.published(report_id);
-- Attempt counters shared by all server instances. The key is a keyed hash, never an address or a handle.
CREATE TABLE IF NOT EXISTS galui.attempts (
  key TEXT PRIMARY KEY, n INTEGER NOT NULL, until DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_until ON galui.attempts(until);
-- Set by the owner: left out of the figures; looked at and fine.
ALTER TABLE galui.reports ADD COLUMN IF NOT EXISTS excluded BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE galui.reports ADD COLUMN IF NOT EXISTS checked BOOLEAN NOT NULL DEFAULT false;
-- Roles added by people. Reports refer to them as c<id>. Hidden from others until approved.
CREATE TABLE IF NOT EXISTS galui.custom_roles (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label TEXT NOT NULL, key TEXT NOT NULL UNIQUE,
  grp TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected, merged
  merged_into TEXT
);
-- Mistakes reported by visitors: a role and a kind, nothing about who reported.
CREATE TABLE IF NOT EXISTS galui.flags (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role TEXT NOT NULL, kind TEXT NOT NULL, day INTEGER NOT NULL, done BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS flags_open ON galui.flags(role, kind) WHERE NOT done;
-- What the owner did.
CREATE TABLE IF NOT EXISTS galui.audit (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, day INTEGER NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL
);
ALTER TABLE galui.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.published ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.custom_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE galui.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON SCHEMA galui FROM PUBLIC;
`;
