import { useEffect, useMemo, useRef, useState } from 'react';
import { minWage } from '../shared/minwage.js';
import { compact, money, useWidth } from './lib.js';
import { pile, useBalls } from './swarm.js';

const range = (bins, i) => {
  const { from, to } = bins[i];
  if (bins.length === 1) return `סביב ${money((from + to) / 2)}`;
  if (i === 0) return `עד ${money(to)}`;
  if (i === bins.length - 1) return `${money(from)} ומעלה`;
  return `${money(from)} עד ${money(to)}`;
};

/** A hundred balls on a salary axis, each one percent of the reports, lying somewhere within its salary range. */
export default function Chart({ hist: h, q1, q3, stat, you }) {
  const [ref, width] = useWidth();
  const box = useRef(null);
  const [sel, setSel] = useState(null);
  useEffect(() => setSel(null), [h]);

  const narrow = width < 640;
  const maxH = narrow ? 230 : 310;
  const span = h.at(-1).to - h[0].from;
  const lo = h[0].from - Math.max(1000, span * 0.05);
  const hi = h.at(-1).to + Math.max(1000, span * 0.05);
  const px = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * width;

  const { homes, bins, r } = useMemo(() => {
    if (!width) return { homes: [], bins: [], r: 10 };
    const list = h.flatMap((b, i) => Array.from({ length: b.share }, (_, k) => ({ i, x: px(b.from + (b.to - b.from) * (0.06 + 0.88 * (((k + 0.5) * 0.618) % 1))) })));
    const mixed = list.map((b, n) => [(n * 7919) % 1009, b]).sort((a, b) => a[0] - b[0]).map((b) => b[1]);
    // The largest balls that still fit under the ceiling.
    const lay = (size) => pile(mixed.map((b) => b.x), size, size * 0.5);
    const fits = (size) => Math.max(...lay(size).map((p) => p.y)) + size <= maxH;
    let size = narrow ? 13 : 22;
    if (!fits(size)) { let small = 3; for (let i = 0; i < 6; i += 1) { const mid = (small + size) / 2; if (fits(mid)) small = mid; else size = mid; } size = small; }
    const laid = lay(size);
    return { homes: laid.map((p) => ({ x: p.x, y: maxH - p.y })), bins: mixed.map((b) => b.i), r: size };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, width]);
  useBalls(box, homes, true);

  const top = (x, reach) => Math.min(maxH, ...homes.filter((p) => Math.abs(p.x - x) < reach).map((p) => p.y - r));
  const middle = (i) => { const v = (h[i].from + h[i].to) / 2; return v >= q1 && v <= q3; };
  const least = minWage().monthly;
  const showLeast = least > lo && least < hi;
  const tick = [1000, 2000, 5000, 10000, 20000, 50000].find((t) => (hi - lo) / t <= (narrow ? 4 : 7)) ?? 100000;
  const ticks = [];
  for (let t = Math.ceil(lo / tick) * tick; t <= hi; t += tick) if (px(t) > 20 && px(t) < width - 20 && !(showLeast && Math.abs(px(t) - px(least)) < 74)) ticks.push(t);
  const move = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; // the axis runs left to right whatever the page direction
    if (!by) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(h.length - 1, Number(e.target.dataset.bin ?? 0) + by));
    setSel(next);
    e.currentTarget.querySelector(`[data-bin="${next}"]`)?.focus();
  };
  const Y = 19;
  const crowded = you && Math.abs(px(you) - px(stat.value)) < 80; // two labels would not fit
  return (
    <>
      <div className="chart" dir="ltr" ref={ref} style={{ height: maxH + 74 }}>
        <div className="heap" ref={box} style={{ top: 40, height: maxH, '--r': `${r}px` }}>
          {homes.map((_, n) => <span key={n} className={`ball ${bins[n] === sel ? 'sel' : middle(bins[n]) ? '' : 'dim'}`} style={{ '--blink': `${(n * 1.7) % 6}s` }} />)}
        </div>
        {width > 0 && <div className="mark" style={{ left: px(stat.value), top: crowded ? 40 + top(px(stat.value), r) : 0, bottom: 34 }}>{!crowded && <span dir="rtl">{stat.label}</span>}</div>}
        {you && width > 0 && <span className="hero down mine" style={{ left: Math.max(Y, Math.min(width - Y, px(you))), top: 40 + top(px(you), Y + r - 2) - Y + 1, '--r': `${Y}px` }}><em dir="rtl">אני</em></span>}
        <div className="bins" style={{ top: 40, height: maxH }} role="group" aria-label="דיווחים לפי טווח שכר. חיצים לצדדים עוברים בין הטווחים." onKeyDown={move}>
          {h.map((b, i) => (
            <button key={i} type="button" className="bin" data-bin={i} aria-pressed={i === sel} tabIndex={i === (sel ?? 0) ? 0 : -1} aria-label={`${range(h, i)}: ${b.share}% מהמדווחים`} onClick={() => setSel(sel === i ? null : i)}
              style={{ left: px(b.from), width: px(b.to) - px(b.from) }} />
          ))}
        </div>
        <div className="floor" style={{ position: 'absolute', insetInline: 0, top: maxH + 40 }}>
          {ticks.map((t) => <span key={t} style={{ left: px(t) }}>{compact(t)}</span>)}
          {showLeast && <span dir="rtl" className="least-tick" style={{ left: Math.max(44, px(least)) }}>שכר מינימום</span>}
        </div>
      </div>
      <p className="note under-chart" role="status">{h[sel] ? <><b className="range">{range(h, sel)}</b> {h[sel].share}% מהמדווחים.</> : <>כל כדור הוא אחוז אחד מהמדווחים, במקום מקורב בתוך טווח השכר שלו. הכתומים הם בערך החצי שבאמצע.</>}</p>
    </>
  );
}
