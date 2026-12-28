// The little bones. An ivory vertebra who happens to be alive: the arms are its
// transverse processes, the nub on the crown is its spinous process.
// Everything is drawn live, one contour at a time, the way a cel is inked.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const key = (t, ...stops) => { // [time, value] pairs, eased between, held outside
  let i = 0; while (i < stops.length && t >= stops[i][0]) i++; if (!i) return stops[0][1]; if (i === stops.length) return stops[i - 1][1];
  const [a, u] = stops[i - 1], [b, v] = stops[i]; return mix(u, v, ease((t - a) / (b - a)));
};
let still = false; export const setStill = v => { still = v; }; export const isStill = () => still;

// Set per scene: which way the key light comes from, and the ink and mouth colours for it.
export const LOOK = { lx: -.6, ly: -.8, ink: '#3a3532', mouth: '#b5606a', shade: '#cfc6b6', lit: '#f6efdf', warm: '#f4ebcd' };
// Shading for a body is a gradient in unit space, so everyone lit from the same side can share one
let pots = new Map(); const pot = (k, make) => { let g = pots.get(k); if (!g) { if (pots.size > 900) pots = new Map(); pots.set(k, g = make()); } return g; };
const D = Math.PI / 180, EYE = '#38363a';

// o: rot, sq (height), wide, bend, yaw (-1..1 turn), back, mouth, eyes, l, r (arm angles, 0 level, 90 up; null hides),
//    fl, fr (feet: angle from straight down, null hides), nub (null hides; angle from the crown), over ('l'|'r': that arm crosses the body), stand, seed, t
export function bone(x, px, py, r, o = {}) {
  const s = o.seed || 0, v = o.even ? 0 : 1, g = 1 + (hash(s) - .5) * .22 * v, hh = (1 + (hash(s + 9) - .5) * .24 * v) * (o.sq || 1), W = r * g * (o.wide || 1), H = r * 1.3 * hh, bend = o.bend || 0, rot = o.rot || 0, tint = hash(s + 3) < .17 ? LOOK.warm : LOOK.lit, lw = Math.max(Math.min(1.2, r * .12), r * .027);
  x.save(); x.translate(px, o.stand ? py - H - r * .16 : py); if (rot) { if (o.stand) { x.translate(0, H); x.rotate(rot); x.translate(0, -H); } else x.rotate(rot); } if (o.flip) x.scale(-1, 1);
  x.lineCap = x.lineJoin = 'round';
  const q = (a, b) => [a * W + bend * W * (b - 1) * (b - 1) * .25, b * H];                 // bend leans the crown, feet stay put
  const curve = (...p) => x.bezierCurveTo(...q(p[0], p[1]), ...q(p[2], p[3]), ...q(p[4], p[5]));
  const body = () => { if (o.round) { x.moveTo(W, 0); x.arc(0, 0, W, 0, TAU); return; } x.moveTo(...q(0, -1)); curve(.6, -1, .94, -.66, .97, -.08); curve(1.03, .5, .96, .97, .34, 1); curve(.1, 1.02, -.1, 1.02, -.34, 1); curve(-.96, .97, -1.03, .5, -.97, -.08); curve(-.94, -.66, -.6, -1, 0, -1); x.closePath(); };
  // a tapered nub: rooted at b, pointing along a, curling by c
  const limb = (b, a, len, base, tip, c = 0) => { const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, e = a + c, tx = b[0] + ux * len * .55 + Math.cos(e) * len * .45, ty = b[1] + uy * len * .55 + Math.sin(e) * len * .45, mx = b[0] + ux * len * .5, my = b[1] + uy * len * .5, m = mix(base, tip, .62), ex = -Math.sin(e), ey = Math.cos(e);
    x.moveTo(b[0] - nx * base * 1.65, b[1] - ny * base * 1.65); x.quadraticCurveTo(mx - ux * len * .14 - nx * m * .9, my - uy * len * .14 - ny * m * .9, tx - ex * tip, ty - ey * tip); x.arc(tx, ty, tip, e - Math.PI / 2, e + Math.PI / 2); x.quadraticCurveTo(mx - ux * len * .14 + nx * m * .9, my - uy * len * .14 + ny * m * .9, b[0] + nx * base * 1.65, b[1] + ny * base * 1.65); };
  const parts = [], arm = (sd, a, over) => { if (a == null) return null; const k = sd > 0 ? 1 : -1; if (!over) a = a > 0 ? a * .82 : a; const an = sd > 0 ? -a * D : Math.PI + a * D, b = over ? q(k * .38, .16) : q(k * (.8 - clamp(a / 90) * .15), .06 - clamp(a / 90, -1, 0) * .1 - clamp(a / 90) * .44); return () => limb(b, an, r * (over ? .56 : .66 + clamp(a / 90) * .16) * (o.reach || 1), r * .165, r * (o.tip || .062), k * (o.curl ?? (hash(s + (sd > 0 ? 5 : 6)) - .5) * 1.1)); };
  const L = o.l === undefined ? -8 : o.l, R = o.r === undefined ? -8 : o.r, yaw = clamp(o.yaw || 0, -1, 1);
  if (o.nub !== null && !o.noNub) { const a = (o.nub ?? (hash(s + 7) - .5) * 40) * D, bx = Math.sin(a) * .8, by = -Math.cos(a) * .86; parts.push(() => limb(q(bx, by), a - Math.PI / 2, r * (o.nubLen || .42), r * .19, r * (o.tip || .075), (hash(s + 8) - .5) * .9)); }
  for (const [sd, a] of [[-1, o.fl], [1, o.fr]]) if (a !== null && !o.noFeet) parts.push(() => limb(q(sd * .44, .82), Math.PI / 2 - (a || 0) * D, r * .42, r * .18, r * .082, 0));
  for (const [sd, a, n] of [[-1, L, 'l'], [1, R, 'r']]) if (o.over !== n) { const f = arm(sd, a); if (f) parts.push(f); }
  // ink first, colour over it: the limbs run into the body without a seam
  x.strokeStyle = LOOK.ink; x.lineWidth = lw * 2; x.beginPath(); for (const p of parts) p(); body(); x.stroke();
  const f = o.flip ? -1 : 1, turn = Math.round(rot * 25) / 25, c = Math.cos(-turn), n = Math.sin(-turn), lx = (LOOK.lx * c - LOOK.ly * n) * f, ly = LOOK.lx * n + LOOK.ly * c;
  x.fillStyle = tint; x.beginPath(); for (const p of parts) p(); x.fill();
  if (r > 4) { const G = pot(`${lx.toFixed(3)} ${ly.toFixed(3)} ${tint}${LOOK.shade}`, () => { const G = x.createRadialGradient(lx * .5, ly * .42, .4, lx * .5, ly * .42, 1.5); G.addColorStop(0, tint); G.addColorStop(.64, tint); G.addColorStop(.72, LOOK.shade); G.addColorStop(1, LOOK.shade); return G; }); x.beginPath(); body(); x.save(); x.scale(W, H); x.fillStyle = G; x.fill(); x.restore(); } else { x.beginPath(); body(); x.fill(); }
  if (!o.back) face(x, r, W, H, q, yaw, s, o);
  if (o.over) { const sd = o.over === 'r' ? 1 : -1, p = arm(sd, o.over === 'r' ? R : L, true); if (p) { x.beginPath(); p(); x.fillStyle = tint; x.fill(); x.strokeStyle = LOOK.ink; x.lineWidth = lw; x.stroke(); } }
  if (o.wear) { // where each hand ends up, so it can hold something
    const hand = sd => { let a = (sd > 0 ? R : L) ?? 0; a = a > 0 ? a * .82 : a; const an = sd > 0 ? -a * D : Math.PI + a * D, b = q(sd * (.8 - clamp(a / 90) * .15), .06 - clamp(a / 90, -1, 0) * .1 - clamp(a / 90) * .44), l = r * (.66 + clamp(a / 90) * .16) * (o.reach || 1); return [b[0] + Math.cos(an) * l, b[1] + Math.sin(an) * l]; };
    o.wear(x, r, { q, body, hand, yaw, s, t: still ? 1 : o.t || 0 }); }
  x.restore();
}

