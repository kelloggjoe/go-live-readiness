// One troupe for the whole page. Whichever screen you are looking at offers a set of
// places; the same creatures fly over and fill them, so every shape is made of them.
import { draw, mix, clamp, rng, isStill, TINT } from './sprite.js';

const PASTEL = ['cream', 'sun', 'pink', 'sky', 'mint', 'lilac', 'cream', 'coral'], KINDS = ['chest', 'low', 'neck', 'chest', 'limb'];
const smooth = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;

export class Troupe {
  constructor(n, seed = 1) {
    const q = rng(seed); this.n = n; this.t = 0; this.acts = []; this.at = null; this.next = null; this.hold = 0;
    this.all = Array.from({ length: n }, (_, i) => ({ i, x: innerWidth * (q() * 1.2 - .1), y: innerHeight * (1.08 + q() * .3), r: 13, rot: 0, id: null, home: false, p: 0, landed: -9, joy: 0, seed: i * 7 + 3, a: q(), b: q(), tint: PASTEL[i % 8], own: PASTEL[i % 8], kind: KINDS[i % 5] }));
  }
  act() { const a = new Act(this); this.acts.push(a); this.at ||= a; return a; }
  scatter() { for (const c of this.all) { c.home = false; c.id = null; c.p = 0; /* off-screen ones start from the nearest edge */ c.x = clamp(c.x, -30, innerWidth + 30); c.y = clamp(c.y, -30, innerHeight + 30); c.sx = c.x; c.sy = c.y; c.sr = c.r; c.srot = Math.atan2(Math.sin(c.rot), Math.cos(c.rot)); } }
  // Follow the screen whose stage is nearest the middle of the window.
  follow(dt) {
    let best = null, d = 1e9; for (const a of this.acts) if (a.s?.seen && a.s.box) { const q = Math.abs(a.s.box.top + a.focus - innerHeight * .5) + (a === this.at ? -50 : 0); if (q < d) { d = q; best = a; } }
    if (!best || best === this.at) { this.next = null; return; } if (best !== this.next) { this.next = best; this.hold = 0; } this.hold += dt;
    if (this.hold > .1) { this.at = best; best.key = null; best.fresh = true; best.since = 0; this.scatter(); }
  }
  assign(a) {
    const ids = [...a.slots.keys()], main = ids.filter(i => i < 1000), rest = ids.filter(i => i >= 1000), use = [...main, ...rest].slice(0, this.n), by = id => a.slots.get(id).x;
    use.sort((p, q) => by(p) - by(q)); const cs = [...this.all].sort((p, q) => p.x - q.x || p.i - q.i); a.by.clear();
    use.forEach((id, i) => { const c = cs[i], s = a.slots.get(id), d = Math.hypot(s.x - c.x, s.y - c.y); c.id = id; c.p = 0; c.sx = c.x; c.sy = c.y; c.dur = clamp(.62 + d / 1500 + c.a * .25, .6, 1.5); c.wait = c.b * .38; c.lift = 30 + d * (.1 + c.a * .16); c.bend = (c.b - .5) * d * .28; a.by.set(id, c); if (isStill()) { c.home = true; c.tint = s.o.tint || (id < 1000 ? c.tint : c.own); } });
  }
  // Everyone who is between places is drawn here, above the page.
  fly(x, dt, ox = 0, oy = 0) {
    this.t += dt; const a = this.at; if (!a) return; if (a.frames >= 2 && !a.set) { a.set = true; this.assign(a); }
    for (const c of this.all) {
      if (c.joy > 0) c.joy -= dt; if (c.home) continue; const s = c.id != null && a.slots.get(c.id); if (!s) { this.one(x, c, c.x - ox, c.y - oy, c.r, 0, 0); continue; }
      if (c.wait > 0) c.wait -= dt; else c.p = Math.min(1, c.p + dt / c.dur);
      const e = smooth(c.p), up = Math.sin(c.p * Math.PI), squat = c.wait > 0 ? .86 : 1 + up * .1, X = mix(c.sx, s.x, e) + up * c.bend, Y = mix(c.sy, s.y, e) - up * c.lift;
      const lean = clamp((X - c.x) * .035, -.6, .6); c.x = X; c.y = Y; c.r = mix(c.sr, s.r, e); c.rot = mix(c.srot, s.o.rot || 0, e) + lean * up;
      if (c.p > .5) { c.tint = s.o.tint || (c.id < 1000 ? c.tint : c.own); } this.one(x, c, X - ox, Y - oy, c.r, c.rot, up, squat); if (c.p >= 1) { c.home = true; c.landed = this.t; }
    }
  }
  one(x, c, px, py, r, rot, up, sq = 1) { draw(x, px, py, r, { kind: c.kind, tint: c.tint, seed: c.seed, t: this.t, rot, sq, mood: up > .15 ? 'happy' : 'wow', arms: 'up', legs: (this.t * 2.6 + c.a) % 1, step: 1, legLen: .3 }); }
  poke(px, py, reach = 90) { let n = 0; for (const c of this.all) if (c.home) { const d = Math.hypot(c.x - px, c.y - py); if (d < reach) { c.joy = .55 + d / reach * .3; n++; } } return n; }
}

