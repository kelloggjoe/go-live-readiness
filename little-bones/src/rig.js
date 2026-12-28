// A jointed body whose spine is made of little bones.
// World units: ground is y = 0, up is positive, a standing figure is about 105 tall.
// Angles are in degrees: 0 points up, 90 points the way the figure faces.
import { bone, contact, hash, LOOK, mix, clamp, ease, TAU, isStill } from './sprite.js';
const INK = '#4a4038';

const D = Math.PI / 180, dir = a => [Math.sin(a * D), Math.cos(a * D)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
export const LEN = { thigh: 22, shin: 22, upper: 14, fore: 13, head: 8.6 };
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
  j.head = side ? add(add(sp.top, hu, LEN.head * .78), hf, 2.6) : add(sp.top, hu, LEN.head * .86); j.crown = add(j.head, hu, LEN.head); j.ear = side ? add(j.head, hf, -4.6) : j.head; j.shoulder = S[S.length - 1]; j.handN = j.armN[2]; j.foot = [j.legN[2][0] + 1, j.legN[2][1] - 1.5]; j.chestF = add(sp.pts[5].at, [Math.cos(sp.pts[5].a * D), -Math.sin(sp.pts[5].a * D)], 6);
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
// The one who demonstrates is a big, milky forest spirit. You can see straight
// through to the little bones holding it up, which is rather the point.
const DEPTH = [[7.2, 4.8], [7.8, 4.2], [7.8, 3.9], [8.6, 3.9], [9.8, 4.1], [10.3, 4.4], [9.8, 4.7], [8, 4.6], [5.6, 4.2], [4.2, 3.6], [4, 3.2], [4.2, 3.2]];
const WIDTH = [9.2, 8.2, 7.4, 7.6, 8.6, 9.6, 10.2, 9.9, 7, 4.3, 3.8, 3.8];
const pad = [0, 1].map(() => document.createElement('canvas'));
export const SPIRIT = { body: '#eef3df', deep: '#bccdb6', line: '#56624f', rim: '#fff6d0', milk: .86 };

export function figure(x, j, o) {
  const { ox, oy, s, t, put = bone, moodOf = () => null, alpha = 1 } = o, side = j.p.view === 'side', d = x.dpr || 1, P = q => [ox + q[0] * s, oy - q[1] * s], cv = x.canvas;
  for (const c of pad) if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
  const taper = (y, pts, rs, g) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [P(pts[i]), P(pts[i + 1])], ra = rs[i] * s + g, rb = rs[i + 1] * s + g, an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(an), n = Math.sin(an); y.beginPath(); y.moveTo(a[0] + c * ra, a[1] + n * ra); y.arc(a[0], a[1], ra, an, an + Math.PI); y.lineTo(b[0] - c * rb, b[1] - n * rb); y.arc(b[0], b[1], rb, an + Math.PI, an + TAU); y.closePath(); y.fill(); } };
  const foot = (an, rot) => (y, g) => { const [a, b] = P(an); y.save(); y.translate(a, b); y.rotate(side ? rot * D : 0); y.beginPath(); if (side) y.ellipse(s * 2.8, s * .8, s * 6 + g, s * 2.2 + g, 0, 0, TAU); else { const k = rot, w = s * 3.9 + g, u = s * 2.6 + g; y.transform(1, 0, 0, 1, k * s * 1.1, 0); y.moveTo(-w, s * 1.2); y.bezierCurveTo(-w, -u, w * (1 + k * .15), -u * (1 - k * .1), w * (1 + k * .1), s * 1.4); y.quadraticCurveTo(w, u, w * .6, u); y.lineTo(-w * .6, u); y.quadraticCurveTo(-w, u, -w, s * 1.2); y.closePath(); } y.fill(); y.restore(); };
  const hand = (h, e, thumb) => (y, g) => { const [a, b] = P(h), [c, k] = P(e), an = Math.atan2(b - k, a - c); y.save(); y.translate(a, b); y.rotate(an); y.beginPath(); y.ellipse(s * 1.8, 0, s * 3.4 + g, s * 2.1 + g, 0, 0, TAU); y.fill(); y.beginPath(); y.ellipse(s * 1.6, -s * 1.9 * thumb, s * 2 + g, s * .95 + g, -.6 * thumb, 0, TAU); y.fill(); y.restore(); };
  // limbs with a bit of muscle on them: root, middle, joint, calf, tip
  const chain = (a, u, v) => [a[0], [mix(a[0][0], a[1][0], u), mix(a[0][1], a[1][1], u)], a[1], [mix(a[1][0], a[2][0], v), mix(a[1][1], a[2][1], v)], a[2]], armR = [3.7, 3.3, 2.6, 2.7, 1.6], legR = [6.3, 5.7, 3.8, 4.1, 2.1];
  const arm = (k, th = 1) => { const a = j['arm' + k]; return [(y, g) => taper(y, chain(a, .45, .3), armR, g), hand(a[2], a[1], th)]; }, leg = k => { const a = j['leg' + k]; return [(y, g) => taper(y, chain(a, .4, .32), legR, g), foot(a[2], side ? j['foot' + k] || 0 : Math.sign(a[2][0] - j['leg' + (k === 'N' ? 'F' : 'N')][2][0]) || 1)]; };
  const L = [], R = [], hp = side ? j.p.hip : j.base, up = dir(j.p.lean), f0 = [Math.cos(j.p.lean * D), -Math.sin(j.p.lean * D)];
  if (side) { L.push(add(add(hp, f0, -7.2), up, -4)); R.push(add(add(hp, f0, 5.8), up, -4)); } else { L.push(add(add(hp, f0, -9), up, -6)); R.push(add(add(hp, f0, 9), up, -6)); }
  j.pts.forEach((q, i) => { const f = [Math.cos(q.a * D), -Math.sin(q.a * D)], [fr, bk] = side ? DEPTH[i] : [WIDTH[i] * (i > 4 && i < 9 ? j.p.sw : 1), WIDTH[i] * (i > 4 && i < 9 ? j.p.sw : 1)]; R.push(add(q.at, f, fr)); L.push(add(q.at, f, -bk)); });
  const ring = [...R, ...L.reverse()].map(P), [hx, hy] = P(j.head), hr = LEN.head * 1.06 * s;
  const grown = (y, g) => { if (g) { y.lineWidth = g * 2; y.stroke(); } y.fill(); };
  const torso = (y, g) => { y.beginPath(); const n = ring.length; for (let i = 0; i <= n; i++) { const a = ring[i % n], b = ring[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? y.quadraticCurveTo(a[0], a[1], m[0], m[1]) : y.moveTo(m[0], m[1]); } y.closePath(); grown(y, g); };
  const head = (y, g) => { y.save(); y.translate(hx, hy); y.rotate(j.hd * D); y.beginPath(); if (side) { y.moveTo(-hr * .3, hr * .95); y.bezierCurveTo(-hr * 1.32, hr * .66, -hr * 1.3, -hr * 1.05, 0, -hr * 1.05); y.bezierCurveTo(hr * .74, -hr * 1.05, hr * .96, -hr * .5, hr * .9, -hr * .12); y.quadraticCurveTo(hr * 1.38, hr * .1, hr * .94, hr * .3); y.quadraticCurveTo(hr * 1, hr * .92, hr * .34, hr * 1); } else y.ellipse(0, 0, hr * .94, hr * 1.02, 0, 0, TAU); y.closePath(); grown(y, g); y.restore(); };
  // Lay a group down as one cel: a single contour round it, then a thin wash of body
  const M = x.getTransform(), U = M.transformPoint({ x: ox - s * 78, y: oy - s * 134 }), V = M.transformPoint({ x: ox + s * 78, y: oy + s * 12 }), bx = Math.max(0, Math.floor(Math.min(U.x, V.x))), by = Math.max(0, Math.floor(U.y)), bw = Math.min(cv.width, Math.ceil(Math.max(U.x, V.x))) - bx, bh = Math.min(cv.height, Math.ceil(V.y)) - by;
  const lay = (parts, dim, milk, root) => { // root: where a limb joins the body, so no line is drawn across the joint
    if (bw < 1 || bh < 1) return; const OW = Math.max(1.3, s * .28);
    const [A, B] = pad.map(c => { const y = c.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'source-over'; y.clearRect(bx, by, bw, bh); y.setTransform(x.getTransform()); y.lineJoin = 'round'; return y; });
    A.fillStyle = A.strokeStyle = SPIRIT.line; parts.forEach(p => p(A, OW * .5)); A.globalCompositeOperation = 'destination-out'; A.fillStyle = A.strokeStyle = '#000'; for (const p of parts) { A.save(); p(A, 0); A.restore(); } // contour only
    A.globalCompositeOperation = 'source-atop'; A.fillStyle = A.strokeStyle = SPIRIT.rim; A.fillRect(ox - s * 90, oy - s * 150, s * 180, s * 180); A.fillStyle = A.strokeStyle = SPIRIT.line; A.save(); A.translate(-LOOK.lx * OW * 1.5, -LOOK.ly * OW * 1.5); parts.forEach(p => p(A, OW * .5)); A.restore(); // pale where the light catches it
    if (root) { const [a, b] = P(root); for (const y of [A, B]) { const g = y.createRadialGradient(a, b, s * 3.4, a, b, s * 6.4); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); y.rootFade = g; } }
    const shape = (dx, dy, c) => { B.fillStyle = B.strokeStyle = c; B.save(); B.translate(dx, dy); parts.forEach(p => p(B, 0)); B.restore(); };
    shape(0, 0, SPIRIT.deep); B.globalCompositeOperation = 'source-atop'; shape(LOOK.lx * s * 1.5, LOOK.ly * s * 1.2, SPIRIT.body);
    if (root) for (const y of [A, B]) { const [a, b] = P(root); y.globalCompositeOperation = 'destination-out'; y.fillStyle = y.rootFade; y.beginPath(); y.arc(a, b, s * 6.4, 0, TAU); y.fill(); }
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha * milk; x.drawImage(pad[1], bx, by, bw, bh, bx, by, bw, bh); x.globalAlpha = alpha * dim; x.drawImage(pad[0], bx, by, bw, bh, bx, by, bw, bh); x.restore(); };
  if (side) { lay(arm('F'), .55, SPIRIT.milk * .66); lay(leg('F'), .6, SPIRIT.milk * .72); }
  // a sprout on the crown: the part that wants to grow taller
  { const [cx, cy] = P(j.crown), sw = Math.sin(t * 1.7) * .1; x.save(); x.globalAlpha = alpha; x.translate(cx, cy); x.rotate(j.hd * D + sw); x.strokeStyle = '#4b5a37'; x.lineWidth = s * .55; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, s * .6); x.quadraticCurveTo(s * .4, -s * 2, 0, -s * 3.8); x.stroke(); for (const k of [-1, 1]) { x.save(); x.translate(0, -s * 3.6); x.rotate(k * .95 + sw * k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * 2, -s * 2.2, 0, -s * 5.4); x.quadraticCurveTo(-s * 2, -s * 2.2, 0, 0); x.fillStyle = k > 0 ? '#9dbb62' : '#789a4c'; x.fill(); x.strokeStyle = '#4b5a37'; x.lineWidth = Math.max(1, s * .16); x.stroke(); x.restore(); } x.restore(); }
  lay([torso, head, ...leg('N'), ...(side ? [] : [...leg('F'), ...arm('F', -1), ...arm('N', 1)])], .95, SPIRIT.milk);
  // the bones: spine, big joints, and whoever is steering
  const b1 = (q, r, p, id) => { const [a, b] = P(q); put(x, a, b, r * s, { t, ...p, ...moodOf(id) }, alpha); };
  if (side) for (const [k, n] of [['legN', 1], ['legN', 0]]) b1(j[k][n], n ? 2.9 : 3.5, { seed: 60 + n, sq: .94, noFeet: 1, nub: 0, nubLen: .3, yaw: .5, rot: .1, r: null, l: null }, 'joint'); else for (const k of ['legN', 'legF']) b1(j[k][1], 2.8, { seed: k === 'legN' ? 61 : 62, sq: .94, noFeet: 1, nub: 0, nubLen: .3, l: null, r: null }, 'joint');
  for (let i = j.pts.length - 1; i >= 0; i--) { const q = j.pts[i], r = q.r * (side ? 1.24 : 1.2), br = isStill() ? 0 : Math.sin(t * 2.4 + i * .6) * .02; b1(q.at, r, { seed: i * 3 + 1, sq: (q.kind === 'neck' ? .58 : .56) + br, rot: q.a * D, yaw: side ? .55 : 0, noFeet: 1, nub: side ? -96 + (hash(i * 5) - .5) * 24 : null, nubLen: .52, tip: .1, l: side ? null : q.kind === 'low' ? -4 : 8, r: side ? null : q.kind === 'low' ? -4 : 8 }, q.kind, i); }
  { const a0 = j.p.lean * D, q = add(j.base, dir(j.p.lean), -1.6); b1(q, side ? 4.3 : 4.8, { seed: 77, sq: .7, rot: a0 + (side ? .22 : 0), yaw: side ? .55 : 0, noFeet: 1, nub: side ? -100 : null, l: side ? null : -30, r: side ? null : -30 }, 'low'); }
  if (!side) for (const k of ['armN', 'armF']) b1(j[k][0], 2.3, { seed: k === 'armN' ? 71 : 72, sq: .94, noFeet: 1, nub: 0, nubLen: .3, l: null, r: null }, 'joint');
  { const r = j.hd * D, c = side ? .22 : 0; put(x, hx + Math.cos(r) * hr * c, hy + Math.sin(r) * hr * c + hr * .08, hr * .5, { t, seed: 55, sq: .92, rot: r, yaw: side ? .75 : 0, noFeet: 1, nub: side ? -20 : 0, l: 40, r: 40, ...moodOf('head') }, alpha); }
  if (side) { lay(arm('N'), .95, SPIRIT.milk * .8, j.armN[0]); b1(j.armN[0], 2.6, { seed: 71, sq: .94, noFeet: 1, nub: 0, nubLen: .3, l: null, r: null, yaw: .5 }, 'joint'); b1(j.armN[1], 2.1, { seed: 73, sq: .94, noFeet: 1, nub: 0, nubLen: .3, l: null, r: null, yaw: .5 }, 'joint'); } else { for (const [k, th] of [['F', -1], ['N', 1]]) { if (Math.abs(j['arm' + k][2][0] - j.pts[5].at[0]) < 11 && j['arm' + k][2][1] < j.pts[9].at[1]) lay(arm(k, th), .95, SPIRIT.milk * .5, j['arm' + k][0]); // only when it crosses the chest
      b1(j['arm' + k][1], 2, { seed: 74 + th, sq: .94, noFeet: 1, nub: 0, nubLen: .3, l: null, r: null }, 'joint'); } }
}

