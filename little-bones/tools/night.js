// A desk at night: lamp, open window, a jar for the sugar stars.
import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, wash, billow, cloud, foliage, grain } from './brush.js';
export const DESK = 1000;

export function wood(x, x0, y0, w, h, tone, r, n, horiz = true) {
  x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.fillStyle = css(tone(.5, x0, y0)); x.fillRect(x0, y0, w, h);
  for (let i = 0; i < n; i++) { const px = r.range(x0 - 200, x0 + w), y = r.range(y0, y0 + h), l = r.range(120, 520), v = fbm(px * (horiz ? .0016 : .02), y * (horiz ? .03 : .0016), 3); x.strokeStyle = css(tone(v, px, y), .5); x.lineWidth = r.range(2, 9); x.beginPath(); if (horiz) { x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + r.range(-6, 6), px + l, y + r.range(-3, 3)); } else { x.moveTo(px, y - l / 2); x.lineTo(px + r.range(-3, 3), y + l / 2); } x.stroke(); }
  x.restore();
}
export function night() {
  const x = sheet(), r = rng(71), lx = 1880, ly = 470;
  const warm = (px, y) => Math.exp(-(((px - lx) / 900) ** 2 + ((y - ly - 160) / 620) ** 2));
  const wall = ramp([[0, '#1c2b40'], [.3, '#2f3f4e'], [.55, '#6b5a4a'], [.8, '#b98a52'], [1, '#f0c777']]);
  x.fillStyle = '#24344a'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 13000; i++) { const px = r.range(-60, W + 60), y = r.range(-40, DESK + 30), s = r.range(14, 60); x.fillStyle = css(wall(warm(px, y) * 1.02 + (fbm(px * .004, y * .004, 3) - .5) * .22 + r.gauss() * .03), .42); x.beginPath(); x.ellipse(px, y, s, s * .55, r.range(-.8, .8), 0, TAU); x.fill(); }
  // window
  const wx = 190, wy = 90, ww = 800, wh = 690, out = sheet(ww, wh);
  wash(out, 0, wh, ramp([[0, '#0e1d4a'], [.5, '#23438a'], [.8, '#4c76b4'], [1, '#86a9cc']]), { n: 900, seed: 9, len: 260, thick: 24 });
  for (let i = 0; i < 150; i++) { out.fillStyle = `rgba(255,252,226,${r.range(.25, .95)})`; out.beginPath(); out.arc(r.range(0, ww), r() ** 1.3 * 520, r.range(.9, 3), 0, TAU); out.fill(); }
  const mg = out.createRadialGradient(570, 170, 40, 570, 170, 330); mg.addColorStop(0, 'rgba(255,246,206,.6)'); mg.addColorStop(1, 'rgba(255,246,206,0)'); out.fillStyle = mg; out.fillRect(0, 0, ww, wh);
  out.fillStyle = '#fff4cf'; out.beginPath(); out.arc(570, 170, 66, 0, TAU); out.fill(); out.fillStyle = 'rgba(224,200,150,.5)'; for (const [a, b, c] of [[548, 156, 13], [588, 190, 17], [590, 146, 8], [556, 200, 7]]) { out.beginPath(); out.arc(a, b, c, 0, TAU); out.fill(); }
  const nc = sheet(ww, wh); cloud(nc, billow([[120, 520, 90], [260, 470, 120], [420, 540, 100], [600, 570, 80], [740, 540, 90]], rng(6), { n: 8 }), ramp([[0, '#2a4380'], [.4, '#4a6ba6'], [.7, '#92afd2'], [1, '#f0f1e2']]), { light: [.5, -.8, .3], base: 660, fade: 110, seed: 5 }); out.drawImage(nc.canvas, 0, 0);
  const hillq = []; for (let i = 0; i < 46; i++) hillq.push({ x: r.range(0, ww), y: 640 + r.range(-14, 40), r: r.range(26, 54) }); foliage(out, hillq, ['#122c3f', '#1b3f4d', '#2d5b5c', '#5b8a80'], { size: 10, light: [.4, -.9], seed: 12 });
  x.drawImage(out.canvas, wx, wy);
  const frame = (v, px, y) => ramp([[0, '#2b2420'], [.4, '#4f3a2b'], [.7, '#7d5a3a'], [1, '#c28f55']])(v * .8 + warm(px, y) * .7 - .08);
  for (const [a, b, c, d, hz] of [[wx - 44, wy - 44, ww + 88, 46, 1], [wx - 44, wy, 46, wh, 0], [wx + ww - 2, wy, 46, wh, 0], [wx + ww / 2 - 14, wy, 28, wh, 0], [wx, wy + 330, ww, 20, 1], [wx - 84, wy + wh, ww + 168, 40, 1]]) { wood(x, a, b, c, d, frame, r, (c * d) / 260, !!hz); x.fillStyle = 'rgba(255,214,140,.22)'; x.fillRect(a, b, c, 3); x.fillStyle = 'rgba(10,14,28,.35)'; x.fillRect(a, b + d - 5, c, 5); }
  // curtain
  for (const [side, cx] of [[-1, wx - 60], [1, wx + ww + 50]]) for (let i = 0; i < 90; i++) { const t = i / 90, px = cx + (t - .5) * 150; const v = .5 + .5 * Math.sin(t * 26 + Math.sin(t * 9)); x.strokeStyle = css(ramp([[0, '#7a3a36'], [.5, '#b4564a'], [1, '#eb9a72']])(v * .55 + warm(cx, 500) * .5 - (side < 0 ? .05 : 0))); x.lineWidth = 4; x.beginPath(); x.moveTo(px, 20); x.bezierCurveTo(px + 6, 300, px - side * 14, 560, px + side * 10 * Math.sin(t * 8), 800 + Math.sin(t * 30) * 5); x.stroke(); }
  x.fillStyle = '#3a2a22'; x.fillRect(60, 22, 1080, 16); x.fillStyle = '#c08a50'; x.fillRect(60, 22, 1080, 4);
  // shelf with books, right
  wood(x, 1440, 262, 960, 30, frame, r, 160); x.fillStyle = 'rgba(20,14,16,.35)'; x.fillRect(1440, 292, 960, 12);
  let bx = 1960; const cov = ['#a8483a', '#35607a', '#d8a645', '#557a4e', '#7a4a63', '#e2d2a6', '#2e4a5e', '#c86b45']; while (bx < 2370) { const w = r.range(24, 54), h = r.range(120, 200), c = hex(r.pick(cov)); const lean = r() < .14 ? .1 : 0; x.save(); x.translate(bx, 262); x.rotate(lean); for (let i = 0; i < w; i++) { const k = .62 + .5 * Math.exp(-(((i / w - .28) / .3) ** 2)) + (noise(i * .7, bx) - .5) * .15; x.fillStyle = css(c.map(v => Math.min(255, v * k))); x.fillRect(i, -h, 1.2, h); } x.fillStyle = 'rgba(255,232,170,.75)'; x.fillRect(5, -h + 18, w - 10, 4); x.fillRect(5, -h + 28, w - 10, 2); x.fillRect(5, -30, w - 10, 3); x.restore(); bx += w + 2 + lean * 90; }
  // shelf plant
  x.fillStyle = '#a4583c'; x.beginPath(); x.moveTo(1520, 186); x.lineTo(1630, 186); x.lineTo(1614, 262); x.lineTo(1536, 262); x.fill(); x.fillStyle = '#d98a5a'; x.fillRect(1512, 176, 126, 18); x.fillStyle = 'rgba(255,220,150,.35)'; x.fillRect(1604, 194, 12, 66);
  const pl = [[1575, 130, 54], [1530, 160, 34], [1625, 156, 36], [1500, 210, 24], [1490, 262, 22], [1484, 320, 19], [1492, 372, 15], [1652, 214, 22], [1660, 268, 17]].map(([a, b, c]) => ({ x: a, y: b, r: c })); foliage(x, pl, ['#1f4438', '#326647', '#5b8f4d', '#a7bf62'], { size: 12, light: [.9, .3], seed: 21 });
  // desk
  const top = (v, px, y) => ramp([[0, '#2a1d1a'], [.3, '#5a3a28'], [.6, '#96633a'], [.85, '#d69a55'], [1, '#ffd58c']])(v * .62 + .02 + Math.exp(-(((px - lx) / 780) ** 2 + ((y - DESK - 70) / 260) ** 2)) * .6);
  wood(x, 0, DESK, W, H - DESK, top, r, 5200); for (const y of [DESK + 118, DESK + 262]) { x.fillStyle = 'rgba(30,16,14,.5)'; x.fillRect(0, y, W, 4); x.fillStyle = 'rgba(255,210,140,.2)'; x.fillRect(0, y + 4, W, 2); }
  x.fillStyle = 'rgba(255,226,160,.45)'; x.fillRect(0, DESK, W, 5);
  const shade = (a, b, w, h, k = .4) => { for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(28,14,18,${k / 9})`; x.beginPath(); x.ellipse(a - i * 5, b, w * (1 - i * .045), h * (1 - i * .05), 0, 0, TAU); x.fill(); } };
  // lamp
  shade(lx - 20, DESK + 60, 190, 30); x.fillStyle = '#2d4a4c'; x.beginPath(); x.ellipse(lx + 60, DESK + 44, 118, 25, 0, 0, TAU); x.fill(); x.fillStyle = '#5d8a80'; x.beginPath(); x.ellipse(lx + 60, DESK + 36, 116, 22, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,224,150,.55)'; x.beginPath(); x.ellipse(lx + 36, DESK + 33, 72, 11, 0, 0, TAU); x.fill();
  x.strokeStyle = '#33504f'; x.lineWidth = 20; x.beginPath(); x.moveTo(lx + 60, DESK + 32); x.bezierCurveTo(lx + 210, 860, lx + 210, 540, lx + 20, 452); x.stroke(); x.strokeStyle = '#8fb49c'; x.lineWidth = 5; x.beginPath(); x.moveTo(lx + 54, DESK + 30); x.bezierCurveTo(lx + 202, 860, lx + 200, 545, lx + 16, 458); x.stroke();
  const lg = x.createRadialGradient(lx - 60, 610, 10, lx - 60, 640, 620); lg.addColorStop(0, 'rgba(255,232,160,.75)'); lg.addColorStop(.25, 'rgba(255,212,130,.32)'); lg.addColorStop(1, 'rgba(255,190,110,0)'); x.globalCompositeOperation = 'screen'; x.fillStyle = lg; x.beginPath(); x.moveTo(lx - 190, 560); x.lineTo(lx + 100, 590); x.lineTo(lx + 420, DESK + 220); x.lineTo(lx - 900, DESK + 220); x.fill(); x.fillStyle = lg; x.fillRect(900, 200, 1500, 1100); x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#fff3c4'; x.beginPath(); x.ellipse(lx - 48, 578, 132, 26, .1, 0, TAU); x.fill();
  const sh = x.createLinearGradient(lx - 190, 0, lx + 110, 0); sh.addColorStop(0, '#2c5552'); sh.addColorStop(.35, '#6fa292'); sh.addColorStop(.7, '#3c6a64'); sh.addColorStop(1, '#1f3f42'); x.fillStyle = sh; x.beginPath(); x.moveTo(lx - 186, 562); x.bezierCurveTo(lx - 160, 470, lx - 80, 418, lx + 4, 420); x.bezierCurveTo(lx + 70, 430, lx + 104, 510, lx + 92, 592); x.bezierCurveTo(lx, 556, lx - 100, 546, lx - 186, 562); x.fill();
  // teacup, out of the laptop's way
  x.save(); x.translate(-350, 0);
  shade(1290, DESK + 150, 110, 18); x.fillStyle = '#d9cdb4'; x.beginPath(); x.ellipse(1310, DESK + 142, 112, 20, 0, 0, TAU); x.fill(); x.fillStyle = '#f6ecd2'; x.beginPath(); x.moveTo(1246, DESK + 58); x.bezierCurveTo(1250, DESK + 150, 1376, DESK + 150, 1380, DESK + 58); x.fill(); x.strokeStyle = '#f6ecd2'; x.lineWidth = 11; x.beginPath(); x.arc(1386, DESK + 90, 22, -1.4, 1.7); x.stroke(); x.fillStyle = 'rgba(94,80,110,.35)'; x.beginPath(); x.moveTo(1246, DESK + 58); x.bezierCurveTo(1250, DESK + 150, 1310, DESK + 134, 1300, DESK + 128); x.bezierCurveTo(1270, DESK + 110, 1270, DESK + 70, 1270, DESK + 58); x.fill(); x.fillStyle = '#c9b48c'; x.beginPath(); x.ellipse(1313, DESK + 58, 67, 13, 0, 0, TAU); x.fill(); x.fillStyle = '#7d9a3f'; x.beginPath(); x.ellipse(1313, DESK + 61, 58, 9, 0, 0, TAU); x.fill(); x.strokeStyle = '#3f7aa0'; x.lineWidth = 4; x.beginPath(); x.moveTo(1251, DESK + 84); x.quadraticCurveTo(1313, DESK + 100, 1375, DESK + 84); x.stroke();
  x.restore();
  grain(x, 6); return x;
}