export const MOUTHS = ['line', 'line', 'smirk', 'line', 'o', 'tall', 'o', 'dee', 'slab', 'dee', 'gape'];
export const resting = (s, t = 0) => MOUTHS[(hash(s * 3 + Math.floor(t / 4.5 + hash(s) * 9)) * MOUTHS.length) | 0];
function face(x, r, W, H, q, yaw, s, o) {
  const t = o.t || 0, fx = yaw * .52, sp = .44 * (1 + (hash(s + 4) - .5) * .16) * Math.cos(yaw * 1.1), ey = -.43 + (o.pitch || 0) * .22, e = Math.max(.75, r * .068), slant = (hash(s + 2) - .5) * .05;
  const w = 3.2 + hash(s) * 3, bl = !still && (t + hash(s) * 40) % w < .17, shut = o.eyes === 'shut' || bl;
  x.fillStyle = x.strokeStyle = EYE; x.lineWidth = Math.max(.8, r * .042);
  for (const k of [-1, 1]) { const [cx, cy] = q(fx + k * sp, ey + k * slant); if (Math.abs(fx + k * sp) > .93) continue; x.beginPath(); if (shut) { x.moveTo(cx - e * 1.7, cy); x.quadraticCurveTo(cx, cy + e * (o.eyes === 'shut' ? 1.3 : .2), cx + e * 1.7, cy); x.stroke(); } else { x.arc(cx, cy, e * (o.eyes === 'wide' ? 1.25 : 1), 0, TAU); x.fill(); } }
  const m = o.mouth || resting(s, t), [mx, my] = q(fx * 1.05, ey + .34), z = Math.cos(yaw); if (r < 5) { if (m !== 'line' && m !== 'smirk') { x.fillStyle = LOOK.mouth; x.beginPath(); x.ellipse(mx, my, r * .2 * z, r * .16, 0, 0, TAU); x.fill(); } return; }
  x.save(); x.translate(mx, my); x.scale(z, 1); x.lineWidth = Math.max(.8, r * .034); x.strokeStyle = LOOK.ink; x.fillStyle = LOOK.mouth; x.beginPath();
  if (m === 'line') { x.moveTo(-r * .46, -r * .05); x.quadraticCurveTo(0, r * .11, r * .46, -r * .05); x.stroke(); }
  else if (m === 'smirk') { x.moveTo(-r * .42, -r * .1); x.quadraticCurveTo(-r * .05, r * .12, r * .4, r * .04); x.stroke(); }
  else if (m === 'flat') { x.moveTo(-r * .22, 0); x.lineTo(r * .22, r * .01); x.stroke(); }
  else if (m === 'wave') { x.moveTo(-r * .3, 0); x.bezierCurveTo(-r * .15, -r * .1, -r * .05, r * .1, r * .08, 0); x.quadraticCurveTo(r * .2, -r * .07, r * .3, r * .02); x.stroke(); }
  else {
    if (m === 'o') x.ellipse(0, r * .02, r * .1, r * .125, .2, 0, TAU); else if (m === 'tall') x.ellipse(0, r * .06, r * .12, r * .21, -.08, 0, TAU);
    else if (m === 'slab') { x.moveTo(-r * .34, -r * .12); x.bezierCurveTo(-r * .1, -r * .2, r * .3, -r * .04, r * .36, r * .08); x.bezierCurveTo(r * .38, r * .24, r * .08, r * .24, -r * .12, r * .18); x.bezierCurveTo(-r * .34, r * .12, -r * .46, -r * .06, -r * .34, -r * .12); }
    else if (m === 'gape') { x.moveTo(-r * .3, 0); x.bezierCurveTo(-r * .28, -r * .22, r * .28, -r * .22, r * .3, 0); x.bezierCurveTo(r * .38, r * .22, r * .22, r * .27, 0, r * .26); x.bezierCurveTo(-r * .22, r * .27, -r * .38, r * .22, -r * .3, 0); }
    else { const b = m === 'big' ? 1.35 : 1; x.moveTo(-r * .33 * b, -r * .05); x.quadraticCurveTo(0, r * .03, r * .33 * b, -r * .05); x.bezierCurveTo(r * .4 * b, r * .1 * b, r * .16 * b, r * .28 * b, 0, r * .28 * b); x.bezierCurveTo(-r * .16 * b, r * .28 * b, -r * .4 * b, r * .1 * b, -r * .33 * b, -r * .05); }
    x.closePath(); x.fill(); x.stroke();
  }
  x.restore();
}

