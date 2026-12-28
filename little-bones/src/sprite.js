// The little bones: smooth, round vertebrae with glossy eyes, blushing cheeks and mitts.
// Bodies are baked once per kind and colour. Faces and limbs are drawn live on top.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const INK = '#4b3034', R = 60, SIZE = 300;            // R: body radius in the baked picture
// [body, shaded side]
export const TINT = { cream: ['#fff7e6', '#f0d9c0'], sun: ['#ffe58c', '#f3bf5a'], coral: ['#ffa991', '#ea7c68'], pink: ['#ffcbd6', '#f0a0b4'], mint: ['#c9ee9f', '#93cd78'], sky: ['#c0e8fa', '#8cc3e6'], lilac: ['#e2d3ff', '#b9a3ea'], cocoa: ['#dcb08d', '#b98362'] };
const OWN = { neck: 'sun', low: 'sky', sacrum: 'sky' };

// Each shape is a list of capsules: [x1, y1, r1, x2, y2, r2], in body radii.
// "front" looks down the spine's face; "side" has the spinous process trailing left.
const SHAPES = {
  front: {
    neck:   [[-.36, .02, .7, .36, .02, .7], [-.8, .04, .27, -1.2, -.06, .23], [.8, .04, .27, 1.2, -.06, .23], [-.46, -.5, .22, -.56, -.76, .2], [.46, -.5, .22, .56, -.76, .2]],
    chest:  [[-.2, .02, .82, .2, .02, .82], [-.75, -.02, .3, -1.24, -.26, .25], [.75, -.02, .3, 1.24, -.26, .25], [-.42, -.62, .22, -.5, -.88, .21], [.42, -.62, .22, .5, -.88, .21]],
    low:    [[-.32, .04, .86, .32, .04, .86], [-.95, .04, .32, -1.34, -.06, .28], [.95, .04, .32, 1.34, -.06, .28], [-.5, -.66, .25, -.56, -.9, .23], [.5, -.66, .25, .56, -.9, .23]],
    sacrum: [[-.5, -.28, .7, .5, -.28, .7], [-.32, -.1, .7, 0, .6, .42], [.32, -.1, .7, 0, .6, .42], [-.55, -.8, .23, -.6, -1.02, .2], [.55, -.8, .23, .6, -1.02, .2]],
    head:   [[-.14, 0, .94, .14, 0, .94], [-.46, -.76, .24, -.54, -.98, .22], [.46, -.76, .24, .54, -.98, .22]],
    limb:   [[-.1, 0, .84, .1, 0, .84], [-.7, 0, .24, -1, -.06, .2], [.7, 0, .24, 1, -.06, .2]],
  },
  side: {
    neck:   [[-.1, 0, .7, .36, 0, .7], [-.6, .08, .27, -1.12, .28, .23]],
    chest:  [[-.05, 0, .78, .3, 0, .78], [-.6, .1, .3, -1.28, .5, .22]],
    low:    [[-.05, 0, .84, .38, 0, .84], [-.65, .06, .36, -1.28, .16, .31]],
    sacrum: [[-.1, -.26, .76, .3, -.26, .74], [-.1, .1, .6, -.5, .8, .36], [-.5, -.26, .28, -1, -.16, .24]],
    limb:   [[-.05, 0, .84, .05, 0, .84], [-.6, .04, .25, -.95, .12, .2]],
  },
};

const baked = {};
function bake(view, kind, tint) {
  const key = view + kind + tint; if (baked[key]) return baked[key];
  const caps = SHAPES[view][kind], [body, shade] = TINT[tint], c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d'); x.translate(SIZE / 2, SIZE / 2); x.lineCap = 'round';
  const all = (grow, col, dx = 0, dy = 0) => { x.strokeStyle = col; for (const [x1, y1, r1, x2, y2, r2] of caps) for (let i = 0; i <= 24; i++) { const t = i / 24; x.fillStyle = col; x.beginPath(); x.arc(mix(x1, x2, t) * R + dx, mix(y1, y2, t) * R + dy, mix(r1, r2, t) * R + grow, 0, TAU); x.fill(); } };
  all(3.5, INK); all(-3.5, shade); x.globalCompositeOperation = 'source-atop';
  // sunlight: the same silhouette nudged up and left, clipped to the body
  const lit = document.createElement('canvas'); lit.width = lit.height = SIZE; const y = lit.getContext('2d'); y.translate(SIZE / 2, SIZE / 2);
  for (const [x1, y1, r1, x2, y2, r2] of caps) for (let i = 0; i <= 24; i++) { const t = i / 24; y.fillStyle = body; y.beginPath(); y.arc(mix(x1, x2, t) * R - 3, mix(y1, y2, t) * R - 5, Math.max(1, mix(r1, r2, t) * R - 7), 0, TAU); y.fill(); }
  x.drawImage(lit, -SIZE / 2, -SIZE / 2);
  { const [x1, y1, r1] = caps[0]; x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(x1 * R - r1 * R * .34, y1 * R - r1 * R * .66, R * .2, R * .085, -.5, 0, TAU); x.fill(); }
  const mips = [c]; for (let z = 0; z < 3; z++) { const p = mips[z], q = document.createElement('canvas'); q.width = q.height = Math.round(p.width / 2); const k = q.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(p, 0, 0, q.width, q.height); mips.push(q); }
  return baked[key] = mips;
}

