// The tabs, as shots. Each has its painting, its light, someone up front doing the
// thing properly, and a good many others who are not.
import { bone, contact, candy, CANDY, clamp, mix, ease, hash, rng, key, isStill, LOOK, TAU } from './sprite.js';
import { solve, figure, props, shadow, lerpPose } from './rig.js';
import { MOVES, WORKOUTS, HABITS, at } from './moves.js';
import * as L from './life.js';
import { scenes, plate, view, small, cast, show } from './show.js';

// What the controls set and the scenes read
export const S = {
  home: { u: 0, v: 0, goal: 0, clock: 0, cheer: -9 }, posture: { habit: 'sit', val: 0, auto: 0, hot: null, cheer: -9, wait: 1.9 },
  work: { move: 'chin', time: 0, next: null }, week: { stops: [], sel: 0, tx: null, tv: 0, hop: 0 }, desk: { frac: 0, down: 0, since: 0, stars: 0, mode: 'idle' },
  play: { frame: null, time: 'noon', move: 'chin', side: 0, mt: 0, energy: .2, paused: false, over: false, rest: false, part: 0, tag: '' },
};
const D = Math.PI / 180, full = (img, o = {}) => ({ img, box: (w, h) => plate(o.sc())(w, h), ...o });
const field = px => 938 - 58 * smooth(900, 1750, px) + 26 * Math.sin(px * .0021 + 1) + 14 * smooth(1900, 2400, px), smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const part = (img, a, b, w, ratio, o = {}) => ({ img, box: (W, H, t) => { const V = view(o.sc(), W, H), dx = o.drift ? ((t * o.drift + (o.from || 0)) % 3400) - 700 : 0; return { x: V.x + (a + dx) * V.k, y: V.y + b * V.k, w: w * V.k, h: w * ratio * V.k }; }, ...o });
const fringe = (o = {}) => ({ img: 'fringe', kind: 2, front: true, depth: 2.2, sat: .8, box: (w, h) => { const V = view(o.sc(), w, h), W = Math.max(w * 1.12, 2400 * V.k * .8), H = W * .1375 * (small() ? 1.5 : 1); return { x: (w - W) / 2, y: V.y + 1350 * V.k - H * (o.up ?? .72), w: W, h: H }; }, ...o });
const src = (sc, a, b) => (w, h) => { const V = view(sc(), w, h); return [V.x + a * V.k, V.y + b * V.k]; };
const motes = (c, n, col, r, area, seed = 0) => { const x = c.x; for (let i = 0; i < n; i++) { const a = hash(i * 3.1 + seed), b = hash(i * 7.7 + seed), px = ((a * c.w * 1.1 + (isStill() ? 0 : c.T * (6 + b * 14)) + Math.sin(c.T * .7 + i) * 20) % (c.w * 1.1)) - c.w * .05, py = c.h * mix(area[0], area[1], b) + Math.sin(c.T * .5 + i * 2) * 16, tw = .35 + .65 * Math.max(0, Math.sin(c.T * (.6 + a) + i * 5)); x.fillStyle = col; x.globalAlpha = tw; x.beginPath(); x.arc(px, py, r * (.5 + a), 0, TAU); x.fill(); } x.globalAlpha = 1; };

