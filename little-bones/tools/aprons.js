// On a tall phone the picture carries on toward us: more lawn, more floor, more sea.
// Each one is drawn in the same coordinates as its painting, starting just above where
// that painting stops, at half size because it is the soft, near part of the frame.
import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, blade, grain } from './brush.js';
import { floor } from './gym.js';
import { wood } from './night.js';
export const TOP = 1230, DEEP = 1600; // where it begins, and how much there is
const near = f => { const x = sheet(W / 2, DEEP / 2); x.save(); x.scale(.5, .5); x.translate(0, -TOP); f(x); x.restore(); return x; };
const melt = (x, d) => { const g = x.createLinearGradient(0, 0, 0, d); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, W, d); x.globalCompositeOperation = 'source-over'; return x; };
const END = TOP + DEEP;

function lawn(pal, tone, flowers, seed) {
  const x = near(x => { const r = rng(seed); x.fillStyle = css(pal(.34)); x.fillRect(0, 1345, W, DEEP);
    for (let y = 1236; y < END + 60; ) { const t = clamp((y - 1330) / (END - 1330)), s = mix(15, 44, t); for (let px = -30; px < W + 30; px += s * .56) { const bx = px + r.range(-s, s), by = y + r.range(-s, s), v = tone(bx, by, t) + r.gauss() * .1; if (by < 1325 && r() > smooth(1240, 1325, by + (noise(bx * .012, 4) - .5) * 90) ** 1.5) continue; blade(x, bx, by, s * r.range(1.8, 3.6), s * r.range(-1, 1.2), s * .36, css(pal(v), .94)); } y += s * .55; }
    for (let i = 0; i < 520; i++) { const y = mix(1350, END, r() ** 1.2), px = r.range(0, W), t = (y - 1330) / (END - 1330); if (noise(px * .004 + seed, y * .006) < .56) continue; const s = mix(7, 17, t) * r.range(.7, 1.1), c = flowers[(noise(px * .003, y * .004) * flowers.length * .999) | 0], k = 1 - t * .35; x.fillStyle = 'rgba(20,50,34,.4)'; x.beginPath(); x.ellipse(px + s * .4, y + s * .8, s, s * .5, 0, 0, TAU); x.fill(); x.fillStyle = css(hex(c).map(v => v * k)); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i; x.beginPath(); x.ellipse(px + Math.cos(a) * s * .6, y + Math.sin(a) * s * .44, s * .5, s * .34, a, 0, TAU); x.fill(); } x.fillStyle = css(hex('#eda52a').map(v => v * k)); x.beginPath(); x.ellipse(px, y, s * .36, s * .28, 0, 0, TAU); x.fill(); } });
  grain(x, 6); return x;
}
export const meadow = () => lawn(ramp([[0, '#2c7a3f'], [.3, '#4b9d40'], [.52, '#7abb44'], [.74, '#aed652'], [1, '#e2ee86']]), (a, b, t) => .43 + (fbm(a * .0022, b * .0085, 3) - .5) * mix(2, 1.3, t) - t * .2, ['#ffffff', '#ffe45c', '#ff7a66', '#d9b8f2'], 41);
export const clearing = () => lawn(ramp([[0, '#2b5238'], [.3, '#46743f'], [.55, '#6f9a4a'], [.78, '#a3bd62'], [1, '#d9dc98']]), (a, b, t) => .46 + (fbm(a * .0032 + 11, b * .006, 3) - .5) * 1.3 - t * .26 - ((a - 1240) / 1200) ** 2 * .3, ['#fffdf0', '#fffdf0', '#ffe26b'], 43);
export function gym() { const x = near(x => floor(x, TOP, END, 8)); melt(x, 40); grain(x, 6); return x; }
export function sea() {
  const x = near(x => { const r = rng(29), g = x.createLinearGradient(0, TOP, 0, END); g.addColorStop(0, '#36427f'); g.addColorStop(.35, '#28356f'); g.addColorStop(1, '#1b2452'); x.fillStyle = g; x.fillRect(0, TOP, W, DEEP);
    const lit = ramp([[0, '#f3b7a2'], [.4, '#9c80bd'], [.75, '#6377bb'], [1, '#3f5096']]); for (let i = 0; i < 2600; i++) { const t = r(), y = mix(TOP, END, t), px = r.range(-300, W), l = mix(180, 420, t) * r.range(.4, 1.3), sun = Math.exp(-(((px + l / 2 - 1500) / 560) ** 2)) * (1 - t * .6); if (noise(px * .003, y * .014) < .46 - sun * .22) continue; x.strokeStyle = css(lit(.86 - sun * .62 + r.gauss() * .1), r.range(.08, .34) * (sun * .8 + .5)); x.lineWidth = mix(5, 13, t) * r.range(.5, 1.2); x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + r.range(-9, 9), px + l, y); x.stroke(); } });
  melt(x, 60); grain(x, 6); return x;
}
export function desk() {
  const x = near(x => { const r = rng(37), tone = ramp([[0, '#1f1517'], [.3, '#48301f'], [.6, '#7d5232'], [.85, '#b98246'], [1, '#e3b06a']]); wood(x, 0, TOP, W, DEEP, (v, px, y) => tone(v * .6 + .16 + Math.exp(-(((px - 1800) / 900) ** 2 + ((y - 1070) / 460) ** 2)) * .5 - (y - TOP) / DEEP * .16), r, 6200); for (const y of [1262, 1470, 1740, 2090, 2520]) { x.fillStyle = 'rgba(20,10,12,.5)'; x.fillRect(0, y, W, 5); x.fillStyle = 'rgba(255,210,140,.14)'; x.fillRect(0, y + 5, W, 2.5); } });
  melt(x, 40); grain(x, 6); return x;
}
