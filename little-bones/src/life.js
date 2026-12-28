// What everyone gets up to while someone else does the exercising.
// Each vignette is a pure function of time, so nothing drifts and nothing needs
// tidying up. Positions are in plate units (the paintings are 2400 x 1350).
// Timing is in frames at 24, because that is how these were worked out.
import { bone, contact, clamp, mix, ease, hash, key, isStill, TAU, LOOK } from './sprite.js';
const F = n => n / 24, D = Math.PI / 180;

const pics = {}; const pic = n => { const o = pics[n] ||= new Image(); if (!o.src) o.src = `art/${n}.webp`; return o; };
['log', 'rock', 'mushrooms', 'berry', 'tuft-a', 'tuft-b', 'tuft-c'].forEach(pic);
export const pokes = [];

// The drawing table: maps plate units to the screen and remembers who was drawn where.
export class Table {
  constructor(x, V, w, h, t, name) { Object.assign(this, { x, V, w, h, name, n: 0, T: t, t: isStill() ? 40 : Math.floor(t * 12) / 12, hits: [] }); }   // characters move on twos
  X(a) { return this.V.x + a * this.V.k; } Y(b) { return this.V.y + b * this.V.k; } at(u) { return (u * this.w - this.V.x) / this.V.k; }
  // One of them, standing at a, b. grass: 0..1 how deep their feet are in it
  b(a, b, r, o = {}) {
    const id = this.name + this.n++, k = this.V.k, px = this.X(a), py = this.Y(b), R = r * k; if (px < -R * 4 || px > this.w + R * 4) return; const p = pokes.find(q => q.id === id), e = p ? this.T - p.t : 9; let up = (o.up || 0) * k, q = { stand: true, t: this.t, ...o };
    if (e < .9) { up += Math.sin(clamp(e / .62) * Math.PI) * R * 2.4; q = { ...q, l: 78, r: 74, over: null, back: false, mouth: 'big', eyes: null, rot: (q.rot || 0) * clamp(1 - e * 4) + Math.sin(e * 22) * .12 * clamp(1 - e) }; }
    if (!o.air) contact(this.x, px, py, R * (o.wide || 1) * mix(1, .55, clamp(up / (R * 4 || 1))), o.dark ?? .36); bone(this.x, px, py - up, R, q); this.hits.push([px, py - up - R * 1.3, R, id]);
    if (o.grass && !this.bare) this.tuft(a + r * (hash(this.n) - .5) * .8, b + r * .22, r * o.grass, this.n);
  }
  tuft(a, b, r, s = 0) { const i = pic(['tuft-a', 'tuft-b', 'tuft-c'][s % 3]); if (!i.complete || !i.width) return; const k = this.V.k, w = r * 3.2 * k; this.x.drawImage(i, this.X(a) - w / 2, this.Y(b) - w * .452 * .9, w, w * .452); }
  pic(n, a, b, w, { rot = 0, flip = false, ax = .5, ay = 1 } = {}) { const i = pic(n); if (!i.complete || !i.width) return; const k = this.V.k, W = w * k, H = W * i.height / i.width, x = this.x; x.save(); x.translate(this.X(a), this.Y(b)); x.rotate(rot); if (flip) x.scale(-1, 1); x.drawImage(i, -W * ax, -H * ay, W, H); x.restore(); }
  above(b, f) { const x = this.x; x.save(); x.beginPath(); x.rect(-50, -50, this.w + 100, this.Y(b) + 50); x.clip(); f(); x.restore(); }
  shade(a, b, r, d = .4) { contact(this.x, this.X(a), this.Y(b), r * this.V.k, d); }
}
const step = (t, rate = 1) => { const p = t * rate * TAU, s = Math.sin(p); return { fl: s * 34, fr: -s * 34, up: Math.abs(Math.cos(p)), rot: s * .07 }; };
const walk = (c, a, b, r, t, dir, o = {}) => { const s = step(t, o.rate || 1.5); c.b(a, b, r, { yaw: dir * .75, ...o, fl: s.fl, fr: s.fr, up: s.up * r * .16 + (o.up || 0), rot: s.rot + (o.rot || 0) + dir * (o.lean ?? .06) }); };
const loop = (t, T, off = 0) => ((t + off) % T + T) % T;
const line = (c, p, col, w) => { const x = c.x; x.strokeStyle = col; x.lineWidth = Math.max(1, w * c.V.k); x.lineCap = 'round'; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(c.X(a), c.Y(b)) : x.moveTo(c.X(a), c.Y(b))); x.stroke(); };

