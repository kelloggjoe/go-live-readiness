// A jointed body, bent bone by bone.
// World units: ground is y = 0, up is positive, a standing figure is about 105 tall.
// Angles are in degrees: 0 points up, 90 points the way the figure faces.
import { contact, LOOK, mix, clamp, ease, TAU, isStill } from './sprite.js';
const INK = '#4a4038';

const D = Math.PI / 180, dir = a => [Math.sin(a * D), Math.cos(a * D)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
export const LEN = { thigh: 22, shin: 22, upper: 17, fore: 15.5, head: 8.6 };
// [kind, spacing, radius]; three neck, six chest, three low back stand in for 7, 12 and 5
const BONES = [...Array(3).fill(['low', 4.35, 3.3]), ...Array(6).fill(['chest', 3.7, 2.9]), ...Array(3).fill(['neck', 3, 2.35])];
export const REGION = ['low', 'low', 'low', 'chest', 'chest', 'chest', 'chest', 'chest', 'chest', 'neck', 'neck', 'neck'];

const BASE = {
  side: { hip: [0, 46.85], lean: 0, low: 26, chest: 34, curl: 22, nk: 0, hd: 0, shr: 0, armN: [176, 170], armF: [184, 176], legN: [0, 3], legF: [-1.5, 3], footN: 0, footF: 0, eb: 1, kb: 1 },
  front: { hip: [0, 46.86], lean: 0, bend: 0, hd: 0, shr: 0, sw: 1, armN: [172, 176], armF: [172, 176], legN: [6.5, 3], legF: [-6.5, 3], tall: 1, heel: 0 },
};
export const pose = (view, p = {}) => ({ view, ...BASE[view], ...p });

function ik(a, b, l1, l2, s) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || .01; const m = clamp(d, Math.abs(l1 - l2) + .2, l1 + l2 - .05);
  dx /= d; dy /= d; const al = Math.acos(clamp((l1 * l1 + m * m - l2 * l2) / (2 * l1 * m), -1, 1)) * s, c = Math.cos(al), n = Math.sin(al);
  return [add(a, [dx * c - dy * n, dx * n + dy * c], l1), add(a, [dx, dy], m)];
}

function spine(p) {
  const side = p.view === 'side', fw = side ? [Math.cos(p.lean * D), -Math.sin(p.lean * D)] : [1, 0], up = dir(p.lean);
  let at = side ? add(add(p.hip, fw, -3), up, 1.5) : add(p.hip, up, 2), phi = p.lean + (side ? 14 : 0);
  const pts = [], base = at;
  BONES.forEach(([kind, gap, r], i) => {
    if (side) phi += i < 3 ? -p.low / 3 : i < 9 ? p.chest / 6 : -p.curl / 3; else phi += p.bend / 12;
    const a = phi + (i > 8 ? p.nk || 0 : 0), v = dir(a); at = add(at, v, gap * (p.tall || 1)); pts.push({ kind, r, a, at: add(at, v, -gap * .5), i });
  });
  return { pts, base, top: at, end: phi };
}

// Turns a pose into joints.
export function solve(p) {
  let sp = spine(p), side = p.view === 'side';
  const sh = s => { const q = s.pts[6], f = [Math.cos(q.a * D), -Math.sin(q.a * D)], u = dir(q.a); return side ? [add(add(q.at, f, 3.2), u, p.shr)] : [-1, 1].map(k => add(add(q.at, f, k * 9.2 * p.sw), u, p.shr + 1.5)); };
  let S = sh(sp);
  if (p.pin) { const d = [(p.pin[0] ?? S[0][0]) - S[0][0], (p.pin[1] ?? S[0][1]) - S[0][1]]; p = { ...p, hip: add(p.hip, d) }; sp = spine(p); S = sh(sp); }
  const j = { p, ...sp, hip: p.hip };
  const arm = (a, from, s, eb, fix) => { if (fix) return [from, [fix[0], fix[1]], [fix[2], fix[3]]]; if (a.length === 2 && a.fk !== 0 && !a.w) { const e = add(from, dir(s * a[0]), LEN.upper); return [from, e, add(e, dir(s * a[1]), LEN.fore)]; } const [e, h] = ik(from, a, LEN.upper, LEN.fore, eb); return [from, e, h]; };
  if (side) {
    j.armN = arm(p.armN, S[0], 1, p.eb, p.fixN); j.armF = arm(p.armF, S[0], 1, p.eb);
    for (const k of ['N', 'F']) { const [kn, an] = ik(p.hip, p['leg' + k], LEN.thigh, LEN.shin, p['kb' + k] ?? p.kb); j['leg' + k] = [p.hip, kn, an]; j['foot' + k] = p['foot' + k]; }
  } else {
    const f = [Math.cos(p.lean * D), -Math.sin(p.lean * D)];
    j.armN = arm(p.armN, S[1], 1, -1); j.armF = arm(p.armF, S[0], -1, 1);
    const H = [add(p.hip, f, 5), add(p.hip, f, -5)]; [['N', H[0], 1], ['F', H[1], -1]].forEach(([k, h, s]) => { const [kn, an] = ik(h, p['leg' + k], LEN.thigh, LEN.shin, s); j['leg' + k] = [h, kn, an]; });
  }
  j.hd = side ? p.lean + p.hd : sp.end + p.hd; const hu = dir(j.hd), hf = [Math.cos(j.hd * D), -Math.sin(j.hd * D)];
  j.head = side ? add(add(sp.top, hu, LEN.head * .78), hf, 2.6) : add(sp.top, hu, LEN.head * .86); j.crown = add(j.head, hu, LEN.head); j.ear = side ? add(add(j.head, hf, -1.9), hu, -4.9) : j.head; j.shoulder = S[S.length - 1]; j.handN = j.armN[2]; j.foot = [j.legN[2][0] + 1, j.legN[2][1] - 1.5]; j.chestF = add(sp.pts[5].at, [Math.cos(sp.pts[5].a * D), -Math.sin(sp.pts[5].a * D)], 6);
  return j;
}

