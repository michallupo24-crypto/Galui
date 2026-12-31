import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { addressKey } from '../server/auth.js';
import { seedDemo } from '../server/demo.js';
import { combinationStats, genderMedians, histogram, peerFilters, visibleValues } from '../server/stats.js';
import { DIMS, OPTIONS, cleanLabel } from '../shared/catalog.js';
import { MIN_WAGES, legalUntilAge, minWage, minWageFor, youthFloor } from '../shared/minwage.js';
import { OFFICIAL } from '../web/official.js';
import { ROLES, generateCodes, isHandle, randomHandle } from '../shared/catalog.js';

const DAY = 24 * 3600 * 1000;
const REPORT = { role: 'be', sen: 's2', edu: 'e2', reg: 'r0', salary: 28000, period: 'month' };

async function start(t, opts = {}) {
  const db = await openDb(':memory:');
  t.after(() => db.close());
  if (opts.demo) await seedDemo(db);
  const time = { now: Date.UTC(2026, 0, 1) };
  const app = createApp({ db, signupsPerDay: 100, clock: () => time.now, ...opts });
  const server = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  t.after(() => server.close());
  const client = () => {
    let cookie = '';
    return async (method, path, body, headers) => {
      const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
        method, headers: { cookie, ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body),
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, headers: res.headers, body: await res.json() };
    };
  };
  return { db, time, client };
}
const account = (over = {}) => ({ handle: randomHandle(), password: 'sod-gadol-1', codes: generateCodes(), report: REPORT, ...over });
const all = (role) => ({ ...REPORT, role });
const rows = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ sen: 's2', edu: 'e2', reg: 'r0', monthly: 20000 + i * 700, ...o }));

test('random handles are always valid', () => {
  for (let i = 0; i < 500; i += 1) assert.ok(isHandle(randomHandle()));
  assert.ok(!isHandle('dana.cohen.100'));
});

test('visitors get no salary figure', async (t) => {
  const { client } = await start(t, { demo: true });
  const { body } = await client()('GET', '/stats?role=be');
  assert.deepEqual(Object.keys(body).sort(), ['enough', 'locked', 'n']);
});

test('below 10 reports nothing, not even the count; below 20 only the median', () => {
  assert.deepEqual(combinationStats(rows(4), {}, true), { enough: false, locked: false });
  assert.equal(combinationStats(rows(9), { sen: 's2' }, true).enough, false);
  const few = combinationStats(rows(19), {}, true);
  assert.deepEqual(Object.keys(few).sort(), ['breakdown', 'enough', 'gender', 'locked', 'med', 'n']);
  assert.ok(combinationStats(rows(20), {}, true).hist);
  const filtered = combinationStats([...rows(40), ...rows(40, { sen: 's3' })], { sen: 's2' }, true);
  assert.deepEqual([filtered.med > 0, filtered.hist, filtered.breakdown], [true, undefined, {}]);
});

test('a small group cannot be worked out by subtraction', () => {
  const list = [...rows(20), ...rows(12, { sen: 's3' }), ...rows(2, { sen: 's4' })];
  assert.deepEqual([...visibleValues(list, 'sen')], ['s2']);
  assert.equal(combinationStats(list, { sen: 's3' }, true).enough, false);
  assert.deepEqual(combinationStats(list, {}, true).breakdown.sen.map((x) => x.id), ['s2']);
  // Two small groups that hide each other need no extra hiding.
  const ok = [...rows(20), ...rows(12, { sen: 's3' }), ...rows(6, { sen: 's4' }), ...rows(5, { sen: 's0' })];
  assert.deepEqual([...visibleValues(ok, 'sen')], ['s2', 's3']);
});

