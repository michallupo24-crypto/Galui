import { useEffect, useState } from 'react';
import { minWage } from '../shared/minwage.js';
import { compact, money, useWidth } from './lib.js';

const MAX_DOTS = 320;
const range = ({ start, width, counts }, i) => {
  const from = start + i * width;
  if (counts.length === 1) return `סביב ${money(from + width / 2)}`;
  if (i === 0) return `עד ${money(from + width)}`;
  if (i === counts.length - 1) return `${money(from)} ומעלה`;
  return `${money(from)} עד ${money(from + width)}`;
};

const reports = (n) => (n === 0 ? 'אין דיווחים' : n === 1 ? 'דיווח אחד' : `${n} דיווחים`);

// What visitors see blurred: a made-up shape. The real one never reaches their browser.
const PLACEHOLDER = { start: 0, width: 1000, counts: [2, 1, 3, 4, 6, 7, 9, 8, 10, 7, 6, 7, 4, 3, 4, 2, 1, 2, 0, 1] };

/** marks: [{ value, label, you }]. Dots stand for reports, grouped into salary ranges. */
export default function Chart({ hist, q1, q3, marks = [], locked = false }) {
  const [ref, width] = useWidth();
  const [settled, setSettled] = useState(false);
  const [sel, setSel] = useState(null);
  useEffect(() => { const t = setTimeout(() => setSettled(true), 60); return () => clearTimeout(t); }, []);
  useEffect(() => setSel(null), [hist]);

  const h = locked ? PLACEHOLDER : hist;
  const total = h.counts.reduce((a, b) => a + b, 0);
  const perDot = Math.ceil(total / MAX_DOTS);
  const narrow = width < 640;
  const lo = h.start - h.width;
  const hi = h.start + (h.counts.length + 1) * h.width;
  const pct = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 100;

  const stacks = h.counts.map((c) => Math.ceil(c / perDot));
  const tallest = Math.max(...stacks);
  const column = (width || 1000) / (h.counts.length + 2);
  const step = Math.min(19, column * 0.85, (narrow ? 200 : 260) / tallest);
  const size = Math.max(3, step - Math.min(3, step * 0.2));
  const chartH = Math.max(narrow ? 140 : 180, Math.ceil(tallest * step) + 28);

  const dots = stacks.flatMap((n, i) => {
    const value = h.start + (i + 0.5) * h.width;
    const kind = locked ? (i > 4 && i < 12 ? 'mid' : '') : i === sel ? 'sel' : value >= q1 && value <= q3 ? 'mid' : '';
    return Array.from({ length: n }, (_, k) => ({
      i, kind, x: pct(value), y: chartH / 2 + Math.ceil(k / 2) * (k % 2 ? -1 : 1) * step,
    }));
  });

  // Labels that would collide move up a row.
  const gap = narrow ? 52 : 17;
  const placed = [];
  for (const m of locked ? [] : marks) {
    const x = pct(m.value);
    const lx = Math.max(narrow ? 27 : 8, Math.min(narrow ? 73 : 92, x));
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.lx - lx) < gap)) row += 1;
    placed.push({ ...m, x, lx, row });
  }
  const topH = Math.max(1, ...placed.map((p) => p.row + 1)) * 38 + 6;
  const top = (p) => topH - 6 - (p.row + 1) * 38;

  const least = minWage().monthly;
  const showLeast = least > lo && least < hi;
  const tick = [1000, 2000, 5000, 10000, 20000, 50000].find((t) => (hi - lo) / t <= (narrow ? 4 : 7)) ?? 100000;
  const ticks = [];
  if (!locked) for (let t = Math.ceil(lo / tick) * tick; t <= hi; t += tick) if (pct(t) > 4 && pct(t) < 96 && !(showLeast && Math.abs(pct(t) - pct(least)) < (narrow ? 20 : 9))) ticks.push(t);

  // The chart runs left to right whatever the page direction.
  const move = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by || locked) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(h.counts.length - 1, Number(e.target.dataset.bin ?? 0) + by));
    setSel(next);
    e.currentTarget.querySelector(`[data-bin="${next}"]`)?.focus();
  };
  const you = placed.find((p) => p.you);
  return (
    <>
      <div className={`chart ${locked ? 'blurred' : ''}`} dir="ltr" ref={ref} style={{ height: topH + chartH + 30 }} aria-hidden={locked || undefined}>
        <div className="axis" style={{ top: topH + chartH }} />
        {placed.map((p) => <div key={p.label} className={`mark-line ${p.you ? 'you' : ''}`} style={{ left: `${p.x}%`, top: top(p) + 31, height: topH - top(p) - 31 + chartH }} />)}
        <div className="dots" style={{ top: topH, height: chartH }} role={locked ? undefined : 'group'} aria-label={locked ? undefined : 'דיווחים לפי טווח שכר. חיצים לצדדים עוברים בין הטווחים.'} onKeyDown={move}>
          {!locked && h.counts.map((c, i) => (
            <button key={`b${i}`} type="button" className="bin" data-bin={i} aria-pressed={i === sel} tabIndex={i === (sel ?? 0) ? 0 : -1} aria-label={`${range(h, i)}: ${reports(c)}`} title={`${range(h, i)} · ${reports(c)}`}
              onClick={() => setSel(sel === i ? null : i)} style={{ left: `${pct(h.start + i * h.width)}%`, width: `${(h.width / (hi - lo)) * 100}%` }} />
          ))}
          {dots.map((d, n) => (
            <span key={n} className={`dot ${d.kind}`}
              style={{ left: `${settled ? d.x : 50}%`, top: settled ? d.y : chartH / 2, '--s': `${size}px`, opacity: settled ? 1 : 0, transitionDelay: `${settled ? 0 : Math.round((n * 180) / dots.length)}ms` }} />
          ))}
          {you && <span className="you-dot" style={{ left: `${you.x}%`, top: chartH / 2 }} />}
        </div>
        {placed.map((p) => (
          <div key={p.label} className={`mark ${p.you ? 'you' : ''}`} style={{ left: `${p.lx}%`, top: top(p) }}><span dir="rtl">{p.label} <b dir="ltr">{p.text}</b></span><i /></div>
        ))}
        {!locked && showLeast && <><div className="least-line" style={{ left: `${pct(least)}%`, top: topH, height: chartH }} /><span className="tick" dir="rtl" style={{ left: `${Math.max(narrow ? 12 : 4, pct(least))}%`, top: topH + chartH + 8 }}>שכר מינימום</span></>}
        {ticks.map((t) => <span key={t} className="tick" style={{ left: `${pct(t)}%`, top: topH + chartH + 8 }}>{compact(t)}</span>)}
      </div>
      {locked ? <span className="small muted">ההמחשה מטושטשת ואינה הנתונים האמיתיים. הם נפתחים אחרי שמוסיפים שכר.</span> : (
        <span className="small muted">{perDot > 1 ? `כל נקודה היא כ-${perDot} דיווחים` : 'כל נקודה היא דיווח'}, מקובצים לטווחי שכר. הכהות הן בערך חצי המדווחים שבאמצע.</span>
      )}
      {!locked && sel != null && h.counts[sel] != null && (
        <div className="picked" role="status"><span className="tag big">{range(h, sel)}</span><span className="grow">{reports(h.counts[sel])} בטווח הזה</span>
          <button type="button" className="round dark" aria-label="סגירה" onClick={() => setSel(null)}>✕</button></div>
      )}
    </>
  );
}