/* ---------- home: the tower in the meadow ---------- */
const T24 = [...Array(5).fill(1.2), ...Array(12).fill(.98), ...Array(7).fill(.8)];
scenes.home = {
  fx: s => s ? .76 : .5, enter() { Object.assign(S.home, { u: isStill() ? 1 : 0, v: 0, goal: 0, clock: 0 }); },
  layers: [full('sky', { sc: () => scenes.home, depth: .1, sat: .85 }), part('puff-b', 0, 170, 520, .467, { sc: () => scenes.home, depth: .2, kind: 5, drift: 7, from: 2600, a: .85 }), part('puff-a', 0, 470, 560, .467, { sc: () => scenes.home, depth: .25, kind: 5, drift: 9, from: 2700, a: .9 }), part('cumulus', 780, 330, 860, .735, { sc: () => scenes.home, depth: .3, kind: 5, sat: .9 }), full('hills', { sc: () => scenes.home, depth: .55, sat: .62, blur: .6 }), full('meadow', { sc: () => scenes.home, depth: 1, kind: 1, sat: .7, tint: [1.02, .98, .92] }), fringe({ sc: () => scenes.home, up: .46, sat: .68 })],
  light: { sun: [-.55, -.83], key: '#fffaf0', fill: '#a9bbd4', rim: '#fff1c9', warm: '#fff1c9', cool: '#dfe6f2', src: src(() => scenes.home, 420, -60), bloom: .2, rays: 0, thr: .82 }, look: { lx: -.55, ly: -.83 },
  draw(c, dt) {
    const H = S.home, sm = small(), t = c.t, gx = 1740, gy = 1120, k = c.V.k; H.clock += dt; const up = cast.arrived() > .9 || H.clock > 4; if (up && H.goal === 0) { H.goal = 1; H.at = show.t; }
    if (H.goal && show.t - H.at > 14) { H.goal = .72; if (show.t - H.at > 15.2) { H.goal = 1; H.at = show.t; } } if (isStill()) H.u = 1; else { H.v += ((H.goal - H.u) * 24 - H.v * 5) * dt; const was = H.u; H.u += H.v * dt; if (was < .92 && H.u >= .92) H.cheer = show.t; }
    const cheer = clamp(1 - (show.t - H.cheer) / 2.6), hop = i => cheer > 0 ? Math.max(0, Math.sin(t * 9 + i * 1.7)) * .9 * cheer : 0, hands = i => cheer > 0 ? { l: 70, r: 74, mouth: 'big' } : {};
    // the far hills: a parade along the skyline, their feet behind the grass
    const land = a => field(a) + 6; c.x.save(); c.x.beginPath(); c.x.moveTo(-60, -60); c.x.lineTo(-60, c.h); for (let a = c.at(-.05); a < c.at(1.05); a += 30) c.x.lineTo(c.X(a), c.Y(field(a) + 5)); c.x.lineTo(c.w + 60, -60); c.x.clip(); L.parade(c, 2350, 950, land, 11, 8.5, 80, 28); c.x.restore();
    if (!sm) { L.tumble(c, u => [mix(1040, 1480, u), mix(962, 1010, u)], 15, 17, 4); L.chase(c, 2030, 2260, 985, 16, 3); }
    L.parachute(c, [sm ? 1500 : 1180, 420], [sm ? 1560 : 1430, 1050], 19, 24, 6); if (!sm) L.parachute(c, [1950, 250], [2230, 1015], 17, 30, 19);
    if (!sm) c.pic('rock', 2090, 1075, 180); if (!sm) L.ledge(c, 2044, 985, 16, 3, 1, { slope: 5, each: hands });
    // the spine
    const u = H.u, a0 = clamp(u), unit = 885 / 25.6, bx = gx; c.shade(bx + 20, gy + 4, 100, .44); let px = bx - unit * .2, py = gy - unit * 1.7, phi = 14; const sway = clamp((c.w * .5 - c.X(bx)) / c.w, -.4, .4), pts = [];
    cast.begin('spine', show.t); const put = (a, b, r, o) => cast.put(c.x, c.X(a), c.Y(b), r * k, { t, ...o });
    T24.forEach((g0, i) => { const e = ease(clamp(u * 1.5 - i / 24 * .5)) + (u - a0) * .5, z = i < 5 ? 0 : i < 17 ? 1 : 2; phi += [mix(-1, -5, e), mix(7, 2.85, e), mix(1.6, -3.2, e)][z]; const an = (phi + mix(-16, -5, e) + (z === 2 ? mix(18, 0, e) : 0) + (isStill() ? 0 : Math.sin(t * .85 + i * .16) * .9)) * D, g = g0 * unit * mix(.82, 1, e); pts.push([px + Math.sin(an) * g * .5, py - Math.cos(an) * g * .5, an, g, e]); px += Math.sin(an) * g; py -= Math.cos(an) * g; });
    pts.map((p, i) => [p, i]).reverse().forEach(([[a, b, an, g, e], i]) => { const joy = cheer > 0 && Math.sin(t * 10 - i * .55) > .2; put(a, b, g * 1.06, { seed: i * 3 + 2, sq: .54 + (isStill() ? 0 : Math.sin(t * 2.2 + i * .5) * .012), rot: an, yaw: .5, noFeet: true, nub: -94 + (hash(i * 5) - .5) * 26, nubLen: .54, tip: .1, l: null, r: joy ? 60 : -12 + Math.sin(t * 1.3 + i) * 8, mouth: joy ? 'dee' : e < .5 ? ['flat', 'wave', 'flat', 'o'][i % 4] : undefined, eyes: e < .35 && i % 3 ? 'shut' : null }); });
    put(bx - unit * .3, gy - unit * .95, unit * 1.28, { seed: 40, sq: .74, rot: .1, yaw: .45, nub: -80, over: 'r', l: -20, r: -60, mouth: u > .9 ? 'line' : 'flat', eyes: u > .9 ? null : 'shut' });
    { const [a, b, an, g] = pts[23], x = c.x; x.save(); x.translate(c.X(px), c.Y(py)); x.rotate(an * .4 + Math.sin(c.T * 1.7) * .09); const s = g * k; x.strokeStyle = '#4b5a37'; x.lineWidth = s * .12; x.beginPath(); x.moveTo(0, s * .3); x.quadraticCurveTo(s * .15, -s * .4, 0, -s * .95); x.stroke(); for (const q of [-1, 1]) { x.save(); x.translate(0, -s * .9); x.rotate(q * mix(1.7, .9, a0)); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * .7, -s * .7, 0, -s * 1.7); x.quadraticCurveTo(-s * .7, -s * .7, 0, 0); x.fillStyle = q > 0 ? '#9dbb62' : '#789a4c'; x.fill(); x.lineWidth = Math.max(1, s * .04); x.stroke(); x.restore(); } x.restore(); }
    c.tuft(bx - 60, gy + 14, 34, 0); c.tuft(bx + 60, gy + 18, 38, 1);
    // people with nothing better to do
    for (const [i, a, b, r] of sm ? [[0, 1570, 1150, 27], [2, 1890, 1165, 28]] : [[0, 1575, 1140, 29], [1, 1500, 1165, 31], [3, 1945, 1168, 32]]) c.b(a, b, r, { seed: 300 + i, yaw: a < gx ? .5 : -.5, pitch: -.55, up: hop(i) * r, grass: 1.1, l: i === 1 ? -10 : 12, r: 4, ...hands(i) });
    if (!sm) L.topple(c, 1190, 1180, 31, 2, 5, -1); else L.topple(c, c.at(.2), 1200, 25, 2, 4, 1);
    L.strawberry(c, Object.assign(sm ? v => [mix(2150, 1330, v), mix(1255, 1290, v)] : v => [mix(2560, 1050, v), 1250 + Math.sin(v * 3) * 26], { stop: sm ? .5 : .74 }), sm ? 27 : 36, 38, 16); if (!sm) L.nap(c, 2150, 1215, 36, 3, -1);
    if (!sm) { L.nosy(c, c.at(.985), 1400, 92, { yaw: -.7, off: 3, wave: true, seed: 11, rot: -.12 }); L.nosy(c, c.at(.4), 1385, 84, { yaw: .7, off: 8, back: true, seed: 14, rot: .08 }); }
    motes(c, 16, 'rgba(255,252,236,.8)', 2.2, [.35, .9]);
  },
};

/* ---------- the forest: posture, workouts and the player share it ---------- */
const forest = (sc, o = {}) => [full(o.plate || 'clearing', { sc, kind: 3, depth: .5, sat: o.sat ?? .76, tint: o.tint }), { ...fringe({ sc, up: .36 }), tint: o.near || [.55, .68, .62] }];
const woods = (sc, o = {}) => ({ sun: [.12, -1], key: '#fffbe9', fill: '#a3b8a2', rim: '#fbffd8', warm: '#e6f2b8', cool: '#cfe0d4', dapple: .55, src: src(sc, 1240, 40), bloom: .22, rays: .3, thr: .8, ...o });
const HIP = 1168; // where the spirit's feet meet the moss, in plate units