test('ranges hold 5 people or more, as percents that add up to 100', () => {
  const pay = [4000, 20000, 20100, 21000, 22000, 23000, 23500, 24000, 24500, 25000, 25100, 25200, 31000, 32000, 33000, 34000, 35000, 36000, 41000, 150000];
  const bins = histogram(pay);
  assert.equal(bins.reduce((a, b) => a + b.share, 0), 100);
  for (const [k, b] of bins.entries()) {
    const n = pay.filter((v) => (k === 0 || v >= b.from) && (k === bins.length - 1 || v < b.to)).length;
    assert.ok(n >= 5, `${b.from}: ${n}`);
  }
  assert.ok(!JSON.stringify(bins).includes('count'));
});

test('jobs belong to their owner, one per role, 3 at most', async (t) => {
  const { client } = await start(t);
  const a = client(); const b = client();
  const { id } = (await a('POST', '/signup', account())).body.jobs[0];
  await b('POST', '/signup', account());
  assert.equal((await b('PUT', `/jobs/${id}`, REPORT)).status, 404);
  assert.equal((await client()('POST', '/jobs', REPORT)).status, 401);
  assert.equal((await a('POST', '/jobs', REPORT)).status, 409);
  assert.equal((await a('POST', '/jobs', { ...REPORT, role: 'fe' })).status, 201);
  assert.equal((await a('POST', '/jobs', { ...REPORT, role: 'pm' })).status, 201);
  assert.equal((await a('POST', '/jobs', { ...REPORT, role: 'qa' })).status, 400);
});

test('login, single-use recovery code, sessions revoked on reset', async (t) => {
  const { client } = await start(t);
  const acc = account();
  const first = client();
  await first('POST', '/signup', acc);
  const c = client();
  assert.equal((await c('POST', '/login', { handle: acc.handle, password: 'wrong-pass-1' })).status, 401);
  assert.equal((await c('POST', '/login', acc)).status, 200);
  const reset = { handle: acc.handle, code: acc.codes[0].toLowerCase(), password: 'hadash-meod-2' };
  assert.equal((await client()('POST', '/recover', reset)).status, 200);
  assert.equal((await client()('POST', '/recover', reset)).status, 401);
  assert.equal((await first('GET', '/me')).body.user, null);
  assert.equal((await client()('POST', '/login', acc)).status, 401);
  assert.equal((await client()('POST', '/login', { ...acc, password: 'hadash-meod-2' })).status, 200);
});

test('password guessing is limited per account', async (t) => {
  const { client } = await start(t);
  const c = client();
  let last;
  for (let i = 0; i < 11; i += 1) last = await c('POST', '/login', { handle: 'dag.anan.123', password: 'x' });
  assert.equal(last.status, 429);
  // The owner can still recover the account meanwhile.
  assert.equal((await c('POST', '/recover', { handle: 'dag.anan.123', code: 'AAAA-AAAA', password: 'hadash-meod-2' })).status, 401);
});

test('bad input is refused', async (t) => {
  const { client } = await start(t);
  const c = client();
  for (const over of [{ handle: 'dana.cohen.100' }, { password: 'short' }, { codes: ['x'] },
    { report: { ...REPORT, salary: 500 } }, { report: { ...REPORT, salary: '28000' } }, { report: { ...REPORT, role: 'ceo' } }]) {
    assert.equal((await c('POST', '/signup', account(over))).status, 400, JSON.stringify(over));
  }
  assert.equal((await c('GET', '/stats?role=be&sen=x')).status, 400);
});

test('demo data stays out unless demo mode is on', async (t) => {
  const { client, db } = await start(t);
  await seedDemo(db);
  assert.equal((await client()('GET', '/stats?role=be')).body.enough, false);
});

test('role ids are unique and every official figure is complete', () => {
  const ids = new Set(ROLES.map((r) => r.id));
  assert.equal(ids.size, ROLES.length);
  for (const [id, o] of Object.entries(OFFICIAL)) {
    assert.ok(ids.has(id), id);
    assert.ok((o.med ?? o.avg) > 3000 && o.title && o.year >= 2022 && o.url.startsWith('https://'), id);
    assert.ok(o.src === 'cbs' || (o.src === 'mof' && o.body), id);
  }
});

