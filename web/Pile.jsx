import { useEffect, useMemo, useRef } from 'react';
import { label, money, useWidth } from './lib.js';
import { OFFICIAL } from './official.js';
import { pile, useBalls } from './swarm.js';

export const MIN = 5000;
export const MAX = 36000;
// One ball for each occupation in one source and year, so they may stand side by side.
export const JOBS = Object.keys(OFFICIAL).filter((id) => OFFICIAL[id].src === 'cbs' && id !== 'fe')
  .map((id) => ({ id, name: id === 'be' ? 'מתכנת/ת' : label('role', id), value: OFFICIAL[id].med }))
  .sort((a, b) => a.value - b.value);
export const job = (id) => JOBS.find((j) => j.id === id);
const clamp = (v) => Math.max(MIN, Math.min(MAX, v));

/**
 * The heap of balls on its salary axis.
 * onPick: point at a ball. slider: hold the extra ball and move it.
 * hero: that extra ball. answer: the job it belongs to, once known. guess: where it was let go.
 */
export default function Pile({ classOf, onPick, slider, hero, answer, guess, jump }) {
  const [ref, width] = useWidth();
  const box = useRef(null);
  const press = useRef(null);
  const narrow = width < 640;
  const low = window.innerHeight < 500;
  const tall = low ? 210 : narrow ? 246 : 400;
  const r = Math.max(low ? 8 : 10, Math.min(low ? 13 : 19, width / 32));
  const pad = r + 6;
  const at = (v) => pad + ((clamp(v) - MIN) / (MAX - MIN)) * (width - pad * 2);
  const homes = useMemo(() => (width ? pile(JOBS.map((j) => at(j.value)), r, r).map((p) => ({ x: Math.max(r, Math.min(width - r, p.x)), y: tall - p.y })) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, tall]);
  const hop = useRef(null);
  hop.current = useBalls(box, homes);
  useEffect(() => { if (jump) hop.current(); }, [jump]);
  const landed = hero && !hero.held && !answer && hero.value;
  useEffect(() => {
    if (!landed) return undefined;
    const t = setTimeout(() => hop.current(at(landed)), 600); // the neighbours feel it land
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  // Pointing: a mouse acts at once; a finger only when it moves sideways or taps, so scrolling past changes nothing.
  const point = (e) => {
    const b = box.current.getBoundingClientRect();
    const x = e.clientX - b.left; const y = e.clientY - b.top;
    if (slider) {
      const v = MIN + ((x - pad) / (width - pad * 2)) * (MAX - MIN);
      slider.onChange(Math.round(clamp(v) / slider.step) * slider.step);
    } else if (onPick) {
      let best = null; let near = r + 26;
      homes.forEach((h, i) => { const d = Math.hypot(h.x - x, h.y - y); if (d < near) { near = d; best = JOBS[i].id; } });
      if (best) onPick(best);
    }
  };
  const live = slider || onPick;
  const handlers = live && {
    onPointerDown: (e) => { press.current = { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' }; if (press.current.on) { e.currentTarget.setPointerCapture(e.pointerId); point(e); } },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p) { if (onPick && e.pointerType === 'mouse') point(e); return; }
      const dx = Math.abs(e.clientX - p.x);
      if (!p.on && dx > 8 && dx > Math.abs(e.clientY - p.y)) { p.on = true; e.currentTarget.setPointerCapture(e.pointerId); }
      if (p.on) point(e);
    },
    onPointerUp: (e) => { const p = press.current; press.current = null; if (p && !p.on && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) point(e); },
    onPointerCancel: () => { press.current = null; },
  };
  const arrows = (e) => {
    const from = JOBS.findIndex((j) => j.id === e.target.dataset.id);
    const to = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: JOBS.length - 1 }[e.key];
    if (to === undefined || from < 0) return;
    e.preventDefault();
    const next = JOBS[Math.max(0, Math.min(JOBS.length - 1, to))].id;
    onPick(next);
    box.current.querySelector(`[data-id="${next}"]`).focus();
  };

  const R = r * 1.3;
  const top = (v) => Math.min(tall, ...homes.filter((h) => Math.abs(h.x - at(v)) < R + r - 2).map((h) => h.y - r));
  const home = answer && homes[JOBS.findIndex((j) => j.id === answer)];
  const heroAt = !hero ? null : home ? { left: home.x, top: home.y } : { left: at(hero.value), top: hero.held ? R + (narrow ? 26 : 74) : top(hero.value) - R + 1 };
  return (
    <div className="pile-wrap" dir="ltr" ref={ref}>
      <div className={`pile ${slider ? 'aiming' : ''} ${live ? 'live' : ''}`} ref={box} style={{ height: tall, '--r': `${r}px` }} {...handlers}
        role={onPick ? 'group' : undefined} aria-label={onPick ? 'מקצועות לפי חציון שכר. חיצים עוברים ביניהם.' : undefined} onKeyDown={onPick && arrows}>
        {JOBS.map((j) => {
          const c = classOf(j);
          // Always the same element, so the balls live on when the mode changes.
          const name = onPick ? { tabIndex: c === 'sel' ? 0 : -1, 'aria-pressed': c === 'sel', 'aria-label': `${j.name}, ${money(j.value)}` } : { tabIndex: -1, 'aria-hidden': true };
          return <button type="button" key={j.id} data-id={j.id} className={`ball ${c}`} {...name} onClick={(e) => { if (onPick && !e.detail) onPick(j.id); }} onFocus={() => onPick?.(j.id)} />;
        })}
        {guess && hero && <><i className="missed" style={{ left: Math.min(at(guess), at(hero.value)), width: Math.abs(at(guess) - at(hero.value)) }} /><i className="ring" style={{ left: at(guess) }} /></>}
        {hero && width > 0 && <span className={`hero ${hero.held ? 'held' : 'down'} ${hero.mood ?? ''}`} style={{ ...heroAt, '--r': `${R}px` }} />}
        {slider && <input type="range" min={MIN} max={MAX} step={slider.step} value={clamp(slider.value)} aria-label={slider.label} aria-valuetext={money(slider.value)} onChange={(e) => slider.onChange(Number(e.target.value))} />}
      </div>
      <div className="floor" aria-hidden="true">{[5, 10, 15, 20, 25, 30, 35].map((k) => <span key={k} style={{ left: at(k * 1000) }}>₪{k}K</span>)}</div>
    </div>
  );
}
