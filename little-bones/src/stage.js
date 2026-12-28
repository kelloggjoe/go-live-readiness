// One animation loop for every canvas on the page.
import { clamp } from './sprite.js';

const all = []; let solo = null, last = 0;
export const pointer = { x: innerWidth / 2, y: innerHeight * .4, on: false };
addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true; }, { passive: true });

export function stage(canvas, frame) {
  const x = canvas.getContext('2d'), s = { canvas, x, w: 0, h: 0, seen: false, frame, t: Math.random() * 50, box: null };
  const size = () => { const d = Math.min(2, devicePixelRatio || 1), b = canvas.getBoundingClientRect(); if (!b.width) return; s.w = b.width; s.h = b.height; s.dpr = x.dpr = d; canvas.width = Math.round(b.width * d); canvas.height = Math.round(b.height * d); if (s.seen) paint(s, 0); };
  const ro = new ResizeObserver(size); ro.observe(canvas); const io = new IntersectionObserver(e => { s.seen = e[e.length - 1].isIntersecting; }, { rootMargin: '80px' }); io.observe(canvas); size(); all.push(s); return s;
}
function paint(s, dt) { const { x, dpr } = s; if (!s.w) return; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, s.w, s.h); s.box = s.canvas.getBoundingClientRect(); s.frame(x, s.w, s.h, s.t, dt, s); }
function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; for (const s of all) if (solo ? s === solo : s.seen) { s.t += dt; paint(s, dt); } requestAnimationFrame(loop); }
export const start = () => requestAnimationFrame(loop);
export const only = s => { solo = s; };
export const lookFrom = (s, px, py, reach = 260) => { if (!s.box) return [0, 0]; const dx = pointer.x - s.box.left - px, dy = pointer.y - s.box.top - py; return [clamp(dx / reach, -1, 1), clamp(dy / reach, -1, 1)]; };