function spirit(c, pose, list, o = {}) {
  const sm = small(), oy = c.Y(HIP - (c.lift || 0) - (o.flat ? 64 : 0)), top = sm ? o.top ?? 92 : Math.max(96, c.h * .15), wide = o.flat ? 150 : 88, sc = Math.min((oy - top) / 124, (sm ? c.w : c.w * .6) / wide), ox = c.w * (sm ? .5 : o.u ?? .57) + (o.dx || 0) * sc, x = c.x, j = solve(pose);
  const q = { ox, oy, s: sc, t: c.t, put: cast.put.bind(cast), alpha: cast.on ? ease(clamp((cast.arrived() - .25) / .6)) : 1, moodOf: o.moodOf, tilt: o.tilt }; if (!cast.on) q.put = (x, a, b, r, p) => bone(x, a, b, r, p);
  x.save(); if (o.flip) { x.translate(ox * 2, 0); x.scale(-1, 1); LOOK.lx *= -1; } shadow(x, j, q); x.globalAlpha = q.alpha; props(x, list, j, q, 'back'); x.globalAlpha = 1; figure(x, j, q);
  if (o.glow && q.alpha > .9) { x.globalCompositeOperation = 'source-atop'; for (const p of j.pts) if (p.kind === o.glow) { const a = ox + p.at[0] * sc, b = oy - p.at[1] * sc, g = x.createRadialGradient(a, b, 0, a, b, sc * 11); g.addColorStop(0, 'rgba(255,206,110,.42)'); g.addColorStop(1, 'rgba(255,206,110,0)'); x.fillStyle = g; x.fillRect(a - sc * 11, b - sc * 11, sc * 22, sc * 22); } x.globalCompositeOperation = 'source-over'; }
  x.globalAlpha = q.alpha; props(x, list, j, q, 'front'); x.restore(); if (o.flip) LOOK.lx *= -1; return { j, P: a => [ox + (o.flip ? -1 : 1) * a[0] * sc, oy - a[1] * sc], sc, ox, oy, on: q.alpha };
}
// Everyone else in the wood. f(delay) is what the demonstrator was doing a moment ago.
function crowd(c, f, front, o = {}) {
  const sm = small(), e = o.energy || 0, R = c.at(1), l = c.at(0), jump = i => e > .3 ? { l: 60 + 20 * Math.sin(c.t * 13 + i), r: 60 - 20 * Math.sin(c.t * 13 + i), mouth: i % 3 ? 'big' : 'gape' } : {}, hop = (i, r) => e > .25 && !isStill() ? Math.max(0, Math.sin(c.t * (7 + i % 3) + i * 1.9)) * r * e * 1.3 : 0;
  const v = o.set || 0;
  if (!front) {
    if (v !== 1) L.parade(c, sm ? l - 40 : 800, sm ? R + 40 : 1750, a => 1012 + 5 * Math.sin(a * .01), sm ? 6 : 9, sm ? 9 : 8, 52, 11);
    if (sm) { L.peek(c, l + 60, 1080, 20, 2); L.parachute(c, [l + 160, 480], [l + 120, 1090], 16, 26, 9); return; }
    const each = i => e > .3 ? { ...jump(i), mouth: 'dee' } : {}, seesaw = (a, b, r) => c.b(a, b, r, { seed: 311, air: true, l: 30 + Math.sin(c.t * 2) * 40, r: 30 - Math.sin(c.t * 2) * 40, rot: Math.sin(c.t * 2) * .22, mouth: 'o' });
    if (v === 0) { // posture: a log, a full house
      L.chase(c, 1000, 1210, 1036, 13, 2); c.pic('log', 2060, 1190, 620); L.ledge(c, 1890, 1012, 25, 4, 2, { slope: -2, each }); L.peek(c, 2210, 1020, 25, 4, 9); c.pic('mushrooms', 930, 1155, 210); seesaw(907, 972, 17); L.parachute(c, [1840, 330], [1760, 1080], 16, 27, 12);
    } else if (v === 1) { // workouts: toadstools on the right, a boulder run on the left
      c.pic('rock', 905, 1105, 230); L.ledge(c, 868, 990, 18, 3, 5, { slope: 3, each }); L.tumble(c, u => [mix(1010, 1190, u), mix(1040, 1062, u)], 15, 15, 3); L.strawberry(c, Object.assign(u => [mix(2560, 1500, u), 1078 + 6 * Math.sin(u * 5)], { stop: .74 }), 21, 34, 14); c.pic('mushrooms', 2110, 1165, 330); seesaw(2074, 877, 23); L.ledge(c, 2168, 1000, 15, 2, 8, { each }); L.peek(c, 2215, 1130, 22, 1, 7);
      for (let i = 0; i < 5; i++) c.b(1560 + (i % 3) * 46 + (i > 2 ? 24 : 0), 1052 + (i > 2 ? 26 : 0), 19, { seed: 320 + i, yaw: -.6, pitch: -.3, grass: 1, up: hop(i, 19), ...jump(i) });
    } else { // the player: everyone has come to watch
      L.tumble(c, u => [mix(860, 1040, u), mix(1026, 1050, u)], 12, 19, 7); c.pic('log', 2050, 1128, 560); L.ledge(c, 1880, 966, 24, 5, 2, { slope: -1, each }); c.pic('mushrooms', 470, 1130, 250); seesaw(443, 912, 20); L.parachute(c, [1790, 330], [1680, 1060], 16, 27, 12);
      for (let i = 0; i < 9; i++) { const b = i > 4, lf = i % 2; c.b(lf ? 690 + i * 26 + b * 14 : 1560 + i * 24, 1046 + b * 24 + (i % 3) * 5, 19 + b * 2, { seed: 320 + i, yaw: lf ? .6 : -.6, pitch: -.3, grass: 1, up: hop(i, 19), ...jump(i) }); }
    }
    return;
  }
  const V = c.V, up = v === 2 && !sm ? 172 : c.lift || 0; c.V = { ...V, y: V.y - up * V.k };
  if (sm) { L.copycats(c, l + 70, 1262, 25, f, 2.5, 4); L.nap(c, R - 95, 1235, 25, 6, -1); for (let i = 0; i < 2; i++) c.b(R - 190 + i * 60, 1300 + i * 8, 26, { seed: 340 + i, yaw: -.4, pitch: -.5, up: hop(i, 26), ...jump(i) }); c.V = V; return; }
  if (v === 0) {
    L.topple(c, 1000, 1262, 30, 5, 4, -1); c.b(1215, 1240, 33, { seed: 350, yaw: .5, pitch: -.5, back: e < .2, grass: 1.1, up: hop(3, 33), ...jump(4) }); L.copycats(c, 1760, 1250, 36, f); c.b(1672, 1312, 41, { seed: 352, back: e < .4, l: -20, r: -14, grass: 1.1, up: hop(5, 41), ...(e > .4 ? jump(5) : {}) }); L.nap(c, 2080, 1290, 36, 5, -1);
  } else if (v === 1) {
    L.copycats(c, 905, 1275, 36, f, 2.3, 2); L.nap(c, 1950, 1310, 36, 1, -1);
  } else {
    L.copycats(c, 335, 1262, 33, f, 2.3, 3); L.copycats(c, 1950, 1262, 34, f, 2.3, 7); c.b(2195, 1285, 38, { seed: 352, back: e < .4, l: -20, r: -14, grass: 1.1, up: hop(5, 38), ...(e > .4 ? jump(5) : {}) });
  }
  c.V = V; if (v !== 1) L.nosy(c, c.at(.955), 1395, 86, { yaw: -.7, off: 2, wave: true, seed: 17, rot: -.1 }); else L.nosy(c, c.at(.42), 1405, 84, { yaw: .7, off: 6, back: true, seed: 31, rot: .08 });
}

