// The little bones: soot-furred vertebrae with big eyes and thin limbs.
// Bodies are baked once per kind in several "boil" frames, the way a hand-drawn
// character shimmers between cels. Eyes and limbs are drawn live on top.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const SOOT = '#1b1719', FUR = '#3a3233', RIM = '#6a5a55';
const FRAMES = 5, R = 60, SIZE = 300;            // R: body radius in the baked frames

// Each shape is a list of capsules: [x1, y1, r1, x2, y2, r2], in body radii.
// "front" looks down the spine's face; "side" has the spinous process trailing left.
const SHAPES = {
  front: {
    neck:   [[-.5, .02, .52, .5, .02, .52], [-.8, -.02, .26, -1.18, -.16, .2], [.8, -.02, .26, 1.18, -.16, .2], [-.4, -.42, .17, -.46, -.76, .13], [.4, -.42, .17, .46, -.76, .13]],
    chest:  [[-.24, 0, .72, .24, 0, .72], [-.7, -.12, .27, -1.5, -.5, .21], [.7, -.12, .27, 1.5, -.5, .21], [-.34, -.55, .16, -.36, -.92, .13], [.34, -.55, .16, .36, -.92, .13]],
    low:    [[-.36, .04, .8, .36, .04, .8], [-.95, 0, .28, -1.58, -.14, .23], [.95, 0, .28, 1.58, -.14, .23], [-.48, -.6, .22, -.52, -.95, .18], [.48, -.6, .22, .52, -.95, .18]],
    sacrum: [[-.62, -.32, .62, .62, -.32, .62], [-.4, -.2, .66, 0, .72, .34], [.4, -.2, .66, 0, .72, .34], [0, .7, .3, 0, 1.12, .16], [-.55, -.7, .18, -.6, -1.06, .14], [.55, -.7, .18, .6, -1.06, .14]],
    head:   [[-.16, 0, .92, .16, 0, .92], [-.3, -.7, .22, -.34, -1, .14], [.3, -.7, .22, .34, -1, .14]],
    limb:   [[-.1, 0, .74, .1, 0, .74], [-.6, -.1, .2, -.98, -.2, .17], [.6, -.1, .2, .98, -.2, .17]],
  },
  side: {
    neck:   [[-.1, 0, .56, .42, 0, .54], [-.5, .06, .24, -1.12, .34, .19], [-.2, -.35, .18, -.34, -.62, .13]],
    chest:  [[-.05, 0, .68, .34, 0, .66], [-.55, .06, .25, -1.42, .74, .17], [-.32, -.4, .18, -.44, -.72, .13]],
    low:    [[-.05, 0, .78, .42, 0, .76], [-.6, .04, .34, -1.4, .16, .28], [-.38, -.46, .2, -.52, -.8, .15]],
    sacrum: [[-.1, -.3, .72, .3, -.3, .7], [-.1, .1, .55, -.55, .85, .32], [-.55, .85, .28, -.42, 1.3, .15], [-.5, -.3, .26, -1.05, -.2, .2]],
    limb:   [[-.05, 0, .74, .05, 0, .74], [-.5, 0, .2, -.92, .14, .16]],
  },
};

const baked = {};
function bake(view, kind) {
  const key = view + kind; if (baked[key]) return baked[key];
  const caps = SHAPES[view][kind], out = [];
  for (let f = 0; f < FRAMES; f++) {
    const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d'), r = rng(f * 97 + kind.length * 13 + 5); x.translate(SIZE / 2, SIZE / 2); x.lineCap = 'round';
    const hair = (px, py, a, l, w, col) => { const b = a + (r() - .5) * 1.1; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * .6, py + Math.sin(a) * l * .6, px + Math.cos(b) * l, py + Math.sin(b) * l); x.stroke(); };
    const walk = (fn, step) => { for (const [x1, y1, r1, x2, y2, r2] of caps) { const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, len / .12 | 0); for (let i = 0; i <= n; i++) { const t = i / n, px = mix(x1, x2, t) * R, py = mix(y1, y2, t) * R, rad = mix(r1, r2, t) * R; for (let a = r() * step; a < TAU; a += step * (.5 + r())) fn(px, py, rad, a); } } };
    // soft outer fuzz, then the dense coat, then the solid body
    x.globalAlpha = .5; walk((px, py, rad, a) => hair(px + Math.cos(a) * rad * .8, py + Math.sin(a) * rad * .8, a, 9 + r() * 13, 1.5, SOOT), .5);
    x.globalAlpha = 1; walk((px, py, rad, a) => hair(px + Math.cos(a) * rad * .82, py + Math.sin(a) * rad * .82, a, 6 + r() * 8, 3, SOOT), .3);
    x.fillStyle = x.strokeStyle = SOOT;
    for (const [x1, y1, r1, x2, y2, r2] of caps) for (let t = 0; t <= 1; t += .06) { x.beginPath(); x.arc(mix(x1, x2, t) * R, mix(y1, y2, t) * R, mix(r1, r2, t) * R * .97, 0, TAU); x.fill(); }
    // light catching the fur on the sunny side, kept inside the body
    x.globalCompositeOperation = 'source-atop';
    walk((px, py, rad, a) => { const lit = Math.cos(a + 2.2); if (lit < .45 || r() > .5) return; x.globalAlpha = .55 * lit; hair(px + Math.cos(a) * rad * .72, py + Math.sin(a) * rad * .72, a, 6 + r() * 7, 2, r() < .7 ? FUR : RIM); }, .42);
    x.globalAlpha = 1;
    const mips = [c]; for (let z = 0; z < 2; z++) { const p = mips[z], q = document.createElement('canvas'); q.width = q.height = p.width / 2; const y = q.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(p, 0, 0, q.width, q.height); mips.push(q); }
    out.push(mips);
  }
  return baked[key] = out;
}
export function warm() { for (const v in SHAPES) for (const k in SHAPES[v]) bake(v, k); }

