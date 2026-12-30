import express from 'express';
import { existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { join } from 'node:path';
import {
  CODE_COUNT, CODE_RE, DIMS, GENDERS, MAX_JOBS, MIN_REPORTS, MONTHLY_MAX, MONTHLY_MIN, OPTIONS, ROLES, band, isHandle, passwordScore, toMonthly,
} from '../shared/catalog.js';
import { transaction } from './db.js';
import { combinationStats, peerFilters, publishedRows } from './stats.js';
import {
  addressKey, cookieName, cookieOptions, createSession, dropSession, limiter, newSalt, same, sessionToken, sessionUser, slowHash,
} from './auth.js';

const DAY = 24 * 3600 * 1000;
const MINUTE = 60 * 1000;

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const bad = (message, code = 'invalid') => new HttpError(400, code, message);
const isOption = (dim, id) => OPTIONS[dim].some((o) => o.id === id);

function parseReport(b) {
  const r = b && typeof b === 'object' ? b : {};
  if (!isOption('role', r.role)) throw bad('נשאר לבחור תפקיד.');
  if (!isOption('sen', r.sen)) throw bad('נשאר לבחור ותק.');
  if (!isOption('edu', r.edu)) throw bad('נשאר לבחור השכלה.');
  const reg = r.reg || '';
  if (reg && !isOption('reg', reg)) throw bad('האזור לא מוכר.');
  const gender = r.gender || '';
  if (gender && !GENDERS.some((g) => g.id === gender)) throw bad('המגדר לא מוכר.');
  if (!['month', 'year', 'hour'].includes(r.period)) throw bad('תקופת השכר לא מוכרת.');
  if (typeof r.salary !== 'number' || Math.round(r.salary * 100) / 100 !== r.salary) throw bad('נשאר להזין את השכר.');
  const monthly = Math.round(toMonthly(r.salary, r.period));
  if (monthly < MONTHLY_MIN || monthly > MONTHLY_MAX) throw bad('הסכום לא נראה כמו שכר חודשי ברוטו. כדאי לבדוק את הסכום ואת התקופה.');
  return { role: r.role, sen: r.sen, edu: r.edu, reg, gender, salary: r.salary, period: r.period, monthly };
}
function parsePassword(p) {
  if (typeof p !== 'string' || p.length > 200 || passwordScore(p) < 2) throw bad('הסיסמה חלשה מדי. לפחות 8 תווים, עם מספר או סימן.');
  return p;
}
function parseCodes(c) {
  if (!Array.isArray(c) || c.length !== CODE_COUNT || new Set(c).size !== CODE_COUNT
    || !c.every((x) => typeof x === 'string' && CODE_RE.test(x))) throw bad('קודי השחזור לא תקינים.');
  return c;
}

export function createApp({ db, demo = false, secureCookies = false, trustProxy = 0, distDir, signupsPerDay = 5, clock = Date.now }) {
  const app = express();
  const COOKIE = cookieName(secureCookies);
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      ...(secureCookies && { 'Strict-Transport-Security': 'max-age=31536000' }),
    });
    next();
  });

  const api = express.Router();
  // Browsers say where a request comes from; nothing but our own pages may change anything.
  api.use((req, res, next) => {
    const site = req.headers['sec-fetch-site'];
    if (req.method !== 'GET' && site && site !== 'same-origin') return next(new HttpError(403, 'cross_site', 'הבקשה לא הגיעה מהאתר.'));
    return next();
  });
  api.use(express.json({ limit: '10kb' }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    req.token = sessionToken(req, COOKIE);
    req.user = sessionUser(db, req.token, clock());
    req.body ??= {};
    next();
  });

  const limits = {
    signup: limiter(signupsPerDay, DAY),
    loginIp: limiter(30, 15 * MINUTE),
    loginHandle: limiter(10, 15 * MINUTE),
    write: limiter(30, 60 * MINUTE),
    read: limiter(300, MINUTE),
  };
  setInterval(() => Object.values(limits).forEach((l) => l.sweep(clock())), 5 * MINUTE).unref();
  const limit = (name, key) => {
    if (!limits[name](key, clock())) throw new HttpError(429, 'too_many', 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.');
  };
  const address = (req) => addressKey(req.ip);
  const auth = (req, res, next) => (req.user ? next() : next(new HttpError(401, 'login', 'צריך להיכנס לחשבון.')));
  const startSession = (res, userId) => res.cookie(COOKIE, createSession(db, userId, clock()), cookieOptions(secureCookies));
  const month = () => new Date(clock()).toISOString().slice(0, 7);

  const isPublished = db.prepare('SELECT 1 FROM published WHERE report_id = ?');
  const historyOf = db.prepare('SELECT * FROM reports WHERE job_id = ? ORDER BY id DESC');
  const latest = db.prepare('SELECT * FROM reports WHERE job_id = ? ORDER BY id DESC LIMIT 1');
  const jobsOf = (userId) => db.prepare('SELECT id FROM jobs WHERE user_id = ? ORDER BY id').all(userId).map(({ id }) => {
    const [last, ...older] = historyOf.all(id);
    const { role, sen, edu, reg, gender, salary, period, monthly, created_month } = last;
    return {
      id, role, sen, edu, reg, gender, salary, period, monthly, month: created_month, pending: !isPublished.get(last.id),
      history: older.map((r) => ({ role: r.role, monthly: r.monthly, month: r.created_month })),
    };
  });
  const profile = (user) => ({
    user: { handle: user.handle, since: user.created_month },
    jobs: jobsOf(user.id).map((j) => ({ ...j, peers: peerFilters(publishedRows(db, j.role, { now: clock(), demo }), j) })),
    demo,
  });

  const insertReport = (jobId, r, publishAt) => db.prepare(`INSERT INTO reports
    (job_id, role, sen, edu, reg, gender, salary, period, monthly, created_month, publish_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(jobId, r.role, r.sen, r.edu, r.reg, r.gender, r.salary, r.period, r.monthly, month(), publishAt);
  // Joins the figures 2–7 days later at the earliest; whole days only.
  const randomPublishDay = () => (Math.floor(clock() / DAY) + randomInt(2, 8)) * DAY;
  const addJob = (userId, r) => {
    const { lastInsertRowid } = db.prepare('INSERT INTO jobs (user_id) VALUES (?)').run(userId);
    insertReport(lastInsertRowid, r, randomPublishDay());
  };
  const assertRoleFree = (userId, role, exceptJob) => {
    if (jobsOf(userId).some((j) => j.role === role && j.id !== exceptJob)) throw new HttpError(409, 'duplicate', 'כבר יש לך דיווח בתפקיד הזה. אפשר לעדכן אותו.');
  };
  const storeCodes = (userId, hashes) => {
    db.prepare('DELETE FROM recovery_codes WHERE user_id = ?').run(userId);
    const ins = db.prepare('INSERT INTO recovery_codes VALUES (?, ?)');
    for (const h of hashes) ins.run(userId, h);
  };
  const hashAll = (codes, salt) => Promise.all(codes.map((c) => slowHash(c, salt)));

  api.get('/me', (req, res) => res.json(req.user ? profile(req.user) : { user: null, jobs: [], demo }));

  // How many reports each role has; roles below the minimum are left out.
  api.get('/roles', (req, res) => {
    limit('read', address(req));
    const counts = {};
    for (const { id } of ROLES) {
      const n = publishedRows(db, id, { now: clock(), demo }).length;
      if (n >= MIN_REPORTS) counts[id] = band(n);
    }
    res.json({ counts });
  });

  api.get('/stats', (req, res) => {
    limit('read', address(req));
    const { role } = req.query;
    if (!isOption('role', role)) throw bad('התפקיד לא מוכר.');
    const filters = {};
    for (const d of DIMS) {
      filters[d] = req.query[d] || '';
      if (filters[d] && !isOption(d, filters[d])) throw bad('הסינון לא מוכר.');
    }
    // One at a time: groups cut by two filters could be worked out from each other.
    if (DIMS.filter((d) => filters[d]).length > 1) throw bad('אפשר לסנן לפי דבר אחד בכל פעם.');
    res.json(combinationStats(publishedRows(db, role, { now: clock(), demo }), filters, !!req.user));
  });

  // An account always starts with a report: that is what unlocks the numbers.
  api.post('/signup', async (req, res) => {
    const { handle } = req.body;
    if (!isHandle(handle)) throw bad('שם המשתמש לא תקין.');
    const report = parseReport(req.body.report);
    const password = parsePassword(req.body.password);
    const codes = parseCodes(req.body.codes);
    limit('signup', address(req));
    const passSalt = newSalt();
    const codeSalt = newSalt();
    const [passHash, codeHashes] = await Promise.all([slowHash(password, passSalt), hashAll(codes, codeSalt)]);
    const user = transaction(db, () => {
      if (db.prepare('SELECT 1 FROM users WHERE handle = ?').get(handle)) throw new HttpError(409, 'handle_taken', 'השם הזה כבר תפוס. הגרלנו לך שם חדש, וצריך לשמור אותו.');
      const { lastInsertRowid } = db.prepare(`INSERT INTO users (handle, pass_salt, pass_hash, code_salt, created_month)
        VALUES (?,?,?,?,?)`).run(handle, passSalt, passHash, codeSalt, month());
      storeCodes(lastInsertRowid, codeHashes);
      addJob(lastInsertRowid, report);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(lastInsertRowid);
    });
    startSession(res, user.id);
    res.status(201).json(profile(user));
  });

  const credentials = (req) => {
    const handle = String(req.body.handle ?? '').trim().toLowerCase();
    limit('loginIp', address(req));
    limit('loginHandle', handle.slice(0, 60));
    return { handle, user: db.prepare('SELECT * FROM users WHERE handle = ?').get(handle) };
  };

  api.post('/login', async (req, res) => {
    const { user } = credentials(req);
    const password = String(req.body.password ?? '').slice(0, 200);
    // Hash even for unknown handles, so timing does not reveal which exist.
    const hash = await slowHash(password, user?.pass_salt ?? newSalt());
    if (!user || !same(hash, user.pass_hash)) throw new HttpError(401, 'credentials', 'שם המשתמש או הסיסמה לא נכונים.');
    limits.loginHandle.forget(user.handle);
    startSession(res, user.id);
    res.json(profile(user));
  });

  api.post('/recover', async (req, res) => {
    const { user } = credentials(req);
    const password = parsePassword(req.body.password);
    const code = String(req.body.code ?? '').trim().toUpperCase().slice(0, 20);
    const passSalt = newSalt();
    const [codeHash, passHash] = await Promise.all([slowHash(code, user?.code_salt ?? newSalt()), slowHash(password, passSalt)]);
    const used = user && transaction(db, () => {
      const { changes } = db.prepare('DELETE FROM recovery_codes WHERE user_id = ? AND hash = ?').run(user.id, codeHash);
      if (!changes) return false;
      db.prepare('UPDATE users SET pass_salt = ?, pass_hash = ? WHERE id = ?').run(passSalt, passHash, user.id);
      dropAllSessions(user.id);
      return true;
    });
    if (!used) throw new HttpError(401, 'credentials', 'שם המשתמש או קוד השחזור לא נכונים.');
    startSession(res, user.id);
    res.json(profile(user));
  });

  const clearSession = (res) => res.clearCookie(COOKIE, { path: '/', secure: secureCookies, httpOnly: true, sameSite: 'lax' });
  const dropAllSessions = (userId) => db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);

  api.post('/logout', (req, res) => {
    if (req.token) dropSession(db, req.token);
    clearSession(res).json({ ok: true });
  });

  api.post('/logout-all', auth, (req, res) => {
    dropAllSessions(req.user.id);
    clearSession(res).json({ ok: true });
  });

  // Asks for the current password, and signs out every other device.
  api.post('/password', auth, async (req, res) => {
    const password = parsePassword(req.body.password);
    limit('loginHandle', req.user.handle);
    const passSalt = newSalt();
    const [current, passHash] = await Promise.all([
      slowHash(String(req.body.current ?? '').slice(0, 200), req.user.pass_salt), slowHash(password, passSalt)]);
    if (!same(current, req.user.pass_hash)) throw new HttpError(403, 'credentials', 'הסיסמה הנוכחית לא נכונה.');
    transaction(db, () => {
      db.prepare('UPDATE users SET pass_salt = ?, pass_hash = ? WHERE id = ?').run(passSalt, passHash, req.user.id);
      dropAllSessions(req.user.id);
    });
    limits.loginHandle.forget(req.user.handle);
    startSession(res, req.user.id);
    res.json({ ok: true });
  });

  api.post('/jobs', auth, (req, res) => {
    const report = parseReport(req.body);
    limit('write', req.user.id);
    transaction(db, () => {
      if (jobsOf(req.user.id).length >= MAX_JOBS) throw bad(`אפשר לשמור עד ${MAX_JOBS} משרות.`, 'too_many_jobs');
      assertRoleFree(req.user.id, report.role);
      addJob(req.user.id, report);
    });
    res.status(201).json(profile(req.user));
  });

  api.put('/jobs/:id', auth, (req, res) => {
    const report = parseReport(req.body);
    limit('write', req.user.id);
    const jobId = Number(req.params.id);
    transaction(db, () => {
      if (!db.prepare('SELECT 1 FROM jobs WHERE id = ? AND user_id = ?').get(jobId, req.user.id)) throw new HttpError(404, 'not_found', 'המשרה לא נמצאה.');
      assertRoleFree(req.user.id, report.role, jobId);
      const last = latest.get(jobId);
      // Still waiting: replace it. Already published: it stays visible until the update is published.
      const waiting = !isPublished.get(last.id);
      if (waiting) db.prepare('DELETE FROM reports WHERE id = ?').run(last.id);
      insertReport(jobId, report, waiting ? last.publish_at : randomPublishDay());
    });
    res.json(profile(req.user));
  });

  api.post('/codes', auth, async (req, res) => {
    const codes = parseCodes(req.body.codes);
    limit('write', req.user.id);
    const hashes = await hashAll(codes, req.user.code_salt);
    transaction(db, () => storeCodes(req.user.id, hashes));
    res.json({ ok: true });
  });

  api.delete('/me', auth, async (req, res) => {
    limit('loginHandle', req.user.handle);
    const hash = await slowHash(String(req.body.password ?? '').slice(0, 200), req.user.pass_salt);
    if (!same(hash, req.user.pass_hash)) throw new HttpError(403, 'credentials', 'הסיסמה לא נכונה.');
    transaction(db, () => {
      // The figures keep their rows until the next batch, without any link back.
      db.prepare('UPDATE published SET job_id = NULL, report_id = NULL WHERE job_id IN (SELECT id FROM jobs WHERE user_id = ?)').run(req.user.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    });
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); // the write-ahead log must not keep a copy
    clearSession(res).json({ ok: true });
  });

  api.use((req, res, next) => next(new HttpError(404, 'not_found', 'לא נמצא.')));
  api.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    const message = err instanceof HttpError ? err.message : status < 500 ? 'הבקשה לא תקינה.' : status === 503 ? 'יש עומס רגעי. אפשר לנסות שוב בעוד דקה.' : 'משהו השתבש אצלנו. אפשר לנסות שוב.';
    res.status(status).json({ code: err.code ?? 'error', error: message });
  });
  app.use('/api', api);

  if (distDir && existsSync(join(distDir, 'index.html'))) {
    app.use('/assets', express.static(join(distDir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(distDir));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: distDir }));
  }
  return app;
}