test('random data: no hidden group can be isolated along any single filter', () => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)].id;
  for (let round = 0; round < 150; round += 1) {
    const list = Array.from({ length: 20 + Math.floor(Math.random() * 90) }, () => ({
      sen: pick(OPTIONS.sen), edu: pick(OPTIONS.edu.slice(0, 3)), reg: Math.random() < 0.2 ? '' : pick(OPTIONS.reg.slice(0, 3)), monthly: 9000 + Math.floor(Math.random() * 30000),
    }));
    for (const d of DIMS) {
      const visible = visibleValues(list, d);
      const hidden = list.filter((r) => !visible.has(r[d])).length;
      assert.ok(hidden === 0 || hidden >= 10 || visible.size === 0, `${d}: ${hidden} hidden`);
    }
    const s = combinationStats(list, {}, true);
    assert.equal(s.hist.reduce((a, b) => a + b.share, 0), 100);
    for (const v of [s.med, s.avg, s.low, s.high, s.q1, s.q3]) assert.equal(v % 500, 0);
  }
});

test('changing the password needs the current one and signs out other devices', async (t) => {
  const { client } = await start(t);
  const acc = account();
  const a = client(); const b = client();
  await a('POST', '/signup', acc);
  await b('POST', '/login', acc);
  assert.equal((await a('POST', '/password', { current: 'nope-nope-1', password: 'hadash-meod-2' })).status, 403);
  assert.equal((await a('POST', '/password', { current: acc.password, password: 'hadash-meod-2' })).status, 200);
  assert.ok((await a('GET', '/me')).body.user);
  assert.equal((await b('GET', '/me')).body.user, null);
  assert.equal((await b('POST', '/login', { ...acc, password: 'hadash-meod-2' })).status, 200);
  assert.equal((await a('POST', '/logout-all')).status, 200);
  assert.equal((await b('GET', '/me')).body.user, null);
});

test('requests from other sites are refused', async (t) => {
  const { client } = await start(t);
  const c = client();
  assert.equal((await c('POST', '/login', account(), { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await c('POST', '/logout', undefined, { 'sec-fetch-site': 'same-site' })).status, 403);
  assert.equal((await c('POST', '/logout', undefined, { 'sec-fetch-site': 'same-origin' })).status, 200);
});

test('production cookie and security headers', async (t) => {
  const { client } = await start(t, { secureCookies: true });
  const { headers } = await client()('POST', '/signup', account());
  assert.match(headers.get('set-cookie'), /^__Host-galui=[^;]+;.*Path=\/;.*HttpOnly; Secure; SameSite=Lax/);
  assert.match(headers.get('content-security-policy'), /default-src 'self'/);
  assert.ok(headers.get('strict-transport-security'));
  assert.equal(headers.get('cache-control'), 'no-store');
});

test('minimum wage: switches on its day, Israel time, and converts between periods', () => {
  const [first] = MIN_WAGES;
  assert.equal(minWage(Date.parse('2026-12-22T12:00:00Z')).monthly, 6443.85);
  assert.deepEqual(['month', 'year', 'hour'].map((p) => minWageFor(p, first)), [6443.85, 77326.2, 35.4]);
  assert.deepEqual([...MIN_WAGES].sort((a, b) => (a.from < b.from ? -1 : 1)), MIN_WAGES);
});

test('the minimum wage is this year\'s: add the new one to shared/minwage.js if this fails', () => {
  const due = new Date(Date.now() - 100 * DAY).getUTCFullYear(); // from about 10 April, this year's update must be in
  assert.ok(MIN_WAGES.at(-1).from >= `${due}-04-01`);
});

test('salaries may have agorot, but nothing finer', async (t) => {
  const { client } = await start(t);
  const c = client();
  const ok = await c('POST', '/signup', account({ report: { ...REPORT, salary: 35.4, period: 'hour' } }));
  assert.equal(ok.body.jobs[0].salary, 35.4);
  assert.equal(ok.body.jobs[0].monthly, 6443);
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, salary: 28000.123 } }))).status, 400);
});