// Four of them have found a strawberry. The fifth would like to be involved.
export function strawberry(c, path, r, T = 30, off = 0) {
  const t = loop(c.t, T, off), stop = T * (path.stop || .5), go = t < stop ? t : t < stop + F(70) ? stop : t - F(70), u = go / (T - F(70)), hold = t >= stop && t < stop + F(70), h = t - stop, dir = Math.sign(path(1)[0] - path(0)[0]);
  const at = d => path(clamp(u + d, 0, 1)), span = Math.abs(path(1)[0] - path(0)[0]), one = r * 1.55 / span;
  const tip = hold ? key(h, [0, 0], [F(16), .2], [F(30), .24], [F(44), -.12], [F(58), 0]) : Math.sin(t * 5) * .035;
  const [bx, by] = at(0), men = [-1.5, -.5, .5, 1.5];
  for (const i of [0, 3]) { const [a, b] = at(men[i] * one * dir); hold ? c.b(a, b - r * .2, r, { yaw: dir * .5, l: 80, r: 80, mouth: 'o', eyes: 'wide', seed: 100 + i, rot: tip * .6, grass: .8, reach: 1.9 }) : walk(c, a, b - r * .2, r, t + i * .13, dir, { l: 82, r: 78, reach: 1.9, mouth: 'line', seed: 100 + i, grass: .8 }); }
  c.pic('berry', bx + tip * r * 2, by - r * 2.75 - (hold ? 0 : Math.abs(Math.sin(t * 9.4)) * r * .12), r * 4.6, { rot: dir * 1.35 + tip, ax: .5, ay: .82 });
  for (const i of [1, 2]) { const [a, b] = at(men[i] * one * dir); hold ? c.b(a, b + r * .3, r, { yaw: -dir * .4, l: 84, r: 80, mouth: i === 1 ? 'wave' : 'tall', seed: 100 + i, rot: tip * .6, grass: .9, reach: 1.9 }) : walk(c, a, b + r * .3, r, t + i * .17, dir, { l: 80, r: 84, reach: 1.9, seed: 100 + i, mouth: i === 1 ? 'smirk' : 'line', grass: .9 }); }
  // the fifth runs, trips, lies there, runs again
  const l = loop(t, 7.5), fall = key(l, [3, 0], [3 + F(7), 1], [3 + F(40), 1], [3 + F(54), 0]), lag = key(l, [0, 3.4], [3, 2.3], [3 + F(54), 4.2], [7.5, 3.4]), [a, b] = at(-lag * one * dir * 1.15);
  if (hold) c.b(a, b, r * .82, { yaw: dir * .8, l: 60, r: 62, mouth: 'dee', seed: 109, up: Math.abs(Math.sin(h * 9)) * r * .8, grass: .7 }); else if (fall > .03) c.b(a + dir * fall * r, b, r * .82, { rot: dir * fall * 1.45, l: 70, r: 70, yaw: dir * .3, mouth: 'line', seed: 109, fl: Math.sin(l * 20) * 25 * (fall > .9 ? 1 : 0), grass: .8 }); else walk(c, a, b, r * .82, t, dir, { l: 74, r: 70, rate: 2.7, mouth: 'gape', seed: 109, lean: .2, grass: .7 });
}