// World-space target for a hand or foot, as opposed to a pair of joint angles.
export const to = (x, y) => Object.assign([x, y], { w: 1 });

export function lerpPose(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b; const o = { view: a.view };
  let ja, jb; const ends = k => { ja ||= solve(a); jb ||= solve(b); return [ja[k][2], jb[k][2]]; };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const u = a[k], v = b[k];
    if (typeof u === 'number' && typeof v === 'number') o[k] = mix(u, v, t);
    else if (k === 'armN' || k === 'armF') { if (!!u.w === !!v.w) { o[k] = [mix(u[0], v[0], t), mix(u[1], v[1], t)]; if (u.w) o[k].w = 1; } else { const [p, q] = ends(k); o[k] = to(mix(p[0], q[0], t), mix(p[1], q[1], t)); } }
    else if (Array.isArray(u) && Array.isArray(v)) o[k] = u.map((n, i) => n == null || v[i] == null ? n ?? v[i] : mix(n, v[i], t));
    else o[k] = u ?? v;
  }
  return o;
}

/* ---- drawing ---- */
// The one who demonstrates: in a blue shirt, pale trousers and white trainers, inked like the creatures
// but much bigger, so that a spine's curve reads from across the room.
const DEPTH = [[7.4, 5.6], [7.8, 5], [7.8, 4.6], [8.6, 4.5], [9.6, 4.6], [9.9, 4.8], [9.4, 5], [7.8, 4.9], [5, 4.6]];
const WIDTH = [9.6, 9, 8.9, 9.2, 10, 10.8, 11, 10.2, 6.4];
export const DRESS = { skin: ['#f4cfac', '#d9a07f'], hair: ['#463229', '#2b1e1a'], tee: ['#9ab7ee', '#6c8ace'], shorts: ['#f3ecdb', '#cabfac'], shoe: ['#fffcf4', '#cdc8c0'], sock: ['#fffcf4', '#d5cfc6'] };
// a long sleeve, from the shoulder to a cuff at the wrist
const SLEEVE = [4.2, 4.1, 3.5, 3.2, 2.9];