test('gender is optional, checked, and returned to its owner', async (t) => {
  const { client } = await start(t);
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, gender: 'f' } }))).body.jobs[0].gender, 'f');
  assert.equal((await client()('POST', '/signup', account())).body.jobs[0].gender, '');
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, gender: 'q' } }))).status, 400);
});


const signUpMany = async (client, n, report = REPORT) => { const list = []; for (let i = 0; i < n; i += 1) { const c = client(); await c('POST', '/signup', account({ report })); list.push(c); } return list; };
const fill = async (db, n, over = {}) => { for (let i = 0; i < n; i += 1) {
  const [{ id }] = await db.q('INSERT INTO galui.jobs (user_id) VALUES (NULL) RETURNING id');
  const r = { ...REPORT, gender: '', salary: 28000, ...over };
  await db.q("INSERT INTO galui.reports (job_id, role, sen, edu, reg, gender, salary, period, monthly, created_month, publish_day) VALUES ($1,$2,$3,$4,$5,$6,$7::int,'month',$7::int,'2026-01',0)", [id, r.role, r.sen, r.edu, r.reg, r.gender, r.salary]);
} };
const count = async (db, table, where = 'true') => (await db.q(`SELECT COUNT(*)::int AS n FROM galui.${table} WHERE ${where}`))[0].n;

test('figures change only in batches of 10, never by one report', async (t) => {
  const { client, db, time } = await start(t);
  await fill(db, 30);
  const [me, ...others] = await signUpMany(client, 9, { ...REPORT, salary: 90000 });
  const see = async () => (await me('GET', '/stats?role=be')).body;
  const before = await see();
  time.now += 8 * DAY;
  assert.deepEqual(await see(), before, 'nine new reports wait');
  assert.equal((await me('GET', '/me')).body.jobs[0].pending, true);
  await signUpMany(client, 1);
  time.now += 8 * DAY;
  const after = await see();
  assert.notDeepEqual(after, before);
  assert.equal(after.n, 20, 'counts are given in bands');
  assert.equal((await me('GET', '/me')).body.jobs[0].pending, false);
  // An update by one person changes nothing yet either, and keeps the old salary in their history.
  const { id } = (await me('GET', '/me')).body.jobs[0];
  const updated = (await me('PUT', `/jobs/${id}`, { ...REPORT, salary: 95000 })).body.jobs[0];
  assert.equal(updated.pending, true);
  assert.deepEqual(updated.history.map((h) => h.monthly), [90000]);
  time.now += 8 * DAY;
  assert.deepEqual(await see(), after);
  // No moment is kept: published reports lose their date, and only whole days are ever stored.
  assert.equal(await count(db, 'reports', 'publish_day <> 0 AND id IN (SELECT report_id FROM galui.published)'), 0);
  assert.equal(others.length, 8);
});

test('deleting an account needs the password, unlinks at once and leaves the figures with the next batch', async (t) => {
  const { client, db, time } = await start(t);
  await fill(db, 30);
  const [c] = await signUpMany(client, 10);
  time.now += 8 * DAY;
  await c('GET', '/stats?role=be');
  assert.equal((await c('DELETE', '/me', { password: 'wrong-pass-1' })).status, 403);
  assert.equal((await c('DELETE', '/me', { password: 'sod-gadol-1' })).status, 200);
  assert.equal(await count(db, 'published', 'job_id IS NULL'), 1);
  for (const [table, left] of [['published', 40], ['users', 9], ['jobs', 39], ['reports', 39], ['sessions', 9], ['recovery_codes', 72]]) assert.equal(await count(db, table), left, table);
  time.now += 60 * DAY;
  await c('GET', '/stats?role=be');
  assert.equal(await count(db, 'published'), 40, 'one deletion alone changes nothing');
  await signUpMany(client, 9);
  time.now += 8 * DAY;
  await c('GET', '/stats?role=be');
  assert.equal(await count(db, 'published'), 48);
});