// One screen's worth of places. Main places number from 0, onlookers from 1000.
class Act {
  constructor(tr) { this.tr = tr; this.slots = new Map(); this.by = new Map(); this.key = null; this.main = -1; this.frames = 0; this.pres = 0; this.since = 0; this.focus = 0; this.waved = -9; this.fresh = false; }
  get live() { return this.tr.at === this; }
  // key: what is being formed. A new key sends everyone up to form the new thing.
  begin(s, key, focus, dt) {
    this.s = s; this.focus = focus; this.since += dt; if (this.live && key !== this.key) { this.key = key; this.tr.scatter(); this.main = -1; this.frames = 0; this.set = false; this.by.clear(); }
    let n = 0; if (this.live) for (const [id, c] of this.by) if (id < 1000 && c.home) n++; const want = this.live && this.main > 0 ? clamp((n / this.main - .3) / .6) : 0;
    this.pres = isStill() ? want : this.pres + clamp(want - this.pres, -dt * 5, dt * 4); this.count = 0; if (this.live) this.slots.clear();
  }
  put(x, px, py, r, o) { this.place(this.count++, x, px, py, r, o); }
  place(id, x, px, py, r, o) {
    if (!this.live) return; const b = this.s.box, tr = this.tr; this.slots.set(id, { x: px + b.left, y: py + b.top, r, o }); const c = this.by.get(id); if (!c?.home) return;
    const age = tr.t - c.landed, bounce = isStill() || age > 1 ? 0 : -Math.exp(-age * 6) * Math.cos(age * 24) * .24, joy = c.joy > 0 && c.joy < .55 ? Math.sin(c.joy / .55 * Math.PI) : 0;
    c.x = px + b.left; c.y = py + b.top; c.r = r; c.rot = o.rot || 0; if (o.tint) c.tint = o.tint; x.save(); x.globalAlpha = 1;
    draw(x, px, py - (isStill() ? 0 : joy * r * .7), r, { ...o, tint: o.tint || (id < 1000 ? undefined : c.tint), kind: o.kind || c.kind, seed: o.seed ?? c.seed, t: o.t ?? tr.t, sq: (o.sq || 1) * (1 + bounce), mood: joy ? 'happy' : age < .7 && id < 1000 && !o.firm ? 'happy' : o.mood }); x.restore();
  }
  end() { if (!this.live) return; this.main = this.count; this.frames++; }
  wave() { this.waved = this.tr.t; }
  // Everyone the shape did not need. spots(k, n) returns { x, y, r, front } with y at the feet.
  onlookers(x, w, front, spots, { energy = .1, mood = null, look = null } = {}) {
    if (!this.live || this.main < 0) return; const n = this.tr.n - this.main, t = this.tr.t;
    for (let k = 0; k < n; k++) {
      const q = spots(k, n); if (!q || !!q.front !== front) continue; const ph = k * 2.4, since = t - this.waved - q.x / w * .7, wave = since > 0 && since < .5 ? Math.sin(since / .5 * Math.PI) * .9 : 0;
      const beat = energy > .3 ? Math.max(0, Math.sin(t * (6 + k % 3 * .5) + ph)) * (energy - .2) * .75 : Math.max(0, Math.sin(t * .9 + ph) - .94) * 9 * (mood ? 0 : 1), hop = isStill() ? 0 : Math.max(wave, beat), y = q.y - q.r * 1.22 - hop * q.r;
      x.fillStyle = 'rgba(20,34,30,.24)'; if (!q.up && this.by.get(1000 + k)?.home) { x.beginPath(); x.ellipse(q.x, q.y, q.r * mix(1.05, .7, hop), q.r * .2, 0, 0, 7); x.fill(); }
      this.place(1000 + k, x, q.x, y, q.r, { mood: mood || (hop > .25 || energy > .6 && k % 3 ? 'happy' : 'calm'), look: look ? look(q.x, y) : [0, 0], arms: hop > .2 || energy > .7 ? 'up' : k % 6 === 0 && !mood ? 'wave' : 'down', legs: 0, sq: mood === 'droop' ? .84 : 1 + (isStill() ? 0 : Math.sin(t * 2.2 + ph) * .025) });
    }
  }
  // A shape drawn as lines of creatures, over a faint painted fill.
  emblem(x, g, cx, cy, size, o = {}) {
    const k = size / 100, still = isStill(), t = this.tr.t; x.save(); x.translate(cx - g.w / 2 * k, cy - g.h / 2 * k); x.scale(k, k); x.globalAlpha = this.pres * (o.fill ?? .8); for (const [p, col] of g.fills) { x.fillStyle = col; x.fill(p); } x.restore();
    g.pts.forEach((p, i) => { const wob = still ? 0 : Math.sin(t * 2.4 + i * .55); this.put(x, cx + (p.x - g.w / 2) * k, cy + (p.y - g.h / 2) * k + wob * g.r * k * .12, g.r * k, { tint: p.tint, kind: KINDS[i % 5], seed: i * 5 + 1, rot: wob * .07, mood: o.mood || ((i + (t * .6 | 0)) % 4 ? 'calm' : 'happy'), look: o.look ? o.look(cx, cy) : [0, 0] }); });
  }
}

