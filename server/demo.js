import { EDU, REG, SEN } from '../shared/catalog.js';

// Invented figures. Shown only when GALUI_DEMO=1, always with a banner saying so.
const BASE = { be: 27000, fe: 24500, pd: 21000, pm: 29000, da: 19500, qa: 16500, do: 28500, cs: 9800, mk: 18500, ac: 17000, ns: 15500, tc: 11500 };
const SEN_F = [0.62, 0.8, 1, 1.2, 1.42];
const EDU_F = [0.9, 0.95, 1, 1.07, 1.12];
const REG_F = [1.06, 1.03, 1.02, 0.96, 0.95, 0.92];
const EDU_PICK = [0, 1, 2, 2, 2, 2, 3, 3, 4];

function rng(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function demoRows(perRole = 160) {
  const rand = rng(11);
  const coin = rng(7);
  const pick = (n) => Math.floor(rand() * n);
  return Object.entries(BASE).flatMap(([role, base]) => Array.from({ length: perRole }, () => {
    const s = pick(5); const e = EDU_PICK[pick(9)]; const r = pick(6);
    const noise = 1 + (rand() + rand() + rand() - 1.5) * 0.3;
    const gender = coin() < 0.5 ? 'f' : 'm';
    const monthly = Math.round((gender === 'f' ? 0.94 : 1.06) * base * SEN_F[s] * EDU_F[e] * REG_F[r] * noise);
    return { role, sen: SEN[s].id, edu: EDU[e].id, reg: REG[r].id, gender, monthly };
  }));
}

export async function seedDemo(db) {
  await db.tx(async (q) => {
    await q("SELECT pg_advisory_xact_lock(hashtext('galui:demo'))");
    if ((await q('SELECT 1 FROM galui.jobs WHERE demo LIMIT 1')).length) return;
    const rows = demoRows();
    const ids = (await q('INSERT INTO galui.jobs (demo) SELECT true FROM generate_series(1, $1::int) RETURNING id', [rows.length])).map((x) => x.id);
    await q(`INSERT INTO galui.reports (job_id, role, sen, edu, reg, gender, salary, period, monthly, created_month, publish_day)
      SELECT x.job_id, x.role, x.sen, x.edu, x.reg, x.gender, x.monthly, 'month', x.monthly, '2026-01', 0
      FROM json_to_recordset($1::json) AS x(job_id int, role text, sen text, edu text, reg text, gender text, monthly int)`, [JSON.stringify(rows.map((r, i) => ({ ...r, job_id: ids[i] })))]);
    await q(`INSERT INTO galui.published (role, job_id, report_id, sen, edu, reg, gender, monthly)
      SELECT r.role, r.job_id, r.id, r.sen, r.edu, r.reg, r.gender, r.monthly FROM galui.reports r JOIN galui.jobs j ON j.id = r.job_id WHERE j.demo`);
  });
}