// A tower with one floor too many.
export function topple(c, a, b, r, off = 0, n = 5, dir = 1) {
  const T = 13, t = loop(c.t, T, off), w0 = 3.4, fz = w0 + F(18), fl = fz + F(10), dn = fl + F(7), wob = t < w0 ? Math.sin(t * 3) * .05 : t < fz ? key(t, [w0, 0], [w0 + F(5), -.16], [w0 + F(11), .2], [fz, dir * .34]) : dir * .34;
  const tall = i => [a + wob * r * (i + .2) ** 1.55 * .95, b - i * r * 1.82], flat = i => [a + dir * r * (1.2 + i * 2), b + (i % 2 ? .35 : -.1) * r];
  for (let k = 0; k < n; k++) {
    const i = k, back = dn + 1.7 + i * .62, down = clamp((t - fl - i * F(1)) / F(7)), [sx, sy] = tall(i), [gx, gy] = flat(i), up = clamp((t - back - .5) / .5), s = { seed: 120 + i + off | 0 };
    if (t < fl) { const z = t >= fz; c.b(sx, b, r, { ...s, air: i > 0, up: b - sy, sq: .86, rot: wob * .5, mouth: z ? (i === n - 1 ? 'tall' : 'line') : i === n - 1 ? 'dee' : 'line', eyes: z ? 'wide' : null, l: i === n - 1 ? (z ? 84 : 30 + Math.sin(t * 7) * 40) : -20, r: i === n - 1 ? (z ? 84 : 30 - Math.sin(t * 7) * 40) : -20, noFeet: i > 0 }); }
    else if (t < back) { const e = down * down, still = down >= 1, arm = i === n - 1 && t > dn + F(24) ? key(t, [dn + F(24), 0], [dn + F(32), 80]) : 4; c.b(mix(sx, gx, down), mix(b, gy, down), r, { ...s, up: (b - sy) * (1 - e), rot: dir * (1.5 + i * .05) * Math.min(1, down * 1.2) * (i % 2 ? 1 : 1.02), sq: still ? .92 - .1 * Math.exp(-(t - dn) * 9) : .95, l: still ? arm : 70, r: still ? 6 : 70, mouth: still ? 'line' : 'o', grass: still ? .8 : 0 }); }
    else { const [hx, hy] = tall(i), rise = clamp((t - back) / .4), up2 = ease(up); c.b(mix(gx, hx, up2), mix(gy, b, up2), r, { ...s, air: i > 0 && up >= 1, up: (b - hy) * up2 + Math.sin(up * Math.PI) * r * 1.5, rot: dir * 1.5 * (1 - rise), sq: up >= 1 ? .86 : mix(.8, 1, rise), l: 50 * (1 - up), r: 50 * (1 - up), mouth: 'line', noFeet: i > 0 && up >= 1 }); }
  }
}

// The class at the back. f(delay) says how far into the movement the demonstrator was, that long ago.
export function copycats(c, a, b, r, f, gap = 2.3, seeds = 0) {
  const v = [f(F(8)), f(F(13)), f(F(11))], t = loop(c.t, 15, seeds), arms = q => mix(-25, 78, q), sees = t > 7 && t < 7 + F(12), ok = t > 7 + F(12) && t < 12;
  c.b(a, b, r, { seed: 140 + seeds, l: arms(v[0]), r: arms(v[0]), bend: v[0] * .3, mouth: v[0] > .8 ? 'dee' : 'line', grass: 1 });
  const w = ok ? v[1] : 1 - v[1]; c.b(a + gap * r, b + r * .55, r * 1.08, { seed: 143 + seeds, l: sees ? -30 : arms(w), r: sees ? -30 : arms(ok ? w : w * .3), yaw: sees ? -.95 : 0, bend: sees ? 0 : ok ? w * .3 : -w * .7, mouth: sees ? 'flat' : ok ? 'dee' : 'line', eyes: sees ? 'wide' : null, grass: 1 });
  const wob = Math.sin(c.t * 6) * .1; c.b(a + gap * 2.15 * r, b - r * .1, r * .95, { seed: 147 + seeds, rot: Math.PI + wob, up: r * 2.75, air: true, l: 70, r: 70, fl: 20 + v[2] * 40, fr: 20 + v[2] * 40, mouth: 'line', grass: 1 }); c.shade(a + gap * 2.15 * r, b - r * .1, r);
}