const sway = () => isStill() ? 0 : Math.sin(show.t * 1.5) * .5;
scenes.posture = {
  fx: s => .5, layers: forest(() => scenes.posture), light: woods(() => scenes.posture), look: { lx: .1, ly: -1, shade: '#c5c6b2' }, enter() { const P = S.posture; P.val = 0; P.wait = isStill() ? 0 : 2.1; P.auto = 0; },
  draw(c, dt, live) {
    const P = S.posture, H = HABITS[P.habit]; if (live && P.auto != null) { P.wait -= dt; if (P.wait < 0) { P.auto = isStill() ? 1 : P.auto + dt * .55; const was = P.val; P.val = ease(clamp(P.auto)); if (was < .92 && P.val >= .92) P.cheer = show.t; if (P.auto >= 1) P.auto = null; } }
    const v = P.val, ch = clamp(1 - (show.t - P.cheer) / 2.4), p = lerpPose(H.bad, H.good, v), f = () => 1 - v; crowd(c, d => ch > 0 ? .5 + .5 * Math.sin((c.t - d) * 8) : v * .4, false, { energy: ch }); cast.begin('sit ' + P.habit, show.t);
    const s = spirit(c, { ...p, chest: p.chest + sway() }, H.props, { u: P.habit === 'sit' ? .54 : .57, dx: small() ? (P.habit === 'sit' ? -16 : 0) : 0, tilt: mix(1.6, .1, v), glow: P.hot, moodOf: (k, i) => v > .9 ? { mouth: k === 'head' ? 'dee' : (i + (c.t * .7 | 0)) % 5 ? undefined : 'dee' } : v < .45 && k !== 'joint' ? { mouth: k === 'head' ? 'flat' : ['flat', 'wave', 'flat'][i % 3], eyes: i % 4 === 1 ? 'shut' : null } : {} });
    // a plumb line, the one diagram in the film
    if (H.line.length && s.on > .95) { const q = H.line.map(n => s.P(s.j[n])), x = c.x; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = v > .9 ? '#fff6d6' : '#a2564a'; x.lineWidth = Math.max(1.6, s.sc * .42); x.setLineDash([s.sc * .1, s.sc * 1.7]); x.beginPath(); q.forEach((a, i) => i ? x.lineTo(...a) : x.moveTo(...a)); x.stroke(); x.setLineDash([]); for (const a of q) { x.beginPath(); x.arc(...a, s.sc * .95, 0, TAU); x.fillStyle = v > .9 ? '#fff6d6' : '#d99a80'; x.fill(); x.strokeStyle = '#4a4038'; x.lineWidth = 1.2; x.stroke(); } }
    crowd(c, d => ch > 0 ? .5 + .5 * Math.sin((c.t - d) * 8) : v * .4, true, { energy: ch }); motes(c, 26, 'rgba(255,250,214,.75)', 2, [.12, .85], 4);
  },
};
const valueAt = (m, t) => d => t - d < 0 ? 0 : at(m, t - d).v, FLAT = m => m.props?.includes('mat'), stillAt = m => m.keys[0][1] + m.keys[0][2] + m.keys[1][1] + .01;
const SHIFT = { cobra: 4, plank: 4, bridge: 3, bug: 3 };
scenes.workouts = {
  fx: () => .5, layers: forest(() => scenes.workouts, { tint: [1.05, .97, .74], near: [.66, .62, .4] }), light: woods(() => scenes.workouts, { sun: [.62, -.78], key: '#fff0c8', fill: '#93997c', rim: '#ffe9a8', warm: '#ffe0a0', cool: '#d6d2b0', src: src(() => scenes.workouts, 1650, 60) }), look: { lx: .62, ly: -.78, shade: '#cbbf9f' },
  draw(c, dt, live) {
    const W = S.work, m = MOVES[W.move]; if (live && cast.arrived() > .95) W.time += dt; const mt = isStill() ? stillAt(m) : W.time, a = at(m, mt), f = valueAt(m, mt); if (live && W.time > m.cycle * (m.cycle > 9 ? 1 : 2) && W.next && !isStill()) W.next();
    crowd(c, f, false, { set: 1 }); cast.begin('move ' + W.move, show.t); spirit(c, a.pose, m.props, { u: .58, flat: FLAT(m), dx: SHIFT[W.move] || 0, moodOf: (k, i) => a.v > .95 && k === m.part && i % 2 ? { mouth: 'dee' } : k === 'head' ? { mouth: a.v > .9 ? 'line' : 'o' } : {} }); crowd(c, f, true, { set: 1 }); motes(c, 26, 'rgba(255,238,184,.8)', 2, [.12, .85], 9);
  },
};