/* ---- where onlookers stand ---- */
const memo = {}, scatterOf = n => { if (memo[n]) return memo[n]; const q = rng(n + 6); return memo[n] = Array.from({ length: n }, (_, k) => ({ u: (k + .15 + q() * .7) / n, z: ((k * .618034) % 1 * .8 + q() * .2) })).sort((a, b) => a.z - b.z); };
export const meadow = (w, ground, r, [a, b], cut = .45) => (k, n) => { const q = scatterOf(n)[k], gap = b - a, u = .02 + q.u * (.96 - gap), v = u > a ? u + gap : u; return { x: v * w, y: ground(q.z), r: r * mix(.8, 1.2, q.z), front: q.z >= cut }; };
// Two cheer pyramids, left and right; whoever is left over lines up in front.
export const pyramids = (w, y, r, l, rt, rows = 5) => (k, n) => {
  let size = rows; while (size > 1 && size * (size + 1) > n) size--; const each = size * (size + 1) / 2;
  if (k < each * 2) { const s = k < each ? 0 : 1; let i = k % each, row = 0; while (i >= size - row) { i -= size - row; row++; } return { x: (s ? rt : l) + (i - (size - row - 1) / 2) * r * 2.5, y: y - row * r * 1.85, r, up: row > 0, front: false }; }
  const i = k - each * 2, m = n - each * 2, s = i % 2 ? 1 : 0, j = i >> 1, step = Math.min(r * 2.9, w * .4 / Math.max(1, m / 2)); return { x: s ? w - r * 1.6 - j * step : r * 1.6 + j * step, y: y + r * 1.5, r: r * 1.05, front: true };
};

