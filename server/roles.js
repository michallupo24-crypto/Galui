import { OPTIONS, cleanLabel } from '../shared/catalog.js';

/** Roles people added themselves have ids like c12, and are shown to others only once approved. */
export const customId = (role) => (/^c\d{1,9}$/.test(role) ? Number(role.slice(1)) : null);
const keyOf = (label) => label.toLowerCase().replace(/[\s"'׳״.,\-–]+/g, '');
const isBuiltIn = (role) => OPTIONS.role.some((o) => o.id === role);

/** The role a report should be stored under. `role: 'new'` brings a name; known names lead to the existing role. */
export async function resolveRole(q, { role, newRole }, userId) {
  if (isBuiltIn(role)) return role;
  const own = async (id) => userId && (await q('SELECT 1 FROM galui.reports r JOIN galui.jobs j ON j.id = r.job_id WHERE j.user_id = $1 AND r.role = $2 LIMIT 1', [userId, `c${id}`])).length > 0;
  const follow = async (c) => (c.status === 'merged' ? c.merged_into : c.status === 'approved' || (c.status === 'pending' && (role === 'new' || await own(c.id))) ? `c${c.id}` : null);
  if (role !== 'new') {
    const id = customId(role ?? '');
    const [c] = id === null ? [] : await q('SELECT * FROM galui.custom_roles WHERE id = $1', [id]);
    return c ? follow(c) : null;
  }
  const label = cleanLabel(newRole);
  if (!label) return null;
  const key = keyOf(label);
  const known = OPTIONS.role.find((o) => keyOf(o.l.replace('\u200f', '')) === key);
  if (known) return known.id;
  const [created] = await q("INSERT INTO galui.custom_roles (label, key) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING id", [label, key]);
  if (created) return `c${created.id}`;
  const [c] = await q('SELECT * FROM galui.custom_roles WHERE key = $1', [key]);
  return follow(c);
}

/** May figures of this role be computed and shown at all? */
export async function isLive(q, role) {
  if (isBuiltIn(role)) return true;
  const id = customId(role ?? '');
  return id !== null && (await q("SELECT 1 FROM galui.custom_roles WHERE id = $1 AND status = 'approved'", [id])).length > 0;
}

/** Added roles this person may see: approved ones, and their own whatever became of them. */
export async function visibleRoles(q, userId) {
  const rows = await q(`SELECT id, label, grp, status FROM galui.custom_roles c WHERE status = 'approved'
    OR ($1::int IS NOT NULL AND EXISTS (SELECT 1 FROM galui.reports r JOIN galui.jobs j ON j.id = r.job_id WHERE j.user_id = $1 AND r.role = 'c' || c.id)) ORDER BY label`, [userId ?? null]);
  return rows.map((r) => ({ id: `c${r.id}`, l: r.label, g: r.grp, status: r.status }));
}