/* ---------- week: a railway across a shallow sea ---------- */
export const RAIL = 935;
// The train, in units of one body: a carriage with two lit windows, a cab, a boiler of four fat ones, a funnel.
// a, b: centre, measured from the tail and up from the rail; q: size
const hull = (() => { const p = [], X = 1.42, add = (a, b, o) => p.push({ a, b, q: 1.04, ...o }), wall = (x0, n, solid, tall, open) => { for (let r = solid + tall - 1; r >= 0; r--) for (let i = 0; i < n; i++) if (r < solid || !open.includes(i)) add(x0 + i * X, 3.2 + r * 1.5); };
  add(2.12, 4.75, { win: true }); add(7.8, 4.75, { win: true }); wall(0, 8, 1, 2, [1, 2, 5, 6]);
  add(15, 6.3, { win: true }); wall(12.9, 4, 2, 2, [1, 2]);
  add(24, 8, { stack: true, q: .74 }); add(24, 6.95, { stack: true, q: .8 }); for (let i = 0; i < 4; i++) add(19.2 + i * 1.85, 4.25, { ring: true, q: 1.55 });
  add(11.5, 2.5, { link: true, q: .8 }); add(26.6, 2.1, { nose: true, q: .95 });
  add(1.6, 9, { rider: 1, q: .8 }); add(3.2, 8.9, { rider: 2, q: .72 }); add(8.6, 9, { rider: 3, q: .8 }); add(15, 10.55, { cap: true, q: .95 }); return p; })();
