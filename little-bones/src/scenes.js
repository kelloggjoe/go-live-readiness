// The tabs, as shots. Each has its painting, its light, someone up front doing the
// thing properly, and a good many others who are not.
import { bone, contact, candy, CANDY, clamp, mix, ease, hash, rng, key, isStill, LOOK, TAU, bal } from './sprite.js';
import { solve, figure, props, shadow, lerpPose } from './rig.js';
import { MOVES, WORKOUTS, HABITS, at } from './moves.js';
import * as L from './life.js';
import * as G from './wear.js';
import { scenes, plate, view, small, cast, show } from './show.js';

// What the controls set and the scenes read
export const S = {
  home: { u: 0, v: 0, goal: 0, clock: 0, cheer: -9 }, posture: { habit: 'sit', val: 0, auto: 0, hot: null, cheer: -9, wait: 1.9 },
  work: { move: 'chin', time: 0, next: null }, week: { stops: [], sel: 0, tx: null, tv: 0, hop: 0 }, desk: { frac: 0, down: 0, since: 0, stars: 0, mode: 'idle' },
  play: { frame: null, time: 'noon', move: 'chin', side: 0, mt: 0, energy: .2, paused: false, over: false, rest: false, part: 0, tag: '' },
};
const D = Math.PI / 180, full = (img, o = {}) => ({ img, box: (w, h) => plate(o.sc())(w, h), ...o });
const field = px => 938 - 58 * smooth(900, 1750, px) + 26 * Math.sin(px * .0021 + 1) + 14 * smooth(1900, 2400, px), smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const near = (img, sc, o = {}) => ({ img: img + '-near', when: small, box: (w, h) => { const V = view(sc(), w, h), y = V.y + 1230 * V.k; return { x: V.x, y, w: 2400 * V.k, h: Math.max(1600 * V.k, h - y + 4) }; }, ...o }); // the ground carries on under the controls
const part = (img, a, b, w, ratio, o = {}) => ({ img, box: (W, H, t) => { const V = view(o.sc(), W, H), dx = o.drift ? ((t * o.drift + (o.from || 0)) % 3400) - 700 : 0; return { x: V.x + (a + dx) * V.k, y: V.y + b * V.k, w: w * V.k, h: w * ratio * V.k }; }, ...o });
const fringe = (o = {}) => ({ img: 'fringe', kind: 2, front: true, depth: 2.2, sat: .8, box: (w, h) => { const V = view(o.sc(), w, h), W = Math.max(w * 1.12, 2400 * V.k * .8), H = W * .1375 * (small() ? 1.5 : 1); return { x: (w - W) / 2, y: (small() ? h : V.y + 1350 * V.k) - H * (small() ? .62 : o.up ?? .72), w: W, h: H }; }, ...o });
const src = (sc, a, b) => (w, h) => { const V = view(sc(), w, h); return [V.x + a * V.k, V.y + b * V.k]; };
const motes = (c, n, col, r, area, seed = 0) => { const x = c.x; for (let i = 0; i < n; i++) { const a = hash(i * 3.1 + seed), b = hash(i * 7.7 + seed), px = ((a * c.w * 1.1 + (isStill() ? 0 : c.T * (6 + b * 14)) + Math.sin(c.T * .7 + i) * 20) % (c.w * 1.1)) - c.w * .05, py = c.h * mix(area[0], area[1], b) + Math.sin(c.T * .5 + i * 2) * 16, tw = .35 + .65 * Math.max(0, Math.sin(c.T * (.6 + a) + i * 5)); x.fillStyle = col; x.globalAlpha = tw; x.beginPath(); x.arc(px, py, r * (.5 + a), 0, TAU); x.fill(); } x.globalAlpha = 1; };

