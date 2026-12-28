// One animation loop for every canvas on the page, and the crowd that lives in them.
import { draw, candy, CANDY, clamp, mix, rng, TAU, isStill } from './sprite.js';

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

const KINDS = ['chest', 'low', 'neck', 'chest', 'limb', 'low'];
export class Crowd {
  // span: [from, to] as fractions of the width; ground(x, w, h, z) gives the y they stand on
  constructor(n, { seed = 1, r = 15, span = [0, 1], depth = [0, 1], ground, avoid = null }) {
    this.r = r; this.span = span; this.ground = ground; this.avoid = avoid; this.energy = 0; this.mood = null; this.candies = []; this.t = 0; const q = this.q = rng(seed);
    this.all = Array.from({ length: n }, (_, i) => ({ i, u: mix(span[0], span[1], (i + .2 + q() * .6) / n), z: mix(depth[0], depth[1], q()), hop: 0, v: 0, sq: 1, sv: 0, go: null, wait: 1 + q() * 6, step: q(), dir: 1, seed: i * 7 + seed, kind: KINDS[i % KINDS.length], k: .8 + q() * .45, late: 0, hold: null })).sort((a, b) => a.z - b.z);
    if (avoid) { const [a, b] = avoid; this.all.forEach((c, i) => { if (c.u > a && c.u < b) c.u = i % 2 ? a - q() * .1 : b + q() * .1; }); }
  }
  wave(w = 1) { this.all.forEach(c => { c.late = .02 + (c.u - this.span[0]) * w; }); }
  jump(p = 1) { this.all.forEach(c => { c.late = Math.random() * .25; c.big = p; }); }
  rain(n, w) { for (let i = 0; i < n; i++) this.candies.push({ x: Math.random() * w, y: -30 - Math.random() * 700, v: 60 + Math.random() * 60, r: 8 + Math.random() * 6, c: CANDY[i % CANDY.length], a: Math.random() * 6, down: 0, z: Math.random() }); }
  update(dt, w, h) {
    const still = isStill(); /* narrow screens get a thinner crowd, still spread right across */ this.step = Math.max(1, Math.round(this.all.length * this.r * 3.3 / w)); this.t += dt; const e = this.energy;
    for (const c of this.all) {
      if (c.late > 0) { c.late -= dt; if (c.late <= 0 && c.hop <= 0) { c.v = still ? 0 : 7.5 * (c.big || 1); c.big = 0; } }
      if (c.hop <= 0 && c.v <= 0) { c.wait -= dt * (1 + e * 5); if (c.wait <= 0 && !still) { if (e > .12 && this.q() < .35 + e) { c.v = 3 + this.q() * 4.5 * e; c.wait = .4 + this.q() * 1.4; } else { c.go = clamp(c.u + (this.q() - .5) * .16, ...this.span); if (this.avoid && c.go > this.avoid[0] && c.go < this.avoid[1]) c.go = null; c.wait = 2 + this.q() * 6; } } }
      if (c.v || c.hop > 0) { c.v -= 24 * dt; c.hop += c.v * dt; if (c.hop <= 0) { c.hop = 0; c.sv = -Math.min(5, Math.abs(c.v)) * .9; c.v = 0; } }
      c.sv += ((1 - c.sq) * 260 - c.sv * 14) * dt; c.sq = clamp(c.sq + c.sv * dt * (still ? 0 : 1), .6, 1.4);
      if (!c.hold && !(c.i % this.step)) for (const s of this.candies) if (s.down && !s.by && Math.abs(s.x - c.u * w) < w * .14) { s.by = c; c.hold = s; c.go = s.x / w; break; }
      if (c.go != null) { const d = c.go - c.u, sp = (c.hold && !c.got ? .16 : .035) * dt * 700 / Math.max(500, w) * 1.4; c.dir = Math.sign(d); if (Math.abs(d) < sp) { c.u = c.go; c.go = null; if (c.hold && !c.got) { c.got = c.hold; this.candies.splice(this.candies.indexOf(c.hold), 1); c.v = 5; } } else { c.u += Math.sign(d) * sp; c.step = (c.step + dt * 3.4) % 1; } }
    }
    for (const s of this.candies) if (!s.down) { s.v += 520 * dt; s.y += s.v * dt; s.a += dt * 4; const g = this.ground(s.x, w, h, s.z); if (s.y > g) { s.y = g; if (s.v > 130) s.v *= -.38; else { s.down = 1; s.v = 0; } } }
  }
  draw(x, w, h, s, look) {
    for (const k of this.candies) if (k.y > -20) candy(x, k.x, k.y - k.r, k.r, k.c, k.a);
    const few = this.step || 1;
    for (const c of this.all) {
      if (c.i % few) continue;
      const r = this.r * c.k * mix(.78, 1.2, c.z), px = c.u * w, gy = this.ground(px, w, h, c.z), y = gy - r * 1.36 - c.hop * r * 1.15;
      x.fillStyle = 'rgba(14,30,26,.3)'; x.beginPath(); x.ellipse(px + r * .2, gy, r * mix(1.15, .5, clamp(c.hop / 2)), r * .2, 0, 0, TAU); x.fill();
      const air = c.hop > .15, e = this.energy, mood = this.mood || (air || (e > .55 && (c.seed + (this.t * .7 | 0)) % 3) ? 'happy' : c.got ? 'wow' : 'calm');
      draw(x, px, y, r, { kind: c.kind, seed: c.seed, t: this.t + c.seed * .37, mood, look: look ? look(px, y) : [0, 0], sq: c.sq * (this.mood === 'droop' ? .82 : 1), arms: c.got ? 'carry' : air || e > .5 ? 'up' : e > .18 && c.seed % 3 === 0 ? 'wave' : 'down', legs: c.go != null ? c.step : 0, step: c.go != null ? 1 : 0, dir: c.go != null ? c.dir : undefined, legLen: air ? .5 : .72 });
      if (c.got) candy(x, px, y - r * 1.75, r * .55, c.got.c, this.t);
    }
  }
}