test('one filter at a time', async (t) => {
  const { client } = await start(t, { demo: true });
  assert.equal((await client()('GET', '/stats?role=be&sen=s2')).status, 200);
  assert.equal((await client()('GET', '/stats?role=be&sen=s2&edu=e2')).status, 400);
});

test('"people like me" is one filter that may be shown', () => {
  const list = [...rows(12), ...rows(12, { sen: 's3', reg: 'r1' })];
  assert.deepEqual(peerFilters(list, { sen: 's2', edu: 'e2', reg: 'r1' }), { sen: 's2', edu: '', reg: '' });
  assert.deepEqual(peerFilters(list, { sen: 's0', edu: 'e4', reg: 'r1' }), { sen: '', edu: '', reg: 'r1' });
  assert.equal(peerFilters(list, { sen: 's0', edu: 'e4', reg: 'r5' }), null);
});

test('women and men: medians only, from 10 on each side, never within a filter', () => {
  const women = rows(12, { gender: 'f' }); const men = rows(12, { gender: 'm' });
  assert.equal(genderMedians([...women, ...men.slice(3)]), null);
  const list = [...women, ...men.map((r) => ({ ...r, monthly: r.monthly + 2000 }))];
  assert.deepEqual(combinationStats(list, {}, true).gender, { f: 24000, m: 26000 });
  assert.equal(combinationStats(list, { sen: 's2' }, true).gender, null);
  assert.equal('gender' in combinationStats(list, {}, false), false);
});

test('/roles counts only roles that may be shown', async (t) => {
  const { client, db } = await start(t);
  await fill(db, 4); await fill(db, 12, all('tc'));
  for (const role of ['be', 'tc']) await client()('GET', `/stats?role=${role}`);
  assert.deepEqual((await client()('GET', '/roles')).body.counts, { tc: 10 });
});

test('one limit per IPv6 network, however the address is written', () => {
  assert.equal(addressKey('2001:db8::1'), addressKey('2001:db8:0:0:9::2'));
  assert.notEqual(addressKey('2001:db8:0:1::1'), addressKey('2001:db8::1'));
  assert.equal(addressKey('::ffff:1.2.3.4'), '::ffff:1.2.3.4');
});

test('5 sign-ups a day from one address', async (t) => {
  const { client } = await start(t, { signupsPerDay: 5 });
  const codes = [];
  for (let i = 0; i < 6; i += 1) codes.push((await client()('POST', '/signup', account())).status);
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 429]);
});

test('attempt counters hold no address or handle, and are swept', async (t) => {
  const { client, db, time } = await start(t);
  await client()('POST', '/login', { handle: 'dag.anan.123', password: 'x' });
  const rows = await db.q('SELECT * FROM galui.attempts');
  assert.equal(rows.length, 2);
  assert.ok(!/dag|anan|127|::1/.test(JSON.stringify(rows)));
  time.now += DAY;
  await client()('POST', '/login', { handle: 'dag.anan.124', password: 'x' });
  assert.equal(await count(db, 'attempts'), 2);
});

test('two servers refreshing at once publish a batch once', async (t) => {
  const { client, db } = await start(t);
  await fill(db, 40);
  const all40 = await Promise.all(Array.from({ length: 6 }, () => client()('GET', '/stats?role=be')));
  assert.ok(all40.every((r) => r.body.enough));
  assert.equal(await count(db, 'published'), 40);
});

test('every table is locked for everyone but the server', async (t) => {
  const { db } = await start(t);
  const open = await db.q("SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'galui' AND relkind = 'r' AND NOT relrowsecurity");
  assert.deepEqual(open, []);
  await db.q('CREATE ROLE anon');
  await assert.rejects(db.tx(async (q) => { await q('SET LOCAL ROLE anon'); await q('SELECT * FROM galui.reports'); }), /permission denied/);
});

test('youth wages: legal only up to an age', () => {
  assert.deepEqual([youthFloor('hour'), youthFloor('month')], [26.07, 4510.7]);
  assert.deepEqual([25, 26.07, 28, 31, 35.39].map((x) => legalUntilAge(x, 'hour')), [0, 16, 17, 18, 18]);
  assert.deepEqual([4000, 4600, 4900, 5400].map((x) => legalUntilAge(x, 'month')), [0, 16, 17, 18]);
});