/* ---------- home: the tower in the meadow ---------- */
const T24 = [...Array(5).fill(1.2), ...Array(12).fill(.98), ...Array(7).fill(.8)];
scenes.home = {
  fx: s => s ? .76 : .5, foot: 240, veil: { side: 270, col: small() ? [.3, .44, .42] : [.6, .72, .76] }, enter() { Object.assign(S.home, { u: isStill() ? 1 : 0, v: 0, goal: 0, clock: 0 }); },
  layers: [full('sky', { sc: () => scenes.home, depth: .1, sat: .85 }), part('puff-b', 0, 170, 520, .467, { sc: () => scenes.home, depth: .2, kind: 5, drift: 7, from: 2600, a: .85 }), part('puff-a', 0, 470, 560, .467, { sc: () => scenes.home, depth: .25, kind: 5, drift: 9, from: 2700, a: .9 }), part('cumulus', 780, 330, 860, .735, { sc: () => scenes.home, depth: .3, kind: 5, sat: .9 }), full('hills', { sc: () => scenes.home, depth: .55, sat: .62, blur: .6 }), full('meadow', { sc: () => scenes.home, depth: 1, kind: 1, sat: .7, tint: [1.02, .98, .92] }), near('meadow', () => scenes.home, { depth: 1, kind: 1, sat: .7, tint: [1.02, .98, .92] }), fringe({ sc: () => scenes.home, up: .46, sat: .68 })],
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
    T24.forEach((g0, i) => { const e = ease(clamp(u * 1.5 - i / 24 * .5)) + (u - a0) * .5, z = i < 5 ? 0 : i < 17 ? 1 : 2; phi += [mix(-1, -5, e), mix(7, 2.85, e), mix(1.6, -3.2, e)][z]; const an = (phi + mix(-16, -5, e) + (z === 2 ? mix(18, 0, e) : 0) + bal(t - i * .035, 3).w * (.35 + i * .1)) * D, g = g0 * unit * mix(.82, 1, e); pts.push([px + Math.sin(an) * g * .5, py - Math.cos(an) * g * .5, an, g, e]); px += Math.sin(an) * g; py -= Math.cos(an) * g; });
    pts.map((p, i) => [p, i]).reverse().forEach(([[a, b, an, g, e], i]) => { const joy = cheer > 0 && Math.sin(t * 10 - i * .55) > .2, slip = u > .8 ? bal(t - i * .035, 3).slip : 0; put(a, b, g * 1.06, { seed: i * 3 + 2, sq: .54 + (isStill() ? 0 : Math.sin(t * 2.2 + i * .5) * .012), rot: an, yaw: .5, noFeet: true, nub: -94 + (hash(i * 5) - .5) * 26, nubLen: .54, tip: .1, l: null, r: slip > .12 ? 50 + Math.sin(t * 20 + i) * 34 : joy ? 60 : -12 + Math.sin(t * 1.3 + i) * 8, mouth: slip > .12 ? ['o', 'gape', 'wave'][i % 3] : joy ? 'dee' : e < .5 ? ['flat', 'wave', 'flat', 'o'][i % 4] : undefined, eyes: slip > .12 ? (i % 4 ? 'wide' : 'shut') : e < .35 && i % 3 ? 'shut' : null }); });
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

/* ---------- somebody to watch, and everybody watching ---------- */
const HIP = 1168; // where the demonstrator's feet meet the ground, in plate units
function stage(c, o = {}) { const sm = small(), oy = c.Y(HIP - (c.lift || 0) - (o.flat ? 64 : 0)), top = sm ? o.top ?? 84 : Math.max(96, c.h * (o.hi || .15)), wide = o.flat ? 150 : 88, sc = Math.min((oy - top) / 118, (sm ? c.w : c.w * .6) / wide); return { oy, sc, ox: c.w * (sm ? .5 : c.h < 520 && o.u !== .5001 ? .68 : o.u ?? .57) + (o.dx || 0) * sc }; }
function person(c, pose, list, o = {}) {
  const { ox, oy, sc } = stage(c, o), x = c.x, j = solve(pose), q = { ox, oy, s: sc, t: c.t, face: o.face, tilt: o.tilt };
  x.save(); if (o.flip) { x.translate(ox * 2, 0); x.scale(-1, 1); LOOK.lx *= -1; } shadow(x, j, q); props(x, list, j, q, 'back'); figure(x, j, q);
  if (o.glow) { x.globalCompositeOperation = 'source-atop'; for (const p of j.pts) if (p.kind === o.glow) { const a = ox + p.at[0] * sc, b = oy - p.at[1] * sc, g = x.createRadialGradient(a, b, 0, a, b, sc * 11); g.addColorStop(0, 'rgba(255,226,140,.34)'); g.addColorStop(1, 'rgba(255,226,140,0)'); x.fillStyle = g; x.fillRect(a - sc * 11, b - sc * 11, sc * 22, sc * 22); } x.globalCompositeOperation = 'source-over'; }
  props(x, list, j, q, 'front'); x.restore(); if (o.flip) LOOK.lx *= -1; return { j, P: a => [ox + (o.flip ? -1 : 1) * a[0] * sc, oy - a[1] * sc], sc, ox, oy };
}
const putter = c => (a, b, r, o) => cast.put(c.x, c.X(a), c.Y(b), r * c.V.k, { t: c.t, ...o });
const sway = () => isStill() ? 0 : Math.sin(show.t * 1.5) * .5;
const L_loop = (t, T) => (t % T + T) % T;

/* ---------- posture: a clearing in the wood ---------- */
const woods = (sc, o = {}) => ({ sun: [.12, -1], key: '#fffbe9', fill: '#a3b8a2', rim: '#fbffd8', warm: '#e6f2b8', cool: '#cfe0d4', dapple: .55, src: src(sc, 1240, 40), bloom: .22, rays: .3, thr: .8, ...o });
function wood(c, f, front, e, mid, gap) {
  const sm = small(), l = c.at(0), R = c.at(1);
  if (!front) {
    L.parade(c, sm ? l - 40 : 800, sm ? R + 40 : 1750, a => 1006 + 5 * Math.sin(a * .01), sm ? 6 : 9, 8, 52, 11); L.parachute(c, sm ? [l + 160, 480] : [1840, 330], sm ? [l + 120, 1090] : [1760, 1080], 16, 27, 12);
    if (!sm) { L.chase(c, 860, 1010, 1030, 13, 2); c.pic('log', 2060, 1190, 620); }
    L.rows(c, [[1040, 15, sm ? l + 20 : 830, R, 47, .7], [1072, 18, sm ? l + 40 : 850, sm ? R : 1790, 54, .8]], e, mid, gap);
    if (!sm) for (let i = 0; i < 5; i++) L.fan(c, 1850 + i * 62, 1014, 24, 60 + i, e, { yaw: -.4 });
    return;
  }
  if (sm) { L.copycats(c, l + 80, 1258, 25, f, 2.5, 4); L.nap(c, R - 95, 1240, 25, 6, -1); for (let i = 0; i < 9; i++) L.fan(c, l + 40 + i * (R - l - 80) / 8, 1322 + (i % 2) * 22, 27, 80 + i, e, { grass: .9, yaw: clamp((mid - (l + 40 + i * (R - l - 80) / 8)) / 500, -.6, .6) }); return; }
  c.b(1015, 1240, 33, { seed: 350, yaw: .5, pitch: -.5, grass: 1.1, wear: G.flag('#c0574a', -1), l: 50 + Math.sin(c.t * 5) * 20, up: Math.max(0, Math.sin(c.t * 6)) * 24 * e }); L.copycats(c, 1100, 1282, 34, f, 2.3, 2); L.copycats(c, 1570, 1255, 34, f); L.nap(c, 1800, 1330, 32, 5, -1); for (let i = 0; i < 4; i++) L.fan(c, 1360 + i * 58, 1326 + (i % 2) * 14, 31, 80 + i, e, { grass: 1, yaw: -.3 }); L.nosy(c, c.at(.985), 1440, 80, { yaw: -.7, off: 2, wave: true, seed: 17, rot: -.1 });
}
scenes.posture = {
  fx: s => .5, foot: 284, veil: { col: [.34, .43, .38] }, layers: [full('clearing', { sc: () => scenes.posture, kind: 3, depth: .5, sat: .76 }), near('clearing', () => scenes.posture, { kind: 1, depth: .5, sat: .76 }), { ...fringe({ sc: () => scenes.posture, up: .36 }), tint: [.55, .68, .62] }], light: woods(() => scenes.posture), look: { lx: .1, ly: -1, shade: '#c5c6b2' }, enter() { const P = S.posture; P.val = 0; P.wait = isStill() ? 0 : 2.1; P.auto = 0; },
  draw(c, dt, live) {
    const P = S.posture, H = HABITS[P.habit], sm = small(); if (live && P.auto != null) { P.wait -= dt; if (P.wait < 0) { P.auto = isStill() ? 1 : P.auto + dt * .55; const was = P.val; P.val = ease(clamp(P.auto)); if (was < .92 && P.val >= .92) P.cheer = show.t; if (P.auto >= 1) P.auto = null; } }
    const v = P.val, ch = clamp(1 - (show.t - P.cheer) / 5), e = clamp(v * .62 + ch * .5), p = lerpPose(H.bad, H.good, v), f = () => v, o = { u: P.habit === 'sit' ? .5 : .55, dx: sm ? (P.habit === 'sit' ? -16 : 0) : 0 }, G0 = stage(c, o), mid = (G0.ox - c.V.x) / c.V.k, gap = G0.sc * 15 / c.V.k;
    wood(c, f, false, e, mid, gap); cast.begin('posture', show.t); const put = putter(c); if (sm) { L.pyramid(put, c.at(.13), 1165, 21, 3, c.t, 1, e); L.pyramid(put, c.at(.89), 1172, 21, P.habit === 'sit' ? 2 : 3, c.t, 2, e); } else L.pyramid(put, 1930, 1215, 39, 4, c.t, 1, e);
    const s = person(c, { ...p, chest: p.chest + sway() }, H.props, { ...o, tilt: mix(1.6, .1, v), glow: P.hot, face: v > .9 ? { mouth: ch > .3 ? 'open' : 'smile' } : v < .45 ? { mouth: 'flat', eyes: 'tired' } : { mouth: 'flat' } });
    // a plumb line, the one diagram in the film
    if (H.line.length) { const q = H.line.map(n => s.P(s.j[n])), x = c.x; x.lineCap = x.lineJoin = 'round'; for (const [col, w] of [['rgba(58,44,42,.75)', .95], [v > .9 ? '#fff6d6' : '#ffd0b4', .52]]) { x.strokeStyle = col; x.lineWidth = Math.max(1.6, s.sc * w); x.setLineDash([s.sc * .1, s.sc * 1.9]); x.beginPath(); q.forEach((a, i) => i ? x.lineTo(...a) : x.moveTo(...a)); x.stroke(); } x.setLineDash([]); for (const a of q) { x.beginPath(); x.arc(...a, s.sc * 1.05, 0, TAU); x.fillStyle = v > .9 ? '#fff6d6' : '#ffb79a'; x.fill(); x.strokeStyle = '#4a4038'; x.lineWidth = Math.max(1.2, s.sc * .2); x.stroke(); } }
    wood(c, f, true, e, mid, gap); motes(c, 26, 'rgba(255,250,214,.75)', 2, [.12, .85], 4);
  },
};

/* ---------- the gym: workouts and the player ---------- */
const valueAt = (m, t) => d => t - d < 0 ? 0 : at(m, t - d).v, FLAT = m => m.props?.includes('mat'), stillAt = m => m.keys[0][1] + m.keys[0][2] + m.keys[1][1] + .01;
const SHIFT = { cobra: 4, plank: 4, bridge: 3, bug: 3 }, BENCH = [985, 918, 851];
const hall = (sc, o = {}) => [full('gym', { sc, depth: .5, sat: .86, ...o }), near('gym', sc, { depth: .5, sat: .86, ...o })];
const noon = sc => ({ sun: [.35, -.94], key: '#fff6e0', fill: '#b9a998', rim: '#fff3cf', warm: '#fff0c4', cool: '#e2dcc8', dapple: 0, src: src(sc, 1900, 120), bloom: .1, rays: .1, thr: .9 });
function gym(c, f, front, e, mid, gap, big) {
  c.bare = true;  const sm = small(), l = c.at(0), R = c.at(1), up = c.lift || 0;
  if (!front) {
    if (!sm) { L.climber(c, 640, 330, 900, 24, 3); L.ledge(c, 100, 958, 15, 3, 6); c.b(545, 520, 20, { seed: 280, air: true, l: 84, r: 84, rot: Math.sin(c.t * 2.2) * .22, fl: Math.sin(c.t * 2.2) * 30, fr: Math.sin(c.t * 2.2) * 30, mouth: 'line' }); c.b(555, 740, 20, { seed: 281, air: true, rot: Math.PI + Math.sin(c.t * 1.7) * .1, l: 60, r: 60, mouth: 'dee' }); }
    else L.climber(c, c.at(.9), 330, 760, 22, 3);
    L.rows(c, [[BENCH[2] + 3, 19, 735, 2400, 52], [BENCH[1] + 3, 21, 735, 2400, 57], [BENCH[0] + 3, 23, 735, 2400, 63]], e, mid, gap);
    return;
  }
  const V = c.V; c.V = { ...V, y: V.y - up * V.k };
  if (sm) { L.ball(c, l + 60, l + 190, 1275, 24, 0); L.barbell(c, R - 130, 1268, 24, 2); for (let i = 0; i < 9; i++) L.fan(c, l + 40 + i * (R - l - 80) / 8, 1326 + (i % 2) * 20, 27, 90 + i, e, { back: i % 3 === 1 && e < .5, yaw: clamp((mid - (l + 40 + i * (R - l - 80) / 8)) / 500, -.6, .6) }); c.V = V; return; }
  if (big) { L.barbell(c, 330, 1165, 27, 2); L.ball(c, 2095, 2185, 1165, 25, 0); c.V = V; return; }
  L.barbell(c, 985, 1242, 32, 2); L.ball(c, 1700, 2030, 1290, 34, 0); L.copycats(c, 1130, 1305, 33, f, 2.4, 2);
  c.V = V; L.nosy(c, c.at(.965), 1405, 84, { yaw: -.7, off: 6, wave: true, seed: 31, rot: -.1 });
}
scenes.workouts = {
  fx: () => .5, foot: 330, veil: { col: [.42, .34, .3] }, layers: hall(() => scenes.workouts), light: noon(() => scenes.workouts), look: { lx: .35, ly: -.94, shade: '#cdbfa4' },
  draw(c, dt, live) {
    const P = S.work, m = MOVES[P.move]; if (live && cast.arrived() > .95) P.time += dt; const mt = isStill() ? stillAt(m) : P.time, a = at(m, mt), f = valueAt(m, mt); if (live && P.time > m.cycle * (m.cycle > 9 ? 1 : 2) && P.next && !isStill()) P.next();
    const o = { u: .57, hi: .19, flat: FLAT(m), dx: SHIFT[P.move] || 0 }, Z = stage(c, o), mid = (Z.ox - c.V.x) / c.V.k, gap = Z.sc * (o.flat ? 0 : 13) / c.V.k, e = .28 + a.v * .5;
    gym(c, f, false, e, mid, gap); cast.begin('gym', show.t); const put = putter(c); if (small()) { L.pyramid(put, c.at(.11), 1130, 20, 3, c.t, 1, e); L.pyramid(put, c.at(.9), 1130, 20, 3, c.t, 2, e); } else { L.pyramid(put, 1975, 1180, 38, 4, c.t, 1, e); }
    person(c, a.pose, m.props, { ...o, face: { mouth: a.v > .9 ? 'smile' : a.v > .3 ? 'effort' : 'smile' } }); gym(c, f, true, e, mid, gap); motes(c, 22, 'rgba(255,244,206,.8)', 2, [.12, .8], 9);
  },
};
const PL = { noon: hall(() => scenes.play), morning: hall(() => scenes.play, { tint: [.96, 1.0, 1.04] }), dusk: hall(() => scenes.play, { tint: [1.02, .8, .68] }) };
const LT = { noon: noon(() => scenes.play), dusk: { ...noon(() => scenes.play), key: '#ffd9ac', fill: '#94788a', rim: '#ffcf8c', warm: '#ffb56a', cool: '#c4a4bc', bloom: .26, thr: .74 } }; LT.morning = { ...LT.noon, key: '#fbf9ee', warm: '#f2f6d8' };
const CHEER = t => { const m = MOVES.reach.keys[1][0]; return lerpPose(m, { ...m, hip: [0, 46], armN: [30, 20], armF: [30, 20], legN: [6.5, 3], legF: [-6.5, 3], tall: 1 }, isStill() ? 1 : .5 + .5 * Math.sin(t * 6)); };

/* ---------- week: a railway across a shallow sea ---------- */
export const RAIL = 880, DECK = 948, WATER = 1022;
const TIES = ['#b8574c', '#5d8f8a', '#d6a548', '#7a5a86', '#6f8f4e', '#c77a4a', '#4f6f98'], COATS = ['#4a4a62', '#5c4f48', '#3f5560', '#565069', '#6a5a4c'];
// One commuter for each day, and what each has brought
const STAFF = [G.many(G.suit(COATS[0], TIES[0]), G.bowler(), G.briefcase('#8a5a3c', 1)), G.many(G.suit(COATS[1], TIES[1]), G.specs, G.paper), G.many(G.suit(COATS[2], TIES[2]), G.cup(1), G.briefcase('#5f4a42', -1)), G.many(G.suit(COATS[3], TIES[3]), G.phone(-1), G.briefcase('#7a4a40', 1)), G.many(G.suit('#a98a5e', null)), G.many(G.suit(COATS[4], TIES[5]), G.brolly('#8f4b52', 1), G.specs), G.many(G.suit(COATS[0], TIES[6]), G.bowler('#5a4a44'), G.cup(-1))];
const LOOSE = STAFF.map((_, i) => G.suit(COATS[i % 5], TIES[i], { loose: true })), JUNIOR = Array.from({ length: 7 }, (_, i) => G.many(G.suit(COATS[(i + 2) % 5], TIES[(i + 3) % 7]), [G.briefcase('#8a5a3c', 1), G.specs, G.bun(1), G.phone(1), G.cup(1), G.briefcase('#5f4a42', -1), null][i])), GUARD = G.many(G.suit('#2f5059', '#e2b75a'), G.cap()), LATE = G.many(G.suit(COATS[2], TIES[0], { loose: true }), G.bun(1)), HAT = G.bowler('#4b4038');
scenes.week = {
  fx: s => s ? .62 : .5, foot: 214, veil: { side: 0, foot: 150, col: [.44, .42, .56] }, layers: [full('dusk', { sc: () => scenes.week, kind: 4, edge: .452, depth: .4, sat: .82 }), near('dusk', () => scenes.week, { kind: 4, edge: .001, depth: .4, sat: .82 })],
  light: { sun: [.25, -.97], key: '#ecd0c6', fill: '#8f82b3', rim: '#ffd2a0', warm: '#ffc98a', cool: '#c9c0e6', water: (w, h) => { const V = view(scenes.week, w, h); return V.y + WATER * V.k; }, src: src(() => scenes.week, 1560, 590), bloom: .24, rays: .16, thr: .8 }, look: { lx: .3, ly: -.95, shade: '#b9a6b8', mouth: '#9c5664' }, enter() { const K = S.week; K.tx = null; K.tv = 0; K.door = 0; },
  draw(c, dt, live) {
    c.bare = true; const K = S.week, sm = small(), x = c.x, k = c.V.k, t = c.t, still = isStill(), sx = i => c.at(sm ? (i + .5) / 7 : .04 + (i + .5) / 7 * .92), col = sx(1) - sx(0), Q = (a, b, w, h, f, top) => { x.fillStyle = f; x.fillRect(c.X(a), c.Y(b), w * k, h * k); if (top) { x.fillStyle = top; x.fillRect(c.X(a), c.Y(b), w * k, Math.max(1, 4 * k)); } }; K.hop = Math.max(0, K.hop - dt);
    if (!sm) { L.ledge(c, 1354, 516, 6.5, 3, 4); c.b(2338, 503, 8.5, { seed: 401, air: true, l: 30 + Math.sin(t * 2) * 50, r: 30 - Math.sin(t * 2) * 50, rot: Math.sin(t * 2) * .2 }); } L.ledge(c, 2190, 541, 8, 3, 1, { slope: -5 });
    // rails just under the surface
    for (let a = c.at(-.02); a < c.at(1.02); a += 34) Q(a, RAIL + 2, 17, 14, 'rgba(38,34,80,.42)'); Q(c.at(-.1), RAIL, c.w * 1.2 / k, 5, 'rgba(62,46,88,.9)', 'rgba(222,160,140,.75)'); Q(c.at(-.1), RAIL + 15, c.w * 1.2 / k, 5, 'rgba(48,38,80,.8)', 'rgba(222,160,140,.5)');
    // the train: it waits with a door against the day you picked
    const TW = sm ? 760 : 1040, z = TW / 1600, side = K.sel > 3 ? .744 : .256, want = sx(K.sel) - side * TW; if (K.tx == null) K.tx = still ? want : c.at(-.1) - TW; if (live) { const far = want - K.tx; if (still) { K.tx = want; K.door = 1; } else { const here = Math.abs(far) < 3 && Math.abs(K.tv) < 24; K.door = clamp((K.door || 0) + (here ? 1.5 : -3) * dt); const g = K.door > .02 && !here ? 0 : Math.sign(far) * Math.min(Math.abs(far) * 1.5, 900); K.tv += clamp(g - K.tv, -760 * dt, 760 * dt); K.tx += K.tv * dt; if (here) { K.tx = want; K.tv = 0; } } }
    const sp = Math.abs(K.tv), go = clamp(sp / 260), jig = still ? 0 : Math.sin(t * 17) * go * 1.6, ty = RAIL + 14 + jig, dx = K.tx + side * TW, dy = ty - (470 - 364) * z; c.pic('train', K.tx, ty, TW, { ax: 0 });
    if (K.door > .02) { const w = 118 * z * ease(K.door), h = 242 * z; const g = x.createLinearGradient(0, c.Y(dy - h), 0, c.Y(dy)); g.addColorStop(0, '#fff0bd'); g.addColorStop(1, '#d9935c'); x.fillStyle = '#3f3440'; x.fillRect(c.X(dx - w / 2 - 3), c.Y(dy - h - 2), (w + 6) * k, (h + 2) * k); x.fillStyle = g; x.fillRect(c.X(dx - w / 2), c.Y(dy - h), w * k, h * k); if (K.door > .5) { x.save(); x.beginPath(); x.rect(c.X(dx - w / 2), c.Y(dy - h), w * k, h * k); x.clip(); c.b(dx, dy, 27 * z / .65, { seed: 455, air: true, l: -20, r: 62 + Math.sin(t * 7) * 20, mouth: 'dee', nub: null, wear: GUARD }); x.restore(); } }
    if (sp > 20) for (let i = 0; i < 6; i++) { const e = (c.T * 1.2 + i / 6) % 1; x.strokeStyle = `rgba(255,236,214,${(1 - e) * go * .7})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(c.X((K.tv > 0 ? K.tx : K.tx + TW) - Math.sign(K.tv) * e * 90), c.Y(RAIL + 16), (20 + e * 60) * k, (4 + e * 8) * k, 0, 0, TAU); x.stroke(); }
    // one long jetty of a platform, with a lamp for every day
    const W0 = c.at(-.05), WW = c.at(1.05) - W0; for (let i = 0; i <= 14; i++) { const a = sx(0) + (i / 2 - .5) * col; Q(a - 8, DECK + 30, 16, WATER - DECK - 24, '#4b3a55', null); Q(a - 8, DECK + 30, 4, WATER - DECK - 24, 'rgba(240,170,140,.35)'); }
    for (let i = 0; i < 7; i++) { const s = K.stops[i] || {}, a = sx(i) + col * .47, ly = DECK - (sm ? 172 : 196) + (still ? 0 : Math.sin(c.T * 1.4 + i) * 2), px = c.X(a - 24), py = c.Y(ly), R = 15 * k; Q(a - 3, DECK - (sm ? 210 : 236), 7, sm ? 210 : 236, '#5a4560'); Q(a - 28, DECK - (sm ? 210 : 236), 34, 6, '#5a4560'); { const g = x.createRadialGradient(px, py, 1, px, py, R * 7); g.addColorStop(0, s.lit ? 'rgba(255,220,140,.95)' : 'rgba(255,196,120,.42)'); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(px - R * 7, py - R * 7, R * 14, R * 14); } x.fillStyle = s.lit ? '#fff0b8' : '#f2c08a'; x.strokeStyle = '#4a3a4c'; x.lineWidth = Math.max(1, 2 * k); x.beginPath(); x.ellipse(px, py, R, R * 1.25, 0, 0, TAU); x.fill(); x.stroke(); }
    Q(W0, DECK - 16, WW, 26, '#a87c74'); for (let a = Math.floor(W0 / 58) * 58; a < W0 + WW; a += 58) { Q(a, DECK - 16, 54, 26, `rgba(255,214,170,${.06 + hash(a) * .2})`); Q(a + 55, DECK - 16, 2.5, 26, 'rgba(70,44,72,.6)'); } Q(W0, DECK - 16, WW, 3, '#f7c79e'); Q(W0, DECK + 10, WW, 26, '#6b4e60', '#e0a58c'); Q(W0, DECK + 30, WW, 8, 'rgba(44,30,60,.4)');
    // somebody is always late
    { const T = 17, u = L_loop(t + 3, T) / T * 1.7, a = mix(c.at(-.12), c.at(1.12), u), r = sm ? 27 : 30, s = Math.sin(t * 17), fall = u > .52 && u < .6 ? Math.sin((u - .52) / .08 * Math.PI) : 0; if (u < 1.02) { c.b(a, DECK - 8, r, { seed: 470, yaw: .75, rot: .2 + fall * 1.2, up: Math.abs(s) * r * .3, fl: s * 44, fr: -s * 44, l: 78, r: 60 + s * 20, mouth: 'gape', eyes: 'wide', wear: LATE }); for (let i = 0; i < 5; i++) { const e = L_loop(t * .8 + i / 5, 1); x.save(); x.translate(c.X(a - 30 - e * 210), c.Y(DECK - 60 - Math.sin(e * 2.6) * 90 + e * 60)); x.rotate(e * 7 + i); x.globalAlpha = 1 - e * e; x.fillStyle = '#fbf5e4'; x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(.7, 1.4 * k); x.fillRect(-9 * k, -12 * k, 18 * k, 24 * k); x.strokeRect(-9 * k, -12 * k, 18 * k, 24 * k); x.restore(); } } }
    // the morning crowd
    cast.begin('platform', show.t); const put = putter(c), r = sm ? 39 : 43, open = K.door > .6;
    for (let i = 0; i < 7; i++) {
      const s = K.stops[i] || {}, me = K.sel === i, a = sx(i) - (sm ? 6 : col * .16), hot = me && (open || K.hop > 0), hop = hot && !still ? Math.abs(Math.sin(t * 8 + i)) * r * .34 : 0, y = DECK - r * 1.42, { w, slip } = bal(t, i + 2), look = me ? 0 : clamp((dx - a) / 500, -.6, .6) * (go > .1 ? 1 : .5), q = { seed: 420 + i, even: true, nub: -6 + i * 3, nubLen: .5, yaw: look, rot: (still ? 0 : Math.sin(t * 1.6 + i * 1.3) * .035) };
      c.shade(a, DECK - 6, r, .4);
      if (!sm) { const b = sx(i) + col * .2, rr = 32, e = L_loop(t + i * 1.7, 6); c.shade(b, DECK - 8, rr, .35); put(b, DECK - 6 - rr * 1.42 - (hot && !still ? Math.abs(Math.sin(t * 9 + 1)) * 12 : 0), rr, { seed: 440 + i, yaw: e < 3 ? .5 : -.5, l: hot ? 70 : -24, r: hot ? 70 : [-30, 4, 34, 50, 24, -30, 0][i], mouth: hot ? 'dee' : undefined, rot: Math.sin(t * 1.9 + i) * .04, wear: JUNIOR[i] }); }
      if (s.rest && i !== 4) { Q(a - 34, DECK - 40, 68, 34, '#7a4a40', '#c08a68'); Q(a - 10, DECK - 46, 20, 6, '#4a3a3c'); put(a, y - 34 - hop, r * .94, { ...q, yaw: .2, rot: .16 + Math.sin(t * 1.4 + i) * .05, eyes: hot ? null : 'shut', mouth: hot ? 'dee' : 'flat', l: hot ? 66 : -44, r: hot ? 66 : -44, fl: 40, fr: -30, wear: LOOSE[i] }); continue; }
      if (i === 4) { // two of them, one coat, no questions please
        put(a, y - hop * .4, r, { ...q, face: 0, l: -30, r: hot ? 60 : 10, mouth: 'flat', eyes: slip > .1 ? 'wide' : null, wear: STAFF[4] }); put(a + w * r * .5, y - r * 2.06 - hop * .4, r * .84, { ...q, seed: 434, rot: w * .22, noFeet: true, l: 30 + Math.sin(t * (slip ? 20 : 3)) * (slip ? 40 : 8), r: 30 - Math.sin(t * (slip ? 20 : 3)) * (slip ? 40 : 8), mouth: slip > .1 ? 'gape' : 'smirk', wear: HAT }); continue; }
      const read = i === 1, wait = L_loop(t + i * 2.3, 7); put(a, y - hop, r, { ...q, l: read ? 20 : i === 2 ? -34 : i === 3 ? 44 : i === 6 ? 30 + (wait < 1 ? 26 : 0) : hot ? 66 : -30, r: read ? 20 : i === 0 || i === 3 ? -30 : i === 2 ? 34 + (wait < 1 ? 26 : 0) : i === 5 ? 22 : hot ? 66 : -30, mouth: hot ? 'dee' : i === 3 ? (wait < 4 ? 'gape' : 'line') : i === 2 ? 'wave' : read ? 'flat' : undefined, eyes: i === 2 ? 'wide' : null, wear: STAFF[i] });
    }
    if (!sm) for (const [i, a] of [.93, .97].entries()) { const b = 1215 + i * 22, bob = Math.sin(t * 1.6 + i) * 3; x.strokeStyle = 'rgba(255,220,196,.5)'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(c.X(c.at(a)), c.Y(b), 62 * k, 11 * k, 0, 0, TAU); x.stroke(); c.above(b, () => c.b(c.at(a), b + 44 + bob, 34, { seed: 460 + i, air: true, noFeet: true, yaw: i ? -.7 : .7, l: 30, r: 20, mouth: i ? 'flat' : 'dee' })); }
  },
};

/* ---------- desk: a laptop, a tower, and no work getting done ---------- */
const jar = rng(12), heap = Array.from({ length: 70 }, (_, i) => { const row = i / 8 | 0, n = i % 8; return { x: (n - 3.5) * .24 + (row % 2 ? .1 : -.06) + (jar() - .5) * .09, y: row * .2 + jar() * .05, a: jar() * 6, c: CANDY[jar() * CANDY.length | 0] }; });
const F2 = .06, LAP = { x: 1070, y: 726, z: .66 }, ON = (a, b) => [LAP.x + a * LAP.z, LAP.y + b * LAP.z];
const KEY = (row, i) => { const y0 = 484 + row * 34.5, at = (u, y) => { const e = (y - 470) / 220; return [mix(mix(120, 28, e) + 26, mix(880, 972, e) - 26, u), y]; }; return [at((i + .07) / 12, y0), at((i + .93) / 12, y0), at((i + .93) / 12, y0 + 29), at((i + .07) / 12, y0 + 29)]; };
const PENCIL = (c, a, b, len, w, rot, col = '#e0ab45') => { const x = c.x, k = c.V.k; x.save(); x.translate(c.X(a), c.Y(b)); x.rotate(rot); x.scale(k, k); const h = len / 2; x.beginPath(); x.rect(-h + 26, -w / 2, len - 26 - w * 1.9, w); x.fillStyle = col; x.fill(); x.fillStyle = 'rgba(80,40,30,.26)'; x.fillRect(-h + 26, w * .16, len - 26 - w * 1.9, w * .34); x.fillStyle = 'rgba(255,246,206,.5)'; x.fillRect(-h + 26, -w * .34, len - 26 - w * 1.9, w * .16); x.fillStyle = '#c9796f'; x.fillRect(-h, -w / 2, 17, w); x.fillStyle = '#b9b3a4'; x.fillRect(-h + 15, -w / 2, 13, w); x.beginPath(); x.moveTo(h - w * 1.9, -w / 2); x.lineTo(h, 0); x.lineTo(h - w * 1.9, w / 2); x.closePath(); x.fillStyle = '#ecd2a2'; x.fill(); x.fillStyle = '#3b3230'; x.beginPath(); x.moveTo(h - w * .6, -w * .16); x.lineTo(h, 0); x.lineTo(h - w * .6, w * .16); x.fill(); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(2.2, 1 / k); x.lineJoin = 'round'; x.beginPath(); x.moveTo(-h, -w / 2); x.lineTo(h - w * 1.9, -w / 2); x.lineTo(h, 0); x.lineTo(h - w * 1.9, w / 2); x.lineTo(-h, w / 2); x.closePath(); x.stroke(); x.restore(); };
// The drawing one of them is making: a self-portrait, one stroke
const DOODLE = u => { const a = u * TAU; if (u < .62) { const q = u / .62 * TAU - Math.PI / 2; return [Math.cos(q) * 34, Math.sin(q) * 42]; } if (u < .72) return [-12 + Math.cos(u * 60) * 3, -12 + Math.sin(u * 60) * 3]; if (u < .82) return [12 + Math.cos(u * 60) * 3, -12 + Math.sin(u * 60) * 3]; const q = (u - .82) / .18; return [-16 + q * 32, 8 + Math.sin(q * Math.PI) * 11]; };
scenes.desk = {
  fx: s => s ? .7 : .62, foot: 252, veil: { col: [.4, .36, .4] }, layers: [full('night', { sc: () => scenes.desk, depth: .5, sat: .82 }), near('night', () => scenes.desk, { depth: .5, sat: .82 })],
  light: { sun: [.6, -.8], lamp: (w, h) => { const V = view(scenes.desk, w, h); return [(V.x + 1830 * V.k) / w, (V.y + 610 * V.k) / h, 2.1, 1]; }, key: '#ffe6b4', fill: '#938b96', rim: '#ffd98a', warm: '#ffd98a', cool: '#b4c0e0', src: src(() => scenes.desk, 1830, 600), bloom: .24, rays: 0, thr: .8 }, look: { lx: .55, ly: -.83, shade: '#b9ab99', mouth: '#9a5358' },
  draw(c, dt, live) {
    c.bare = true; const A = S.desk, sm = small(), x = c.x, k = c.V.k, t = c.t, still = isStill(), gy = 1196, bx = sm ? 1842 : 1870, U = 74; { const lx = c.X(1830), ly = c.Y(1030); LOOK.long = (px, py) => py > c.Y(980) ? [px - lx, Math.max(6, py - ly)] : [0, 0]; } if (!sm) { L.ledge(c, 1590, 264, 13, 4, 3); for (let i = 0; i < 3; i++) c.b(1912, 264, 13, { seed: 520 + i, air: i > 0, up: i * 25, noFeet: i > 0, sq: .84, rot: Math.sin(t * 1.8) * .04 * i, r: i === 2 ? 80 : 10, l: 10, mouth: i === 2 ? 'gape' : 'line' }); L.parade(c, 60, 720, () => 566, 7, 9, 44, 9); c.b(1900, 424, 13, { seed: 526, air: true, l: 40 + Math.sin(t * 2) * 30, r: 40 - Math.sin(t * 2) * 30, rot: Math.sin(t * 2) * .15 }); }
    // bath time
    for (let i = 0; i < 2; i++) c.above(1066, () => c.b(938 + i * 46, 1094 + Math.sin(t * 1.4 + i * 2) * 2, 20, { seed: 530 + i, air: true, noFeet: true, nub: null, sq: .8, eyes: i ? null : 'shut', mouth: i ? 'dee' : 'line', yaw: i ? -.4 : .2, l: 40, r: 40, rot: i ? .1 : -.1 }));
    // sugar stars
    { const jx = c.X(2175), jy = c.Y(1185), jw = 180 * k, jh = jw * 1.3, r = jw * .11; contact(x, jx + jw * .1, jy + 16 * k, jw * .4, .3); const n = Math.min(70, A.stars); for (let i = 0; i < n; i++) { const e = heap[i]; candy(x, jx + clamp(e.x, -.84, .84) * jw * .44, jy - r * 1.2 - e.y * jw * .5, r, e.c, e.a); } x.beginPath(); x.moveTo(jx - jw * .36, jy - jh); x.bezierCurveTo(jx - jw * .56, jy - jh * .8, jx - jw * .5, jy - jh * .5, jx - jw * .5, jy - jh * .1); x.quadraticCurveTo(jx - jw * .5, jy, jx - jw * .38, jy); x.lineTo(jx + jw * .38, jy); x.quadraticCurveTo(jx + jw * .5, jy, jx + jw * .5, jy - jh * .1); x.bezierCurveTo(jx + jw * .5, jy - jh * .5, jx + jw * .56, jy - jh * .8, jx + jw * .36, jy - jh); x.closePath(); x.fillStyle = 'rgba(214,226,214,.17)'; x.fill(); x.strokeStyle = 'rgba(236,234,214,.7)'; x.lineWidth = Math.max(1.4, 2.6 * k); x.stroke(); x.fillStyle = '#9a714c'; x.strokeStyle = '#4a4038'; x.lineWidth = Math.max(1, 2 * k); x.beginPath(); x.roundRect(jx - jw * .41, jy - jh * 1.12, jw * .82, jh * .14, 4 * k); x.fill(); x.stroke(); c.b(2175, 1185 - 180 * 1.3 * 1.12, 24, { seed: 540, air: true, noFeet: false, yaw: -.4, pitch: .5, mouth: A.stars ? 'dee' : 'flat', fl: 18, fr: 18, up: -6 }); }
    // behind the screen, then the laptop, then what is on it
    { const s = still ? 0 : Math.sin(t * 1.3), h = c.b.bind(c); h(1240, ON(0, 24)[1] + 20 + s * 8, 25, { seed: 532, air: true, yaw: .5, l: 40, r: 40, mouth: 'dee' }); } c.pic('laptop', LAP.x, LAP.y, 1000 * LAP.z, { ax: 0, ay: 0 });
    { const P = (a, b) => { const q = ON(a, b); return [c.X(q[0]), c.Y(q[1])]; }, path = p => { x.beginPath(); p.forEach((a, i) => i ? x.lineTo(...P(...a)) : x.moveTo(...P(...a))); x.closePath(); }, z = LAP.z * k; path([[168, 44], [832, 44], [846, 438], [154, 438]]); const [, y0] = P(0, 44), [, y1] = P(0, 438), g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#6fa3b4'); g.addColorStop(.62, '#cfe0c4'); g.addColorStop(.63, '#7fa468'); g.addColorStop(1, '#4f7a55'); x.fillStyle = g; x.fill();
      // twenty suns on the screen, one put out for each slice of the time you sit
      const [sx, sy] = P(500, 214), left = 1 - A.frac; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, on = A.mode !== 'down' && left * 20 > 19.5 - i, R = 132 * z, bob = on && !still ? Math.sin(t * 2 + i) * 2 * z : 0; x.beginPath(); x.arc(sx + Math.sin(a) * (R + bob), sy - Math.cos(a) * (R + bob), 13 * z, 0, TAU); x.fillStyle = on ? '#fff0b4' : 'rgba(40,58,70,.35)'; x.fill(); if (on) { x.strokeStyle = 'rgba(90,70,40,.5)'; x.lineWidth = Math.max(.7, 2 * z); x.stroke(); } }
      const n = still ? 9 : Math.floor(t * 3.4) % 34; x.fillStyle = 'rgba(255,250,232,.94)'; x.beginPath(); x.roundRect(...P(262, 384), 476 * z, 36 * z, 10 * z); x.fill(); x.strokeStyle = '#5a5550'; x.lineWidth = Math.max(1, 4 * z); x.lineCap = 'round'; for (let i = 0; i < n; i++) if (hash(i * 3 + 1) > .16) { const [a, b] = P(280 + i * 13, 403); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 4 * z, b - (hash(i) * 14 - 3) * z, a + 8 * z, b); x.stroke(); }
      x.fillStyle = 'rgba(255,255,255,.1)'; path([[168, 44], [420, 44], [260, 438], [154, 438]]); x.fill();
      // somebody chases the pointer about, from in front
      const px = 500 + Math.sin(t * .9) * 210, py = 220 + Math.sin(t * 1.7) * 90, [ax, ay] = P(px, py); x.fillStyle = '#fffdf2'; x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(1, 4 * z); x.beginPath(); [[0, 0], [0, 46], [11, 36], [19, 54], [27, 50], [19, 33], [33, 32]].forEach(([a, b], i) => i ? x.lineTo(ax + a * z, ay + b * z) : x.moveTo(ax, ay)); x.closePath(); x.fill(); x.stroke();
      cast.begin('desk', show.t); const put = putter(c), key5 = Array.from({ length: 5 }, (_, i) => { const T = [1.05, .8, 1.3, .92, 1.5][i], v = (still ? 0 : t) / T + i * .37, n = Math.floor(v), e = v - n, pick = m => [hash(m * 7.1 + i * 13) * 4 | 0, (i * 2.35 + hash(m * 3.7 + i) * 2.4) | 0], ctr = q => { const p = KEY(q[0], Math.min(11, q[1])); return [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2 + 7]; }, A0 = ctr(pick(n)), A1 = ctr(pick(n + 1)), j = clamp((e - .35) / .65); return { i, e, on: e < .3, k: pick(n), a: mix(A0[0], A1[0], ease(j)), b: mix(A0[1], A1[1], ease(j)), up: Math.sin(j * Math.PI) }; }).sort((a, b) => a.b - b.b);
      for (const q of key5) if (q.on) { path(KEY(q.k[0], Math.min(11, q.k[1]))); x.fillStyle = 'rgba(255,226,140,.85)'; x.fill(); }
      const r = 25; for (const q of key5) { const [a, b] = ON(q.a, q.b); c.shade(a, b, r * (1 - q.up * .4), .45); put(a, b - r * 1.42 - q.up * 74, r, { seed: 540 + q.i, sq: q.on ? .84 : 1 + q.up * .1, l: q.up > .1 ? 70 : 10, r: q.up > .1 ? 70 : 10, fl: q.up * 30, fr: -q.up * 30, mouth: q.up > .3 ? ['gape', 'big', 'o', 'dee', 'line'][q.i] : q.on ? 'line' : 'dee', rot: q.i === 3 ? j360(q) : Math.sin(t * 3 + q.i) * .06 }); }
      { const [a, b] = ON(500, 672); c.b(a, b, 23, { seed: 546, rot: 1.42, sq: 1 + Math.sin(t * 1.9) * .035, eyes: 'shut', mouth: 'flat', l: -30, r: -40 }); } // asleep on the trackpad
    }
    { const e = i => [{ l: 78, r: 74, mouth: 'gape' }, {}, { l: 20 + Math.sin(t * 5) * 40 }][i] || {}; L.ledge(c, 1470, ON(0, 18)[1], 23, 3, 2, { each: e }); }
    // hanging on to a sticky note
    { const [a, b] = ON(872, 120), w = still ? 0 : Math.sin(t * 2.4) * .16 + bal(t, 6).w * .1, z = 74 * k; x.save(); x.translate(c.X(a), c.Y(b)); x.rotate(w); x.fillStyle = '#f0d267'; x.beginPath(); x.moveTo(-z / 2, 0); x.lineTo(z / 2, 0); x.quadraticCurveTo(z * .56, z * .6, z * .5, z); x.lineTo(-z * .42, z * .96); x.quadraticCurveTo(-z * .56, z * .5, -z / 2, 0); x.fill(); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(1, 2 * k); x.stroke(); x.restore(); c.b(a - Math.sin(w) * 130, b + 128, 24, { seed: 548, air: true, l: 84, r: 84, rot: w * 1.5, fl: Math.sin(t * 9) * 30, fr: -Math.sin(t * 9) * 30, mouth: 'gape', eyes: 'wide' }); }
    // the tower
    const put = putter(c);
    const down = A.mode === 'down', sag = A.frac ** 1.4, e0 = show.t - A.since, wob = isStill() ? 0 : Math.sin(t * mix(1, 5, A.frac)) * mix(.4, 3, A.frac ** 3); const tw = []; let px = bx - 8, py = gy, an = 0; { const on = clamp(cast.arrived() * 4 - 3); if (on) c.shade(bx, gy, 100, .5 * on); }
    for (let i = 0; i < 9; i++) { const g = U * [1.1, 1.1, 1.1, .98, .98, .98, .92, .82, .78][i] * mix(1, .88, sag), dl = down ? (8 - i) * F2 : i * .16, m = A.mode === 'idle' && !A.since ? 0 : clamp((e0 - dl) / (down ? .4 : .5)), f = down ? m : A.since ? 1 - m : 0; an += (sag * (i < 3 ? 1.5 : 11) + wob * .35) * D; const cx = px + Math.sin(an) * g * .36, cyy = py - Math.cos(an) * g * .36; px += Math.sin(an) * g * .74; py -= Math.cos(an) * g * .74;
      const gx = bx + (i - 4) * 92 + 20, gb = gy + (i % 2 ? 44 : 6) - U * .5, q = down ? f * f : ease(f), up = Math.sin(f * Math.PI) * (down ? 30 : 160), lying = f > .98, joy = A.mode === 'run' && e0 < 3.4 && e0 > 1.6; tw.unshift([mix(cx, gx, q), mix(cyy, gb, q) - up, g * .66, { seed: 580 + i, sq: lying ? .8 + Math.sin(t * 2 + i) * .02 : .74 + Math.sin(t * 2.3 + i * .6) * .012, rot: mix(an, (i % 2 ? 1 : -1) * 1.45, f), noFeet: !lying && i > 0, l: i === 8 && !down ? (joy ? 74 : 20) : -6, r: i === 8 && !down ? (joy ? 74 : 50 + Math.sin(t * 6) * 20) : -6, mouth: lying ? 'line' : f > 0 ? 'o' : joy ? 'big' : A.frac > .8 ? 'wave' : A.frac > .5 ? 'flat' : undefined, eyes: A.frac > .8 && !f ? (i % 2 ? 'wide' : 'shut') : null, ...(lying || i === 8 ? {} : { nub: null }) }]); }
    for (const q of tw) put(...q);
    for (const q of tw) put(...q);
    // a see-saw: one pencil, one rubber, three opinions
    { const a = sm ? 1175 : 1010, b = 1306, s = still ? .08 : Math.sin(t * 2.3) * .17, L2 = 300, r = 27; Q2(c, a, b, 62, 40, '#d98a80', '#f3b9a8'); PENCIL(c, a, b - 48, L2, 19, s); for (const q of [-1, 1]) { const y = b - 58 + Math.sin(s) * q * L2 * .4, fly = still ? 0 : Math.max(0, Math.sin(t * 2.3 + (q > 0 ? Math.PI : 0) - .9)) * 34; put(a + q * L2 * .4, y - r * 1.42 - fly, r, { seed: 560 + q, l: fly > 6 ? 78 : 20, r: fly > 6 ? 78 : 20, mouth: fly > 6 ? 'gape' : 'dee', yaw: -q * .5, rot: s, fl: fly, fr: -fly }); } const w = bal(t, 4).w; put(a + s * 14, b - 58 - r * 1.42, r * .94, { seed: 565, l: 40 + Math.sin(t * 8) * 30, r: 40 - Math.sin(t * 8) * 30, rot: -s * 1.3 + w * .2, mouth: 'o', eyes: 'wide' }); }
    // an artist at work
    { const a = sm ? 1500 : 1430, b = 1296, u = still ? 1 : clamp(L_loop(t, 13) / 9.5), T = (p, q) => [c.X(a + p * 1.25 + q * -.35), c.Y(b + q * .62)]; x.beginPath(); for (const [i, p] of [[-86, -72], [86, -72], [86, 76], [-86, 76]].entries()) i ? x.lineTo(...T(...p)) : x.moveTo(...T(...p)); x.closePath(); x.fillStyle = '#f7efda'; x.fill(); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(1, 2.2 * k); x.stroke(); x.strokeStyle = '#5b514c'; x.lineWidth = Math.max(1.2, 4 * k); x.lineCap = 'round'; x.beginPath(); for (let i = 0, was = 0; i <= u * 90; i++) { const v = i / 90, seg = v < .62 ? 0 : v < .72 ? 1 : v < .82 ? 2 : 3, p = T(...DOODLE(v)); i && seg === was ? x.lineTo(...p) : x.moveTo(...p); was = seg; } x.stroke(); const [d0, d1] = DOODLE(Math.min(u, .999)), pa = a + d0 * 1.25 - d1 * .35, pb = b + d1 * .62, sc = still || u >= 1 ? 0 : Math.sin(t * 16) * .05; PENCIL(c, pa + 34, pb - 88, 190, 18, Math.PI / 2 + .38 + sc, '#6f9a86'); put(pa + 62, pb - 50, 29, { seed: 570, over: 'l', l: 30, r: 40, yaw: -.7, rot: -.1 + sc, mouth: u >= 1 ? 'big' : 'smirk', fl: 10, fr: -10 }); if (!sm) L.fan(c, a - 150, b + 22, 26, 3, u >= 1 ? 1 : .3, { yaw: .6 }); }
    // the mouse has been stolen
    { const u = still ? 0 : Math.sin(t * .7), v = still ? 1 : Math.cos(t * .7), a = (sm ? 1800 : 1760) + u * (sm ? 80 : 110), b = 1322, d = v < 0 ? -1 : 1, z = k; x.strokeStyle = '#4a4440'; x.lineWidth = Math.max(1.4, 5 * z); x.beginPath(); x.moveTo(c.X(a - d * 40), c.Y(b - 16)); x.bezierCurveTo(c.X(a - d * 130), c.Y(b + 20), c.X(1640), c.Y(1220), c.X(1690), c.Y(1178)); x.stroke(); c.shade(a, b, 46, .4); x.save(); x.translate(c.X(a), c.Y(b)); x.scale(d * z, z); x.beginPath(); x.moveTo(-58, 0); x.bezierCurveTo(-64, -46, 10, -58, 50, -20); x.quadraticCurveTo(62, -8, 58, 0); x.closePath(); x.fillStyle = '#d8d3c0'; x.fill(); x.fillStyle = 'rgba(70,56,70,.24)'; x.beginPath(); x.moveTo(-58, 0); x.quadraticCurveTo(0, -20, 58, -6); x.lineTo(58, 0); x.fill(); x.beginPath(); x.moveTo(-58, 0); x.bezierCurveTo(-64, -46, 10, -58, 50, -20); x.quadraticCurveTo(62, -8, 58, 0); x.closePath(); x.moveTo(16, -40); x.quadraticCurveTo(24, -20, 58, -12); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(2.4, 1 / z); x.stroke(); x.restore(); put(a - d * 12, b - 40 - 27 * 1.3, 27, { seed: 572, yaw: d * .7, rot: -d * .14 - u * .1, l: 74, r: 74, mouth: 'big', fl: 40, fr: -40, wear: G.band('#c0574a') }); c.b(a - d * 130, b + 4, 24, { seed: 573, yaw: d * .8, l: 70, r: 60, rot: d * .2, fl: Math.sin(t * 18) * 40, fr: -Math.sin(t * 18) * 40, up: Math.abs(Math.sin(t * 9)) * 7, mouth: 'gape' }); }
    // timber!
    if (!sm) { const T = 26, u = L_loop(t, T) / T, a = mix(2260, 860, u), st = Math.sin(t * 9) * 3; for (const i of [-1, 1]) c.b(a + i * 92, 1238, 28, { seed: 575 + i, yaw: -.6, l: 84, r: 84, fl: Math.sin(t * 9 + i) * 30, fr: -Math.sin(t * 9 + i) * 30, mouth: i < 0 ? 'line' : 'wave' }); PENCIL(c, a, 1238 - 92 + st, 330, 20, Math.PI + Math.sin(t * 4.5) * .03, '#b8604f'); c.b(a + 10, 1238 - 102 + st, 24, { seed: 577, air: true, yaw: -.7, l: 30, r: 80, mouth: 'dee', fl: 30, fr: -20 }); L.nap(c, 2120, 1300, 34, 2, 1); L.nosy(c, c.at(.965), 1440, 84, { yaw: -.7, off: 5, seed: 21, rot: -.1, wave: true }); } motes(c, 18, 'rgba(255,232,176,.7)', 1.8, [.25, .8], 3);
  },
};
const j360 = q => q.up > .02 ? ease(clamp((q.e - .35) / .65)) * TAU : 0;
const Q2 = (c, a, b, w, h, f, top) => { const x = c.x, k = c.V.k; c.shade(a, b, w * .6, .4); x.beginPath(); x.roundRect(c.X(a - w / 2), c.Y(b - h), w * k, h * k, 6 * k); x.fillStyle = f; x.fill(); x.fillStyle = top; x.fillRect(c.X(a - w / 2) + 3 * k, c.Y(b - h) + 2 * k, (w - 6) * k, 9 * k); x.beginPath(); x.roundRect(c.X(a - w / 2), c.Y(b - h), w * k, h * k, 6 * k); x.strokeStyle = LOOK.ink; x.lineWidth = Math.max(1, 2.2 * k); x.stroke(); };

/* ---------- the player ---------- */
scenes.play = {
  fx: () => .5, foot: 250, veil: { side: 0, foot: 120, col: [.4, .32, .3] }, get layers() { return PL[S.play.time]; }, get light() { return LT[S.play.time]; }, get look() { return S.play.time === 'dusk' ? { lx: .35, ly: -.94, shade: '#c2a596', mouth: '#9e545c' } : { lx: .35, ly: -.94, shade: '#cdbfa4' }; },
  draw(c, dt, live) {
    c.lift = small() ? 0 : 92; const P = S.play; if (live) P.frame?.(dt); const m = MOVES[P.move], a = P.over ? { pose: CHEER(c.t), v: 1 } : at(m, isStill() ? stillAt(m) : P.mt), f = P.over ? d => .5 + .5 * Math.sin((c.t - d) * 6) : valueAt(m, P.mt), e = P.over ? 1 : P.paused ? .13 : P.rest ? .5 : .34 + a.v * .2 + clamp((P.part - .5) * 1.1);
    const flat = !P.over && FLAT(m), o = { u: .5001, hi: .17, flat, flip: !!P.side && !P.over, dx: P.over ? 0 : (SHIFT[P.move] || 0) * (P.side ? -1 : 1) }, Z = stage(c, o), mid = (Z.ox - c.V.x) / c.V.k, gap = Z.sc * (flat ? 0 : 13) / c.V.k;
    gym(c, f, false, e, mid, gap, true); if (P.sweets) for (const s of P.sweets) candy(c.x, s.x, s.y, s.r, s.c, s.a); cast.begin('play', show.t); const put = putter(c); if (small()) { L.pyramid(put, c.at(.11), 1130, 20, 3, c.t, 1, e); L.pyramid(put, c.at(.9), 1130, 20, 3, c.t, 2, e); } else { L.pyramid(put, 1890, 1084, 32, 4, c.t, 1, e); L.pyramid(put, 590, 1084, 32, 4, c.t, 2, e); }
    person(c, a.pose, P.over ? [] : m.props, { ...o, glow: !P.rest && !P.paused && !P.over ? m.part : null, face: P.over ? { mouth: 'open' } : P.paused ? { eyes: 'shut', mouth: 'smile' } : { mouth: a.v > .9 && P.part > .6 ? 'effort' : a.v > .3 && a.v < .9 ? 'effort' : 'smile' } });
    gym(c, f, true, e, mid, gap, true); motes(c, 24, P.time === 'dusk' ? 'rgba(255,220,150,.9)' : 'rgba(255,244,206,.8)', 2.2, [.12, .8], 6);
  },
};