export function figure(x, j, o) {
  const { ox, oy, s, t } = o, side = j.p.view === 'side', P = q => [ox + q[0] * s, oy - q[1] * s], OW = Math.max(1.3, s * .3), mood = o.face || {};
  // Every shape winds the same way, so a limb is one outline however many pieces it has
  const taper = (y, pts, rs, hem) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [P(pts[i]), P(pts[i + 1])], ra = rs[i] * s, rb = rs[i + 1] * s, an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(an), n = Math.sin(an); y.moveTo(a[0] + c * ra, a[1] + n * ra); y.arc(a[0], a[1], ra, an, an + Math.PI); y.lineTo(b[0] - c * rb, b[1] - n * rb); if (hem && i === pts.length - 2) y.quadraticCurveTo(b[0] + n * rb * .3, b[1] - c * rb * .3, b[0] + c * rb, b[1] + n * rb); else y.arc(b[0], b[1], rb, an + Math.PI, an + TAU); y.closePath(); } };
  const patch = (f, c) => { const p = new Path2D(); f(p); x.fillStyle = c; x.fill(p); }, crease = (pts, w = .22, al = .5) => { x.save(); x.globalAlpha *= al; x.strokeStyle = INK; x.lineWidth = Math.max(.8, s * w); x.lineCap = 'round'; x.beginPath(); pts.forEach((q, i) => { const [a, b] = P(q); if (!i) x.moveTo(a, b); else if (pts.length === 3 && i === 1) { const [c, d] = P(pts[2]); x.quadraticCurveTo(a, b, c, d); } else if (pts.length !== 3) x.lineTo(a, b); }); x.stroke(); x.restore(); };
  const cel = (f, [a, b], g = x, lx = LOOK.lx, ly = LOOK.ly, ink = true) => { const p = new Path2D(); f(p); g.lineJoin = 'round'; if (ink) { g.strokeStyle = INK; g.lineWidth = OW * 2; g.stroke(p); } g.fillStyle = b; g.fill(p); g.save(); g.clip(p); g.translate(lx * s * 1.5, ly * s * 1.2); g.fillStyle = a; g.fill(p); g.restore(); };
  const cut = (a, u) => [mix(a[0][0], a[1][0], u), mix(a[0][1], a[1][1], u)], low = (a, v) => [mix(a[1][0], a[2][0], v), mix(a[1][1], a[2][1], v)], chain = (a, u, v) => [a[0], cut(a, u), a[1], low(a, v), a[2]];
  const far = c => c.map(h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .84).toString(16).padStart(2, '0')).join('')), C = DRESS, F = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, far(v)]));
  const slv = a => [a[0], cut(a, .45), a[1], low(a, .4), low(a, .86)], cuff = a => { const u = [a[2][0] - a[1][0], a[2][1] - a[1][1]], m = Math.hypot(...u) || 1, v = [-u[1] / m, u[0] / m], c = low(a, .7), e = [a[1][0] - a[0][0], a[1][1] - a[0][1]], n = Math.hypot(...e) || 1, w = [-e[1] / n, e[0] / n]; crease([add(c, v, 2.9), add(low(a, .72), v, 0), add(c, v, -2.9)], .2, .55); crease([add(cut(a, .92), w, 2.6), add(cut(a, .86), w, .6), add(cut(a, .9), w, -1.2)], .2, .42); crease([add(low(a, .1), v, -3), add(low(a, .16), v, -1), add(low(a, .1), v, .8)], .18, .4); crease([add(low(a, .52), v, 2.6), add(low(a, .46), v, 1), add(low(a, .5), v, -.4)], .16, .3); };
  const over = k => side || (Math.abs(j['arm' + k][2][0] - j.pts[5].at[0]) < 12 && j['arm' + k][2][1] < j.pts[9].at[1]), arm = (k, c, th = 1) => { const a = j['arm' + k], [hx, hy] = P(a[2]), [ex, ey] = P(a[1]), an = Math.atan2(hy - ey, hx - ex);
    cel(y => { taper(y, chain(a, .45, .3), [3.4, 3.2, 2.6, 2.6, 1.7]); const c = Math.cos(an), n = Math.sin(an); y.moveTo(hx + c * s * 5, hy + n * s * 5); y.ellipse(hx + c * s * 1.8, hy + n * s * 1.8, s * 3.2, s * 2.2, an, 0, TAU); const u = [hx + c * s * 1.4 + n * s * 2 * th, hy + n * s * 1.4 - c * s * 2 * th], q = an - .7 * th; y.moveTo(u[0] + Math.cos(q) * s * 2, u[1] + Math.sin(q) * s * 2); y.ellipse(...u, s * 2, s * .95, q, 0, TAU); }, c.skin); { const c = Math.cos(an), n = Math.sin(an); x.strokeStyle = INK; x.globalAlpha *= .55; x.lineWidth = Math.max(.7, s * .2); x.lineCap = 'round'; x.beginPath(); for (const v of [-.25, .75]) { x.moveTo(hx + c * s * 4.6 + n * s * -v * th, hy + n * s * 4.6 + c * s * v * th); x.lineTo(hx + c * s * 2.9 + n * s * -v * th, hy + n * s * 2.9 + c * s * v * th); } x.stroke(); x.globalAlpha /= .55; }
    if (th === 0) return;
    cel(y => taper(y, slv(a), SLEEVE, true), c.tee); cuff(a); if (c === C) patch(y => { const q = add(a[0], [j.pts[6].at[0] - a[0][0], j.pts[6].at[1] - a[0][1] - 1], side ? .3 : .24), [u, v] = P(q); y.moveTo(u + s * 3.4, v); y.arc(u, v, s * 3.4, 0, TAU); }, c.tee[0]); };
  const leg = (k, c) => { const a = j['leg' + k]; cel(y => taper(y, chain(a, .4, .32), [6, 5.6, 3.9, 4.1, 2.4]), c.skin); cel(y => taper(y, [low(a, .7), a[2]], [2.9, 2.6]), c.sock);
    const rot = side ? j['foot' + k] || 0 : Math.sign(a[2][0] - j['leg' + (k === 'N' ? 'F' : 'N')][2][0]) || 1, [ax, ay] = P(a[2]); x.save(); x.translate(ax, ay); if (side) x.rotate(rot * D);
    cel(y => { if (side) { y.moveTo(-s * 3.4, -s * 1.8); y.quadraticCurveTo(0, -s * 3.2, s * 2.6, -s * 1.7); y.quadraticCurveTo(s * 8.6, -s * .8, s * 9, s * 2.7); y.lineTo(-s * 3.8, s * 2.7); y.quadraticCurveTo(-s * 4.4, 0, -s * 3.4, -s * 1.8); } else { const e = rot * s * .9; y.moveTo(e - s * 3.6, s * 2.6); y.bezierCurveTo(e - s * 4, -s * 3, e + s * 4, -s * 3, e + s * 3.8, s * 2.6); } y.closePath(); }, c.shoe);
    x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(.8, s * .2); x.globalAlpha *= .6; x.beginPath(); if (side) { x.moveTo(-s * 3.6, s * 1.5); x.lineTo(s * 8.6, s * 1.5); for (const i of [0, 1, 2]) { x.moveTo(s * (2.4 + i * 1.3), -s * (1.3 - i * .3)); x.lineTo(s * (1.7 + i * 1.3), -s * (.3 - i * .3)); } } else { const e = rot * s * .9; x.moveTo(e - s * 3.4, s * 1.5); x.lineTo(e + s * 3.5, s * 1.5); for (const i of [0, 1]) { x.moveTo(e - s * 1.1, s * (i * 1.1 - .9)); x.lineTo(e + s * 1.1, s * (i * 1.1 - .9)); } } x.stroke(); x.globalAlpha /= .6; if (side) { x.fillStyle = '#c9c1b6'; x.beginPath(); x.moveTo(-s * 1.6, s * .9); x.lineTo(-s * .4, -s * 1.2); x.lineTo(s * .8, -s * 1.2); x.lineTo(s * .2, s * .9); x.fill(); } x.restore(); };
  const shorts = (k, c) => cel(y => { const a = j['leg' + k]; if (side) taper(y, [j.pts[0].at, add(j.p.hip, [0, 0]), cut(a, .5), a[1], low(a, .5), low(a, .93)], [6.4, 7.6, 6.4, 5.4, 4.2, 4.6], true); else for (const q of ['legN', 'legF']) { const b = j[q]; taper(y, [add(j.base, dir(j.p.lean), 1), b[0], cut(b, .5), b[1], low(b, .5), low(b, .93)], [7, 5.9, 5.1, 4.9, 4.1, 4.6], true); } }, c.shorts, x, LOOK.lx, LOOK.ly);
  // the tee follows the spine, bone by bone
  const L = [], R = []; { const a = j.pts[0], f = [Math.cos(a.a * D), -Math.sin(a.a * D)], u = dir(a.a), w = side ? [7.8, 6.4] : [10, 10]; R.push(add(add(a.at, f, w[0]), u, -3.6)); L.push(add(add(a.at, f, -w[1]), u, -3.6)); }
  for (let i = 0; i < 9; i++) { const q = j.pts[i], f = [Math.cos(q.a * D), -Math.sin(q.a * D)], wd = i < 9 ? WIDTH[i] * (i > 4 ? j.p.sw || 1 : 1) : 0, [fr, bk] = side ? DEPTH[i] : [wd, wd]; R.push(add(q.at, f, fr)); L.push(add(q.at, f, -bk)); }
  let ring = [...R, ...L.reverse()].map(P); { let a = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a < 0) ring = ring.reverse(); }
  const tee = y => ring.forEach((a, i) => { const n = ring.length, b = ring[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = ring[(i + n - 1) % n]; if (!i) y.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); y.quadraticCurveTo(...a, ...m); if (i === n - 1) y.closePath(); });
  if (side) { arm('F', F, 1); leg('F', F); shorts('F', F); leg('N', C); shorts('N', C); { const a = j.legN, h = cut(a, .12), m = cut(a, .34); crease([add(h, [0, 0], 1), add(m, [0, 1.4]), m], .2, .35); } } else { leg('F', C); leg('N', C); shorts('N', C); crease([add(j.base, [0, -4]), add(j.base, [0, -10])], .24, .7); }
  for (const k of side ? ['N'] : ['F', 'N']) { const a = j['leg' + k]; crease([add(a[1], [-4, 1.8]), add(a[1], [-.5, .6]), add(a[1], [1.6, 1.8])], .2, .45); crease([add(a[1], [4, -1.4]), add(a[1], [1.6, -1.6]), add(a[1], [.4, -.4])], .18, .35); crease([add(cut(a, .3), [side ? -1 : 3.6, 0]), add(cut(a, .4), [1.4, 0]), cut(a, .5)], .18, .3); crease([add(low(a, .84), [-3, 1]), add(low(a, .84), [0, -.6]), add(low(a, .84), [2.2, .4])], .18, .35); }
  const nk = [j.pts[8].at, j.pts[10].at, add(j.pts[11].at, dir(j.pts[11].a), 2)], hr = LEN.head * 1.12 * s, [hx, hy] = P(add(j.head, dir(j.hd), -2.8));
  cel(y => taper(y, nk, [5, 4.5, 4.4]), [C.skin[1], C.skin[1]]); { const q = add(j.pts[10].at, dir(j.pts[10].a), -.4), [a, b] = P(q); x.save(); x.translate(a, b); x.rotate(j.pts[10].a * D); x.fillStyle = 'rgba(150,84,66,.4)'; x.beginPath(); x.ellipse(side ? s * .5 : 0, -s * .4, s * 3.4, s * 2, 0, 0, TAU); x.fill(); x.restore(); } if (!side) for (const k of ['F', 'N']) if (!over(k)) arm(k, C, 0);
  cel(y => { tee(y); if (!side) for (const k of ['F', 'N']) if (!over(k)) { const a = j['arm' + k], q = j.pts[6].at; taper(y, [[mix(a[0][0], q[0], .45), mix(a[0][1], q[1], .3) - .1], a[0]], [5, 4.2]); taper(y, slv(a), SLEEVE, true); } }, C.tee); if (!side) for (const k of ['F', 'N']) if (!over(k)) cuff(j['arm' + k]); { const q = j.pts[0], f = [Math.cos(q.a * D), -Math.sin(q.a * D)], u = dir(q.a), g = (a, b) => add(add(q.at, f, a), u, b); if (side) { crease([g(6.6, 3), g(2, 1.5), g(-1.5, 3.6)], .2, .4); crease([g(5.6, 7), g(3, 6.4), g(1, 7.6)], .2, .3); } else { crease([g(-7.6, 4), g(-4, 1.6), g(-1.6, 2.4)], .2, .4); crease([g(7.4, 7), g(5, 5.4), g(3, 5.8)], .2, .3); } } patch(y => taper(y, [add(j.pts[7].at, dir(j.pts[7].a), -1), add(j.pts[8].at, dir(j.pts[8].a), -3.2)], side ? [5, 4] : [6.4, 4.4]), C.tee[0]); { const c = add(j.pts[8].at, dir(j.pts[8].a), .2), [a, b] = P(c), fr = i => { const q = j.pts[i], f = [Math.cos(q.a * D), -Math.sin(q.a * D)]; return add(q.at, f, side ? DEPTH[i][0] - 1.7 : 0); }, dots = [7, 6, 5, 4, 3, 2, 1, 0].map(fr);
    crease(dots.map(q => add(q, [side ? -1.3 : -1.2, 0])), .18, .45); for (let i = 1; i < 8; i += 1.5) { const q = dots[Math.floor(i)], z = dots[Math.min(7, Math.ceil(i))], [u, v] = P([mix(q[0], z[0], i % 1), mix(q[1], z[1], i % 1)]); x.beginPath(); x.arc(u, v, s * .5, 0, TAU); x.fillStyle = '#f6f3ec'; x.fill(); x.strokeStyle = INK; x.lineWidth = Math.max(.6, s * .12); x.stroke(); }
    x.save(); x.translate(a, b); x.rotate(j.pts[8].a * D); const pl = (l, col) => cel(y => { l.forEach(([u, v], i) => i ? y.lineTo(u * s, v * s) : y.moveTo(u * s, v * s)); y.closePath(); }, col);
    if (side) pl([[-4.6, -2.4], [2.8, -1.7], [5.4, -.6], [4, 3.6], [.6, 1.2], [-4.9, .8]], C.tee); else { x.fillStyle = C.skin[1]; x.beginPath(); x.moveTo(-s * 3.4, -s * 1.2); x.lineTo(s * 3.4, -s * 1.2); x.lineTo(0, s * 4.4); x.fill(); for (const k of [-1, 1]) pl([[k * 4.9, -2.7], [k * 5.5, -.2], [k * 3.6, 4.2], [k * .3, 3.4], [k * 3.2, -.4]], C.tee); } x.restore(); }
  // the head, short dark hair that waves on top
  x.save(); x.translate(hx, hy); x.rotate(j.hd * D); x.scale(side ? .95 : .89, 1.03); const r = -j.hd * D, lx = LOOK.lx * Math.cos(r) - LOOK.ly * Math.sin(r), ly = LOOK.lx * Math.sin(r) + LOOK.ly * Math.cos(r), h = (f, c, ink) => cel(f, c, x, lx, ly, ink), p = (y, ...v) => y.bezierCurveTo(...v.map(q => q * hr)), m = (y, a, b) => y.moveTo(a * hr, b * hr), E = mood.eyes, M = mood.mouth || 'smile';
  const cheek = (a, b) => { const g = x.createRadialGradient(a * hr, b * hr, 0, a * hr, b * hr, hr * .26); g.addColorStop(0, 'rgba(222,112,92,.2)'); g.addColorStop(1, 'rgba(222,112,92,0)'); x.fillStyle = g; x.fillRect((a - .3) * hr, (b - .3) * hr, hr * .6, hr * .6); };
  const strands = l => { x.strokeStyle = 'rgba(38,24,20,.6)'; x.lineCap = 'round'; for (const [i, q] of l.entries()) { x.lineWidth = hr * (i % 2 ? .03 : .042); x.beginPath(); x.moveTo(q[0] * hr, q[1] * hr); x.quadraticCurveTo(q[2] * hr, q[3] * hr, q[4] * hr, q[5] * hr); x.stroke(); } };
  const blow = isStill() ? 0 : Math.sin(t * 1.9) * .035 + Math.sin(t * 3.7 + 1) * .018 + (o.whip || 0), hair = f => { x.save(); x.transform(1, 0, -blow, 1, -blow * hr * .5, 0); f(); x.restore(); };
  if (side) {
    h(y => { m(y, -.4, .92); p(y, -1.2, .7, -1.24, -1.02, 0, -1.02); p(y, .66, -1.02, .92, -.56, .88, -.14); p(y, .96, 0, 1.12, .14, 1.08, .24); p(y, 1.04, .32, .92, .28, .9, .34); p(y, .94, .56, 1, .84, .84, 1.06); p(y, .72, 1.2, .42, 1.16, .26, 1.12); p(y, 0, 1.06, -.2, 1, -.4, .92); y.closePath(); }, C.skin);
    hair(() => h(y => { m(y, .82, -.5); p(y, 1.02, -.78, .9, -1.12, .62, -1.12); p(y, .52, -1.34, .16, -1.38, .02, -1.24); p(y, -.2, -1.4, -.56, -1.3, -.66, -1.1); p(y, -1, -1, -1.18, -.5, -1.1, -.06); p(y, -1.08, .3, -.98, .56, -.74, .74); p(y, -.6, .6, -.5, .34, -.4, .1); p(y, -.3, .1, -.02, .34, .04, .2); p(y, .06, -.1, .08, -.3, .2, -.46); p(y, .36, -.38, .62, -.4, .82, -.5); y.closePath(); }, C.hair));
    h(y => { m(y, -.02, .22); y.ellipse(-.2 * hr, .22 * hr, hr * .17, hr * .23, -.15, 0, TAU); }, C.skin);
    cheek(.46, .34);
    hair(() => strands([[.62, -1.02, .48, -.86, .64, -.66], [.04, -1.16, -.18, -.98, -.02, -.74], [-.62, -1, -.8, -.7, -.66, -.42], [-.94, -.2, -.96, .12, -.8, .4]]));
  } else {
    for (const k of [-1, 1]) h(y => { m(y, k * .94 + .15, .16); y.ellipse(k * .94 * hr, .16 * hr, hr * .15, hr * .22, 0, 0, TAU); }, C.skin);
    h(y => { m(y, .94, 0); p(y, .93, .5, .8, .88, .4, 1.13); p(y, .2, 1.23, -.2, 1.23, -.4, 1.13); p(y, -.8, .88, -.93, .5, -.94, 0); p(y, -.94, -.6, -.5, -1.02, 0, -1.02); p(y, .5, -1.02, .94, -.6, .94, 0); y.closePath(); }, C.skin);
    hair(() => h(y => { m(y, -.94, .1); p(y, -1.04, -.2, -1.08, -.56, -.94, -.8); p(y, -.92, -1.06, -.66, -1.2, -.48, -1.14); p(y, -.3, -1.34, -.02, -1.36, .16, -1.27); p(y, .4, -1.36, .68, -1.22, .74, -1.02); p(y, .94, -.96, 1.04, -.7, .98, -.5); p(y, 1.04, -.2, 1, 0, .94, .1); p(y, .92, -.1, .87, -.26, .8, -.44); p(y, .74, -.56, .66, -.64, .54, -.68); p(y, .36, -.52, .12, -.5, -.04, -.62); p(y, -.2, -.48, -.5, -.42, -.76, -.46); p(y, -.86, -.26, -.9, -.1, -.94, .1); y.closePath(); }, C.hair));
    hair(() => strands([[-.48, -1.06, -.76, -.86, -.58, -.6], [.12, -1.18, -.08, -.96, .18, -.68], [.54, -1.1, .34, -.94, .6, -.74]])); for (const k of [-1, 1]) cheek(k * .56, .4);
  }
  x.strokeStyle = x.fillStyle = '#3a2c2a'; x.lineCap = 'round'; const blink = !isStill() && t % 4.3 < .17, eyes = side ? [.56] : [-.38, .38], mx = side ? .7 : 0, my = .62;
  for (const e of eyes) { x.lineWidth = hr * .075; x.beginPath(); if (E === 'shut' || blink) { x.moveTo((e - .13) * hr, .06 * hr); x.quadraticCurveTo(e * hr, .16 * hr, (e + .13) * hr, .06 * hr); x.stroke(); } else { x.ellipse(e * hr, .05 * hr, hr * .078, hr * (E === 'tired' ? .075 : .125), 0, 0, TAU); x.fill(); if (E === 'tired') { x.lineWidth = hr * .06; x.beginPath(); x.moveTo((e - .15) * hr, -.04 * hr); x.lineTo((e + .15) * hr, -.02 * hr); x.stroke(); } }
    x.strokeStyle = '#38271f'; x.lineWidth = hr * .07; x.beginPath(); const up = M === 'effort' ? -.035 : M === 'open' ? -.06 : 0, k = side ? 1 : -Math.sign(e); x.moveTo((e - .18) * hr, (-.24 + (E === 'tired' ? .02 : 0) + (k < 0 ? up : -up)) * hr); x.quadraticCurveTo(e * hr, (-.31 + up) * hr, (e + .18) * hr, (-.24 + (k > 0 ? up : -up)) * hr); x.stroke(); x.strokeStyle = '#3a2c2a'; }
  x.lineWidth = hr * .06; x.strokeStyle = '#6b3a36'; const w = side ? .15 : .24; x.beginPath(); if (M === 'open') { x.moveTo((mx - w) * hr, (my - .06) * hr); x.quadraticCurveTo(mx * hr, (my + .02) * hr, (mx + w) * hr, (my - .08) * hr); x.quadraticCurveTo((mx + w * .5) * hr, (my + .3) * hr, (mx - w) * hr, (my - .06) * hr); x.fillStyle = '#a8464a'; x.fill(); x.stroke(); } else if (M === 'flat') { x.moveTo((mx - w * .8) * hr, (my + .05) * hr); x.quadraticCurveTo(mx * hr, (my - .04) * hr, (mx + w * .8) * hr, (my + .06) * hr); x.stroke(); } else if (M === 'effort') { x.ellipse(mx * hr, my * hr, hr * .08, hr * .1, 0, 0, TAU); x.fillStyle = '#a8464a'; x.fill(); x.stroke(); } else { const v = side ? .17 : .27; x.moveTo((mx - v) * hr, (my - .01) * hr); x.quadraticCurveTo(mx * hr, (my + (side ? .13 : .17)) * hr, (mx + v) * hr, (my - .04) * hr); x.stroke(); x.lineWidth = hr * .035; x.beginPath(); for (const e of side ? [-1] : [-1, 1]) { x.moveTo((mx + e * (v + .05)) * hr, (my - .07) * hr); x.quadraticCurveTo((mx + e * (v + .075)) * hr, my * hr, (mx + e * (v + .01)) * hr, (my + .05) * hr); } x.stroke(); }
  if (!side) { x.beginPath(); x.moveTo(.07 * hr, .06 * hr); x.quadraticCurveTo(.1 * hr, .2 * hr, .15 * hr, .3 * hr); x.quadraticCurveTo(.06 * hr, .39 * hr, -.08 * hr, .33 * hr); x.stroke(); } x.restore();
  if (side) arm('N', C, 1); else for (const [k, th] of [['F', -1], ['N', 1]]) if (over(k)) arm(k, C, th);
}