test('names of roles: tidy, and nothing that looks like contact details', () => {
  assert.equal(cleanLabel('  בריסטה   בבית קפה '), 'בריסטה בבית קפה');
  for (const x of ['א', '', 5, null, 'דנה 0521234567', 'www.site', 'a@b.co', 'שף <b>', 'x'.repeat(41), 'evil.com']) assert.equal(cleanLabel(x), null, String(x));
});

const KEY = 'a-long-enough-admin-key-123';
const NEW = { ...REPORT, role: 'new', newRole: 'בריסטה' };

test('an added role: private until approved, one per name, then like any other', async (t) => {
  const { client, db } = await start(t, { adminKey: KEY });
  const a = client(); const b = client(); const visitor = client(); const admin = client();
  const mine = (await a('POST', '/signup', account({ report: NEW }))).body;
  const { role } = mine.jobs[0];
  assert.match(role, /^c\d+$/);
  assert.deepEqual(mine.roles.map((r) => [r.l, r.status]), [['בריסטה', 'pending']]);
  assert.deepEqual((await visitor('GET', '/me')).body.roles, []);
  assert.equal((await visitor('GET', `/stats?role=${role}`)).status, 400);
  assert.equal((await a('GET', `/stats?role=${role}`)).body.enough, false);
  // The same name, written a little differently, is the same role; a built-in name is the built-in role.
  assert.equal((await b('POST', '/signup', account({ report: { ...NEW, newRole: 'ברי-סטה ' } }))).body.jobs[0].role, role);
  assert.equal((await b('POST', '/jobs', { ...NEW, newRole: 'מורה' })).body.jobs[1].role, 'tc');
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, role } }))).status, 400);
  assert.equal((await client()('POST', '/signup', account({ report: { ...NEW, newRole: '0521234567' } }))).status, 400);

  assert.equal((await admin('GET', '/admin/overview')).status, 401);
  assert.equal((await admin('POST', '/admin/login', { key: 'wrong' })).status, 401);
  assert.equal((await admin('POST', '/admin/login', { key: KEY })).status, 200);
  assert.deepEqual((await admin('GET', '/admin/overview')).body.roles.map((r) => [r.id, r.jobs]), [[role, 2]]);
  assert.equal((await admin('POST', `/admin/roles/${role}`, { action: 'approve', group: 'x' })).status, 400);
  assert.equal((await admin('POST', `/admin/roles/${role}`, { action: 'approve', group: 'משרד, מכירות ושירות' })).status, 200);
  assert.deepEqual((await visitor('GET', '/me')).body.roles.map((r) => r.l), ['בריסטה']);
  await fill(db, 12, { role });
  assert.equal((await visitor('GET', `/stats?role=${role}`)).body.n, 10);

  // Merged away, its reports count for the other role and old links stop.
  assert.equal((await admin('POST', `/admin/roles/${role}`, { action: 'merge', into: 'cs' })).status, 200);
  assert.equal((await a('GET', '/me')).body.jobs[0].role, 'cs');
  assert.equal((await visitor('GET', `/stats?role=${role}`)).status, 400);
  assert.equal((await visitor('GET', '/stats?role=cs')).body.n, 10);
  assert.equal((await client()('POST', '/signup', account({ report: NEW }))).body.jobs[0].role, 'cs');
});

