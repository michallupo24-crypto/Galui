import { useEffect, useMemo, useRef, useState } from 'react';
import { minWage } from '../shared/minwage.js';
import { compact, money, useWidth } from './lib.js';
import { pile, useBalls } from './swarm.js';

const MAX_BALLS = 320;
const range = ({ start, width, counts }, i) => {
  const from = start + i * width;
  if (counts.length === 1) return `סביב ${money(from + width / 2)}`;
  if (i === 0) return `עד ${money(from + width)}`;
  if (i === counts.length - 1) return `${money(from)} ומעלה`;
  return `${money(from)} עד ${money(from + width)}`;
};
const reports = (n) => (n === 0 ? 'אין דיווחים' : n === 1 ? 'דיווח אחד' : `${n} דיווחים`);

/** Reports as a heap of balls on a salary axis. Each ball lies somewhere within its salary range. */
export default function Chart({ hist: h, q1, q3, stat, you }) {
  const [ref, width] = useWidth();
  const box = useRef(null);
  const [sel, setSel] = useState(null);
  useEffect(() => setSel(null), [h]);

  const narrow = width < 640;
  const maxH = narrow ? 230 : 310;
  const total = h.counts.reduce((a, b) => a + b, 0);
  const perBall = Math.ceil(total / MAX_BALLS);
  const lo = h.start - h.width;
  const hi = h.start + (h.counts.length + 1) * h.width;
  const px = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * width;

  const { homes, bins, r } = useMemo(() => {
    const binW = width / (h.counts.length + 2);
    const list = h.counts.flatMap((c, i) => Array.from({ length: Math.ceil(c / perBall) }, (_, k) => ({ i, x: px(h.start + (i + 0.5) * h.width) + (((k * 0.618) % 1) - 0.5) * binW * 0.9 })));
    const mixed = list.map((b, n) => [(n * 7919) % 1009, b]).sort((a, b) => a[0] - b[0]).map((b) => b[1]);
    let size = narrow ? 13 : 18;
    let laid = [];
    do { size -= 0.5; laid = pile(mixed.map((b) => b.x), size); } while (size > 4 && Math.max(...laid.map((p) => p.y)) + size > maxH);
    return { homes: laid.map((p) => ({ x: p.x, y: maxH - p.y })), bins: mixed.map((b) => b.i), r: size };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, width]);
  useBalls(box, homes);

  const top = (x, reach) => Math.min(maxH, ...homes.filter((p) => Math.abs(p.x - x) < reach).map((p) => p.y - r));
  const middle = (i) => { const v = h.start + (i + 0.5) * h.width; return v >= q1 && v <= q3; };
  const least = minWage().monthly;
  const showLeast = least > lo && least < hi;
  const tick = [1000, 2000, 5000, 10000, 20000, 50000].find((t) => (hi - lo) / t <= (narrow ? 4 : 7)) ?? 100000;
  const ticks = [];
  for (let t = Math.ceil(lo / tick) * tick; t <= hi; t += tick) if (px(t) > 20 && px(t) < width - 20 && !(showLeast && Math.abs(px(t) - px(least)) < 74)) ticks.push(t);
  const move = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; // the axis runs left to right whatever the page direction
    if (!by) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(h.counts.length - 1, Number(e.target.dataset.bin ?? 0) + by));
    setSel(next);
    e.currentTarget.querySelector(`[data-bin="${next}"]`)?.focus();
  };
  const Y = 19;
  return (
    <>
      <div className="chart" dir="ltr" ref={ref} style={{ height: maxH + 74 }}>
        <div className="heap" ref={box} style={{ top: 40, height: maxH, '--r': `${r}px` }}>
          {homes.map((_, n) => <span key={n} className={`ball ${bins[n] === sel ? 'sel' : middle(bins[n]) ? '' : 'dim'}`} style={{ '--blink': `${(n * 1.7) % 6}s` }} />)}
        </div>
        {width > 0 && <div className="mark" style={{ left: px(stat.value), top: 0, height: maxH + 40 }}>{!(you && Math.abs(px(you) - px(stat.value)) < 80) && <span dir="rtl">{stat.label}</span>}</div>}
        {you && width > 0 && <span className="hero down mine" style={{ left: Math.max(Y, Math.min(width - Y, px(you))), top: 40 + top(px(you), Y + r - 2) - Y + 1, '--r': `${Y}px` }}><em dir="rtl">אני</em></span>}
        <div className="bins" style={{ top: 40, height: maxH }} role="group" aria-label="דיווחים לפי טווח שכר. חיצים לצדדים עוברים בין הטווחים." onKeyDown={move}>
          {h.counts.map((c, i) => (
            <button key={i} type="button" className="bin" data-bin={i} aria-pressed={i === sel} tabIndex={i === (sel ?? 0) ? 0 : -1} aria-label={`${range(h, i)}: ${reports(c)}`} onClick={() => setSel(sel === i ? null : i)}
              style={{ left: px(h.start + i * h.width), width: (h.width / (hi - lo)) * width }} />
          ))}
        </div>
        <div className="floor" style={{ position: 'absolute', insetInline: 0, top: maxH + 40 }}>
          {ticks.map((t) => <span key={t} style={{ left: px(t) }}>{compact(t)}</span>)}
          {showLeast && <span dir="rtl" className="least-tick" style={{ left: Math.max(44, px(least)) }}>שכר מינימום</span>}
        </div>
      </div>
      <p className="note under-chart" role="status">{sel != null && h.counts[sel] != null ? <><b className="range">{range(h, sel)}</b> {reports(h.counts[sel])}.</> : <>{perBall > 1 ? `כל כדור הוא כ-${perBall} דיווחים` : 'כל כדור הוא דיווח'}, במקום מקורב בתוך טווח השכר שלו. הכתומים הם בערך החצי שבאמצע.</>}</p>
    </>
  );
}