let still = false; export const setStill = v => { still = v; }; export const isStill = () => still;

function face(x, r, o) {
  const { view, kind, mood = 'calm', look = [0, 0], t, seed } = o, side = view === 'side', ex0 = side ? .16 : 0, sp = kind === 'neck' ? .4 : .38, ey = kind === 'sacrum' ? -.24 : .02, e = r * .2 * (o.eye || 1) * (mood === 'wow' ? 1.18 : mood === 'worry' ? .8 : 1);
  const bl = (t * .9 + seed * 1.37) % 4.1, shut = !still && bl < .12, lx = clamp(look[0], -1, 1) * r * .09, ly = mood === 'droop' ? r * .06 : clamp(look[1], -1, 1) * r * .07;
  x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = Math.max(1, r * .085);
  x.fillStyle = mood === 'happy' ? 'rgba(255,104,112,.62)' : 'rgba(255,118,122,.42)';
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse((ex0 + s * (sp + .24)) * r, (ey + .3) * r, r * .16, r * .1, 0, 0, TAU); x.fill(); }
  for (const s of [-1, 1]) {
    const cx = (ex0 + s * sp) * r + lx, cy = ey * r + ly;
    if (mood === 'happy') { x.beginPath(); x.arc(cx, cy + e * .5, e * .85, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); continue; }
    if (mood === 'sleep' || shut) { x.beginPath(); x.arc(cx, cy - e * .3, e * .85, Math.PI * .12, Math.PI * .88); x.stroke(); continue; }
    if (mood === 'strain') { x.beginPath(); x.moveTo(cx + s * e * .7, cy - e * .7); x.lineTo(cx - s * e * .5, cy); x.lineTo(cx + s * e * .7, cy + e * .7); x.stroke(); continue; }
    x.fillStyle = '#33201f'; x.beginPath(); x.ellipse(cx, cy, e * .86, e * 1.12, 0, 0, TAU); x.fill();
    if (r > 6) { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - e * .26, cy - e * .42, e * .36, 0, TAU); x.fill(); x.beginPath(); x.arc(cx + e * .3, cy + e * .46, e * .17, 0, TAU); x.fill(); }
    if (mood === 'droop') { x.fillStyle = TINT[o.tint][0]; x.beginPath(); x.ellipse(cx, cy - e * .95, e * 1.15, e * .85, s * .22, 0, TAU); x.fill(); x.beginPath(); x.moveTo(cx - e, cy - e * .2 - s * e * .22); x.lineTo(cx + e, cy - e * .2 + s * e * .22); x.stroke(); }
  }
  if (r < 6) return;
  const mx = ex0 * r + lx, my = (ey + .25) * r + ly; x.beginPath();
  if (mood === 'happy') { x.moveTo(mx - r * .15, my); x.quadraticCurveTo(mx, my + r * .36, mx + r * .15, my); x.closePath(); x.fillStyle = '#d8485a'; x.fill(); x.lineWidth *= .8; x.stroke(); }
  else if (mood === 'wow') { x.ellipse(mx, my + r * .07, r * .075, r * .1, 0, 0, TAU); x.fillStyle = '#d8485a'; x.fill(); x.lineWidth *= .8; x.stroke(); }
  else if (mood === 'droop' || mood === 'worry' || mood === 'strain') { x.arc(mx, my + r * .17, r * .1, Math.PI * 1.2, Math.PI * 1.8); x.stroke(); }
  else { x.lineWidth *= .85; x.arc(mx - r * .065, my, r * .065, 0, Math.PI); x.moveTo(mx + r * .13, my); x.arc(mx + r * .065, my, r * .065, 0, Math.PI); x.stroke(); }
}

