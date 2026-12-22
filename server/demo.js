import { EDU, REG, SEN } from '../shared/catalog.js';
import { transaction } from './db.js';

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

export function seedDemo(db, perRole = 160) {
  if (db.prepare('SELECT 1 FROM jobs WHERE demo = 1').get()) return;
  const rand = rng(11);
  const coin = rng(7);
  const pick = (n) => Math.floor(rand() * n);
  const job = db.prepare('INSERT INTO jobs (demo) VALUES (1)');
  const report = db.prepare(`INSERT INTO reports (job_id, role, sen, edu, reg, gender, salary, period, monthly, created_month, publish_at)
    VALUES (?,?,?,?,?,?,?,'month',?,'2026-01',0)`);
  transaction(db, () => {
    for (const [role, base] of Object.entries(BASE)) {
      for (let i = 0; i < perRole; i += 1) {
        const s = pick(5); const e = EDU_PICK[pick(9)]; const r = pick(6);
        const noise = 1 + (rand() + rand() + rand() - 1.5) * 0.3;
        const gender = coin() < 0.5 ? 'f' : 'm';
        const salary = Math.round((gender === 'f' ? 0.94 : 1.06) * base * SEN_F[s] * EDU_F[e] * REG_F[r] * noise);
        report.run(job.run().lastInsertRowid, role, SEN[s].id, EDU[e].id, REG[r].id, gender, salary, salary);
      }
    }
  });
}
