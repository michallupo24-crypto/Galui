import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { seedDemo } from '../server/demo.js';
import { combinationStats, histogram, visibleValues } from '../server/stats.js';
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
    return async (method, path, body) => {
      const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
        method, headers: { cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body),
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, body: await res.json() };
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