// Asleep on the job, with a bubble that gives the game away.
export function nap(c, a, b, r, off = 0, dir = 1) {
  const t = loop(c.t, 14, off), wake = key(t, [9.6, 0], [9.6 + F(5), 1], [12, 1], [12.8, 0]), br = Math.sin(t * 1.9), size = t < 9.6 ? (.35 + .2 * br + t * .035) * r : 0;
  c.b(a, b, r, { seed: 160 + off | 0, rot: dir * mix(1.42, .1, wake), sq: 1 + br * .035 * (1 - wake), eyes: wake > .5 ? 'wide' : 'shut', mouth: wake > .5 ? 'o' : 'flat', l: mix(-30, 20, wake), r: mix(-40, 20, wake), yaw: wake > .9 ? key(t, [10.2, 0], [10.4, -.9], [11, -.9], [11.2, .9]) : 0, grass: 1 });
  if (size > 0 && !isStill()) { const x = c.x, px = c.X(a + dir * r * 1.9), py = c.Y(b - r * 1.15) - size * c.V.k * .8, R = size * c.V.k; x.beginPath(); x.ellipse(px, py, R, R * 1.06, 0, 0, TAU); x.fillStyle = 'rgba(226,240,240,.42)'; x.fill(); x.strokeStyle = 'rgba(70,84,90,.75)'; x.lineWidth = Math.max(.8, r * c.V.k * .03); x.stroke(); x.beginPath(); x.arc(px, py, R * .68, 3.5, 4.4); x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke(); }
}

// Someone has worked out dandelions.
export function parachute(c, from, to, r, T = 22, off = 0) {
  const t = loop(c.t, T, off), u = clamp(t / (T - 2.5)), land = u >= 1, sway = Math.sin(t * 1.25), a = mix(from[0], to[0], u) + sway * r * 1.4 * (1 - u * .5), b = mix(from[1], to[1], u * u * .35 + u * .65) - Math.max(0, Math.sin(t * .9)) * r * 1.4 * (1 - u), rot = sway * .2;
  if (land) { const e = t - T + 2.5; c.b(to[0] + key(e, [0, 0], [F(14), r * 2.4]), to[1], r, { seed: 170 + off | 0, rot: key(e, [0, 0], [F(14), TAU + .2], [F(22), TAU]), sq: 1 - .16 * Math.exp(-e * 6), l: 50, r: 50, mouth: e > 1 ? 'dee' : 'o', grass: .9 }); return; }
  const x = c.x, k = c.V.k, px = c.X(a), py = c.Y(b), R = r * k; bone(x, px, py, R, { seed: 170 + off | 0, t: c.t, rot, l: -35 + sway * 20, r: 74, fl: sway * 30, fr: sway * 24, mouth: 'line', yaw: .3 }); c.hits.push([px, py, R, c.name + 'p']);
  x.save(); x.translate(px, py); x.rotate(rot); x.strokeStyle = '#8f8a66'; x.lineWidth = Math.max(.8, R * .06); x.beginPath(); x.moveTo(R * 1.1, -R * .5); x.quadraticCurveTo(R * 1.15, -R * 1.9, R * .7, -R * 3.1); x.stroke(); x.translate(R * .7, -R * 3.1); x.strokeStyle = 'rgba(250,247,234,.85)'; x.lineWidth = Math.max(.6, R * .035); for (let i = 0; i < 17; i++) { const an = -Math.PI / 2 + (i - 8) * .165, l = R * (1.75 - Math.abs(i - 8) * .05); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(an) * l * .6, Math.sin(an) * l * .7, Math.cos(an) * l, Math.sin(an) * l + Math.abs(i - 8) * R * .03); x.stroke(); x.fillStyle = 'rgba(255,253,244,.8)'; x.beginPath(); x.arc(Math.cos(an) * l, Math.sin(an) * l + Math.abs(i - 8) * R * .03, R * .1, 0, TAU); x.fill(); } x.restore();
}