// Grounding: a soft pool that slides away from the light.
export function contact(x, px, py, r, a = .34) { if (LOOK.long) { const [dx, dy] = LOOK.long(px, py), l = Math.hypot(dx, dy) || 1, n = r * clamp(l / 190, .9, 3.4), G = x.createLinearGradient(0, 0, n * 2, 0); G.addColorStop(0, `rgba(38,22,22,${a * 1.15})`); G.addColorStop(1, 'rgba(38,22,22,0)'); x.save(); x.translate(px, py - r * .1); x.scale(1, .5); x.rotate(Math.atan2(dy * 2, dx)); x.fillStyle = G; x.beginPath(); x.ellipse(n * .8, 0, n * 1.2, r * .85, 0, 0, TAU); x.fill(); x.restore(); a *= .8; }
  a = Math.round(a * 50) / 50; const g = pot(a, () => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(24,34,34,${a})`); g.addColorStop(.55, `rgba(24,34,34,${a * .72})`); g.addColorStop(1, 'rgba(24,34,34,0)'); return g; }); x.save(); x.translate(px - LOOK.lx * r * .55, py); x.scale(r * 1.5, r * .4); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); }

// Sugar stars, the only wage they accept.
export const CANDY = ['#d98a92', '#e3c069', '#8fb9cf', '#a9c47c', '#eee3cb', '#b59bc7'];
export function candy(x, px, py, r, colour, rot = 0) {
  x.save(); x.translate(px, py); x.rotate(rot); x.beginPath(); for (let i = 0; i <= 18; i++) { const an = i / 18 * TAU, k = (i % 2 ? .78 : 1.06) * r, X = Math.cos(an) * k, Y = Math.sin(an) * k, am = (i - .5) / 18 * TAU; i ? x.quadraticCurveTo(Math.cos(am) * r, Math.sin(am) * r, X, Y) : x.moveTo(X, Y); } x.closePath();
  const g = x.createRadialGradient(-r * .4, -r * .5, r * .2, 0, 0, r * 1.2); g.addColorStop(0, colour); g.addColorStop(.62, colour); g.addColorStop(1, 'rgba(70,40,60,.9)'); x.fillStyle = colour; x.fill(); x.globalAlpha = .35; x.fillStyle = g; x.fill(); x.globalAlpha = 1; x.strokeStyle = 'rgba(58,45,50,.7)'; x.lineWidth = Math.max(.6, r * .06); x.stroke(); x.restore();
}

// How anything stacked behaves: a slow sway, and now and then a slip it has to save.
export const bal = (t, s = 0) => { if (still) return { w: 0, slip: 0 }; const T = 7.5, u = t + s * 2.9, n = Math.floor(u / T), e = u - n * T - 4.2, slip = e > 0 && e < 2.4 ? Math.min(1, e / .3) * (1 - ease(clamp((e - .9) / 1.5))) : 0; return { w: Math.sin(t * 1.25 + s) * .3 + Math.sin(t * 2.1 + s * 2) * .16 + slip * (hash(n + s * 7) < .5 ? -1 : 1) * Math.cos(e * 5.2), slip }; };
