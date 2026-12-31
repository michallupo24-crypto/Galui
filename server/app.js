import express from 'express';
import { existsSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { join } from 'node:path';
import {
  CODE_COUNT, CODE_RE, DIMS, FLAG_KINDS, GENDERS, MAX_JOBS, MIN_REPORTS, MONTHLY_MAX, MONTHLY_MIN, OPTIONS, band, isHandle, passwordScore, toMonthly,
} from '../shared/catalog.js';
import { adminRouter } from './admin.js';
import { isLive, resolveRole, visibleRoles } from './roles.js';
import { combinationStats, peerFilters, publishedRows } from './stats.js';
import {
  addressKey, attempts, cookieName, cookieOptions, createSession, dropSession, limiter, newSalt, same, sessionToken, sessionUser, slowHash,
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
  if (typeof r.role !== 'string' || !r.role) throw bad('נשאר לבחור תפקיד.');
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
  return { role: r.role, newRole: r.newRole, sen: r.sen, edu: r.edu, reg, gender, salary: r.salary, period: r.period, monthly };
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

export function createApp({ db, demo = false, secureCookies = false, trustProxy = 0, distDir, signupsPerDay = 5, adminKey, secret = randomBytes(32), clock = Date.now }) {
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
  api.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    req.token = sessionToken(req, COOKIE);
    req.user = await sessionUser(db.q, req.token, clock());
    req.body ??= {};
    next();
  });

  const counted = attempts(db.q, secret);
  const reads = limiter(300, MINUTE);
  const LIMITS = { signup: [signupsPerDay, DAY], loginIp: [30, 15 * MINUTE], loginHandle: [10, 15 * MINUTE], recoverHandle: [10, 15 * MINUTE], confirm: [10, 15 * MINUTE], write: [30, 60 * MINUTE], flag: [10, DAY], admin: [8, 15 * MINUTE] };
  const tooMany = () => new HttpError(429, 'too_many', 'יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר.');
  const limit = async (name, what) => { if (!(await counted.take(name, what, ...LIMITS[name], clock()))) throw tooMany(); };
  const limitReads = (req) => { if (!reads(address(req), clock())) throw tooMany(); };
  const address = (req) => addressKey(req.ip);
  const auth = (req, res, next) => (req.user ? next() : next(new HttpError(401, 'login', 'צריך להיכנס לחשבון.')));
  const startSession = async (res, userId) => res.cookie(COOKIE, await createSession(db.q, userId, clock()), cookieOptions(secureCookies));
  const month = () => new Date(clock()).toISOString().slice(0, 7);

  // Settles which role a report belongs to; a name nobody has used yet becomes a new one, waiting for approval.
  const placed = async (q, report, userId) => {
    const role = await resolveRole(q, report, userId);
    if (!role) throw bad(report.role === 'new' ? 'שם המקצוע לא תקין. כותבים רק שם של מקצוע, עד 40 תווים, בלי מספרים ארוכים או קישורים.' : 'התפקיד לא מוכר.', 'role');
    return { ...report, role };
  };
  const jobsOf = async (q, userId) => {
    const rows = await q(`SELECT r.*, EXISTS (SELECT 1 FROM galui.published p WHERE p.report_id = r.id) AS published
      FROM galui.jobs j JOIN galui.reports r ON r.job_id = j.id WHERE j.user_id = $1 ORDER BY j.id, r.id DESC`, [userId]);
    const jobs = new Map();
    for (const r of rows) {
      const { job_id: id, role, sen, edu, reg, gender, salary, period, monthly, created_month: month } = r;
      if (jobs.has(id)) jobs.get(id).history.push({ role, monthly, month });
      else jobs.set(id, { id, role, sen, edu, reg, gender, salary, period, monthly, month, pending: !r.published, excluded: r.excluded, history: [] });
    }
    return [...jobs.values()];
  };
  const profile = async (user) => ({
    user: { handle: user.handle, since: user.created_month },
    jobs: await Promise.all((await jobsOf(db.q, user.id)).map(async (j) => ({ ...j, peers: (await isLive(db.q, j.role)) ? peerFilters(await publishedRows(db, j.role, { now: clock(), demo }), j) : null }))),
    roles: await visibleRoles(db.q, user.id),
    demo,
  });

  const insertReport = (q, jobId, r, publishDay) => q(`INSERT INTO galui.reports
    (job_id, role, sen, edu, reg, gender, salary, period, monthly, created_month, publish_day) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
  [jobId, r.role, r.sen, r.edu, r.reg, r.gender, r.salary, r.period, r.monthly, month(), publishDay]);
  // Joins the figures 2–7 days later at the earliest; whole days only.
  const randomPublishDay = () => Math.floor(clock() / DAY) + randomInt(2, 8);
  const addJob = async (q, userId, r) => {
    const [{ id }] = await q('INSERT INTO galui.jobs (user_id) VALUES ($1) RETURNING id', [userId]);
    await insertReport(q, id, r, randomPublishDay());
  };
  // Two requests of one account wait for each other, so limits on its jobs hold.
  const lockUser = (q, userId) => q('SELECT 1 FROM galui.users WHERE id = $1 FOR UPDATE', [userId]);
  const assertRoleFree = (jobs, role, exceptJob) => {
    if (jobs.some((j) => j.role === role && j.id !== exceptJob)) throw new HttpError(409, 'duplicate', 'כבר יש לך דיווח בתפקיד הזה. אפשר לעדכן אותו.');
  };
  const storeCodes = async (q, userId, hashes) => {
    await q('DELETE FROM galui.recovery_codes WHERE user_id = $1', [userId]);
    for (const h of hashes) await q('INSERT INTO galui.recovery_codes (user_id, hash) VALUES ($1, $2)', [userId, h]);
  };
  const hashAll = (codes, salt) => Promise.all(codes.map((c) => slowHash(c, salt)));

  const dropAllSessions = (q, userId) => q('DELETE FROM galui.sessions WHERE user_id = $1', [userId]);
  const clearSession = (res) => res.clearCookie(COOKIE, { path: '/', secure: secureCookies, httpOnly: true, sameSite: 'lax' });
  const setPassword = async (q, userId, salt, hash) => {
    await q('UPDATE galui.users SET pass_salt = $1, pass_hash = $2 WHERE id = $3', [salt, hash, userId]);
    await dropAllSessions(q, userId);
  };

  api.get('/me', async (req, res) => res.json(req.user ? await profile(req.user) : { user: null, jobs: [], roles: await visibleRoles(db.q), demo }));

  // Roughly how many reports each role has; roles below the minimum are left out.
  api.get('/roles', async (req, res) => {
    limitReads(req);
    const rows = await db.q('SELECT role, COUNT(*)::int AS n FROM galui.published GROUP BY role HAVING COUNT(*) >= $1', [MIN_REPORTS]);
    res.json({ counts: Object.fromEntries(rows.map((r) => [r.role, band(r.n)])) });
  });

  api.get('/stats', async (req, res) => {
    limitReads(req);
    const { role } = req.query;
    const live = await isLive(db.q, role);
    // One's own role that is not approved yet has a page, only without figures.
    if (!live && !(req.user && (await visibleRoles(db.q, req.user.id)).some((r) => r.id === role))) throw bad('התפקיד לא מוכר.');
    const filters = {};
    for (const d of DIMS) {
      filters[d] = req.query[d] || '';
      if (filters[d] && !isOption(d, filters[d])) throw bad('הסינון לא מוכר.');
    }
    // One at a time: groups cut by two filters could be worked out from each other.
    if (DIMS.filter((d) => filters[d]).length > 1) throw bad('אפשר לסנן לפי דבר אחד בכל פעם.');
    res.json(combinationStats(live ? await publishedRows(db, role, { now: clock(), demo }) : [], filters, !!req.user));
  });

  // An account always starts with a report: that is what unlocks the numbers.
  api.post('/signup', async (req, res) => {
    const { handle } = req.body;
    if (!isHandle(handle)) throw bad('שם המשתמש לא תקין.');
    const report = parseReport(req.body.report);
    const password = parsePassword(req.body.password);
    const codes = parseCodes(req.body.codes);
    await limit('signup', address(req));
    const passSalt = newSalt();
    const codeSalt = newSalt();
    const [passHash, codeHashes] = await Promise.all([slowHash(password, passSalt), hashAll(codes, codeSalt)]);
    const user = await db.tx(async (q) => {
      const [created] = await q(`INSERT INTO galui.users (handle, pass_salt, pass_hash, code_salt, created_month)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (handle) DO NOTHING RETURNING *`, [handle, passSalt, passHash, codeSalt, month()]);
      if (!created) throw new HttpError(409, 'handle_taken', 'השם הזה כבר תפוס. הגרלנו לך שם חדש, וצריך לשמור אותו.');
      await storeCodes(q, created.id, codeHashes);
      await addJob(q, created.id, await placed(q, report, created.id));
      return created;
    });
    await startSession(res, user.id);
    res.status(201).json(await profile(user));
  });

  // Recovery and signed-in actions count apart from login: guessing at someone's password must not lock them out of those.
  const credentials = async (req, counter) => {
    const handle = String(req.body.handle ?? '').trim().toLowerCase().slice(0, 60);
    await limit('loginIp', address(req));
    await limit(counter, handle);
    const [user] = await db.q('SELECT * FROM galui.users WHERE handle = $1', [handle]);
    return user;
  };

  api.post('/login', async (req, res) => {
    const user = await credentials(req, 'loginHandle');
    const password = String(req.body.password ?? '').slice(0, 200);
    // Hash even for unknown handles, so timing does not reveal which exist.
    const hash = await slowHash(password, user?.pass_salt ?? newSalt());
    if (!user || !same(hash, user.pass_hash)) throw new HttpError(401, 'credentials', 'שם המשתמש או הסיסמה לא נכונים.');
    await counted.forget('loginHandle', user.handle);
    await startSession(res, user.id);
    res.json(await profile(user));
  });

  api.post('/recover', async (req, res) => {
    const password = parsePassword(req.body.password);
    const user = await credentials(req, 'recoverHandle');
    const code = String(req.body.code ?? '').trim().toUpperCase().slice(0, 20);
    const passSalt = newSalt();
    const [codeHash, passHash] = await Promise.all([slowHash(code, user?.code_salt ?? newSalt()), slowHash(password, passSalt)]);
    const used = user && await db.tx(async (q) => {
      const gone = await q('DELETE FROM galui.recovery_codes WHERE user_id = $1 AND hash = $2 RETURNING 1', [user.id, codeHash]);
      if (gone.length) await setPassword(q, user.id, passSalt, passHash);
      return gone.length > 0;
    });
    if (!used) throw new HttpError(401, 'credentials', 'שם המשתמש או קוד השחזור לא נכונים.');
    await startSession(res, user.id);
    res.json(await profile(user));
  });

  api.post('/logout', async (req, res) => {
    if (req.token) await dropSession(db.q, req.token);
    clearSession(res).json({ ok: true });
  });

  api.post('/logout-all', auth, async (req, res) => {
    await dropAllSessions(db.q, req.user.id);
    clearSession(res).json({ ok: true });
  });

  const confirmPassword = async (req, given, message) => {
    await limit('confirm', req.user.id);
    const hash = await slowHash(String(given ?? '').slice(0, 200), req.user.pass_salt);
    if (!same(hash, req.user.pass_hash)) throw new HttpError(403, 'credentials', message);
    await counted.forget('confirm', req.user.id);
  };

  // Asks for the current password, and signs out every other device.
  api.post('/password', auth, async (req, res) => {
    const password = parsePassword(req.body.password);
    await confirmPassword(req, req.body.current, 'הסיסמה הנוכחית לא נכונה.');
    const salt = newSalt();
    const hash = await slowHash(password, salt);
    await db.tx((q) => setPassword(q, req.user.id, salt, hash));
    await startSession(res, req.user.id);
    res.json({ ok: true });
  });

  api.post('/jobs', auth, async (req, res) => {
    const report = parseReport(req.body);
    await limit('write', req.user.id);
    await db.tx(async (q) => {
      await lockUser(q, req.user.id);
      const jobs = await jobsOf(q, req.user.id);
      if (jobs.length >= MAX_JOBS) throw bad(`אפשר לשמור עד ${MAX_JOBS} משרות.`, 'too_many_jobs');
      const settled = await placed(q, report, req.user.id);
      assertRoleFree(jobs, settled.role);
      await addJob(q, req.user.id, settled);
    });
    res.status(201).json(await profile(req.user));
  });

  api.put('/jobs/:id', auth, async (req, res) => {
    const report = parseReport(req.body);
    await limit('write', req.user.id);
    const jobId = Number(req.params.id);
    await db.tx(async (q) => {
      await lockUser(q, req.user.id);
      const jobs = await jobsOf(q, req.user.id);
      const job = jobs.find((j) => j.id === jobId);
      if (!job) throw new HttpError(404, 'not_found', 'המשרה לא נמצאה.');
      const settled = await placed(q, report, req.user.id);
      assertRoleFree(jobs, settled.role, jobId);
      let day = randomPublishDay();
      // Still waiting: replace it. Already published: it stays in the figures until their next batch.
      if (job.pending) {
        const [last] = await q('DELETE FROM galui.reports WHERE id = (SELECT MAX(id) FROM galui.reports WHERE job_id = $1) RETURNING publish_day', [jobId]);
        day = last.publish_day;
      }
      await insertReport(q, jobId, settled, day);
    });
    res.json(await profile(req.user));
  });

  // "Something here is wrong": a role and one of a few kinds.
  api.post('/flags', async (req, res) => {
    const { role, kind } = req.body;
    if (!FLAG_KINDS.some((k) => k.id === kind) || typeof role !== 'string' || !(await isLive(db.q, role))) throw bad('הדיווח לא תקין.');
    await limit('flag', address(req));
    await db.q('INSERT INTO galui.flags (role, kind, day) VALUES ($1, $2, $3)', [role, kind, Math.floor(clock() / DAY)]);
    res.status(201).json({ ok: true });
  });

  api.use('/admin', adminRouter({ db, key: adminKey, secure: secureCookies, clock, limit: (name, req) => limit(name, address(req)), HttpError }));

  api.post('/codes', auth, async (req, res) => {
    const codes = parseCodes(req.body.codes);
    await limit('write', req.user.id);
    const hashes = await hashAll(codes, req.user.code_salt);
    await db.tx((q) => storeCodes(q, req.user.id, hashes));
    res.json({ ok: true });
  });

  api.delete('/me', auth, async (req, res) => {
    await confirmPassword(req, req.body.password, 'הסיסמה לא נכונה.');
    await db.tx(async (q) => {
      // The figures keep their rows until the next batch, without any link back.
      await q('UPDATE galui.published SET job_id = NULL, report_id = NULL WHERE job_id IN (SELECT id FROM galui.jobs WHERE user_id = $1)', [req.user.id]);
      await q('DELETE FROM galui.users WHERE id = $1', [req.user.id]);
    });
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
