import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { seedDemo } from '../server/demo.js';
import { combinationStats, genderMedians, histogram, peerFilters, visibleValues } from '../server/stats.js';
import { DIMS, OPTIONS } from '../shared/catalog.js';
import { MIN_WAGES, minWage, minWageFor } from '../shared/minwage.js';
import { OFFICIAL } from '../web/official.js';
import { ROLES, generateCodes, isHandle, randomHandle } from '../shared/catalog.js';

const DAY = 24 * 3600 * 1000;
const REPORT = { role: 'be', sen: 's2', edu: 'e2', reg: 'r0', salary: 28000, period: 'month' };

async function start(t, opts = {}) {
  const db = openDb(':memory:');
  if (opts.demo) seedDemo(db);
  const time = { now: Date.UTC(2026, 0, 1) };
  const app = createApp({ db, clock: () => time.now, ...opts });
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

test('fewer than 5 reports: nothing, not even the count', () => {
  assert.deepEqual(combinationStats(rows(4), {}, true), { enough: false, locked: false });
  assert.equal(combinationStats(rows(5), {}, true).enough, true);
});

test('a small group cannot be worked out by subtraction', () => {
  const list = [...rows(20), ...rows(8, { sen: 's3' }), ...rows(2, { sen: 's4' })];
  assert.deepEqual([...visibleValues(list, 'sen')], ['s2']);
  assert.equal(combinationStats(list, { sen: 's3' }, true).enough, false);
  assert.deepEqual(combinationStats(list, {}, true).breakdown.sen.map((x) => x.id), ['s2']);
  // Two small groups that hide each other need no extra hiding.
  const ok = [...rows(20), ...rows(8, { sen: 's3' }), ...rows(3, { sen: 's4' }), ...rows(3, { sen: 's0' })];
  assert.deepEqual([...visibleValues(ok, 'sen')], ['s2', 's3']);
});

test('outliers are folded into end ranges of 3 or more', () => {
  const h = histogram([4000, 20000, 20100, 21000, 22000, 23000, 23500, 150000]);
  assert.ok(h.counts[0] >= 3 && h.counts.at(-1) >= 3);
  assert.equal(h.counts.reduce((a, b) => a + b), 8);
  assert.ok(h.start >= 20000);
});

test('signup, delayed publication, update keeps the old report until the new one is out', async (t) => {
  const { client, time } = await start(t);
  const clients = [];
  for (let i = 0; i < 5; i += 1) {
    const c = client(); clients.push(c);
    const r = await c('POST', '/signup', account());
    assert.equal(r.status, 201);
    assert.equal(r.body.jobs[0].pending, true);
  }
  const me = clients[0];
  assert.equal((await me('GET', '/stats?role=be')).body.enough, false);
  time.now += 7 * DAY;
  assert.equal((await me('GET', '/stats?role=be')).body.med, 28000);
  const { id } = (await me('GET', '/me')).body.jobs[0];
  assert.equal((await me('PUT', `/jobs/${id}`, { ...REPORT, salary: 90000 })).body.jobs[0].pending, true);
  assert.equal((await me('GET', '/stats?role=be')).body.avg, 28000);
  time.now += 7 * DAY;
  const after = (await me('GET', '/stats?role=be')).body;
  assert.equal(after.n, 5);
  assert.equal(after.avg, 40500);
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
});

test('deleting an account removes every trace of it', async (t) => {
  const { client, db } = await start(t);
  const c = client();
  await c('POST', '/signup', account());
  assert.equal((await c('DELETE', '/me')).status, 200);
  for (const table of ['users', 'jobs', 'reports', 'sessions', 'recovery_codes']) {
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n, 0, table);
  }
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
  seedDemo(db);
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
    const list = Array.from({ length: 5 + Math.floor(Math.random() * 90) }, () => ({
      sen: pick(OPTIONS.sen), edu: pick(OPTIONS.edu.slice(0, 3)), reg: Math.random() < 0.2 ? '' : pick(OPTIONS.reg.slice(0, 3)), monthly: 9000 + Math.floor(Math.random() * 30000),
    }));
    for (const d of DIMS) {
      const visible = visibleValues(list, d);
      const hidden = list.filter((r) => !visible.has(r[d])).length;
      assert.ok(hidden === 0 || hidden >= 5 || visible.size === 0, `${d}: ${hidden} hidden`);
    }
    const s = combinationStats(list, {}, true);
    assert.equal(s.hist.counts.reduce((a, b) => a + b), s.n);
    assert.ok(s.hist.counts[0] >= 3 && s.hist.counts.at(-1) >= 3);
    for (const v of [s.med, s.avg, s.low, s.high, s.q1, s.q3]) assert.equal(v % 500, 0);
  }
});

