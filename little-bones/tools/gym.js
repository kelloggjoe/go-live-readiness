// An old school gym: tall windows, wall bars, three long benches for the crowd.
import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, foliage, grain } from './brush.js';
import { wood } from './night.js';
export const FLOOR = 1000, BENCH = [985, 918, 851];
const honey = ramp([[0, '#6b4528'], [.3, '#a36f3e'], [.55, '#cf9a58'], [.78, '#e9c07c'], [1, '#fbe3ac']]);
const pine = ramp([[0, '#4d3826'], [.35, '#7d5b3a'], [.6, '#a98052'], [.82, '#cfa873'], [1, '#ecd3a0']]);
const plaster = ramp([[0, '#8f9a86'], [.35, '#b9bd9f'], [.6, '#d9d3b2'], [.85, '#efe5c5'], [1, '#fbf4da']]);

// Boards run away from us to one point, so the near floor can carry on from the far one.
export function floor(x, y0, y1, seed = 5) {
  const vy = 690, vx = 1260, r = rng(seed), at = (u, y) => vx + u * (y - vy);
  for (let y = y0; y < y1; y += 3) { x.fillStyle = css(honey(.56 - .1 * smooth(1300, 2700, y))); x.fillRect(0, y, W, 4); }
  const n = 46, half = 5.2; for (let i = 0; i < n; i++) { const a = mix(-half, half, i / n), b = mix(-half, half, (i + 1) / n), tone = hexTone(i); for (let y = y0; y < y1; ) { const L = (y - vy) * mix(.25, .6, noise(i * 3.1, y * .01)), e = Math.min(y1, y + L), k = tone + (noise(i * 7.7, y * .02) - .5) * .22; x.fillStyle = css(honey(.55 + k), .5); x.beginPath(); x.moveTo(at(a, y), y); x.lineTo(at(b, y), y); x.lineTo(at(b, e), e); x.lineTo(at(a, e), e); x.fill(); x.fillStyle = 'rgba(86,50,26,.35)'; x.fillRect(at(a, e), e - 1, at(b, e) - at(a, e), 1.6); y = e; } }
  const dens = (y1 - y0) * 9; for (let i = 0; i < dens; i++) { const y = mix(y0, y1, r()), u = r.range(-half, half), px = at(u, y), l = (y - vy) * r.range(.03, .16); if (px < -80 || px > W + 80) continue; const v = fbm(u * 6, y * .004, 3); x.strokeStyle = css(honey(.5 + (v - .5) * 1.1), .32); x.lineWidth = (y - vy) * .006 * r.range(.5, 1.6); x.beginPath(); x.moveTo(px, y); x.lineTo(at(u, y + l), y + l); x.stroke(); }
  x.strokeStyle = 'rgba(84,48,24,.42)'; for (let i = 0; i <= n; i++) { const a = mix(-half, half, i / n); x.lineWidth = 1.2; x.beginPath(); x.moveTo(at(a, y0), y0); x.lineTo(at(a, y1), y1); x.stroke(); }
  // light from the windows lying along the boards
  x.save(); x.globalCompositeOperation = 'screen'; for (const [a, b] of [[-1.75, -1.25], [-.55, -.05], [.65, 1.15], [1.85, 2.3]]) for (let k = 0; k < 7; k++) { const g = x.createLinearGradient(0, 1000, 0, 2000); g.addColorStop(0, 'rgba(255,226,150,.085)'); g.addColorStop(1, 'rgba(255,226,150,0)'); x.fillStyle = g; const s = k * .025; x.beginPath(); x.moveTo(at(a - s, y0) - (y0 - 1000) * .5, y0); x.lineTo(at(b + s, y0) - (y0 - 1000) * .5, y0); x.lineTo(at(b + s, y1) - (y1 - 1000) * .5, y1); x.lineTo(at(a - s, y1) - (y1 - 1000) * .5, y1); x.fill(); } x.restore();
  // a painted court line sweeps across, worn thin
  x.save(); x.strokeStyle = 'rgba(246,238,214,.5)'; x.lineWidth = 11; x.beginPath(); x.ellipse(1260, 1190, 980, 150, 0, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(172,72,58,.38)'; x.lineWidth = 9; x.beginPath(); x.ellipse(1260, 1190, 1130, 180, 0, 0, TAU); x.stroke(); x.restore();
}
const hexTone = i => (noise(i * 5.3, 2) - .5) * .3;

export function gym() {
  const x = sheet(), r = rng(17);
  const lit = (px, y) => .56 + .22 * Math.exp(-(((px - 1260) / 900) ** 2)) - .22 * smooth(500, 0, y) + (fbm(px * .003, y * .004, 3) - .5) * .3;
  x.fillStyle = '#d9d3b2'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 13000; i++) { const px = r.range(-60, W + 60), y = r.range(-40, 1010), s = r.range(14, 58); x.fillStyle = css(plaster(lit(px, y) + r.gauss() * .035), .4); x.beginPath(); x.ellipse(px, y, s, s * .5, r.range(-.8, .8), 0, TAU); x.fill(); }
  // tall windows with the garden behind them
  const wins = [[140, 300], [640, 300], [1110, 300], [1580, 300], [2050, 300]], wy = 150, wh = 540;
  for (const [wx, ww] of wins) {
    const o = sheet(ww, wh), g = o.createLinearGradient(0, 0, 0, wh); g.addColorStop(0, '#9fcbe0'); g.addColorStop(.55, '#d8ebdf'); g.addColorStop(1, '#eef2cf'); o.fillStyle = g; o.fillRect(0, 0, ww, wh);
    const q = []; for (let i = 0; i < 30; i++) q.push({ x: r.range(-20, ww + 20), y: wh - r.range(0, 130) - 90 * noise(wx * .01 + i * .2, 2), r: r.range(34, 66) }); q.sort((a, b) => a.y - b.y); foliage(o, q, ['#5f9a7c', '#7fb584', '#a9cf8c', '#dbe7a4'], { size: 12, seed: wx, light: [.2, -1] });
    o.fillStyle = 'rgba(255,250,222,.34)'; o.fillRect(0, 0, ww, wh); x.drawImage(o.canvas, wx, wy);
    const fr = (v, px, y) => pine(v * .8 + .16); for (const [a, b, c, d, z] of [[wx - 20, wy - 22, ww + 40, 24, 1], [wx - 20, wy, 22, wh, 0], [wx + ww - 2, wy, 22, wh, 0], [wx + ww / 2 - 6, wy, 12, wh, 0], [wx, wy + 176, ww, 10, 1], [wx, wy + 356, ww, 10, 1], [wx - 34, wy + wh, ww + 68, 24, 1]]) { wood(x, a, b, c, d, fr, r, c * d / 220, !!z); x.fillStyle = 'rgba(255,240,196,.35)'; x.fillRect(a, b, c, 2.5); x.fillStyle = 'rgba(70,44,26,.32)'; x.fillRect(a, b + d - 4, c, 4); }
  }
  // wainscot
  wood(x, 0, 760, W, 260, (v, px, y) => pine(v * .62 + .2 + .12 * Math.exp(-(((px - 1260) / 800) ** 2))), r, 2600, false); for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(64,40,24,.3)'; x.fillRect(i * 41, 772, 2.4, 240); x.fillStyle = 'rgba(255,232,180,.16)'; x.fillRect(i * 41 + 3, 772, 2, 240); } wood(x, 0, 748, W, 22, (v) => pine(v * .7 + .3), r, 160); x.fillStyle = 'rgba(60,36,20,.35)'; x.fillRect(0, 768, W, 6);
  // roof beams
  for (const [y, h] of [[0, 46], [74, 20]]) { wood(x, 0, y, W, h, v => pine(v * .55 + .06), r, 300); x.fillStyle = 'rgba(40,24,16,.4)'; x.fillRect(0, y + h - 5, W, 7); } for (let i = 0; i < 7; i++) wood(x, 40 + i * 385, 0, 34, 118, v => pine(v * .5 + .04), r, 40, false);
  // three rows of flags on strings
  const cols = ['#c0574a', '#e2b75a', '#5d8f8a', '#efe4c4', '#7d9a55']; for (const [x0, x1, y, sag] of [[-20, 820, 104, 74], [820, 1700, 104, 66], [1700, 2420, 104, 74]]) { const p = u => [mix(x0, x1, u), y + sag * 4 * u * (1 - u)]; x.strokeStyle = '#6a4e38'; x.lineWidth = 3; x.beginPath(); for (let u = 0; u <= 1.001; u += .04) { const a = p(u); u ? x.lineTo(...a) : x.moveTo(...a); } x.stroke(); const n = Math.round((x1 - x0) / 62); for (let i = 0; i < n; i++) { const [a, b] = p((i + .5) / n), c = hex(cols[(i + (x0 > 0) * 2) % 5]); x.fillStyle = css(c.map(v => v * .8)); x.beginPath(); x.moveTo(a - 21, b); x.lineTo(a + 21, b); x.lineTo(a + 2, b + 50); x.fill(); x.fillStyle = css(c); x.beginPath(); x.moveTo(a - 21, b); x.lineTo(a + 13, b); x.lineTo(a, b + 46); x.fill(); } }
  // wall bars, far left and far right
  for (const bx of [470, 2380]) { x.fillStyle = 'rgba(60,40,26,.25)'; x.fillRect(bx - 8, 300, 150, 700); for (let y = 300; y < 960; y += 44) { x.fillStyle = 'rgba(60,36,20,.35)'; x.fillRect(bx - 4, y + 8, 140, 12); wood(x, bx - 10, y, 150, 13, v => pine(v * .6 + .42), r, 14); } for (const a of [-14, 60, 132]) wood(x, bx + a, 280, 18, 730, v => pine(v * .6 + .3), r, 60, false); }
  floor(x, FLOOR, H);
  const sk = x.createLinearGradient(0, FLOOR, 0, FLOOR + 60); sk.addColorStop(0, 'rgba(60,34,22,.42)'); sk.addColorStop(1, 'rgba(60,34,22,0)'); x.fillStyle = sk; x.fillRect(0, FLOOR, W, 60);
  // the benches, each a step up from the last
  for (let i = 2; i >= 0; i--) { const y = BENCH[i], a = 700, w = W - a; wood(x, a, y + 16, w, i ? 60 : 50, (v, px) => pine(v * .5 + .1 + .1 * Math.exp(-(((px - 1300) / 700) ** 2))), r, 500); x.fillStyle = 'rgba(46,26,18,.42)'; x.fillRect(a, y + 16, w, 14); wood(x, a - 12, y, w + 12, 18, v => pine(v * .6 + .46), r, 260); x.fillStyle = 'rgba(255,240,196,.5)'; x.fillRect(a - 12, y, w, 3); for (let k = 0; k < 9; k++) { x.fillStyle = 'rgba(46,26,18,.35)'; x.fillRect(a + 90 + k * 210, y + 18, 9, i ? 58 : 48); } }
  // a clock over the middle window's shoulder, a hoop of rope, shoes left out
  x.save(); x.translate(1010, 262); x.fillStyle = 'rgba(60,40,26,.3)'; x.beginPath(); x.arc(5, 7, 50, 0, TAU); x.fill(); x.fillStyle = '#6a4e38'; x.beginPath(); x.arc(0, 0, 50, 0, TAU); x.fill(); x.fillStyle = '#f8f0d8'; x.beginPath(); x.arc(0, 0, 41, 0, TAU); x.fill(); x.strokeStyle = '#4a4038'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.lineWidth = i % 3 ? 2 : 4; x.beginPath(); x.moveTo(Math.cos(a) * 32, Math.sin(a) * 32); x.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); x.stroke(); } x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(14, -16); x.stroke(); x.lineWidth = 3.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(-9, -31); x.stroke(); x.restore();
  // dumb-bell rack on the left
  x.fillStyle = 'rgba(50,28,18,.4)'; x.beginPath(); x.ellipse(240, 1092, 230, 20, 0, 0, TAU); x.fill(); for (const a of [40, 420]) wood(x, a, 930, 20, 160, v => pine(v * .6 + .1), r, 20, false); for (const y of [960, 1034]) { wood(x, 30, y, 420, 14, v => pine(v * .6 + .3), r, 40); for (let i = 0; i < 5; i++) { const a = 82 + i * 78, s = 17 + (i % 3) * 3; x.fillStyle = '#5c6470'; x.fillRect(a - 18, y - s - 3, 36, 8); for (const k of [-1, 1]) { x.fillStyle = ['#3f5f66', '#8f4b42', '#54613f'][i % 3]; x.beginPath(); x.ellipse(a + k * 20, y - s, s * .55, s, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,236,196,.32)'; x.beginPath(); x.ellipse(a + k * 20 - 2, y - s - 5, s * .3, s * .5, 0, 0, TAU); x.fill(); } } }
  // sun through the glass
  x.globalCompositeOperation = 'screen'; for (const [wx, ww] of wins) for (let i = 0; i < 5; i++) { const a = wx + i * ww / 5, g = x.createLinearGradient(0, 150, 0, 1150); g.addColorStop(0, 'rgba(255,240,190,.17)'); g.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a, 150); x.lineTo(a + ww / 6, 150); x.lineTo(a + ww / 6 - 330, 1180); x.lineTo(a - 390, 1180); x.fill(); } x.globalCompositeOperation = 'source-over';
  grain(x, 6); return x;
}
