// A paper-doll body whose spine is made of little bones.
// World units: ground is y = 0, up is positive, a standing figure is about 105 tall.
// Angles are in degrees: 0 points up, 90 points the way the figure faces.
import { draw, mix, clamp, ease, TAU } from './sprite.js';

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
const INK = '#4c3a2e', PAPER = '#f4826c', SHADE = '#dd6656', FAR = '#d56a5a', FARSH = '#bb5449';
const DEPTH = [[7, 4.6], [7.6, 4], [7.6, 3.6], [8.4, 3.6], [9.6, 3.9], [10.2, 4.2], [9.8, 4.4], [8, 4.4], [5.6, 4], [4, 3.4], [3.9, 3], [4, 3]];
const WIDTH = [8.6, 7.8, 7.2, 7.4, 8.4, 9.4, 10, 10.4, 8.4, 4.2, 3.6, 3.6];

export function figure(x, j, view, o) {
  const { ox, oy, s, t, moodOf = () => 'calm', look = null, glow = null } = o, P = q => [ox + q[0] * s, oy - q[1] * s], side = j.p.view === 'side', OW = Math.max(1.6, s * .42);
  // o.put lets the troupe fill the bones; o.alpha is how much of the body has arrived
  const put = o.put || draw; x.save(); x.globalAlpha = o.alpha ?? 1; x.lineCap = x.lineJoin = 'round';
  const taper = (pts, rs, grow) => { // capsule chain
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [P(pts[i]), P(pts[i + 1])], ra = rs[i] * s + grow, rb = rs[i + 1] * s + grow, an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(an), n = Math.sin(an);
      x.beginPath(); x.arc(a[0], a[1], ra, an, an + Math.PI); x.arc(b[0], b[1], rb, an + Math.PI, an + TAU); x.closePath(); x.fill(); } };
  const limb = (pts, rs, end, far) => {
    x.fillStyle = INK; taper(pts, rs, OW); end?.(OW, INK); x.fillStyle = far ? FARSH : SHADE; taper(pts, rs, 0); end?.(0, far ? FARSH : SHADE);
    x.save(); x.translate(-s * .45, -s * .5); x.fillStyle = far ? FAR : PAPER; taper(pts, rs.map(r => r * .8), 0); x.restore(); end?.(-s * .5, far ? FAR : PAPER);
  };
  const foot = (an, rot) => (g, c) => { const [a, b] = P(an); x.save(); x.translate(a, b); x.rotate(rot * D); x.fillStyle = c; x.beginPath(); if (side) x.ellipse(s * 2.4, s * .9, s * 5.2 + g, s * 2 + g, 0, 0, TAU); else x.ellipse(0, s * .6, s * 3 + g, s * 2.4 + g, 0, 0, TAU); x.fill(); x.restore(); };
  const palm = (h, e) => (g, c) => { const [a, b] = P(h), [c1, d1] = P(e), an = Math.atan2(b - d1, a - c1); x.save(); x.translate(a, b); x.rotate(an); x.fillStyle = c; x.beginPath(); x.ellipse(s * 1.5, 0, s * 2.9 + g, s * 2 + g, 0, 0, TAU); x.fill(); x.restore(); };
  const beads = (pts, ks, r, far) => { if (far) return; ks.forEach(([i, k], n) => { const q = [mix(pts[i][0], pts[i + 1][0], k), mix(pts[i][1], pts[i + 1][1], k)], [a, b] = P(q), an = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); put(x, a, b, r * s, { view: side ? 'side' : 'front', kind: 'limb', tint: ['cream', 'pink', 'sun', 'mint'][n % 4], seed: n * 5 + 31 + (pts === j.legN ? 9 : 0), t, rot: side ? an + Math.PI : 0, look: look || [.4, 0], mood: moodOf('limb', n) }); }); };
  const armR = [3.2, 2.7, 2], legR = [5, 3.6, 2.6];
  const drawArm = (k, far) => { const a = j['arm' + k]; limb(a, armR, palm(a[2], a[1]), far); beads(a, [[0, .34], [0, .9], [1, .45], [1, 1.08]], 2.35, far); };
  const drawLeg = (k, far) => { const a = j['leg' + k]; limb(a, legR, foot(a[2], side ? j['foot' + k] || 0 : 0), far); beads(a, [[0, .28], [0, .62], [0, .98], [1, .36], [1, .74]], 2.8, far); };

  if (side) { drawArm('F', true); drawLeg('F', true); } else { drawLeg('F'); drawLeg('N'); }
  // torso and neck
  const L = [], R = [], hp = side ? j.p.hip : j.base, up = dir(j.p.lean), f0 = [Math.cos(j.p.lean * D), -Math.sin(j.p.lean * D)];
  if (side) { L.push(add(add(hp, f0, -6.6), up, -4)); R.push(add(add(hp, f0, 5.4), up, -4)); } else { L.push(add(add(hp, f0, -8.6), up, -6)); R.push(add(add(hp, f0, 8.6), up, -6)); }
  j.pts.forEach((q, i) => { const f = [Math.cos(q.a * D), -Math.sin(q.a * D)], [fr, bk] = side ? DEPTH[i] : [WIDTH[i] * (i > 4 && i < 9 ? j.p.sw : 1), WIDTH[i] * (i > 4 && i < 9 ? j.p.sw : 1)]; R.push(add(q.at, f, fr)); L.push(add(q.at, f, -bk)); });
  const ring = [...R, ...L.reverse()].map(P), body = () => { x.beginPath(); const n = ring.length; for (let i = 0; i <= n; i++) { const a = ring[i % n], b = ring[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? x.quadraticCurveTo(a[0], a[1], m[0], m[1]) : x.moveTo(m[0], m[1]); } x.closePath(); };
  const [hx, hy] = P(j.head), hr = LEN.head * s;
  const head = () => { x.save(); x.translate(hx, hy); x.rotate(j.hd * D); x.beginPath(); if (side) { x.moveTo(-hr * .35, hr * .9); x.bezierCurveTo(-hr * 1.35, hr * .6, -hr * 1.3, -hr * 1.02, 0, -hr * 1.02); x.bezierCurveTo(hr * .72, -hr * 1.02, hr * .98, -hr * .5, hr * .92, -hr * .08); x.quadraticCurveTo(hr * 1.22, hr * .2, hr * .92, hr * .3); x.quadraticCurveTo(hr * .98, hr * .95, hr * .3, hr * .98); } else x.ellipse(0, 0, hr * .92, hr, 0, 0, TAU); x.closePath(); x.restore(); };
  // sprout on the crown: the part that wants to grow taller
  { const [cx, cy] = P(j.crown), sw = Math.sin(t * 2.2) * .12; x.save(); x.translate(cx, cy); x.rotate(j.hd * D + sw); x.strokeStyle = INK; x.lineWidth = OW * 1.1; x.beginPath(); x.moveTo(0, s * .8); x.quadraticCurveTo(s * .3, -s * 2, 0, -s * 3.6); x.stroke(); for (const k of [-1, 1]) { x.save(); x.translate(0, -s * 3.4); x.rotate(k * .95 + sw * k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * 1.9, -s * 2, 0, -s * 5); x.quadraticCurveTo(-s * 1.9, -s * 2, 0, 0); x.fillStyle = k > 0 ? '#8fcf4a' : '#5fae42'; x.fill(); x.lineWidth = OW * .75; x.stroke(); x.restore(); } x.restore(); }
  x.strokeStyle = INK; x.lineWidth = OW * 2; body(); x.stroke(); head(); x.stroke();
  for (const f of [body, head]) { f(); x.fillStyle = SHADE; x.fill(); x.save(); f(); x.clip(); x.translate(-s * 1.1, -s * 1.1); f(); x.fillStyle = PAPER; x.fill(); x.restore(); }
  // join neck to head cleanly
  if (side) { drawLeg('N'); }
  if (glow) { x.save(); x.globalCompositeOperation = 'screen'; j.pts.forEach(q => { if (q.kind !== glow) return; const [a, b] = P(q.at), g = x.createRadialGradient(a, b, 0, a, b, s * 9); g.addColorStop(0, 'rgba(255,214,90,.75)'); g.addColorStop(1, 'rgba(255,214,90,0)'); x.fillStyle = g; x.fillRect(a - s * 9, b - s * 9, s * 18, s * 18); }); x.restore(); }
  // discs, then the bones themselves
  const V = side ? 'side' : 'front';
  j.pts.forEach((q, i) => { if (!i) return; const m = j.pts[i - 1], [a, b] = P([(q.at[0] + m.at[0]) / 2, (q.at[1] + m.at[1]) / 2]); x.save(); x.translate(a, b); x.rotate((q.a + m.a) / 2 * D); x.fillStyle = '#ffc9a8'; x.strokeStyle = '#a8604c'; x.lineWidth = Math.max(.8, s * .16); x.beginPath(); x.ellipse(side ? q.r * s * .16 : 0, 0, q.r * s * (side ? .8 : .95), s * 1.25, 0, 0, TAU); x.fill(); x.stroke(); x.restore(); });
  { const a0 = j.p.lean * D, [a, b] = P(add(j.base, dir(j.p.lean), -2.2)); put(x, a, b, 3.5 * s, { view: V, kind: 'sacrum', seed: 77, t, rot: a0 + (side ? .22 : 0), look: look || [.6, .1], mood: moodOf('sacrum', 0) }); }
  j.pts.forEach((q, i) => { const [a, b] = P(q.at), ph = Math.sin(t * 3.1 + i * .7) * .035; put(x, a, b, q.r * s, { view: V, kind: q.kind, seed: i * 3 + 1, t, rot: q.a * D + ph, sq: (o.squash || .84) + Math.sin(t * 3.1 + i * .6) * .03, look: look || [.6, 0], mood: moodOf(q.kind, i) }); });
  { const c = side ? 1 : 0, r = j.hd * D, ax = hx + Math.cos(r) * hr * .2 * c, ay = hy + Math.sin(r) * hr * .2 * c; put(x, ax, ay, hr * (side ? .6 : .66), { view: 'front', kind: 'head', seed: 55, t, rot: r, look: look || [side ? .9 : 0, 0], mood: moodOf('head', 0), eye: 1.02 }); }
  if (side) drawArm('N'); else { drawArm('F'); drawArm('N'); }
  x.restore();
}

