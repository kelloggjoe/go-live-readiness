// A shallow sea at dusk. The railway under the water is drawn live, in src/week.js.
import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, wash, billow, cloud, foliage, grain } from './brush.js';
const HORIZON = 610;

export function dusk() {
  const x = sheet(), r = rng(23);
  const sky = ramp([[0, '#2f3f86'], [.28, '#5a5aa6'], [.5, '#a274b0'], [.68, '#e58f9d'], [.84, '#fbb68a'], [1, '#ffe2a6']]);
  wash(x, 0, HORIZON, sky, { n: 2800, seed: 6, len: 620, thick: 24 });
  const glow = x.createRadialGradient(1560, 590, 10, 1560, 590, 760); glow.addColorStop(0, 'rgba(255,240,190,.85)'); glow.addColorStop(.2, 'rgba(255,214,150,.4)'); glow.addColorStop(1, 'rgba(255,190,150,0)'); x.fillStyle = glow; x.fillRect(0, 0, W, HORIZON);
  const c1 = sheet(W, 700), late = ramp([[0, '#6b5c9e'], [.3, '#8f6fae'], [.5, '#c98bb0'], [.7, '#f5ad9f'], [.86, '#ffd7a8'], [1, '#fff0c9']]);
  cloud(c1, billow([[240, 470, 120], [430, 400, 160], [640, 440, 150], [840, 500, 110], [130, 540, 130], [540, 540, 190], [980, 560, 90]], rng(5), { n: 9 }), late, { light: [.75, -.25, .45], base: 600, fade: 130, warp: 9, seed: 3 });
  cloud(c1, billow([[2050, 470, 95], [2210, 420, 130], [2370, 470, 120], [1930, 540, 70], [2200, 550, 130]], rng(8), { n: 8 }), late, { light: [-.8, -.2, .4], base: 600, fade: 120, warp: 8, seed: 7 });
  x.drawImage(c1.canvas, 0, 0);
  for (let i = 0; i < 260; i++) { const y = r.range(180, 560), px = r.range(-200, W), l = r.range(80, 420); if (noise(px * .002, y * .02) < .5) continue; x.strokeStyle = `rgba(255,${r.range(190, 230) | 0},${r.range(170, 200) | 0},${r.range(.06, .22)})`; x.lineWidth = r.range(2, 8); x.beginPath(); x.moveTo(px, y); x.lineTo(px + l, y - 6); x.stroke(); }
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,250,225,${r.range(.2, .8)})`; x.beginPath(); x.arc(r.range(0, W), r() ** 1.7 * 330, r.range(.8, 2.5), 0, TAU); x.fill(); }
  // far shore
  x.fillStyle = '#7a6ba4'; x.beginPath(); x.moveTo(0, HORIZON); for (let px = 0; px <= W; px += 8) x.lineTo(px, HORIZON - 4 - 60 * smooth(.42, .8, fbm(px * .0021 + 6, 2, 4))); x.lineTo(W, HORIZON); x.fill();
  // sea: the sky again, upside down, broken by strokes
  const src = sheet(); src.drawImage(x.canvas, 0, 0);
  x.save(); x.translate(0, HORIZON * 2); x.scale(1, -1); x.drawImage(src.canvas, 0, 0, W, HORIZON, 0, 0, W, HORIZON); x.restore();
  x.fillStyle = css(hex('#3d4a8c')); x.fillRect(0, HORIZON * 2 - 1, W, H);
  const deep = x.createLinearGradient(0, HORIZON, 0, H); deep.addColorStop(0, 'rgba(70,72,140,.05)'); deep.addColorStop(.5, 'rgba(52,66,138,.42)'); deep.addColorStop(1, 'rgba(28,44,104,.93)'); x.fillStyle = deep; x.fillRect(0, HORIZON, W, H);
  const lit = ramp([[0, '#ffe9b8'], [.35, '#f6b09c'], [.7, '#9c80bd'], [1, '#6377bb']]);
  for (let i = 0; i < 5200; i++) { const t = r() ** 1.35, y = HORIZON + 3 + t * (H - HORIZON), px = r.range(-100, W), l = mix(14, 210, t) * r.range(.4, 1.3), sun = Math.exp(-(((px - 1560) / mix(160, 480, t)) ** 2)); if (noise(px * .004, y * .03) < .44 - sun * .3) continue; x.strokeStyle = css(lit(t * .9 + .12 - sun * .5 + r.gauss() * .1), r.range(.1, .42) * (sun * .8 + .5)); x.lineWidth = mix(1.4, 6, t) * r.range(.5, 1.2); x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + mix(1, 5, t) * r.range(-1, 1), px + l, y); x.stroke(); }
  // little island with a house and one tree
  const ix = 1310, iy = 645; x.fillStyle = 'rgba(48,44,96,.55)'; x.beginPath(); x.ellipse(ix, iy + 14, 200, 20, 0, 0, TAU); x.fill();
  x.fillStyle = '#4d5478'; x.beginPath(); x.moveTo(ix - 175, iy + 10); x.bezierCurveTo(ix - 120, iy - 26, ix + 90, iy - 34, ix + 180, iy + 10); x.fill();
  for (let i = 0; i < 700; i++) { const px = ix + r.range(-165, 165), e = 1 - ((px - ix) / 175) ** 2; x.fillStyle = r.pick(['#5d6d7d', '#7d8480', '#b39a86', '#4a5476']); x.beginPath(); x.ellipse(px, iy + 8 - r() * 30 * e, 7, 2.6, 0, 0, TAU); x.fill(); }
  x.fillStyle = '#54466e'; x.fillRect(ix + 20, iy - 84, 84, 62); x.fillStyle = '#d99a8f'; x.fillRect(ix + 86, iy - 84, 18, 62); x.fillStyle = '#8e3f4d'; x.beginPath(); x.moveTo(ix + 4, iy - 80); x.lineTo(ix + 40, iy - 124); x.lineTo(ix + 92, iy - 124); x.lineTo(ix + 122, iy - 80); x.fill(); x.fillStyle = '#c9656050'; x.fillRect(ix + 92, iy - 122, 8, 40); x.fillStyle = '#ffdf8a'; for (const a of [34, 60]) x.fillRect(ix + a, iy - 66, 15, 18); x.fillStyle = '#54466e'; for (const a of [41, 67]) x.fillRect(ix + a, iy - 66, 1.6, 18);
  x.strokeStyle = '#3f3655'; x.lineWidth = 13; x.beginPath(); x.moveTo(ix - 60, iy - 14); x.quadraticCurveTo(ix - 70, iy - 70, ix - 52, iy - 120); x.stroke();
  foliage(x, [[-92, -128, 40], [-34, -118, 42], [-60, -168, 46], [-10, -152, 32]].map(([a, b, c]) => ({ x: ix + a, y: iy + b, r: c })), ['#33405f', '#4b5a6e', '#8a7d78', '#e0a183'], { size: 9, light: [.9, -.35], seed: 3 });
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(56,50,104,${r.range(.1, .4)})`; x.lineWidth = 3; const y = iy + r.range(18, 120), px = ix + r.range(-150, 90); x.beginPath(); x.moveTo(px, y); x.lineTo(px + r.range(30, 90), y); x.stroke(); }
  // poles marching away
  for (let i = 0; i < 9; i++) { const k = .72 ** i, px = 2330 - (1 - k) * 760, by = HORIZON + 12 + 330 * k, h = 470 * k; x.strokeStyle = `rgba(48,42,88,${mix(.5, .95, k)})`; x.lineWidth = 13 * k; x.beginPath(); x.moveTo(px, by); x.lineTo(px + 6 * k, by - h); x.stroke(); x.lineWidth = 8 * k; for (const d of [.05, .14]) { x.beginPath(); x.moveTo(px - 52 * k, by - h * (1 - d)); x.lineTo(px + 62 * k, by - h * (1 - d)); x.stroke(); } if (i < 8) { const k2 = k * .72, p2 = 2330 - (1 - k2) * 760, b2 = HORIZON + 12 + 330 * k2, h2 = 470 * k2; x.lineWidth = 2.4 * k; for (const s of [-46, 56]) { const x1 = px + s * k, y1 = by - h * .95, x2 = p2 + s * k2, y2 = b2 - h2 * .95; x.beginPath(); x.moveTo(x1, y1); x.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 22 * k, x2, y2); x.stroke(); } } }
  grain(x, 6); return x;
}
