import { createElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { OPTIONS, ROLE_GROUPS, WORDS } from '../shared/catalog.js';
import { legalUntilAge, minWageFor, youthFloor } from '../shared/minwage.js';

export const DIM_LABEL = { role: 'תפקיד', sen: 'ותק', edu: 'השכלה', reg: 'אזור' };
export const ALL_LABEL = { sen: 'כל ותק', edu: 'כל השכלה', reg: 'כל הארץ' };

// Roles people added: approved ones, and this person's own. They come with every answer about the account.
let added = [];
export const setAddedRoles = (list) => { added = list ?? []; };
export const allRoles = () => [...OPTIONS.role, ...added.filter((r) => r.status === 'approved')];
export const roleStatus = (id) => added.find((r) => r.id === id)?.status;
export const roleGroups = () => [...ROLE_GROUPS.map((x) => ({ ...x, roles: [...x.roles, ...added.filter((r) => r.status === 'approved' && r.g === x.g)] }))];
const known = (dim) => (dim === 'role' ? [...OPTIONS.role, ...added] : OPTIONS[dim]);
export const isRole = (id) => known('role').some((o) => o.id === id);

const option = (dim, id) => known(dim).find((o) => o.id === id);
export const label = (dim, id) => option(dim, id)?.l ?? '';
export const shortLabel = (dim, id) => option(dim, id)?.t ?? label(dim, id);

export const money = (n) => `₪${Math.round(n).toLocaleString('he-IL')}`;
/** Keeps agorot when there are any: ₪35.40, ₪6,443.85, ₪12,000. */
export const exact = (n) => `₪${n.toLocaleString('he-IL', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const rounded = (n) => money(Math.round(n / 500) * 500);
export const compact = (n) => `₪${(n / 1000).toLocaleString('he-IL', { maximumFractionDigits: 1 })}K`;
export const monthName = (m) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const hebrewWord = (w) => WORDS.find(([x]) => x === w)?.[1] ?? '';

export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('אין חיבור לשרת. כדאי לבדוק את הרשת ולנסות שוב.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw Object.assign(new Error(data?.error ?? 'משהו השתבש. אפשר לנסות שוב.'), { code: data?.code, status: res.status });
  return data;
}

// Answers are kept until something changes what this person may see.
let statsCache = new Map();
export const clearStats = () => { statsCache = new Map(); };
export function fetchStats(filters) {
  const cache = statsCache;
  const key = `/stats${filterQuery(filters)}`;
  if (!cache.has(key)) cache.set(key, api('GET', key).catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
}

/** Always in the same order, so one search has one address. */
export const filterQuery = (f) => `?${new URLSearchParams(Object.keys(OPTIONS).filter((d) => f[d]).map((d) => [d, f[d]]))}`;
export function filtersFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const valid = (d) => (known(d).some((o) => o.id === q.get(d)) ? q.get(d) : '');
  if (!valid('role')) return null;
  const filters = { role: valid('role'), sen: '', edu: '', reg: '' };
  const one = ['sen', 'edu', 'reg'].find(valid); // the server allows one at a time
  if (one) filters[one] = valid(one);
  return filters;
}

/** What to say under a wage below the adult minimum; empty when there is nothing to say. */
export function wageNote(amount, period) {
  const least = minWageFor(period);
  if (!(amount > 0) || amount >= least) return '';
  const per = { hour: ' לשעה', month: ' לחודש במשרה מלאה', year: ' לשנה במשרה מלאה' }[period];
  const part = period === 'hour' ? '' : ' ואם זו משרה חלקית, עדיף להזין שכר לשעה.';
  const age = legalUntilAge(amount, period);
  return age ? `פחות משכר המינימום לבוגרים, ${exact(least)}${per}. סכום כזה חוקי רק לבני נוער, עד גיל ${age}.${part}`
    : `פחות משכר המינימום, גם לבני נוער (מ-${exact(youthFloor(period))}${per}). כדאי לבדוק את הסכום.${part}`;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs a number up or down to its target, like a calculator settling. */
export function useCountUp(target) {
  const [shown, setShown] = useState(target);
  const current = useRef(target / 2);
  useEffect(() => {
    if (reducedMotion()) { current.current = target; setShown(target); return undefined; }
    const from = current.current;
    const t0 = performance.now();
    let raf;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, now - t0) / 250);
      current.current = from + (target - from) * (1 - (1 - k) ** 3);
      setShown(current.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const ALSO = {
  be: 'מתכנת מתכנתת תוכנה שרת', fe: 'מתכנת מתכנתת תוכנה ווב', do: 'דבאופס ענן', qa: 'בדיקות', da: 'דאטה', pm: 'פרודקט', pd: 'ux ui', ns: 'סיעוד', gp: 'דוקטור', ms: 'דוקטור', re: 'דוקטור סטאז', tc: 'הוראה חינוך',
  cs: 'מוקד טלפוני', ss: 'קופאי קופאית חנות מכירות', cl: 'מנקה', ck: 'שף מסעדה', hr: 'גיוס hr', td: 'משאיות', bd: 'אוטובוסים', el: 'חשמל', ep: 'חשמל', ta: 'סייעת גן', oc: 'אדמיניסטרציה', bk: 'הנהלת חשבונות', gr: 'גינון', am: 'מוסך', fw: 'מפעל', sa: 'איש מכירות', ps: 'טיפול',
};
/** Finds "רופאה" in "רופא/ה" and "מתכנת" among the developers. */
export function matchesRole(role, query, more = '') {
  const both = role.l.replace(/([\u05d0-\u05ea"]+)\/([\u05d0-\u05ea]+)/g, '$1 $1$2');
  const text = `${role.l} ${both} ${ALSO[role.id] ?? ''} ${more}`.toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every((w) => text.includes(w));
}

/** Digits grouped by thousands while typing; the caret stays where the person left it. */
export function MoneyInput({ value, onChange, label, max = 7, whole = false, grow = false }) {
  const ref = useRef(null);
  const caret = useRef(null);
  const [int, cents] = String(value).split('.');
  const shown = int ? Number(int).toLocaleString('he-IL') + (cents === undefined ? '' : `.${cents}`) : '';
  useLayoutEffect(() => {
    if (caret.current === null) return;
    let left = caret.current; let i = 0;
    while (i < shown.length && left > 0) { if (shown[i] !== ',') left -= 1; i += 1; }
    ref.current.setSelectionRange(i, i);
    caret.current = null;
  });
  const type = (e) => {
    let text = e.target.value;
    let pos = e.target.selectionStart ?? text.length;
    // Backspace on a comma takes the digit before it.
    if (e.nativeEvent.inputType === 'deleteContentBackward' && text.replace(/,/g, '') === shown.replace(/,/g, '') && pos > 0) { text = text.slice(0, pos - 1) + text.slice(pos); pos -= 1; }
    // And Delete the digit after it.
    if (e.nativeEvent.inputType === 'deleteContentForward' && text.replace(/,/g, '') === shown.replace(/,/g, '')) text = text.slice(0, pos) + text.slice(pos + 1);
    const clean = (s) => { const [a, ...b] = s.replace(whole ? /\D/g : /[^\d.]/g, '').split('.'); return a.slice(0, max) + (b.length ? `.${b.join('').slice(0, 2)}` : ''); };
    caret.current = clean(text.slice(0, pos)).length;
    onChange(clean(text));
    if (clean(text) === String(value)) { caret.current = null; const at = Math.min(pos - (text.length - clean(text).length > text.split(',').length - 1 ? 1 : 0), shown.length); requestAnimationFrame(() => ref.current?.setSelectionRange(at, at)); }
  };
  return createElement('input', { ref, inputMode: whole ? 'numeric' : 'decimal', autoComplete: 'off', placeholder: '0', 'aria-label': label, value: shown, onChange: type, style: grow ? { width: `${Math.max(1, shown.length) * 0.6 + 0.2}em` } : undefined });
}
