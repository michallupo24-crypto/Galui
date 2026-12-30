import { useEffect, useRef } from 'react';

/** Piles equal balls on a floor, each at its own x: the lowest free place wins. Returns heights of centres above the floor. */
export function pile(xs, r) {
  const placed = [];
  const d = r * 2 + 1;
  return xs.map((x) => {
    const near = placed.filter((p) => Math.abs(p.x - x) < d);
    const spots = [r, ...near.map((p) => p.y + Math.sqrt(d * d - (p.x - x) ** 2))].sort((a, b) => a - b);
    const y = spots.find((h) => near.every((p) => (p.x - x) ** 2 + (p.y - h) ** 2 >= d * d - 1e-6));
    placed.push({ x, y });
    return y;
  });
}

export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Moves the children of a box like balls: they drop in, bounce, scatter from the pointer and roll home.
 * homes: [{ x, y }] measured from the top left. Runs only while something moves.
 */
export function useBalls(box, homes) {
  const balls = useRef([]);
  const wake = useRef(() => {});
  useEffect(() => {
    const el = box.current;
    const dots = [...el.querySelectorAll('.ball')];
    const calm = still();
    const old = balls.current;
    balls.current = homes.map((h, i) => old[i] ?? { x: h.x, y: calm ? h.y : -40 - Math.random() * 260 - i * 7, vx: 0, vy: 0 });
    let raf = 0;
    let last = 0;
    let mouse = null;
    const draw = () => balls.current.forEach((b, i) => { if (dots[i]) dots[i].style.transform = `translate(${b.x}px, ${b.y}px) translate(-50%, -50%)`; });
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      let moving = false;
      balls.current.forEach((b, i) => {
        const h = homes[i];
        if (mouse) {
          const dx = b.x - mouse.x; const dy = b.y - mouse.y; const dist = Math.hypot(dx, dy) || 1;
          if (dist < mouse.reach) { const f = (1 - dist / mouse.reach) * mouse.push; b.vx += (dx / dist) * f * dt; b.vy += (dy / dist - 0.6) * f * dt; }
        }
        b.vx += (h.x - b.x) * 60 * dt;
        b.vx *= 0.9 ** (dt * 60);
        b.vy += 2600 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y > h.y) { b.y = h.y; b.vy = b.vy > 90 ? -b.vy * 0.42 : 0; }
        if (Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2 || Math.abs(h.x - b.x) > 0.4 || h.y - b.y > 0.4) moving = true;
      });
      draw();
      raf = moving || mouse ? requestAnimationFrame(step) : 0;
      if (!raf) { balls.current.forEach((b, i) => { b.x = homes[i].x; b.y = homes[i].y; }); draw(); }
    };
    const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    wake.current = start;
    if (calm) { balls.current.forEach((b, i) => { b.x = homes[i].x; b.y = homes[i].y; }); draw(); return undefined; }
    draw();
    start();

    // The eyes follow the pointer anywhere on the page; only a quick sweep over the pile kicks it.
    let prev = null;
    let idle;
    const look = (e) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left; const y = e.clientY - r.top;
      el.style.setProperty('--lx', Math.max(-1, Math.min(1, (x / r.width) * 2 - 1)).toFixed(2));
      el.style.setProperty('--ly', Math.max(-1, Math.min(1, (y - r.height / 2) / 400)).toFixed(2));
      const speed = prev ? Math.hypot(x - prev.x, y - prev.y) / Math.max(1, e.timeStamp - prev.t) : 0;
      prev = { x, y, t: e.timeStamp };
      clearTimeout(idle);
      if (e.pointerType === 'mouse' && speed > 0.9 && x > 0 && y > 0 && x < r.width && y < r.height) {
        mouse = { x, y, reach: 90, push: Math.min(9000, speed * 5200) };
        start();
        idle = setTimeout(() => { mouse = null; }, 60);
      } else mouse = null;
    };
    window.addEventListener('pointermove', look, { passive: true });
    return () => { cancelAnimationFrame(raf); clearTimeout(idle); window.removeEventListener('pointermove', look); };
  }, [box, homes]);

  /** Everyone jumps. */
  return () => {
    if (still()) return;
    balls.current.forEach((b) => { b.vy = -500 - Math.random() * 500; b.vx = (Math.random() - 0.5) * 300; });
    wake.current();
  };
}