// a stubby limb: ink first, then the body colour inside it
function limb(x, x0, y0, kx, ky, x1, y1, w, col, end, dx = 0) {
  x.lineCap = 'round'; for (const p of [0, 1]) { const g = p ? 0 : w * .42; x.strokeStyle = x.fillStyle = p ? col : INK; x.lineWidth = w + g * 2; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(kx, ky, x1, y1); x.stroke(); x.beginPath(); x.ellipse(x1 + dx, y1, end[0] + g, end[1] + g, 0, 0, TAU); x.fill(); }
}

// o: view, kind, tint, t, seed, mood, look, rot, sq (squash, 1 = none), arms: null | 'down' | 'up' | 'wave', legs: 0..1 step phase or null
export function draw(x, px, py, r, o) {
  const view = o.view || 'front', kind = SHAPES[view][o.kind] ? o.kind : 'limb', seed = o.seed || 0, sq = o.sq || 1, t = o.t || 0, tint = o.tint || OWN[kind] || 'cream', [body, shade] = TINT[tint], w = Math.max(1.2, r * .19);
  x.save(); x.translate(px, py); if (o.rot) x.rotate(o.rot); if (o.flip) x.scale(-1, 1);
  if (o.legs != null) {
    const drop = r * (o.legLen || .42);
    for (const s of [-1, 1]) { const ph = o.legs * TAU + (s > 0 ? Math.PI : 0), st = o.step || 0, fx = s * r * .36 + Math.cos(ph) * r * .26 * st, fy = r * .72 + drop - Math.max(0, Math.sin(ph)) * r * .28 * st; limb(x, s * r * .34, r * .55, s * r * .38, r * .7 + drop * .4, fx, fy, w, shade, [r * .23, r * .14], r * .07 * (o.dir || s)); }
  }
  const arms = () => {
    const ax = r * .84, ay = r * .16 * sq;
    for (const s of [-1, 1]) {
      const big = still ? 0 : Math.sin(t * 13 + seed * 2 + s * 1.3); let ex, ey, kx, ky;
      if (o.arms === 'up' || o.arms === 'wave' && s > 0) { ex = s * (ax + r * (.42 + big * .16)); ey = ay - r * (.86 + big * .08); kx = s * (ax + r * .55); ky = ay - r * .1; }
      else { ex = s * (ax + r * .24); ey = ay + r * .5; kx = s * (ax + r * .32); ky = ay + r * .1; }
      limb(x, s * ax * .9, ay, kx, ky, ex, ey, w, body, [r * .17, r * .17]);
    }
  };
  if (o.arms) arms();
  x.save(); x.scale(1 / Math.sqrt(sq), sq); const f = bake(view, kind, tint), k = r / R, big = r * (x.dpr || 1); x.drawImage(f[big > 34 ? 0 : big > 17 ? 1 : big > 8 ? 2 : 3], -SIZE / 2 * k, -SIZE / 2 * k, SIZE * k, SIZE * k); if (!o.noface) { x.scale(1, sq ** -.6); face(x, r, { ...o, view, kind, tint, t, seed }); } x.restore();
  x.restore();
}

// Sugar stars: konpeito, the only wage they accept.
export const CANDY = ['#ff8fa3', '#ffd75e', '#8fd6ff', '#b6e67d', '#fff6e0', '#d6a8ff'];
export function candy(x, px, py, r, colour, rot = 0, a = 1) {
  x.save(); x.translate(px, py); x.rotate(rot); x.globalAlpha *= a;
  const path = (k, dx, dy) => { x.beginPath(); const n = 9; for (let i = 0; i <= n * 2; i++) { const an = i / (n * 2) * TAU, rr = (i % 2 ? .78 : 1.08) * r * k; const X = Math.cos(an) * rr + dx, Y = Math.sin(an) * rr + dy; if (!i) x.moveTo(X, Y); else { const am = (i - .5) / (n * 2) * TAU; x.quadraticCurveTo(Math.cos(am) * r * k * .98 + dx, Math.sin(am) * r * k * .98 + dy, X, Y); } } x.closePath(); };
  path(1, 0, 0); x.fillStyle = colour; x.fill(); x.strokeStyle = 'rgba(70,30,50,.35)'; x.lineWidth = Math.max(.6, r * .1); x.stroke(); x.save(); x.clip(); x.fillStyle = 'rgba(90,30,90,.2)'; path(1, r * .55, r * .6); x.fill(); x.restore(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(-r * .35, -r * .38, r * .26, r * .17, -.7, 0, TAU); x.fill(); x.restore();
}