/* ---- shapes, as line drawings to be filled with creatures ---- */
const circle = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}Z`;
const ray = i => { const a = i / 8 * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a); return `M${50 + s * 32} ${50 + c * 32}L${50 + s * 47} ${50 + c * 47}`; };
const star = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, q = i % 2 ? r * .5 : r; return `${x + Math.sin(a) * q} ${y - Math.cos(a) * q}`; }).join('L') + 'Z';
// [path, colour, fill?]; a path with no colour is only painted
const DRAWN = {
  sun: [100, 100, [[circle(50, 50, 21), 'sun', '#ffd75e'], ...Array.from({ length: 8 }, (_, i) => [ray(i), i % 2 ? 'coral' : 'sun'])]],
  moon: [100, 100, [['M60 6A45 45 0 1 0 94 66A37 37 0 1 1 60 6Z', 'sun', '#ffe58c'], [star(80, 26, 13), 'lilac', '#e2d3ff']]],
  butterfly: [100, 100, [['M47 46C40 12 4 4 6 32C7 54 34 56 47 50Z', 'pink', '#ffb3c4'], ['M53 46C60 12 96 4 94 32C93 54 66 56 53 50Z', 'pink', '#ffb3c4'], ['M47 54C28 54 12 66 19 82C28 97 46 80 47 62Z', 'lilac', '#cdb8fa'], ['M53 54C72 54 88 66 81 82C72 97 54 80 53 62Z', 'lilac', '#cdb8fa'], ['M50 34V80', 'sun'], ['M46 28C44 18 40 12 34 9', 'sun'], ['M54 28C56 18 60 12 66 9', 'sun']]],
  tree: [100, 100, [['M40 60C42 76 38 88 30 97H70C62 88 58 76 60 60Z', 'cocoa', '#b98362'], ['M50 7C64 1 76 9 77 21C95 26 95 50 78 54C70 66 58 60 50 62C42 60 30 66 22 54C5 50 5 26 23 21C24 9 36 1 50 7Z', 'mint', '#8fce6e']]],
  chair: [100, 100, [['M22 6C22 1 38 1 38 6V44H22Z', 'coral', '#e8705c'], ['M18 50H80C86 50 86 64 80 64H18Z', 'coral', '#e8705c'], ['M24 72V97', 'cocoa'], ['M76 72V97', 'cocoa']]],
  heart: [100, 100, [['M50 93C18 66 5 50 5 32C5 15 17 8 28 8C39 8 47 15 50 26C53 15 61 8 72 8C83 8 95 15 95 32C95 50 82 66 50 93Z', 'pink', '#ff9fb2']]],
  star: [100, 100, [[star(50, 54, 50), 'sun', '#ffd75e']]],
  train: [150, 86, [['M14 12H54V38H126C139 38 142 62 130 66H14Z', 'coral', '#e0604d'], ['M23 21H45V40H23Z', null, '#ffe9a0'], ['M8 5H60', 'sky'], ['M106 32V14H121V32', 'sky', '#8cc3e6']]],
};
const seen = {};
// Picks as many creatures as fit at a readable size, spaced evenly along every line.
export function glyph(name, size, most, gap = 20) {
  const [w, h, parts] = DRAWN[name], lines = parts.filter(p => p[1]).map(([d, tint]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); return { e, tint, len: e.getTotalLength(), shut: d.endsWith('Z') }; }), total = lines.reduce((a, l) => a + l.len, 0);
  const n = Math.min(most, Math.round(total * size / 100 / gap)), key = `${name}${n}`; if (seen[key]) return seen[key];
  let step = total / n; const share = s => lines.map(l => Math.max(2, l.shut ? Math.round(l.len / s) : Math.round(l.len / s) + 1)); let c = share(step); while (c.reduce((a, b) => a + b) > most) c = share(step *= 1.02);
  const pts = lines.flatMap((l, i) => Array.from({ length: c[i] }, (_, k) => { const p = l.e.getPointAtLength(l.len * k / (l.shut ? c[i] : c[i] - 1)); return { x: p.x, y: p.y, tint: l.tint }; }));
  return seen[key] = { name, key, w, h, pts, r: step * .47, fills: parts.filter(p => p[2]).map(p => [new Path2D(p[0]), p[2]]) };
}
export { TINT };