const WHEELS = [1.2, 5, 8.8, 14.6, 19.6, 23.8];
scenes.week = {
  fx: s => s ? .62 : .5, layers: [full('dusk', { sc: () => scenes.week, kind: 4, edge: .452, depth: .4, sat: .82 })],
  light: { sun: [.25, -.97], key: '#e2c0bd', fill: '#8f82b3', rim: '#ffd2a0', warm: '#ffc98a', cool: '#c9c0e6', water: (w, h) => { const V = view(scenes.week, w, h); return V.y + (RAIL + 14) * V.k; }, src: src(() => scenes.week, 1560, 590), bloom: .24, rays: .16, thr: .8 }, look: { lx: .3, ly: -.95, shade: '#b9a6b8', mouth: '#9c5664' }, enter() { S.week.tx = null; S.week.tv = 0; },
  draw(c, dt, live) {
    c.bare = true; const W = S.week, sm = small(), x = c.x, k = c.V.k, t = c.t, n = W.stops.length || 7, sx = i => c.at(sm ? (i + .5) / 7 : .04 + (i + .5) / 7 * .92), col = sx(1) - sx(0), Q = (a, b, w, h, f, top) => { x.fillStyle = f; x.fillRect(c.X(a), c.Y(b), w * k, h * k); if (top) { x.fillStyle = top; x.fillRect(c.X(a), c.Y(b), w * k, Math.max(1, 4 * k)); } }; W.hop = Math.max(0, W.hop - dt);
    if (!sm) { L.ledge(c, 744, 516, 6.5, 3, 4); L.ledge(c, 2190, 541, 8, 3, 1, { slope: -5 }); c.b(2338, 503, 8.5, { seed: 401, air: true, l: 30 + Math.sin(t * 2) * 50, r: 30 - Math.sin(t * 2) * 50, rot: Math.sin(t * 2) * .2 }); } else L.ledge(c, 2190, 541, 8, 3, 1, { slope: -5 });
    // a leaf, a crew, and strong opinions about rowing
    { const p = L_loop(t, 70) / 70, a = mix(c.at(1.1), c.at(-.1), p), b = 742 + Math.sin(t * 1.1) * 3; x.fillStyle = 'rgba(60,44,96,.35)'; x.beginPath(); x.ellipse(c.X(a), c.Y(b + 5), 74 * k, 9 * k, 0, 0, TAU); x.fill(); for (let i = 0; i < 3; i++) c.b(a - 32 + i * 32, b + 6, 14, { seed: 410 + i, air: true, noFeet: true, yaw: i === 1 ? .8 : -.8, rot: Math.sin(t * 3 + i) * .14, l: i === 1 ? 70 : -20 + Math.sin(t * 3) * 30, r: i === 1 ? 70 : -20 + Math.sin(t * 3) * 30, mouth: ['line', 'gape', 'flat'][i] }); x.beginPath(); x.moveTo(c.X(a - 82), c.Y(b - 14)); x.quadraticCurveTo(c.X(a), c.Y(b + 30), c.X(a + 78), c.Y(b - 8)); x.quadraticCurveTo(c.X(a), c.Y(b + 4), c.X(a - 82), c.Y(b - 14)); x.fillStyle = '#8c9a5e'; x.fill(); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(1, k * 1.8); x.stroke(); }
    // rails just under the surface, and seven small platforms
    for (let a = c.at(-.02); a < c.at(1.02); a += 34) Q(a, RAIL + 2, 17, 17, 'rgba(38,34,80,.42)'); Q(c.at(-.1), RAIL, c.w * 1.2 / k, 5, 'rgba(62,46,88,.9)', 'rgba(222,160,140,.75)'); Q(c.at(-.1), RAIL + 15, c.w * 1.2 / k, 5, 'rgba(48,38,80,.8)', 'rgba(222,160,140,.5)');
    for (let i = 0; i < 7; i++) {
      const s = W.stops[i] || {}, a = sx(i), pw = Math.min(col * .8, 190), top = RAIL - 40; for (const q of [-.4, .4, 0]) Q(a + pw * q - 4, top + 6, 8, 44, '#4b3a55'); Q(a - pw / 2, top, pw, 13, '#8a6468', '#f0b48c'); const lx = a + pw * .34, ly = top - 96 + (isStill() ? 0 : Math.sin(c.T * 1.4 + i) * 2); Q(lx - 3, top - 128, 6, 128, '#5a4560', null); Q(lx - 26, top - 128, 30, 5, '#5a4560');
      const px = c.X(lx - 22), py = c.Y(ly), R = 14 * k; if (s.lit) { const g = x.createRadialGradient(px, py, 1, px, py, R * 6); g.addColorStop(0, 'rgba(255,214,130,.8)'); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(px - R * 6, py - R * 6, R * 12, R * 12); } x.fillStyle = s.lit ? '#ffe8ac' : '#b7a3b4'; x.strokeStyle = '#4a3a4c'; x.lineWidth = Math.max(1, 2 * k); x.beginPath(); x.ellipse(px, py, R, R * 1.25, 0, 0, TAU); x.fill(); x.stroke();
      // travellers: waiting, fishing, waving, asleep on the luggage
      if (!sm || i % 2 === 0) { const g = i % 4, far = W.sel === i && Math.abs(W.tv) < 30; if (g === 0) c.b(a - pw * .2, top, 19, { seed: 420 + i, l: far ? 74 : -10, r: far ? 60 + Math.sin(t * 12) * 24 : -10, mouth: far ? 'dee' : undefined, up: far ? Math.abs(Math.sin(t * 8)) * 10 : 0 }); else if (g === 1) L.ledge(c, a - pw * .32, top, 16, 2, i, {}); else if (g === 2) { c.b(a - pw * .1, top, 18, { seed: 424, yaw: -.8, l: 20, r: -20, mouth: 'flat' }); x.strokeStyle = '#4a3a4c'; x.lineWidth = Math.max(.8, k * 2); x.beginPath(); x.moveTo(c.X(a - pw * .1 - 22), c.Y(top - 26)); x.lineTo(c.X(a - pw * .1 - 78), c.Y(top - 74)); x.stroke(); x.lineWidth = .7; x.beginPath(); x.moveTo(c.X(a - pw * .1 - 78), c.Y(top - 74)); x.lineTo(c.X(a - pw * .1 - 80), c.Y(top + 50 + Math.sin(t * 3) * 4)); x.stroke(); } else L.nap(c, a - pw * .1, top, 17, i * 2, -1); }
    }
    // the train is the cast, piled up into one and thoroughly pleased about it
    const r = sm ? 17 : 22, len = 26.5 * r, want = clamp(sx(W.sel), c.at(0) + len / 2 + r * 2, c.at(1) - len / 2 - r * 2); if (W.tx == null) W.tx = want; if (live) { const far = want - W.tx; if (isStill()) W.tx = want; else { const g = Math.sign(far) * Math.min(Math.abs(far) * 1.4, 620); W.tv += clamp(g - W.tv, -700 * dt, 700 * dt); W.tx += W.tv * dt; } }
    const sp = Math.abs(W.tv), go = clamp(sp / 260), base = RAIL + 3, x0 = W.tx - len / 2, jig = i => isStill() ? 0 : Math.sin(t * 15 + i * .9) * go * r * .06, on = cast.arrived() > .85, bar = (a, b, w, h, f, top) => on && Q(x0 + a * r, base - (b + h) * r, w * r, h * r, f, top); cast.begin('train', show.t); const put = (a, b, q, o) => cast.put(x, c.X(a), c.Y(b), q * k, { t, ...o });
    for (const [a, b, w, h] of [[.6, 3.6, 8.8, 3.5], [13.4, 5.1, 3.3, 3.6]]) bar(a, b, w, h, '#ffdf98');
    hull.forEach((p, i) => { const lean = -W.tv / 620 * .14, o = { seed: 440 + i, even: true, sq: .84, nub: null, rot: lean, yaw: clamp(W.tv / 300, -.8, .8) + (hash(i + 3) - .5) * .6, noFeet: true, l: null, r: null, mouth: go > .4 ? ['gape', 'dee', 'line', 'big'][i % 4] : undefined }, w = W.hop ? Math.sin(t * 11) * 25 : 0;
      if (p.win) Object.assign(o, { sq: 1, rot: 0, l: 62 + w, r: 62 - w, mouth: 'dee' }); if (p.ring) Object.assign(o, { sq: .96, wide: .92 }); if (p.stack) Object.assign(o, { rot: lean * 1.5, mouth: p.b > 7.5 ? 'o' : 'line' }); if (p.nose) Object.assign(o, { l: 60, r: 84, sq: 1, mouth: 'big', yaw: .7 }); if (p.link) Object.assign(o, { l: 0, r: 0, reach: 1.8, sq: .8, mouth: 'flat' });
      if (p.cap) Object.assign(o, { l: 20, r: 78 + w, sq: 1, nub: 0, mouth: 'gape', noFeet: false }); if (p.rider) Object.assign(o, { sq: 1, nub: undefined, noFeet: false, l: go > .3 ? 80 : p.rider === 1 ? -20 : 10, r: go > .3 ? 80 : 10, rot: lean * 3 + (p.rider === 2 ? .3 : 0), eyes: p.rider === 2 && go < .3 ? 'shut' : undefined, mouth: go > .3 ? 'gape' : ['line', 'flat', 'dee'][p.rider - 1] });
      if (i === hull.length - 4) { bar(-.95, 7.3, 11.9, .5, '#8a5f62', '#f0b48c'); bar(12, 8.8, 6.1, .5, '#8a5f62', '#f0b48c'); bar(-.7, 1.75, 11.4, .5, '#54405c', '#c08e8c'); bar(12.2, 1.75, 13.4, .5, '#54405c', '#c08e8c'); }
      put(x0 + p.a * r, base - p.b * r + jig(i), r * p.q, o); });
    WHEELS.forEach((a, i) => put(x0 + a * r, base - r * 1.24, r * 1.24, { seed: 500 + i, even: true, round: true, rot: W.tx / r / 1.24 + i * 1.1, noFeet: true, nub: null, l: null, r: null, mouth: go > .2 ? 'wave' : 'o' })); // they roll
    if (!isStill() && cast.arrived() > .9) for (let i = 0; i < 5; i++) { const e = (c.T * .4 + i / 5) % 1; x.fillStyle = `rgba(250,232,224,${(1 - e) * .62})`; x.beginPath(); x.arc(c.X(x0 + 24 * r - e * (30 + W.tv * .4)), c.Y(base - r * 9.4 - e * 90), (9 + e * 24) * k, 0, TAU); x.fill(); }
    if (sp > 20) for (let i = 0; i < 6; i++) { const e = (c.T * 1.2 + i / 6) % 1; x.strokeStyle = `rgba(255,236,214,${(1 - e) * go * .7})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(c.X(W.tx - Math.sign(W.tv) * (len / 2 + e * 90)), c.Y(RAIL + 16), (20 + e * 60) * k, (4 + e * 8) * k, 0, 0, TAU); x.stroke(); }
    if (!sm) for (const [i, a] of [.9, .945].entries()) { const b = 1130 + i * 22, bob = Math.sin(t * 1.6 + i) * 3; x.strokeStyle = 'rgba(255,220,196,.5)'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(c.X(c.at(a)), c.Y(b), 62 * k, 11 * k, 0, 0, TAU); x.stroke(); c.above(b, () => c.b(c.at(a), b + 44 + bob, 34, { seed: 460 + i, air: true, noFeet: true, yaw: i ? -.7 : .7, l: 30, r: 20, mouth: i ? 'flat' : 'dee' })); }
  },
};
const L_loop = (t, T) => (t % T + T) % T;

/* ---------- desk: a tower beside the lamp ---------- */
const jar = rng(12), heap = Array.from({ length: 70 }, (_, i) => { const row = i / 8 | 0, n = i % 8; return { x: (n - 3.5) * .24 + (row % 2 ? .1 : -.06) + (jar() - .5) * .09, y: row * .2 + jar() * .05, a: jar() * 6, c: CANDY[jar() * CANDY.length | 0] }; });
scenes.desk = {
  fx: s => s ? .7 : .62, layers: [full('night', { sc: () => scenes.desk, depth: .5, sat: .82 })],
  light: { sun: [.6, -.8], lamp: (w, h) => { const V = view(scenes.desk, w, h); return [(V.x + 1830 * V.k) / w, (V.y + 610 * V.k) / h, 2.1, 1]; }, key: '#ffe6b4', fill: '#938b96', rim: '#ffd98a', warm: '#ffd98a', cool: '#b4c0e0', src: src(() => scenes.desk, 1830, 600), bloom: .24, rays: 0, thr: .8 }, look: { lx: .55, ly: -.83, shade: '#b9ab99', mouth: '#9a5358' },
  draw(c, dt, live) {
    c.bare = true; const A = S.desk, sm = small(), x = c.x, k = c.V.k, t = c.t, gy = 1170, bx = sm ? 1590 : 1505, U = 78; { const lx = c.X(1830), ly = c.Y(1030); LOOK.long = (px, py) => py > c.Y(980) ? [px - lx, Math.max(6, py - ly)] : [0, 0]; } if (!sm) { L.ledge(c, 1590, 264, 13, 4, 3); for (let i = 0; i < 3; i++) c.b(1912, 264, 13, { seed: 520 + i, air: i > 0, up: i * 25, noFeet: i > 0, sq: .84, rot: Math.sin(t * 1.8) * .04 * i, r: i === 2 ? 80 : 10, l: 10, mouth: i === 2 ? 'gape' : 'line' }); L.parade(c, 60, 720, () => 566, 7, 9, 44, 9); c.b(1900, 424, 13, { seed: 526, air: true, l: 40 + Math.sin(t * 2) * 30, r: 40 - Math.sin(t * 2) * 30, rot: Math.sin(t * 2) * .15 }); }
    // bath time
    for (let i = 0; i < 2; i++) c.above(1066, () => c.b(1288 + i * 46, 1094 + Math.sin(t * 1.4 + i * 2) * 2, 20, { seed: 530 + i, air: true, noFeet: true, nub: null, sq: .8, eyes: i ? null : 'shut', mouth: i ? 'dee' : 'line', yaw: i ? -.4 : .2, l: 40, r: 40, rot: i ? .1 : -.1 })); L.peek(c, 2060, 1035, 17, 1, 9);
    // sugar stars
    { const jx = c.X(2175), jy = c.Y(1185), jw = 180 * k, jh = jw * 1.3, r = jw * .11; contact(x, jx + jw * .1, jy + 16 * k, jw * .4, .3); const n = Math.min(70, A.stars); for (let i = 0; i < n; i++) { const e = heap[i]; candy(x, jx + clamp(e.x, -.84, .84) * jw * .44, jy - r * 1.2 - e.y * jw * .5, r, e.c, e.a); } x.beginPath(); x.moveTo(jx - jw * .36, jy - jh); x.bezierCurveTo(jx - jw * .56, jy - jh * .8, jx - jw * .5, jy - jh * .5, jx - jw * .5, jy - jh * .1); x.quadraticCurveTo(jx - jw * .5, jy, jx - jw * .38, jy); x.lineTo(jx + jw * .38, jy); x.quadraticCurveTo(jx + jw * .5, jy, jx + jw * .5, jy - jh * .1); x.bezierCurveTo(jx + jw * .5, jy - jh * .5, jx + jw * .56, jy - jh * .8, jx + jw * .36, jy - jh); x.closePath(); x.fillStyle = 'rgba(214,226,214,.17)'; x.fill(); x.strokeStyle = 'rgba(236,234,214,.7)'; x.lineWidth = Math.max(1.4, 2.6 * k); x.stroke(); x.fillStyle = '#9a714c'; x.strokeStyle = '#4a4038'; x.lineWidth = Math.max(1, 2 * k); x.beginPath(); x.roundRect(jx - jw * .41, jy - jh * 1.12, jw * .82, jh * .14, 4 * k); x.fill(); x.stroke(); c.b(2175, 1185 - 180 * 1.3 * 1.12, 24, { seed: 540, air: true, noFeet: false, yaw: -.4, pitch: .5, mouth: A.stars ? 'dee' : 'flat', fl: 18, fr: 18, up: -6 }); }
    // the ring of them is the clock: one lets go for every slice of the time you sit
    const N = 20, cy = 745, RR = 230, ring = 30; cast.begin('desk', show.t); const put = (a, b, r, o) => cast.put(x, c.X(a), c.Y(b), r * k, { t, ...o });
    for (let i = 0; i < N; i++) { const gone = A.mode === 'down' || A.frac * N > i + .5, f = A['f' + i] = isStill() ? +gone : clamp((A['f' + i] || 0) + (gone ? 1 : -1) * dt * 1.4), a = (i + .5) / N * TAU, X0 = bx + Math.sin(a) * RR, Y0 = cy - Math.cos(a) * RR, X1 = bx + (hash(i * 2.7) - .5) * 760, Y1 = 1080 + (i % 4) * 22, last = !gone && A.frac * N > i - .5 && A.mode === 'run'; if (f > .97) { put(X1, Y1 - ring * 1.15, ring, { seed: 550 + i, eyes: i % 3 ? null : 'shut', mouth: ['flat', 'line', 'wave'][i % 3], l: -40, r: -40, sq: .84, fl: 60, fr: -60, rot: (hash(i) - .5) * .3 }); continue; } const e = f * f; put(mix(X0, X1, f), mix(Y0, Y1 - ring * 1.2, e), ring, { seed: 550 + i, rot: a + (f ? Math.sin(f * 9) * .8 : 0) + Math.sin(t * 2 + i) * .03, l: last ? 60 : f ? 70 : -4, r: last ? 20 : f ? 70 : -4, mouth: f ? 'gape' : last ? 'wave' : undefined, eyes: last ? 'wide' : null }); }
    // the tower
    const down = A.mode === 'down', sag = A.frac ** 1.4, e0 = show.t - A.since, wob = isStill() ? 0 : Math.sin(t * mix(1, 5, A.frac)) * mix(.4, 3, A.frac ** 3); const tw = []; let px = bx - 8, py = gy, an = 0; { const on = clamp(cast.arrived() * 4 - 3); if (on) c.shade(bx, gy, 100, .5 * on); }
    for (let i = 0; i < 9; i++) { const g = U * [1.1, 1.1, 1.1, .98, .98, .98, .92, .82, .78][i] * mix(1, .88, sag), dl = down ? (8 - i) * F2 : i * .16, m = A.mode === 'idle' && !A.since ? 0 : clamp((e0 - dl) / (down ? .4 : .5)), f = down ? m : A.since ? 1 - m : 0; an += (sag * (i < 3 ? 1.5 : 11) + wob * .35) * D; const cx = px + Math.sin(an) * g * .36, cyy = py - Math.cos(an) * g * .36; px += Math.sin(an) * g * .74; py -= Math.cos(an) * g * .74;
      const gx = bx + (i - 4) * 92 + 20, gb = gy + (i % 2 ? 44 : 6) - U * .5, q = down ? f * f : ease(f), up = Math.sin(f * Math.PI) * (down ? 30 : 160), lying = f > .98, joy = A.mode === 'run' && e0 < 3.4 && e0 > 1.6; tw.unshift([mix(cx, gx, q), mix(cyy, gb, q) - up, g * .66, { seed: 580 + i, sq: lying ? .8 + Math.sin(t * 2 + i) * .02 : .74 + Math.sin(t * 2.3 + i * .6) * .012, rot: mix(an, (i % 2 ? 1 : -1) * 1.45, f), noFeet: !lying && i > 0, l: i === 8 && !down ? (joy ? 74 : 20) : -6, r: i === 8 && !down ? (joy ? 74 : 50 + Math.sin(t * 6) * 20) : -6, mouth: lying ? 'line' : f > 0 ? 'o' : joy ? 'big' : A.frac > .8 ? 'wave' : A.frac > .5 ? 'flat' : undefined, eyes: A.frac > .8 && !f ? (i % 2 ? 'wide' : 'shut') : null, ...(lying || i === 8 ? {} : { nub: null }) }]); }
    for (const q of tw) put(...q);
    if (!sm) { L.nap(c, 1120, 1225, 34, 2, 1); L.copycats(c, 1850, 1250, 34, d => .5 + .5 * Math.sin((t - d) * 1.4), 2.3, 9); L.nosy(c, c.at(.965), 1440, 84, { yaw: -.7, off: 5, seed: 21, rot: -.1, wave: true }); } motes(c, 18, 'rgba(255,232,176,.7)', 1.8, [.25, .8], 3);
  },
};
const F2 = .06;

/* ---------- the player ---------- */
const PL = { noon: forest(() => scenes.play), dusk: forest(() => scenes.play, { plate: 'clearing-dusk', sat: .78, near: [.5, .4, .5] }) }; PL.morning = forest(() => scenes.play, { tint: [1.02, 1.02, .9], sat: .74 });
const dusk = woods(() => scenes.play, { key: '#ffdcae', fill: '#8d7a94', rim: '#ffcf8c', warm: '#e0a868', cool: '#b8a4c4', dapple: .35, src: src(() => scenes.play, 1240, 560), rays: .16 }), noon = woods(() => scenes.play);
const CHEER = t => { const m = MOVES.reach.keys[1][0]; return lerpPose(m, { ...m, hip: [0, 46], armN: [30, 20], armF: [30, 20], legN: [6.5, 3], legF: [-6.5, 3], tall: 1 }, isStill() ? 1 : .5 + .5 * Math.sin(t * 6)); };
scenes.play = {
  fx: () => .5, get layers() { return PL[S.play.time]; }, get light() { return S.play.time === 'dusk' ? dusk : noon; }, get look() { return S.play.time === 'dusk' ? { lx: .1, ly: -1, shade: '#b9a59f', mouth: '#9e545c' } : { lx: .1, ly: -1, shade: '#c5c6b2' }; },
  draw(c, dt, live) {
    c.lift = small() ? 0 : 92; const P = S.play; if (live) P.frame?.(dt); const m = MOVES[P.move], a = P.over ? { pose: CHEER(c.t), v: 1 } : at(m, isStill() ? stillAt(m) : P.mt), f = P.over ? d => .5 + .5 * Math.sin((c.t - d) * 6) : valueAt(m, P.mt), en = P.over ? 1 : P.paused ? 0 : P.rest ? .4 : clamp((P.part - .55) * 1.6);
    crowd(c, f, false, { energy: en, set: 2 }); if (P.sweets) for (const s of P.sweets) candy(c.x, s.x, s.y, s.r, s.c, s.a); cast.begin(P.over ? 'cheer' : `play ${P.move} ${P.side}`, show.t);
    spirit(c, a.pose, P.over ? [] : m.props, { u: .5, flat: !P.over && FLAT(m), flip: !!P.side && !P.over, dx: P.over ? 0 : (SHIFT[P.move] || 0) * (P.side ? -1 : 1), glow: !P.rest && !P.paused && !P.over ? m.part : null, moodOf: (k, i) => P.over ? { mouth: i % 3 ? 'big' : 'gape' } : P.paused ? { eyes: 'shut', mouth: 'flat' } : a.v > .95 && k === m.part ? { mouth: P.part > .7 ? 'wave' : 'dee' } : {} });
    crowd(c, f, true, { energy: en, set: 2 }); motes(c, S.play.time === 'dusk' ? 34 : 24, S.play.time === 'dusk' ? 'rgba(255,238,150,.95)' : 'rgba(255,250,214,.75)', S.play.time === 'dusk' ? 3 : 2, [.12, .85], 6);
  },
};