/* ---- props, in the same units ---- */
export function props(x, list, j, o, layer) {
  const { ox, oy, s } = o, P = (a, b) => [ox + a * s, oy - b * s], box = (a, b, w, h, c, d) => { const [px, py] = P(a, b + h); x.fillStyle = c; x.fillRect(px, py, w * s, h * s); if (d) { x.fillStyle = d; x.fillRect(px, py, w * s, s * .7); } x.strokeStyle = INK; x.lineWidth = Math.max(1.3, s * .34); x.strokeRect(px, py, w * s, h * s); };
  for (const n of list || []) {
    if (n === 'stool' && layer === 'back') { box(-15, 0, 2.6, 21, '#8a5a36'); box(1, 0, 2.6, 21, '#a56d41'); box(-13, 8, 15, 2, '#8a5a36'); box(-18, 19.5, 25, 3.2, '#c98d56', '#ecbd80'); }
    if (n === 'chair' && layer === 'back') { box(-17, 0, 2.8, 60, '#8a5a36'); box(3, 0, 2.6, 21, '#a56d41'); box(-19, 42, 6, 19, '#c98d56', '#ecbd80'); box(-18, 19.5, 26, 3.2, '#c98d56', '#ecbd80'); }
    if (n === 'desk' && layer === 'back') { box(47, 0, 3, 47, '#8a5a36'); box(21, 0, 2.6, 47, '#a56d41'); box(17, 46, 38, 3, '#c98d56', '#ecbd80'); box(41, 49, 5, 8, '#4b6a72'); box(39, 57, 4, 24, '#35525c'); box(38.4, 58.5, 1.4, 21, '#c5eef0'); }
    if (n === 'wall' && layer === 'back') { box(-40, 2, 80, 112, '#fdf3d6'); for (let i = 1; i < 6; i++) { const [a, b] = P(-40 + i * 80 / 6, 114); x.fillStyle = '#a9713f'; x.fillRect(a - s * .5, b, s, 112 * s); } for (let i = 1; i < 5; i++) { const [a, b] = P(-40, 2 + i * 22.4); x.fillRect(a, b - s * .5, 80 * s, s); } x.strokeStyle = '#6f472b'; x.lineWidth = s * 2.4; const [a, b] = P(-40, 114); x.strokeRect(a, b, 80 * s, 112 * s); }
    if (n === 'post' && layer === 'back') { box(12, 0, 6, 122, '#9a653b'); const [a, b] = P(12.4, 121); x.fillStyle = 'rgba(255,220,160,.4)'; x.fillRect(a, b, s * 1.4, 120 * s); }
    if (n === 'mat' && layer === 'back') { const [a, b] = P(-66, 1.2), w = 132 * s, h = 7.5 * s; x.fillStyle = 'rgba(24,60,34,.3)'; x.beginPath(); x.ellipse(a + w / 2, b + h, w * .54, h * .5, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(a + 5 * s, b - 1.5 * s); x.lineTo(a + w - 5 * s, b - 1.5 * s); x.lineTo(a + w, b + h - s); x.lineTo(a, b + h - s); x.closePath(); x.fillStyle = '#dcca82'; x.fill(); x.strokeStyle = INK; x.lineWidth = Math.max(1.3, s * .34); x.stroke(); x.save(); x.clip(); x.fillStyle = '#c9b469'; for (let i = 0; i < 44; i++) x.fillRect(a + i * w / 44, b - 2 * s, s * .7, h + 3 * s); x.fillStyle = '#c4503f'; x.fillRect(a, b + h - 2.6 * s, w, 2 * s); x.fillRect(a, b - 1.6 * s, w, 1 * s); x.restore(); }
    if (n === 'band' && layer === 'front') { const [a, b] = P(...j.armF[2]), [c, d] = P(...j.armN[2]), len = Math.abs(c - a); x.strokeStyle = INK; x.lineWidth = s * 2.2; for (const pass of [0, 1]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2, (b + d) / 2 + Math.max(0, 22 * s - len) * .5, c, d); x.stroke(); x.strokeStyle = '#e0533d'; x.lineWidth = s * 1.35; } }
    if (n === 'box' && layer === 'front' ) { const h = [(j.armN[2][0] + j.armF[2][0]) / 2, j.armN[2][1]]; box(h[0] - 5, h[1] - 9, 15, 12, '#c98d56', '#ecbd80'); box(h[0] + 1, h[1] - 9, 3, 12, '#e2b06f'); }
    if (n === 'phone' && layer === 'front') { const h = j.armN[2], [a, b] = P(h[0] + 1.5, h[1] + 2); x.save(); x.translate(a, b); x.rotate(.5 * (o.tilt ?? 1)); x.fillStyle = '#35525c'; x.strokeStyle = INK; x.lineWidth = s * .35; x.fillRect(-s, -s * 4.5, s * 2, s * 8); x.strokeRect(-s, -s * 4.5, s * 2, s * 8); x.fillStyle = '#d4f3ee'; x.fillRect(-s * 1.1, -s * 3.8, s * .6, s * 6.5); x.restore(); }
  }
}

export function shadow(x, j, o) {
  const { ox, oy, s } = o, q = [j.legN[2], j.legF[2], j.hip, j.head, ...(j.p.view === 'side' ? [j.armN[2]] : [])]; let a = 1e9, b = -1e9; for (const p of q) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
  x.fillStyle = 'rgba(18,54,34,.34)'; x.beginPath(); x.ellipse(ox + ((a + b) / 2 + 2) * s, oy + s * .6, ((b - a) / 2 + 11) * s, s * 3.2, 0, 0, TAU); x.fill();
}
export { ease };