// Far away, a parade. Nobody knows what for. land(a) is the skyline there.
export function parade(c, a0, a1, land, n, r, T = 60, off = 0) {
  const u = loop(c.t, T, off) / T, dir = Math.sign(a1 - a0);
  for (let i = 0; i < n; i++) { const a = mix(a0, a1, u * 1.3 - .15) - dir * i * r * 2.7 + (i === n - 1 ? -dir * r * (3 + 2 * Math.sin(c.t * .5)) : 0); if (a < Math.min(a0, a1) || a > Math.max(a0, a1)) continue; const s = step(c.t + i * .11, 1.3); c.b(a, land(a), r, { seed: 180 + i, yaw: dir * .7, fl: s.fl, fr: s.fr, up: s.up * r * .3, rot: s.rot, l: i % 3 ? 10 : 70, r: i % 3 ? 10 : 70, dark: .2 }); }
}

// A butterfly, and someone who will never catch it.
export function chase(c, a0, a1, b, r, off = 0) {
  const T = 11, t = loop(c.t, T, off), half = T / 2, dir = t < half ? 1 : -1, l = t % half, u = ease(clamp(l / 2.6)), a = dir > 0 ? mix(a0, a1, u) : mix(a1, a0, u), jump = clamp((l - 2.6) / F(16)), lie = l > 2.6 + F(16), got = clamp((l - 4.6) / F(12));
  const ba = a + dir * r * (3.4 + jump * 1.5 + Math.sin(c.t * 2.3) * .6), bb = b - r * (3.2 + Math.sin(c.t * 3.1) * .8 + jump * 1.6), x = c.x, px = c.X(ba), py = c.Y(bb), s = r * c.V.k * .75, fl = Math.abs(Math.sin(c.T * 14)); x.save(); x.translate(px, py); x.rotate(dir * .3); x.fillStyle = '#e9c46a'; x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(.6, s * .05); for (const k of [-1, 1]) { x.save(); x.scale(k * mix(.25, 1, fl), 1); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * .3, -s, s, -s * .7, s * .6, 0); x.bezierCurveTo(s * .8, s * .5, s * .2, s * .6, 0, 0); x.fill(); x.stroke(); x.restore(); } x.restore();
  if (lie && got < 1) c.b(a + dir * r * 2.6, b, r, { seed: 190, rot: dir * mix(1.62, 0, ease(got)), back: got < .4, l: 74, r: 74, fl: got ? 0 : Math.sin(c.t * 9) * 18, grass: .9 }); else if (jump > 0 && !lie) c.b(a + dir * r * 2.6 * jump, b, r, { seed: 190, up: Math.sin(jump * Math.PI) * r * 1.6, rot: dir * mix(.3, 1.6, jump), l: 80, r: 80, mouth: 'gape', yaw: dir * .6 }); else if (got >= 1) c.b(a + dir * r * 2.6, b, r, { seed: 190, yaw: dir * .9, mouth: 'flat', eyes: 'wide', grass: .9 }); else walk(c, a, b, r, c.t, dir, { l: 66, r: 72, rate: 2.6, mouth: 'dee', seed: 190, lean: .22, grass: .9 });
}

