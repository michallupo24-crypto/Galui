import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { FLAG_KINDS, ROLE_GROUPS, cleanLabel } from '../shared/catalog.js';
import { minWage, youthFloor } from '../shared/minwage.js';
import { OFFICIAL } from '../web/official.js';
import { customId, isLive } from './roles.js';

const HOURS = 12;
const sha = (s) => createHash('sha256').update(s).digest();

/**
 * The owner's desk: added roles, reported mistakes, odd salaries.
 * It never shows which account a report belongs to. Off unless ADMIN_KEY holds at least 24 characters.
 */
export function adminRouter({ db, key, secure, clock, limit, HttpError }) {
  const api = express.Router();
  const on = typeof key === 'string' && key.length >= 24;
  const COOKIE = secure ? '__Host-galui-admin' : 'galui_admin';
  const options = { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  const sign = (until) => createHmac('sha256', sha(`admin:${key}`)).update(String(until)).digest('base64url');
  const { q } = db;
  const day = () => Math.floor(clock() / 86400000);
  const log = (run, action, target) => run('INSERT INTO galui.audit (day, action, target) VALUES ($1, $2, $3)', [day(), action, target]);
  const bad = (message) => new HttpError(400, 'invalid', message);

  api.use((req, res, next) => next(on ? undefined : new HttpError(404, 'not_found', 'לא נמצא.')));

  api.post('/login', async (req, res) => {
    await limit('admin', req);
    if (!timingSafeEqual(sha(String(req.body.key ?? '')), sha(key))) throw new HttpError(401, 'credentials', 'המפתח לא נכון.');
    const until = clock() + HOURS * 3600 * 1000;
    res.cookie(COOKIE, `${until}.${sign(until)}`, { ...options, maxAge: HOURS * 3600 * 1000 }).json({ ok: true });
  });

  api.use((req, res, next) => {
    const value = (req.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
    const [until, mark = ''] = value.split('.');
    const right = /^\d+$/.test(until) && Number(until) > clock() && timingSafeEqual(sha(mark), sha(sign(until)));
    next(right ? undefined : new HttpError(401, 'admin', 'צריך להיכנס למסך הניהול.'));
  });

  api.post('/logout', (req, res) => res.clearCookie(COOKIE, options).json({ ok: true }));

  const FIELDS = 'r.id, r.role, r.sen, r.edu, r.reg, r.salary, r.period, r.monthly, r.created_month AS month, r.excluded';
  const LATEST = `(SELECT DISTINCT ON (x.job_id) x.* FROM galui.reports x JOIN galui.jobs j ON j.id = x.job_id WHERE NOT j.demo ORDER BY x.job_id, x.id DESC) r`;

  api.get('/overview', async (req, res) => {
    const refs = JSON.stringify(Object.entries(OFFICIAL).map(([role, o]) => ({ role, ref: o.med ?? o.avg })));
    const [totals, roles, flags, odd, excluded] = await Promise.all([
      q('SELECT (SELECT COUNT(*)::int FROM galui.users) AS users, (SELECT COUNT(*)::int FROM galui.jobs WHERE NOT demo) AS jobs'),
      q(`SELECT c.id, c.label, c.grp, c.status, (SELECT COUNT(DISTINCT r.job_id)::int FROM galui.reports r WHERE r.role = 'c' || c.id) AS jobs
        FROM galui.custom_roles c WHERE status IN ('pending', 'approved') ORDER BY status DESC, id DESC LIMIT 200`),
      q('SELECT role, kind, COUNT(*)::int AS n, MAX(day) AS day FROM galui.flags WHERE NOT done GROUP BY role, kind ORDER BY n DESC, day DESC LIMIT 100'),
      q(`SELECT ${FIELDS} FROM ${LATEST} LEFT JOIN json_to_recordset($1::json) AS o(role text, ref int) ON o.role = r.role
        WHERE NOT r.excluded AND NOT r.checked AND (r.monthly > 3 * o.ref OR r.monthly * 3 < o.ref OR (o.ref IS NULL AND r.monthly > 60000) OR (r.period = 'hour' AND r.salary < $2))
        ORDER BY r.monthly DESC LIMIT 100`, [refs, youthFloor('hour', minWage(clock()))]),
      q(`SELECT ${FIELDS} FROM ${LATEST} WHERE r.excluded ORDER BY r.id DESC LIMIT 100`),
    ]);
    res.json({ ...totals[0], roles: roles.map((r) => ({ ...r, id: `c${r.id}` })), flags, odd, excluded });
  });

  // The lowest and highest reports of one role, to look into a complaint about its figures.
  api.get('/reports', async (req, res) => {
    const role = String(req.query.role ?? '');
    const list = (way) => q(`SELECT ${FIELDS} FROM ${LATEST} WHERE r.role = $1 AND NOT r.excluded ORDER BY r.monthly ${way}, r.id LIMIT 5`, [role]);
    const [high, low] = await Promise.all([list('DESC'), list('ASC')]);
    res.json({ reports: [...high, ...low.reverse()].filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i) });
  });

  api.post('/reports/:id', async (req, res) => {
    const set = { exclude: 'excluded = true, checked = true', include: 'excluded = false, checked = true', keep: 'checked = true' }[req.body.action];
    if (!set || !/^\d{1,9}$/.test(req.params.id)) throw bad('הפעולה לא מוכרת.');
    const [r] = await q(`UPDATE galui.reports SET ${set} WHERE id = $1 RETURNING id`, [Number(req.params.id)]);
    if (!r) throw new HttpError(404, 'not_found', 'הדיווח לא נמצא.');
    await log(q, `report ${req.body.action}`, String(r.id));
    res.json({ ok: true });
  });

  api.post('/roles/:id', async (req, res) => {
    const id = customId(req.params.id);
    const { action, group, into } = req.body;
    if (id === null) throw bad('המקצוע לא מוכר.');
    await db.tx(async (t) => {
      const [c] = await t('SELECT * FROM galui.custom_roles WHERE id = $1 FOR UPDATE', [id]);
      if (!c) throw new HttpError(404, 'not_found', 'המקצוע לא נמצא.');
      const from = `c${id}`;
      if (action === 'approve') {
        const label = cleanLabel(req.body.label ?? c.label);
        if (!label) throw bad('השם לא תקין.');
        if (!ROLE_GROUPS.some((x) => x.g === group)) throw bad('צריך לבחור תחום.');
        await t("UPDATE galui.custom_roles SET status = 'approved', label = $1, grp = $2 WHERE id = $3", [label, group, id]);
      } else if (action === 'reject') {
        await t("UPDATE galui.custom_roles SET status = 'rejected' WHERE id = $1", [id]);
        await t('DELETE FROM galui.published WHERE role = $1', [from]);
      } else if (action === 'merge') {
        if (into === from || !(await isLive(t, into))) throw bad('צריך לבחור מקצוע קיים.');
        // Whoever already reports the target role keeps that one; here only the rest move over.
        await t(`UPDATE galui.reports r SET role = $2 WHERE r.role = $1 AND NOT EXISTS (
          SELECT 1 FROM galui.jobs mine JOIN galui.jobs other ON other.user_id = mine.user_id AND other.id <> mine.id
          JOIN galui.reports o ON o.job_id = other.id AND o.role = $2 WHERE mine.id = r.job_id)`, [from, into]);
        await t("UPDATE galui.custom_roles SET status = 'merged', merged_into = $1 WHERE id = $2 OR merged_into = $3", [into, id, from]);
        await t('DELETE FROM galui.published WHERE role = $1', [from]);
      } else throw bad('הפעולה לא מוכרת.');
      await t('UPDATE galui.flags SET done = true WHERE role = $1', [from]);
      await log(t, `role ${action}`, action === 'merge' ? `${from} > ${into}` : from);
    });
    res.json({ ok: true });
  });

  api.post('/flags/done', async (req, res) => {
    const { role, kind } = req.body;
    if (!FLAG_KINDS.some((k) => k.id === kind)) throw bad('הסוג לא מוכר.');
    await q('UPDATE galui.flags SET done = true WHERE role = $1 AND kind = $2', [String(role), kind]);
    await log(q, 'flag done', `${String(role).slice(0, 12)} ${kind}`);
    res.json({ ok: true });
  });
  return api;
}