test('"people like me" is the narrowest group that may be shown', () => {
  const list = [...rows(12), ...rows(10, { sen: 's3' }), ...rows(6, { reg: 'r1' })];
  assert.deepEqual(peerFilters(list, { sen: 's2', edu: 'e2', reg: 'r1' }), { sen: 's2', edu: 'e2', reg: 'r1' });
  assert.deepEqual(peerFilters(list, { sen: 's2', edu: 'e2', reg: '' }), { sen: 's2', edu: 'e2', reg: '' });
  assert.equal(peerFilters(list, { sen: 's0', edu: 'e4', reg: 'r5' }), null);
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

test('salary history is kept for its owner; /roles counts only roles that may be shown', async (t) => {
  const { client, time } = await start(t);
  const c = client();
  const { id } = (await c('POST', '/signup', account())).body.jobs[0];
  time.now += 7 * DAY;
  const { body } = await c('PUT', `/jobs/${id}`, { ...REPORT, salary: 30000 });
  assert.deepEqual(body.jobs[0].history, [{ role: 'be', monthly: 28000, month: '2026-01' }]);
  assert.deepEqual((await c('GET', '/roles')).body.counts, {});
  for (let i = 0; i < 4; i += 1) await client()('POST', '/signup', account());
  time.now += 7 * DAY;
  assert.deepEqual((await c('GET', '/roles')).body.counts, { be: 5 });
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

test('women and men: medians only, from 10 on each side, never within a filter', () => {
  const women = rows(10, { gender: 'f' }); const men = rows(10, { gender: 'm' });
  assert.equal(genderMedians([...women, ...men.slice(1)]), null);
  const list = [...women, ...men.map((r) => ({ ...r, monthly: r.monthly + 2000 })), ...rows(2, { gender: 'x' })];
  assert.deepEqual(combinationStats(list, {}, true).gender, { f: 23000, m: 25000 });
  assert.equal(combinationStats(list, { sen: 's2' }, true).gender, null);
  assert.equal('gender' in combinationStats(list, {}, false), false);
});

test('gender is optional, checked, and returned to its owner', async (t) => {
  const { client } = await start(t);
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, gender: 'f' } }))).body.jobs[0].gender, 'f');
  assert.equal((await client()('POST', '/signup', account())).body.jobs[0].gender, '');
  assert.equal((await client()('POST', '/signup', account({ report: { ...REPORT, gender: 'q' } }))).status, 400);
});

test('a database from before the gender question still opens, with its reports', () => {
  const dir = mkdtempSync(join(tmpdir(), 'galui-'));
  const path = join(dir, 'old.db');
  const old = new DatabaseSync(path);
  old.exec(`CREATE TABLE reports (id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL, role TEXT NOT NULL, sen TEXT NOT NULL, edu TEXT NOT NULL,
    reg TEXT NOT NULL DEFAULT '', salary INTEGER NOT NULL, period TEXT NOT NULL, monthly INTEGER NOT NULL, created_month TEXT NOT NULL, publish_at INTEGER NOT NULL);
    INSERT INTO reports VALUES (1, 1, 'be', 's2', 'e2', '', 28000, 'month', 28000, '2026-01', 0)`);
  old.close();
  for (let i = 0; i < 2; i += 1) {
    const db = openDb(path);
    assert.deepEqual({ ...db.prepare('SELECT gender, salary FROM reports').get() }, { gender: '', salary: 28000 });
    db.close();
  }
  rmSync(dir, { recursive: true });
});
