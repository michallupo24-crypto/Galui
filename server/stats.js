import { DIMS, MIN_BATCH, MIN_DETAIL, MIN_OPEN, MIN_PER_GENDER, MIN_REPORTS, OPTIONS, band } from '../shared/catalog.js';

const round500 = (n) => Math.round(n / 500) * 500;
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const quantile = (sorted, p) => {
  const x = p * (sorted.length - 1);
  const i = Math.floor(x);
  return sorted[i] + (x - i) * ((sorted[i + 1] ?? sorted[i]) - sorted[i]);
};

const today = (now) => Math.floor(now / (24 * 3600 * 1000));
const readPublished = (q, role) => q('SELECT * FROM galui.published WHERE role = $1', [role]);
const readCurrent = (q, role, { now, demo }) => q(`
  SELECT DISTINCT ON (r.job_id) r.id AS report_id, r.job_id, r.role, r.sen, r.edu, r.reg, r.gender, r.monthly, r.excluded
  FROM galui.reports r JOIN galui.jobs j ON j.id = r.job_id
  WHERE r.publish_day <= $2 AND (NOT j.demo OR $3)
    AND r.job_id IN (SELECT job_id FROM galui.reports WHERE role = $1)
  ORDER BY r.job_id, r.id DESC`, [role, today(now), demo]).then((rows) => rows.filter((r) => r.role === role && !r.excluded));

/** How many jobs differ between what is shown and what could be. */
function changes(shown, current) {
  const before = new Set(shown.map((r) => r.report_id));
  const after = new Set(current.map((r) => r.report_id));
  const changed = new Set(current.filter((r) => !before.has(r.report_id)).map((r) => r.job_id));
  let orphans = 0;
  for (const r of shown) {
    if (r.job_id === null) orphans += 1;
    else if (!after.has(r.report_id)) changed.add(r.job_id);
  }
  return changed.size + orphans;
}

/** A role first opens with a few reports; from then on only a whole batch moves its figures. */
const waits = (shown, current) => changes(shown, current) < (shown.length ? MIN_BATCH : MIN_OPEN);

/** The rows behind one role's public figures, refreshed when a whole batch of jobs has changed. */
export async function publishedRows(db, role, when) {
  const [shown, current] = await Promise.all([readPublished(db.q, role), readCurrent(db.q, role, when)]);
  if (waits(shown, current)) return shown;
  return db.tx(async (q) => {
    // One server at a time, and look again: another one may just have done it.
    await q('SELECT pg_advisory_xact_lock(hashtext($1))', [`galui:${role}`]);
    const now = await readPublished(q, role);
    const next = await readCurrent(q, role, when);
    if (waits(now, next)) return now;
    await q('DELETE FROM galui.published WHERE role = $1', [role]);
    const ids = next.map((r) => r.report_id);
    await q(`INSERT INTO galui.published (role, job_id, report_id, sen, edu, reg, gender, monthly)
      SELECT role, job_id, id, sen, edu, reg, gender, monthly FROM galui.reports WHERE id = ANY($1::int[])`, [ids]);
    await q('UPDATE galui.reports SET publish_day = 0 WHERE id = ANY($1::int[]) AND publish_day <> 0', [ids]);
    return readPublished(q, role);
  });
}

const matches = (rows, filters) => rows.filter((r) => DIMS.every((d) => !filters[d] || r[d] === filters[d]));

/**
 * Values of dimension `d` that may be shown among `rows`.
 * Groups below the minimum are hidden. If the hidden groups together still hold
 * fewer than the minimum, "everything minus the visible groups" would expose
 * them, so the smallest visible group is hidden as well.
 */
export function visibleValues(rows, d) {
  const count = new Map(OPTIONS[d].map((o) => [o.id, 0]));
  let hidden = 0;
  for (const r of rows) {
    if (count.has(r[d])) count.set(r[d], count.get(r[d]) + 1);
    else hidden += 1; // region not given
  }
  const visible = [];
  for (const [id, n] of count) {
    if (n >= MIN_REPORTS) visible.push([id, n]);
    else hidden += n;
  }
  if (hidden > 0 && hidden < MIN_REPORTS && visible.length) {
    const smallest = visible.reduce((a, b) => (b[1] < a[1] ? b : a));
    visible.splice(visible.indexOf(smallest), 1);
  }
  return new Set(visible.map(([id]) => id));
}

function mayShow(roleRows, filters) {
  if (matches(roleRows, filters).length < (DIMS.some((d) => filters[d]) ? MIN_REPORTS : MIN_OPEN)) return false;
  return DIMS.filter((d) => filters[d]).every((d) =>
    visibleValues(matches(roleRows, { ...filters, [d]: '' }), d).has(filters[d]));
}

