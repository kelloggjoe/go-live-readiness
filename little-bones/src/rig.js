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
// The one who demonstrates: somebody in a warm tee and shorts, inked like the creatures
// but much bigger, so that a spine's curve reads from across the room.
const DEPTH = [[7.4, 5.6], [7.8, 5], [7.8, 4.6], [8.6, 4.5], [9.6, 4.6], [9.9, 4.8], [9.4, 5], [7.8, 4.9], [5, 4.6]];
const WIDTH = [9.4, 8.6, 8.2, 8.3, 9, 9.8, 10.2, 9.6, 6.4];
export const DRESS = { skin: ['#f4d0aa', '#dba383'], hair: ['#6a4a3b', '#46312c'], tee: ['#dd7558', '#b04f3f'], shorts: ['#4f6b88', '#364c68'], shoe: ['#f6eeda', '#c3b7a5'], sock: ['#fbf5e6', '#cfc4b2'] };

export function figure(x, j, o) {
  const { ox, oy, s, t } = o, side = j.p.view === 'side', P = q => [ox + q[0] * s, oy - q[1] * s], OW = Math.max(1.3, s * .3), mood = o.face || {};
  // Every shape winds the same way, so a limb is one outline however many pieces it has
  const taper = (y, pts, rs, hem) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [P(pts[i]), P(pts[i + 1])], ra = rs[i] * s, rb = rs[i + 1] * s, an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(an), n = Math.sin(an); y.moveTo(a[0] + c * ra, a[1] + n * ra); y.arc(a[0], a[1], ra, an, an + Math.PI); y.lineTo(b[0] - c * rb, b[1] - n * rb); if (hem && i === pts.length - 2) y.quadraticCurveTo(b[0] + n * rb * .3, b[1] - c * rb * .3, b[0] + c * rb, b[1] + n * rb); else y.arc(b[0], b[1], rb, an + Math.PI, an + TAU); y.closePath(); } };
  const patch = (f, c) => { const p = new Path2D(); f(p); x.fillStyle = c; x.fill(p); }, crease = (pts, w = .22, al = .5) => { x.save(); x.globalAlpha *= al; x.strokeStyle = INK; x.lineWidth = Math.max(.8, s * w); x.lineCap = 'round'; x.beginPath(); pts.forEach((q, i) => { const [a, b] = P(q); if (!i) x.moveTo(a, b); else if (pts.length === 3 && i === 1) { const [c, d] = P(pts[2]); x.quadraticCurveTo(a, b, c, d); } else if (pts.length !== 3) x.lineTo(a, b); }); x.stroke(); x.restore(); };
  const cel = (f, [a, b], g = x, lx = LOOK.lx, ly = LOOK.ly, ink = true) => { const p = new Path2D(); f(p); g.lineJoin = 'round'; if (ink) { g.strokeStyle = INK; g.lineWidth = OW * 2; g.stroke(p); } g.fillStyle = b; g.fill(p); g.save(); g.clip(p); g.translate(lx * s * 1.5, ly * s * 1.2); g.fillStyle = a; g.fill(p); g.restore(); };
  const cut = (a, u) => [mix(a[0][0], a[1][0], u), mix(a[0][1], a[1][1], u)], low = (a, v) => [mix(a[1][0], a[2][0], v), mix(a[1][1], a[2][1], v)], chain = (a, u, v) => [a[0], cut(a, u), a[1], low(a, v), a[2]];
  const far = c => c.map(h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .84).toString(16).padStart(2, '0')).join('')), C = DRESS, F = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, far(v)]));
  const over = k => side || (Math.abs(j['arm' + k][2][0] - j.pts[5].at[0]) < 12 && j['arm' + k][2][1] < j.pts[9].at[1]), arm = (k, c, th = 1) => { const a = j['arm' + k], [hx, hy] = P(a[2]), [ex, ey] = P(a[1]), an = Math.atan2(hy - ey, hx - ex);
    cel(y => { taper(y, chain(a, .45, .3), [3.4, 3.2, 2.6, 2.6, 1.7]); const c = Math.cos(an), n = Math.sin(an); y.moveTo(hx + c * s * 5, hy + n * s * 5); y.ellipse(hx + c * s * 1.8, hy + n * s * 1.8, s * 3.2, s * 2.2, an, 0, TAU); const u = [hx + c * s * 1.4 + n * s * 2 * th, hy + n * s * 1.4 - c * s * 2 * th], q = an - .7 * th; y.moveTo(u[0] + Math.cos(q) * s * 2, u[1] + Math.sin(q) * s * 2); y.ellipse(...u, s * 2, s * .95, q, 0, TAU); }, c.skin); { const c = Math.cos(an), n = Math.sin(an); x.strokeStyle = INK; x.globalAlpha *= .55; x.lineWidth = Math.max(.7, s * .2); x.lineCap = 'round'; x.beginPath(); for (const v of [-.25, .75]) { x.moveTo(hx + c * s * 4.6 + n * s * -v * th, hy + n * s * 4.6 + c * s * v * th); x.lineTo(hx + c * s * 2.9 + n * s * -v * th, hy + n * s * 2.9 + c * s * v * th); } x.stroke(); x.globalAlpha /= .55; }
    if (th === 0) return;
    cel(y => taper(y, [a[0], cut(a, .3), cut(a, .64)], [4, 4.1, 4.5], true), c.tee); { const u = [a[1][0] - a[0][0], a[1][1] - a[0][1]], m = Math.hypot(...u) || 1, v = [-u[1] / m, u[0] / m], e = cut(a, .56); crease([add(e, v, 4), add(cut(a, .6), v, 0), add(e, v, -4)], .18, .38); } if (c === C) patch(y => { const q = add(a[0], [j.pts[6].at[0] - a[0][0], j.pts[6].at[1] - a[0][1] - 1], side ? .3 : .24), [u, v] = P(q); y.moveTo(u + s * 3.4, v); y.arc(u, v, s * 3.4, 0, TAU); }, c.tee[0]); };
  const leg = (k, c) => { const a = j['leg' + k]; cel(y => taper(y, chain(a, .4, .32), [6, 5.6, 3.9, 4.1, 2.4]), c.skin); cel(y => taper(y, [low(a, .7), a[2]], [2.9, 2.6]), c.sock);
    const rot = side ? j['foot' + k] || 0 : Math.sign(a[2][0] - j['leg' + (k === 'N' ? 'F' : 'N')][2][0]) || 1, [ax, ay] = P(a[2]); x.save(); x.translate(ax, ay); if (side) x.rotate(rot * D);
    cel(y => { if (side) { y.moveTo(-s * 3.4, -s * 1.8); y.quadraticCurveTo(0, -s * 3.2, s * 2.6, -s * 1.7); y.quadraticCurveTo(s * 8.6, -s * .8, s * 9, s * 2.7); y.lineTo(-s * 3.8, s * 2.7); y.quadraticCurveTo(-s * 4.4, 0, -s * 3.4, -s * 1.8); } else { const e = rot * s * .9; y.moveTo(e - s * 3.6, s * 2.6); y.bezierCurveTo(e - s * 4, -s * 3, e + s * 4, -s * 3, e + s * 3.8, s * 2.6); } y.closePath(); }, c.shoe);
    x.fillStyle = c === C ? '#dd7558' : '#b0583f'; if (side) x.fillRect(-s * 3.7, s * 1.7, s * 12.6, s * 1); else x.fillRect(rot * s * .9 - s * 3.6, s * 1.7, s * 7.3, s * 1); x.restore(); };
  const shorts = (k, c) => cel(y => { const a = j['leg' + k]; if (side) taper(y, [j.pts[0].at, add(j.p.hip, [0, 0]), cut(a, .3), cut(a, .66)], [6.4, 7.6, 7.1, 7], true); else for (const q of ['legN', 'legF']) { const b = j[q]; taper(y, [add(j.base, dir(j.p.lean), 1), b[0], cut(b, .3), cut(b, .62)], [7, 5.8, 5.4, 5.7], true); } }, c.shorts, x, LOOK.lx, LOOK.ly);
  // the tee follows the spine, bone by bone
  const L = [], R = []; { const a = j.pts[0], f = [Math.cos(a.a * D), -Math.sin(a.a * D)], u = dir(a.a), w = side ? [7.8, 6.4] : [10, 10]; R.push(add(add(a.at, f, w[0]), u, -3.6)); L.push(add(add(a.at, f, -w[1]), u, -3.6)); }
  for (let i = 0; i < 9; i++) { const q = j.pts[i], f = [Math.cos(q.a * D), -Math.sin(q.a * D)], wd = i < 9 ? WIDTH[i] * (i > 4 ? j.p.sw || 1 : 1) : 0, [fr, bk] = side ? DEPTH[i] : [wd, wd]; R.push(add(q.at, f, fr)); L.push(add(q.at, f, -bk)); }
  let ring = [...R, ...L.reverse()].map(P); { let a = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a < 0) ring = ring.reverse(); }
  const tee = y => ring.forEach((a, i) => { const n = ring.length, b = ring[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = ring[(i + n - 1) % n]; if (!i) y.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); y.quadraticCurveTo(...a, ...m); if (i === n - 1) y.closePath(); });
  if (side) { arm('F', F, 1); leg('F', F); shorts('F', F); leg('N', C); shorts('N', C); { const a = j.legN, h = cut(a, .12), m = cut(a, .34); crease([add(h, [0, 0], 1), add(m, [0, 1.4]), m], .2, .35); } } else { leg('F', C); leg('N', C); shorts('N', C); crease([add(j.base, [0, -4]), add(j.base, [0, -9])], .24, .7); }
  const nk = [j.pts[8].at, j.pts[10].at, add(j.pts[11].at, dir(j.pts[11].a), 2)], hr = LEN.head * 1.12 * s, [hx, hy] = P(add(j.head, dir(j.hd), -2.8));
  cel(y => taper(y, nk, [4.4, 3.7, 3.6]), [C.skin[1], C.skin[1]]); { const q = add(j.pts[10].at, dir(j.pts[10].a), -.4), [a, b] = P(q); x.save(); x.translate(a, b); x.rotate(j.pts[10].a * D); x.fillStyle = 'rgba(150,84,66,.4)'; x.beginPath(); x.ellipse(side ? s * .5 : 0, -s * .4, s * 3.4, s * 2, 0, 0, TAU); x.fill(); x.restore(); } if (!side) for (const k of ['F', 'N']) if (!over(k)) arm(k, C, 0);
  cel(y => { tee(y); if (!side) for (const k of ['F', 'N']) if (!over(k)) { const a = j['arm' + k], q = j.pts[6].at; taper(y, [[mix(a[0][0], q[0], .45), a[0][1] - .6], a[0]], [4.4, 4.2]); taper(y, [a[0], cut(a, .3), cut(a, .64)], [4.2, 4.2, 4.6], true); } }, C.tee); { const q = j.pts[0], f = [Math.cos(q.a * D), -Math.sin(q.a * D)], u = dir(q.a), g = (a, b) => add(add(q.at, f, a), u, b); if (side) { crease([g(6.6, 3), g(2, 1.5), g(-1.5, 3.6)], .2, .4); crease([g(5.6, 7), g(3, 6.4), g(1, 7.6)], .2, .3); } else { crease([g(-7.6, 4), g(-4, 1.6), g(-1.6, 2.4)], .2, .4); crease([g(7.4, 7), g(5, 5.4), g(3, 5.8)], .2, .3); } } patch(y => taper(y, [add(j.pts[7].at, dir(j.pts[7].a), -1), add(j.pts[8].at, dir(j.pts[8].a), -3.2)], side ? [5, 4] : [6.4, 4.4]), C.tee[0]); { const c = add(j.pts[8].at, dir(j.pts[8].a), .5), [a, b] = P(c); x.save(); x.translate(a, b); x.rotate(j.pts[8].a * D); x.beginPath(); x.ellipse(0, 0, s * (side ? 4.3 : 5), s * 1.5, 0, 0, Math.PI); x.strokeStyle = INK; x.lineWidth = s * 1.9; x.stroke(); x.strokeStyle = C.tee[1]; x.lineWidth = s * 1.35; x.stroke(); x.restore(); }
  // the head, with a bun that has a mind of its own
  x.save(); x.translate(hx, hy); x.rotate(j.hd * D); const r = -j.hd * D, lx = LOOK.lx * Math.cos(r) - LOOK.ly * Math.sin(r), ly = LOOK.lx * Math.sin(r) + LOOK.ly * Math.cos(r), h = (f, c, ink) => cel(f, c, x, lx, ly, ink), bob = isStill() ? 0 : Math.sin(t * 3.1) * .03, p = (y, ...v) => y.bezierCurveTo(...v.map(q => q * hr)), m = (y, a, b) => y.moveTo(a * hr, b * hr), E = mood.eyes, M = mood.mouth || 'smile';
  const cheek = (a, b) => { const g = x.createRadialGradient(a * hr, b * hr, 0, a * hr, b * hr, hr * .26); g.addColorStop(0, 'rgba(222,112,92,.3)'); g.addColorStop(1, 'rgba(222,112,92,0)'); x.fillStyle = g; x.fillRect((a - .3) * hr, (b - .3) * hr, hr * .6, hr * .6); };
  const strands = l => { x.strokeStyle = '#46312c'; x.lineCap = 'round'; for (const [i, q] of l.entries()) { x.lineWidth = hr * (i % 2 ? .035 : .05); x.beginPath(); x.moveTo(q[0] * hr, q[1] * hr); x.quadraticCurveTo(q[2] * hr, q[3] * hr, q[4] * hr, q[5] * hr); x.stroke(); } };
  h(y => { const bx = side ? -.86 : .16, by = side ? -1.06 : -1.24; m(y, bx + .4, by + bob); p(y, bx + .44, by + .34, bx - .3, by + .5, bx - .42, by + .1 + bob); p(y, bx - .54, by - .3, bx - .1, by - .5 + bob, bx + .16, by - .42 + bob); p(y, bx + .36, by - .36, bx + .42, by - .14, bx + .4, by + bob); y.closePath(); }, C.hair);
  if (side) {
    h(y => { m(y, -.4, .92); p(y, -1.2, .7, -1.24, -1.02, 0, -1.02); p(y, .66, -1.02, .92, -.56, .88, -.14); p(y, .94, 0, 1.07, .12, 1.03, .22); p(y, 1, .29, .92, .27, .9, .32); p(y, .95, .62, .72, 1.04, .34, 1.04); p(y, .06, 1.04, -.2, .98, -.4, .92); y.closePath(); }, C.skin);
    h(y => { m(y, .84, -.5); p(y, .62, -1.3, -1.06, -1.42, -1.2, -.24); p(y, -1.24, .2, -1.1, .62, -.7, .86); p(y, -.56, .6, -.5, .34, -.34, .1); p(y, -.1, .02, .06, -.2, .12, -.42); p(y, .36, -.32, .66, -.36, .84, -.5); y.closePath(); }, C.hair);
    h(y => { m(y, -.02, .22); y.ellipse(-.2 * hr, .22 * hr, hr * .17, hr * .23, -.15, 0, TAU); }, C.skin);
    cheek(.46, .34);
    strands([[.7, -.62, .3, -.5, .16, -.4], [.4, -.9, 0, -.7, -.1, -.12], [-.3, -1.1, -.9, -.8, -1.02, -.1], [-.6, .82, -.7, 1, -.92, 1.06], [-.72, .7, -.94, .84, -1.12, .82]]);
  } else {
    for (const k of [-1, 1]) h(y => { m(y, k * .94 + .15, .16); y.ellipse(k * .94 * hr, .16 * hr, hr * .15, hr * .22, 0, 0, TAU); }, C.skin);
    h(y => { m(y, .94, 0); p(y, .94, .58, .44, 1.08, 0, 1.08); p(y, -.44, 1.08, -.94, .58, -.94, 0); p(y, -.94, -.6, -.5, -1.02, 0, -1.02); p(y, .5, -1.02, .94, -.6, .94, 0); y.closePath(); }, C.skin);
    h(y => { m(y, -1.02, .18); p(y, -1.16, -.7, -.7, -1.16, 0, -1.16); p(y, .7, -1.16, 1.16, -.7, 1.02, .18); p(y, .92, -.04, .86, -.2, .78, -.36); p(y, .4, -.24, .06, -.36, -.16, -.6); p(y, -.3, -.34, -.6, -.22, -.8, -.2); p(y, -.9, -.1, -.96, .04, -1.02, .18); y.closePath(); }, C.hair);
    strands([[-.14, -.62, .3, -.5, .56, -.38], [-.2, -.64, -.36, -.46, -.62, -.34], [.1, -1.1, .66, -.94, .86, -.46], [-.12, -1.1, -.74, -.9, -.9, -.36], [.98, .1, 1.08, .3, 1, .5]]); for (const k of [-1, 1]) cheek(k * .56, .4);
  }
  x.strokeStyle = x.fillStyle = '#3a2c2a'; x.lineCap = 'round'; const blink = !isStill() && t % 4.3 < .17, eyes = side ? [.56] : [-.38, .38], mx = side ? .72 : 0, my = side ? .56 : .56;
  for (const e of eyes) { x.lineWidth = hr * .075; x.beginPath(); if (E === 'shut' || blink) { x.moveTo((e - .13) * hr, .06 * hr); x.quadraticCurveTo(e * hr, .16 * hr, (e + .13) * hr, .06 * hr); x.stroke(); } else { x.ellipse(e * hr, .05 * hr, hr * .078, hr * (E === 'tired' ? .075 : .125), 0, 0, TAU); x.fill(); if (E === 'tired') { x.lineWidth = hr * .06; x.beginPath(); x.moveTo((e - .15) * hr, -.04 * hr); x.lineTo((e + .15) * hr, -.02 * hr); x.stroke(); } }
    x.strokeStyle = '#5b4034'; x.lineWidth = hr * .07; x.beginPath(); const up = M === 'effort' ? -.035 : M === 'open' ? -.06 : 0, k = side ? 1 : -Math.sign(e); x.moveTo((e - .15) * hr, (-.24 + (E === 'tired' ? .02 : 0) + (k < 0 ? up : -up)) * hr); x.quadraticCurveTo(e * hr, (-.31 + up) * hr, (e + .15) * hr, (-.24 + (k > 0 ? up : -up)) * hr); x.stroke(); x.strokeStyle = '#3a2c2a'; }
  x.lineWidth = hr * .06; x.strokeStyle = '#6b3a36'; const w = side ? .15 : .24; x.beginPath(); if (M === 'open') { x.moveTo((mx - w) * hr, (my - .06) * hr); x.quadraticCurveTo(mx * hr, (my + .02) * hr, (mx + w) * hr, (my - .08) * hr); x.quadraticCurveTo((mx + w * .5) * hr, (my + .3) * hr, (mx - w) * hr, (my - .06) * hr); x.fillStyle = '#a8464a'; x.fill(); x.stroke(); } else if (M === 'flat') { x.moveTo((mx - w * .8) * hr, (my + .05) * hr); x.quadraticCurveTo(mx * hr, (my - .04) * hr, (mx + w * .8) * hr, (my + .06) * hr); x.stroke(); } else if (M === 'effort') { x.ellipse(mx * hr, my * hr, hr * .08, hr * .1, 0, 0, TAU); x.fillStyle = '#a8464a'; x.fill(); x.stroke(); } else { x.moveTo((mx - w) * hr, (my - .04) * hr); x.quadraticCurveTo(mx * hr, (my + .13) * hr, (mx + w) * hr, (my - .06) * hr); x.stroke(); }
  if (!side) { x.beginPath(); x.moveTo(-.03 * hr, .28 * hr); x.quadraticCurveTo(.05 * hr, .33 * hr, .08 * hr, .27 * hr); x.stroke(); } x.restore();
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