/* ---- props, in the same units ---- */
export function props(x, list, j, o, layer) {
  const { ox, oy, s } = o, P = (a, b) => [ox + a * s, oy - b * s], box = (a, b, w, h, c, d) => { const [px, py] = P(a, b + h); x.fillStyle = c; x.fillRect(px, py, w * s, h * s); if (d) { x.fillStyle = d; x.fillRect(px, py, w * s, s * .7); } x.strokeStyle = INK; x.lineWidth = Math.max(1.1, s * .2); x.strokeRect(px, py, w * s, h * s); };
  for (const n of list || []) {
    if (n === 'stool' && layer === 'back') { box(-15, 0, 2.6, 21, '#7a5a40'); box(1, 0, 2.6, 21, '#8f6c4b'); box(-13, 8, 15, 2, '#7a5a40'); box(-18, 19.5, 25, 3.2, '#b48a5e', '#d4b283'); }
    if (n === 'chair' && layer === 'back') { box(-17, 0, 2.8, 60, '#7a5a40'); box(3, 0, 2.6, 21, '#8f6c4b'); box(-19, 42, 6, 19, '#b48a5e', '#d4b283'); box(-18, 19.5, 26, 3.2, '#b48a5e', '#d4b283'); }
    if (n === 'desk' && layer === 'back') { box(42, 0, 3, 36, '#7a5a40'); box(12, 0, 2.6, 36, '#8f6c4b'); box(6, 35, 44, 3, '#b48a5e', '#d4b283'); box(36, 38, 5, 18, '#4b6a72'); box(32, 38, 13, 1.6, '#4b6a72'); box(35, 55, 4, 24, '#35525c'); box(34.4, 56.5, 1.4, 21, '#c5eef0'); box(9, 38, 13, 1.4, '#d8d3c0'); }
    if (n === 'wall' && layer === 'back') { box(-40, 2, 80, 112, '#cbb98f'); for (let i = 1; i < 6; i++) { const [a, b] = P(-40 + i * 80 / 6, 114); x.fillStyle = '#8f6c4b'; x.fillRect(a - s * .5, b, s, 112 * s); } for (let i = 1; i < 5; i++) { const [a, b] = P(-40, 2 + i * 22.4); x.fillRect(a, b - s * .5, 80 * s, s); } x.strokeStyle = '#6a4e38'; x.lineWidth = s * 2.4; const [a, b] = P(-40, 114); x.strokeRect(a, b, 80 * s, 112 * s); }
    if (n === 'post' && layer === 'back') { box(12, 0, 6, 122, '#8f6c4b'); const [a, b] = P(12.4, 121); x.fillStyle = 'rgba(255,220,160,.4)'; x.fillRect(a, b, s * 1.4, 120 * s); }
    if (n === 'mat' && layer === 'back') { const [a, b] = P(-66, 1.2), w = 132 * s, h = 7.5 * s; x.fillStyle = 'rgba(24,60,34,.3)'; x.beginPath(); x.ellipse(a + w / 2, b + h, w * .54, h * .5, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(a + 5 * s, b - 1.5 * s); x.lineTo(a + w - 5 * s, b - 1.5 * s); x.lineTo(a + w, b + h - s); x.lineTo(a, b + h - s); x.closePath(); x.fillStyle = '#cfc290'; x.fill(); x.strokeStyle = INK; x.lineWidth = Math.max(1.1, s * .2); x.stroke(); x.save(); x.clip(); x.fillStyle = '#bdae78'; for (let i = 0; i < 44; i++) x.fillRect(a + i * w / 44, b - 2 * s, s * .7, h + 3 * s); x.fillStyle = '#9c5a4c'; x.fillRect(a, b + h - 2.6 * s, w, 2 * s); x.fillRect(a, b - 1.6 * s, w, 1 * s); x.restore(); }
    if (n === 'band' && layer === 'front') { const [a, b] = P(...j.armF[2]), [c, d] = P(...j.armN[2]), len = Math.abs(c - a); x.strokeStyle = INK; x.lineWidth = s * 2.2; for (const pass of [0, 1]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2, (b + d) / 2 + Math.max(0, 22 * s - len) * .5, c, d); x.stroke(); x.strokeStyle = '#b8604f'; x.lineWidth = s * 1.35; } }
    if (n === 'box' && layer === 'front' ) { const h = [(j.armN[2][0] + j.armF[2][0]) / 2, j.armN[2][1]]; box(h[0] - 5, h[1] - 9, 15, 12, '#b48a5e', '#d4b283'); box(h[0] + 1, h[1] - 9, 3, 12, '#cba274'); }
    if (n === 'phone' && layer === 'front') { const h = j.armN[2], [a, b] = P(h[0] + 1.5, h[1] + 2); x.save(); x.translate(a, b); x.rotate(.5 * (o.tilt ?? 1)); x.fillStyle = '#35525c'; x.strokeStyle = INK; x.lineWidth = s * .35; x.fillRect(-s, -s * 4.5, s * 2, s * 8); x.strokeRect(-s, -s * 4.5, s * 2, s * 8); x.fillStyle = '#d4f3ee'; x.fillRect(-s * 1.1, -s * 3.8, s * .6, s * 6.5); x.restore(); }
  }
}

export function shadow(x, j, o) {
  const { ox, oy, s } = o, q = [j.legN[2], j.legF[2], j.hip, j.head, ...(j.p.view === 'side' ? [j.armN[2]] : [])]; let a = 1e9, b = -1e9; for (const p of q) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
  contact(x, ox + (a + b) / 2 * s, oy + s - (j.p.view === 'side' ? 0 : clamp(Math.min(j.legN[2][1], j.legF[2][1]) - 2, 0, 9) * s), ((b - a) / 2 + 12) * s / 1.5, .4);
}
export { ease };