/** The closest group to this person that may be shown, or null if only the whole role can. */
export function peerFilters(roleRows, person) {
  for (const d of ['sen', 'edu', 'reg']) {
    const filters = { sen: '', edu: '', reg: '', [d]: person[d] };
    if (person[d] && mayShow(roleRows, filters)) return filters;
  }
  return null;
}

/**
 * Shares of the reports per salary range, in whole percents that add up to 100.
 * Ranges are widened until each holds at least 5 people; no count can be read off them.
 */
export function histogram(sorted) {
  const lo = sorted[2];
  const hi = sorted[sorted.length - 3];
  const width = [1000, 2000, 5000, 10000, 20000].find((w) => Math.floor(hi / w) - Math.floor(lo / w) < 28);
  const first = Math.floor(lo / width);
  const last = Math.floor(hi / width);
  const counts = Array(last - first + 1).fill(0);
  for (const v of sorted) counts[Math.min(last, Math.max(first, Math.floor(v / width))) - first] += 1;
  const bins = [];
  let open = null;
  counts.forEach((c, i) => {
    open ??= { from: (first + i) * width, count: 0 };
    open.count += c;
    open.to = (first + i + 1) * width;
    if (open.count >= 5) { bins.push(open); open = null; }
  });
  if (open) { const before = bins.at(-1); before.count += open.count; before.to = open.to; }
  const exact = bins.map((b) => (b.count / sorted.length) * 100);
  const share = exact.map(Math.floor);
  const byRest = exact.map((x, i) => [x - share[i], i]).sort((m, n) => n[0] - m[0]);
  for (let i = 0; share.reduce((m, n) => m + n, 0) < 100; i += 1) share[byRest[i][1]] += 1;
  return bins.map((b, i) => ({ from: b.from, to: b.to, share: share[i] }));
}

/**
 * The one figure of a role with 5 to 9 reports. A median would be one person's own salary,
 * so this is the average of the middle three, to the nearest ₪1,000.
 */
const rough = (sorted) => {
  const from = Math.floor((sorted.length - 3) / 2);
  return Math.round(mean(sorted.slice(from, sorted.length - from)) / 1000) * 1000;
};

/** Medians of women and men in a whole role, or null. Group sizes are not given away. */
export function genderMedians(rows) {
  const of = (g) => rows.filter((r) => r.gender === g).map((r) => r.monthly).sort((a, b) => a - b);
  const [f, m] = [of('f'), of('m')];
  if (Math.min(f.length, m.length) < MIN_PER_GENDER) return null;
  return { f: round500(quantile(f, 0.5)), m: round500(quantile(m, 0.5)) };
}

/**
 * Everything the browser may know about one combination.
 * Without `unlocked` no salary figure leaves the server, only how many reports there are.
 */
export function combinationStats(roleRows, filters, unlocked) {
  if (!mayShow(roleRows, filters)) return { enough: false, locked: !unlocked };
  const list = matches(roleRows, filters);
  const n = list.length;
  if (!unlocked) return { enough: true, locked: true, n: band(n) };

  const s = list.map((r) => r.monthly).sort((a, b) => a - b);
  if (n < MIN_REPORTS) return { enough: true, locked: false, n: band(n), med: rough(s), rough: true, breakdown: { sen: [], edu: [], reg: [] }, gender: null };
  // Averages of a fifth of the reports (3 at least) instead of a single person's min / max.
  const edge = Math.max(3, Math.round(n / 5));
  // Detail describes whole roles only. Of a filtered group just the median is given: figures of one
  // group could be subtracted from, or matched with, those of another.
  const filtered = DIMS.some((d) => filters[d]);
  const breakdown = {};
  for (const d of filtered ? [] : DIMS) {
    breakdown[d] = OPTIONS[d].map((o) => o.id)
      .filter((id) => mayShow(roleRows, { ...filters, [d]: id }))
      .map((id) => {
        const v = list.filter((r) => r[d] === id).map((r) => r.monthly).sort((a, b) => a - b);
        return { id, n: band(v.length), med: round500(quantile(v, 0.5)) };
      });
  }
  const basic = {
    enough: true,
    locked: false,
    n: band(n),
    med: round500(quantile(s, 0.5)),
    breakdown,
    gender: filtered ? null : genderMedians(list),
  };
  if (n < MIN_DETAIL || filtered) return basic;
  return {
    ...basic,
    avg: round500(mean(s)),
    low: round500(mean(s.slice(0, edge))),
    high: round500(mean(s.slice(-edge))),
    q1: round500(quantile(s, 0.25)),
    q3: round500(quantile(s, 0.75)),
    hist: histogram(s),
  };
}