// The one place boil timing lives: 8 changes a second, each sprite out of step.
let still = false; export const setStill = v => { still = v; }; export const isStill = () => still;
const boil = (t, seed) => still ? seed % FRAMES : (Math.floor(t * 8 + seed * 2.7) * 7 + seed) % FRAMES;

function eyes(x, r, o) {
  const { view, kind, mood = 'calm', look = [0, 0], t, seed } = o;
  const side = view === 'side', sp = side ? .33 : kind === 'neck' ? .36 : .34, er = (kind === 'head' ? .42 : kind === 'neck' ? .33 : kind === 'low' || kind === 'sacrum' ? .37 : .36) * (o.eye || 1), ex0 = side ? .2 : 0, ey = kind === 'sacrum' ? -.28 : -.06;
  const bl = (t * .9 + seed * 1.37) % 4.1, blink = !still && bl < .13 ? Math.abs(bl / .065 - 1) : 1;
  for (const s of [-1, 1]) {
    const cx = (ex0 + s * sp) * r, cy = ey * r, e = er * r * (side && s < 0 ? .9 : 1);
    if (mood === 'happy' || mood === 'sleep' || mood === 'strain') {
      x.strokeStyle = '#fffdf6'; x.lineWidth = Math.max(1.1, r * .12); x.beginPath();
      if (mood === 'happy') x.arc(cx, cy + e * .42, e * .74, Math.PI * 1.12, Math.PI * 1.88);
      else if (mood === 'sleep') x.arc(cx, cy - e * .2, e * .7, Math.PI * .15, Math.PI * .85);
      else { x.moveTo(cx + s * e * .6, cy - e * .55); x.lineTo(cx - s * e * .45, cy); x.lineTo(cx + s * e * .6, cy + e * .55); }
      x.stroke(); continue;
    }
    x.fillStyle = '#fffdf6'; x.beginPath(); x.ellipse(cx, cy, e, e * Math.max(.07, blink), 0, 0, TAU); x.fill();
    if (blink > .4) {
      const p = e * (mood === 'wow' ? .46 : mood === 'worry' ? .2 : .3), m = e - p - e * .1, lx = clamp(look[0], -1, 1) * m, ly = mood === 'droop' ? m * .6 : clamp(look[1], -1, 1) * m;
      x.fillStyle = '#120e10'; x.beginPath(); x.arc(cx + lx, cy + ly, p, 0, TAU); x.fill();
      if (mood === 'wow') { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + lx - p * .35, cy + ly - p * .35, p * .36, 0, TAU); x.fill(); }
    }
if (mood === 'droop' && blink > .4) { x.save(); x.beginPath(); x.ellipse(cx, cy, e * 1.04, e * 1.04, 0, 0, TAU); x.clip(); x.fillStyle = SOOT; x.translate(cx, cy); x.rotate(s * .16); x.fillRect(-e * 1.4, -e * 1.4, e * 2.8, e * 1.3); x.restore(); }
  }
  if (mood === 'happy' && r > 13) { x.fillStyle = 'rgba(240,120,100,.55)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse((ex0 + s * sp * 1.75) * r, (ey + .36) * r, r * .13, r * .08, 0, 0, TAU); x.fill(); } }
}

function limb(x, x0, y0, kx, ky, x1, y1, w) { x.strokeStyle = SOOT; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(kx, ky, x1, y1); x.stroke(); }
function hand(x, px, py, a, r, w, open = 1) { x.lineWidth = w; for (const d of [-.75, 0, .75]) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a + d * open) * r, py + Math.sin(a + d * open) * r); x.stroke(); } }