test('odd salaries reach the owner without the account, and can be left out', async (t) => {
  const { client, db, time } = await start(t, { adminKey: KEY });
  const c = client(); const admin = client();
  const acc = account({ report: { ...REPORT, salary: 190000 } });
  await c('POST', '/signup', acc);
  await client()('POST', '/signup', account());
  await admin('POST', '/admin/login', { key: KEY });
  const { body } = await admin('GET', '/admin/overview');
  assert.deepEqual(body.odd.map((r) => r.monthly), [190000]);
  assert.ok(!JSON.stringify(body).includes(acc.handle));
  assert.equal((await admin('POST', `/admin/reports/${body.odd[0].id}`, { action: 'exclude' })).status, 200);
  assert.equal((await c('GET', '/me')).body.jobs[0].excluded, true);
  await fill(db, 30);
  time.now += 8 * DAY;
  await c('GET', '/stats?role=be');
  assert.equal(await count(db, 'published', 'monthly = 190000'), 0);
  await admin('POST', '/admin/login', { key: KEY }); // the visit of a week ago has ended
  assert.deepEqual((await admin('GET', '/admin/overview')).body.odd, []);
  // Updating the salary starts afresh.
  assert.equal((await c('PUT', `/jobs/${(await c('GET', '/me')).body.jobs[0].id}`, REPORT)).body.jobs[0].excluded, false);
});

test('mistakes can be reported by anyone, in fixed kinds, and are counted', async (t) => {
  const { client } = await start(t, { adminKey: KEY });
  const c = client(); const admin = client();
  assert.equal((await c('POST', '/flags', { role: 'be', kind: 'high' })).status, 201);
  assert.equal((await c('POST', '/flags', { role: 'be', kind: 'high' })).status, 201);
  assert.equal((await c('POST', '/flags', { role: 'be', kind: 'free text' })).status, 400);
  assert.equal((await c('POST', '/flags', { role: 'c99', kind: 'name' })).status, 400);
  await admin('POST', '/admin/login', { key: KEY });
  assert.deepEqual((await admin('GET', '/admin/overview')).body.flags.map((f) => [f.role, f.kind, f.n]), [['be', 'high', 2]]);
  await admin('POST', '/admin/flags/done', { role: 'be', kind: 'high' });
  assert.deepEqual((await admin('GET', '/admin/overview')).body.flags, []);
});

test('the desk is closed without a proper key, after 12 hours, and to guessing', async (t) => {
  assert.equal((await (await start(t, { adminKey: 'short' })).client()('POST', '/admin/login', { key: 'short' })).status, 404);
  assert.equal((await (await start(t)).client()('GET', '/admin/overview')).status, 404);
  const { client, time } = await start(t, { adminKey: KEY });
  const admin = client();
  await admin('POST', '/admin/login', { key: KEY });
  assert.equal((await admin('GET', '/admin/overview')).status, 200);
  time.now += 13 * 3600 * 1000;
  assert.equal((await admin('GET', '/admin/overview')).status, 401);
  assert.equal((await client()('GET', '/admin/overview', undefined, { cookie: `galui_admin=${time.now + 1e6}.forged` })).status, 401);
  let last;
  for (let i = 0; i < 9; i += 1) last = await client()('POST', '/admin/login', { key: 'x' });
  assert.equal(last.status, 429);
});

test('5 to 9 reports: one rough figure, never the salary of one person', () => {
  const list = [9000, 14300, 21700, 30100, 60000].map((monthly) => ({ ...REPORT, gender: 'f', monthly }));
  assert.deepEqual(combinationStats(list, {}, true), { enough: true, locked: false, n: 5, med: 22000, rough: true, breakdown: { sen: [], edu: [], reg: [] }, gender: null });
  assert.deepEqual(combinationStats(list, {}, false), { enough: true, locked: true, n: 5 });
  assert.equal(peerFilters(list, REPORT), null);
});

test('a role opens at 5 reports, and then moves only by a whole batch', async (t) => {
  const { client, db } = await start(t);
  const c = client(); await c('POST', '/signup', account({ report: { ...REPORT, role: 'tc' } }));
  const see = async () => (await c('GET', '/stats?role=be')).body;
  await fill(db, 4);
  assert.equal((await see()).enough, false);
  await fill(db, 1);
  const opened = await see();
  assert.equal(opened.med, 28000);
  await fill(db, 9, { salary: 60000 });
  assert.deepEqual(await see(), opened);
  await fill(db, 1, { salary: 60000 });
  assert.equal((await see()).med, 60000);
});
