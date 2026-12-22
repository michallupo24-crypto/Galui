import { useEffect, useRef, useState } from 'react';
import { OPTIONS, WORDS } from '../shared/catalog.js';

export const DIM_LABEL = { role: 'תפקיד', sen: 'ותק', edu: 'השכלה', reg: 'אזור' };
export const ALL_LABEL = { sen: 'כל ותק', edu: 'כל השכלה', reg: 'כל הארץ' };

const option = (dim, id) => OPTIONS[dim].find((o) => o.id === id);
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
  const valid = (d) => (OPTIONS[d].some((o) => o.id === q.get(d)) ? q.get(d) : '');
  return valid('role') ? { role: valid('role'), sen: valid('sen'), edu: valid('edu'), reg: valid('reg') } : null;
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

export function useInterval(fn, ms, active) {
  const saved = useRef(fn);
  useEffect(() => { saved.current = fn; });
  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    const id = setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms, active]);
}