// o: view, kind, t, seed, mood, look, rot, sq (squash, 1 = none), arms: null | 'down' | 'up' | 'wave' | 'carry' | 'hug', legs: 0..1 step phase or null
export function draw(x, px, py, r, o) {
  const view = o.view || 'front', kind = o.kind || 'limb', seed = o.seed || 0, sq = o.sq || 1, t = o.t || 0, w = Math.max(1, r * .1);
  x.save(); x.translate(px, py); if (o.rot) x.rotate(o.rot); if (o.flip) x.scale(-1, 1);
  const tt = still ? 0 : Math.floor(t * 12) / 12; // limbs move on twos
  if (o.legs != null) {
    const drop = r * (o.legLen || .72);
    for (const s of [-1, 1]) { const ph = o.legs * TAU + (s > 0 ? Math.PI : 0), st = o.step || 0, fx = s * r * .3 + Math.cos(ph) * r * .3 * st, fy = r * .66 + drop - Math.max(0, Math.sin(ph)) * r * .34 * st; limb(x, s * r * .3, r * .5, s * r * .44, r * .66 + drop * .4, fx, fy, w); x.lineWidth = w * 1.2; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + r * .2 * (o.dir || s), fy); x.stroke(); }
  }
  x.save(); x.scale(1 / Math.sqrt(sq), sq); const f = bake(view, kind)[boil(t, seed)], k = r / R, px1 = r * (x.dpr || 1); x.drawImage(f[px1 > 34 ? 0 : px1 > 15 ? 1 : 2], -SIZE / 2 * k, -SIZE / 2 * k, SIZE * k, SIZE * k); if (!o.noface) { x.scale(1, sq ** -.55); eyes(x, r, { ...o, view, kind, t, seed }); } x.restore();
  if (o.arms) {
    const wing = SHAPES.front[kind][1], ax = Math.abs(wing[3]) * r, ay = wing[4] * r * sq;
    for (const s of [-1, 1]) {
      const j = Math.sin(tt * 13 + seed + s) * r * .16, big = Math.sin(tt * 15 + seed * 2 + (o.sync ? 0 : s * 1.3));
      let ex, ey, kx, ky, a;
      if (o.arms === 'up') { ex = s * (ax + r * (.3 + big * .28)); ey = ay - r * 1.05 + j; kx = s * (ax + r * .5); ky = ay - r * .2; a = -Math.PI / 2 + s * big * .4; }
      else if (o.arms === 'wave' && s > 0) { ex = ax + r * (.35 + big * .45); ey = ay - r * .95; kx = ax + r * .5; ky = ay - r * .1; a = -Math.PI / 2 + big * .7; }
      else if (o.arms === 'carry') { ex = s * r * .42; ey = -r * 1.42; kx = s * (ax + r * .55); ky = -r * .8; a = -Math.PI / 2 - s * .6; }
      else { ex = s * (ax + r * .22); ey = ay + r * .85 + j * .3; kx = s * (ax + r * .38); ky = ay + r * .3; a = Math.PI / 2 - s * .2; }
      limb(x, s * ax * .96, ay, kx, ky, ex, ey, w); hand(x, ex, ey, a, r * .19, w * .75);
    }
  }
  x.restore();
}

// Sugar stars: konpeito, the only wage they accept.
export const CANDY = ['#ff8fa3', '#ffd75e', '#8fd6ff', '#b6e67d', '#fff6e0', '#d6a8ff'];
export function candy(x, px, py, r, colour, rot = 0, a = 1) {
  x.save(); x.translate(px, py); x.rotate(rot); x.globalAlpha *= a;
  const path = (k, dx, dy) => { x.beginPath(); const n = 9; for (let i = 0; i <= n * 2; i++) { const an = i / (n * 2) * TAU, rr = (i % 2 ? .78 : 1.08) * r * k; const X = Math.cos(an) * rr + dx, Y = Math.sin(an) * rr + dy; if (!i) x.moveTo(X, Y); else { const am = (i - .5) / (n * 2) * TAU; x.quadraticCurveTo(Math.cos(am) * r * k * .98 + dx, Math.sin(am) * r * k * .98 + dy, X, Y); } } x.closePath(); };
  path(1, 0, 0); x.fillStyle = colour; x.fill(); x.strokeStyle = 'rgba(70,30,50,.35)'; x.lineWidth = Math.max(.6, r * .1); x.stroke(); x.save(); x.clip(); x.fillStyle = 'rgba(90,30,90,.2)'; path(1, r * .55, r * .6); x.fill(); x.restore(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(-r * .35, -r * .38, r * .26, r * .17, -.7, 0, TAU); x.fill(); x.restore();
}