// Sitting along an edge at height b, feet dangling. One is usually asleep on another.
export function ledge(c, a, b, r, n, off = 0, o = {}) {
  for (let i = 0; i < n; i++) { const t = c.t + i * 1.7 + off, s = Math.sin(t * 2.2), zz = i === 1, yaw = i === n - 1 ? Math.sin(Math.floor(t / 3) * 2.4) * .8 : hash(Math.floor(t / 4) + i) - .5; c.b(a + i * r * 2.05, b + r * .35 + (o.slope || 0) * i, r, { seed: 200 + i + off * 3, air: true, sq: .92, fl: s * 26, fr: -s * 26, rot: zz ? .24 + Math.sin(c.t * 1.8) * .02 : 0, eyes: zz ? 'shut' : null, mouth: zz ? 'flat' : undefined, yaw: zz ? .3 : yaw, l: zz ? -50 : i === 0 ? key(loop(t, 9), [5, -20], [5.2, 80], [6.6, 80], [6.8, -20]) : -34, r: -34, ...o.each?.(i) }); }
}

// Popping up from behind something. The edge they hide behind is at height b.
export function peek(c, a, b, r, off = 0, T = 8) { const t = loop(c.t, T, off), u = key(t, [.8, 0], [.8 + F(6), .62], [2.6, .62], [2.6 + F(5), 1], [T - 1.6, 1], [T - 1.6 + F(4), 0]); if (u > .01) c.above(b, () => c.b(a, b + r * 2.9 * (1 - u) + r * .5, r, { seed: 220 + off | 0, air: true, yaw: key(t, [1.2, -.8], [1.9, -.8], [2.1, .8], [2.8, .8], [3, 0]), mouth: u > .8 ? 'dee' : 'line', l: u > .8 ? 55 + Math.sin(c.t * 12) * 25 : 60, r: 40, noFeet: true })); }

// Rolling past, pursued.
export function tumble(c, path, r, T = 16, off = 0) {
  const t = loop(c.t, T, off), u = clamp(t / (T * .62)), [a, b] = path(u), dir = Math.sign(path(1)[0] - path(0)[0]), dist = Math.abs(a - path(0)[0]); if (u >= 1) { const e = t - T * .62; c.b(a, b, r, { seed: 230, rot: Math.sin(e * 7) * .5 * Math.exp(-e * 1.4), mouth: 'wave', eyes: e < 2 ? 'wide' : null, l: 20, r: 20, grass: .9 }); } else c.b(a, b, r, { seed: 230, sq: .8, stand: false, up: r * 1.02, noFeet: true, nub: null, l: null, r: null, rot: dir * dist / r / 1.05, mouth: 'line' });
  for (const i of [1, 2]) { const v = clamp((t - i * .5) / (T * .62) - .02), [p, q] = path(v); if (u >= 1 && v >= .97) c.b(p - dir * i * r * 2.3, q, r * .9, { seed: 230 + i, yaw: dir * .8, l: 60, r: 60, mouth: 'dee', up: Math.abs(Math.sin(c.t * 8 + i)) * r * .5, grass: .8 }); else walk(c, p - dir * i * r * 2.3, q, r * .9, c.t + i * .2, dir, { seed: 230 + i, rate: 2.7, l: 78, r: 74, mouth: 'gape', lean: .2, grass: .8 }); }
}

// Nose to the lens, half out of frame.
export function nosy(c, a, b, r, o = {}) { const t = loop(c.t, 12, o.off || 0), turn = key(t, [4, 0], [4 + F(5), 1], [8, 1], [8 + F(6), 0]); c.b(a, b, r, { yaw: mix(o.yaw ?? .6, (o.yaw ?? .6) * -.25, turn), pitch: mix(-.5, 0, turn), back: o.back && turn < .3, rot: (o.rot || 0) + Math.sin(c.t * .9) * .012, l: turn > .5 && o.wave ? 58 + Math.sin(c.t * 11) * 18 : -14, r: -20, mouth: turn > .4 ? 'dee' : 'line', seed: o.seed || 1, t: c.t, dark: .3 }); }