/* ---- props, in the same units ---- */
export function props(x, list, j, o, layer) {
  const { ox, oy, s } = o, P = (a, b) => [ox + a * s, oy - b * s], box = (a, b, w, h, c, d) => { const [px, py] = P(a, b + h); x.fillStyle = c; x.fillRect(px, py, w * s, h * s); if (d) { x.fillStyle = d; x.fillRect(px, py, w * s, s * .7); } x.strokeStyle = INK; x.lineWidth = Math.max(1.1, s * .2); x.strokeRect(px, py, w * s, h * s); };
  for (const n of list || []) {
    if (n === 'stool' && layer === 'back') { box(-15, 0, 2.6, 21, '#7a5a40'); box(1, 0, 2.6, 21, '#8f6c4b'); box(-13, 8, 15, 2, '#7a5a40'); box(-18, 19.5, 25, 3.2, '#b48a5e', '#d4b283'); }
    if (n === 'chair' && layer === 'back') { box(-17, 0, 2.8, 60, '#7a5a40'); box(3, 0, 2.6, 21, '#8f6c4b'); box(-19, 42, 6, 19, '#b48a5e', '#d4b283'); box(-18, 19.5, 26, 3.2, '#b48a5e', '#d4b283'); }
    if (n === 'desk' && layer === 'back') { box(47, 0, 3, 47, '#7a5a40'); box(21, 0, 2.6, 47, '#8f6c4b'); box(17, 46, 38, 3, '#b48a5e', '#d4b283'); box(41, 49, 5, 8, '#4b6a72'); box(39, 57, 4, 24, '#35525c'); box(38.4, 58.5, 1.4, 21, '#c5eef0'); }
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
