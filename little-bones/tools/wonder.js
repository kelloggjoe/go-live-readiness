// The big, the far and the very near: a walking hill, a windmill, a snail bus,
// and the flowers and ferns that brush against the lens.
import { TAU, clamp, mix, smooth, rng, fbm, noise, hex, ramp, css, sheet, foliage, blade, bough, grain } from './brush.js';
const ivory = ramp([[0, '#8f8f8a'], [.3, '#b9b5a4'], [.55, '#ddd5bf'], [.8, '#f1e9d4'], [1, '#fff9e8']]);
const moss = ramp([[0, '#2b5238'], [.3, '#46743f'], [.55, '#6f9a4a'], [.78, '#a3bd62'], [1, '#d9dc98']]);
const dab = (x, n, r, at, col, w, h, a) => { for (let i = 0; i < n; i++) { const p = at(r); if (!p) continue; x.fillStyle = css(col(p[2]), a); x.save(); x.translate(p[0], p[1]); x.rotate((p[3] || 0) + r.range(-.3, .3)); x.beginPath(); x.ellipse(0, 0, w * r.range(.5, 1.5), h * r.range(.6, 1.4), 0, 0, TAU); x.fill(); x.restore(); } };

export function giant() { // one of them, a few thousand years on
  const x = sheet(760, 1000), r = rng(8), body = () => { x.beginPath(); x.moveTo(380, 210); x.bezierCurveTo(560, 210, 650, 330, 662, 540); x.bezierCurveTo(676, 760, 690, 900, 700, 1000); x.lineTo(60, 1000); x.bezierCurveTo(70, 900, 84, 760, 98, 540); x.bezierCurveTo(110, 330, 200, 210, 380, 210); };
  // arms, short and hopeful
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(380 + s * 270, 520); x.quadraticCurveTo(380 + s * 350, 580, 380 + s * 356, 660); x.quadraticCurveTo(380 + s * 340, 712, 380 + s * 306, 668); x.quadraticCurveTo(380 + s * 292, 640, 380 + s * 262, 650); x.closePath(); x.fillStyle = css(ivory(s < 0 ? .72 : .42)); x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(92,100,92,.4)'; x.stroke(); }
  body(); x.fillStyle = css(ivory(.6)); x.fill(); x.save(); body(); x.clip();
  dab(x, 9000, r, q => { const a = q.range(50, 710), y = q.range(200, 1000), u = (a - 380) / 330, v = (y - 210) / 800; return [a, y, 1.02 - Math.hypot(u + .42, v * .9 - .1) * .62 + (fbm(a * .006, y * .007, 3) - .5) * .5, .2 + u]; }, ivory, 34, 11, .4);
  // rain has been running down it for a while
  for (let i = 0; i < 60; i++) { const a = r.range(90, 670), y = r.range(560, 900); x.strokeStyle = `rgba(96,110,84,${r.range(.02, .07)})`; x.lineWidth = r.range(4, 13); x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + r.range(-8, 8), y + 70, a + r.range(-10, 10), y + r.range(90, 260)); x.stroke(); }
  // moss, hanging off the shoulders and grown up from the ground
  dab(x, 9000, r, q => { const a = q.range(60, 700), u = (a - 380) / 300, top = 206 + u * u * 190, k = Math.abs(q.gauss()) * 150, n = fbm(a * .012, 4 + k * .004, 3); if (k > 30 + n * 190 + Math.abs(u) * 60) return null; return [a, top + k, .95 - k / 260 - u * .22 + q.gauss() * .08, u * .7]; }, moss, 13, 7, .9);
  dab(x, 5200, r, q => { const a = q.range(50, 710), k = Math.abs(q.gauss()) * 140, n = fbm(a * .014 + 9, 1, 3); if (k > n * 260) return null; return [a, 1000 - k, .6 - (a - 200) / 1300 + q.gauss() * .1, 0]; }, moss, 13, 7, .85); x.restore();
  body(); x.lineWidth = 6; x.strokeStyle = 'rgba(92,104,88,.4)'; x.stroke();
  // a small wood has grown on its head
  const tips = [], tr = rng(3), bk = k => css([mix(58, 150, k), mix(46, 120, k), mix(38, 84, k)]); bough(x, 392, 226, -1.62, 74, 20, 2, tr, bk, tips); bough(x, 270, 246, -1.75, 40, 11, 1, tr, bk, tips); bough(x, 500, 244, -1.35, 34, 10, 1, tr, bk, tips);
  foliage(x, [{ x: 392, y: 96, r: 88 }, { x: 330, y: 132, r: 58 }, { x: 458, y: 130, r: 60 }, { x: 262, y: 188, r: 42 }, { x: 512, y: 194, r: 38 }, { x: 212, y: 268, r: 26 }, { x: 566, y: 276, r: 28 }], ['#2f5a3c', '#447345', '#639150', '#8fb35c', '#c9d583'], { size: 10, seed: 12, density: 1.1, mass: .5 });
  // somebody has built a very small house up there
  x.fillStyle = '#e9dcc0'; x.fillRect(448, 196, 34, 30); x.fillStyle = '#b4584a'; x.beginPath(); x.moveTo(440, 198); x.lineTo(465, 174); x.lineTo(490, 198); x.fill(); x.fillStyle = '#ffdf8f'; x.fillRect(460, 206, 9, 11); x.strokeStyle = 'rgba(58,52,46,.8)'; x.lineWidth = 2.4; x.strokeRect(448, 198, 34, 28); x.beginPath(); x.moveTo(440, 198); x.lineTo(465, 174); x.lineTo(490, 198); x.closePath(); x.stroke();
  // no face: that is laid on afterwards, if it is looking this way
  grain(x, 8); return x;
}
export function gianteyes() { const x = sheet(320, 64); x.fillStyle = '#37353a'; for (const a of [36, 284]) { x.beginPath(); x.ellipse(a, 32, 19, 25, 0, 0, TAU); x.fill(); } return x; }

export function giantshut() { const x = sheet(320, 64); x.lineWidth = 9; x.strokeStyle = '#4a4648'; for (const a of [36, 284]) { x.beginPath(); x.moveTo(a - 26, 26); x.quadraticCurveTo(a, 50, a + 26, 26); x.stroke(); } return x; }
export function giantsmile() { const x = sheet(260, 80); x.lineWidth = 9; x.strokeStyle = 'rgba(62,56,52,.85)'; x.beginPath(); x.moveTo(30, 18); x.quadraticCurveTo(130, 72, 234, 14); x.stroke(); return x; }

export function mill() { // body only: the sails turn on their own
  const x = sheet(400, 620), r = rng(41), wall = ramp([[0, '#8d8078'], [.4, '#c7b79f'], [.7, '#e9dcc2'], [1, '#fff6e0']]), roof = ramp([[0, '#5e3430'], [.5, '#a4564a'], [1, '#dc9372']]);
  const b = () => { x.beginPath(); x.moveTo(136, 210); x.lineTo(264, 210); x.lineTo(304, 600); x.lineTo(96, 600); x.closePath(); }, t = () => { x.beginPath(); x.moveTo(116, 216); x.quadraticCurveTo(128, 104, 200, 92); x.quadraticCurveTo(272, 104, 284, 216); x.closePath(); };
  b(); x.fillStyle = '#d8c9ae'; x.fill(); x.save(); b(); x.clip(); dab(x, 2600, r, q => { const a = q.range(90, 310), y = q.range(205, 605), u = (a - 200) / 104; return [a, y, .78 - u * .42 + (fbm(a * .02, y * .02, 3) - .5) * .5, 0]; }, wall, 20, 6, .5); x.restore();
  t(); x.fillStyle = '#a4564a'; x.fill(); x.save(); t(); x.clip(); dab(x, 1200, r, q => { const a = q.range(110, 290), y = q.range(90, 220); return [a, y, .8 - (a - 150) / 210 + q.gauss() * .12, 0]; }, roof, 13, 5, .75); x.restore();
  x.lineWidth = 4; x.strokeStyle = 'rgba(66,56,48,.75)'; b(); x.stroke(); t(); x.stroke();
  for (const [a, y, w, h] of [[186, 300, 30, 40], [150, 420, 26, 34], [222, 420, 26, 34]]) { x.fillStyle = '#5b6f78'; x.fillRect(a, y, w, h); x.strokeRect(a, y, w, h); x.fillStyle = 'rgba(255,244,210,.5)'; x.fillRect(a + 3, y + 3, w * .35, h - 6); }
  x.fillStyle = '#7a5a44'; x.beginPath(); x.roundRect(178, 520, 46, 82, [23, 23, 0, 0]); x.fill(); x.stroke();
  for (let k = 0; k < 3; k++) for (let i = 0; i < 70; i++) blade(x, r.range(60, 340), 614, r.range(16, 46), r.range(-10, 14), 6, css(moss(mix(.2, .7, k / 2)))); grain(x, 7); return x;
}
export function sails() { const x = sheet(560, 560); x.translate(280, 280); for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * TAU / 4 + .3); x.fillStyle = 'rgba(255,248,228,.93)'; x.beginPath(); x.moveTo(8, 60); x.lineTo(62, 66); x.lineTo(56, 262); x.lineTo(8, 266); x.fill(); x.fillStyle = 'rgba(160,140,130,.3)'; x.fillRect(8, 60, 16, 204); x.strokeStyle = '#6d5644'; x.lineWidth = 3; for (let y = 66; y < 264; y += 28) { x.beginPath(); x.moveTo(8, y); x.lineTo(60, y + 4); x.stroke(); } x.beginPath(); x.moveTo(62, 66); x.lineTo(56, 262); x.stroke(); x.lineWidth = 9; x.beginPath(); x.moveTo(0, 0); x.lineTo(4, 268); x.stroke(); x.restore(); } x.fillStyle = '#5b4638'; x.beginPath(); x.arc(0, 0, 19, 0, TAU); x.fill(); return x; }

export function snail() { // runs every nine minutes, arrives when it likes
  const x = sheet(640, 420), r = rng(17), shell = ramp([[0, '#5a3b34'], [.35, '#94624a'], [.6, '#c08c5c'], [.85, '#e3bd84'], [1, '#fbe5b4']]), skin = ramp([[0, '#8c8768'], [.5, '#c6bf95'], [1, '#f0e8c0']]);
  const b = () => { x.beginPath(); x.moveTo(24, 398); x.quadraticCurveTo(110, 330, 210, 336); x.lineTo(430, 336); x.bezierCurveTo(500, 330, 486, 230, 540, 196); x.bezierCurveTo(590, 176, 622, 214, 612, 262); x.bezierCurveTo(600, 330, 610, 398, 560, 402); x.closePath(); };
  for (const [a, e] of [[566, 590], [594, 628]]) { x.strokeStyle = '#4b4638'; x.lineWidth = 15; x.beginPath(); x.moveTo(a, 210); x.quadraticCurveTo(a + 2, 150, e, 122); x.stroke(); x.strokeStyle = '#d2ca9e'; x.lineWidth = 8; x.stroke(); x.fillStyle = '#37353a'; x.beginPath(); x.arc(e, 118, 10, 0, TAU); x.fill(); }
  b(); x.fillStyle = '#c6bf95'; x.fill(); x.save(); b(); x.clip(); dab(x, 1700, r, q => { const a = q.range(20, 620), y = q.range(180, 404); return [a, y, 1 - (y - 190) / 230 + q.gauss() * .1, 0]; }, skin, 16, 6, .5); x.restore(); b(); x.lineWidth = 5; x.strokeStyle = 'rgba(66,58,46,.85)'; x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(566, 276); x.quadraticCurveTo(588, 290, 604, 270); x.stroke();
  const s = () => { x.beginPath(); x.ellipse(260, 214, 186, 164, 0, 0, TAU); }; s(); x.fillStyle = '#b07c54'; x.fill(); x.save(); s(); x.clip(); dab(x, 4600, r, q => { const a = q() * TAU, d = Math.sqrt(q()), u = Math.cos(a) * d, v = Math.sin(a) * d, sp = (Math.atan2(v, u) / TAU + d * 2.6) % 1; return [260 + u * 188, 214 + v * 166, .86 - Math.hypot(u + .4, v + .5) * .5 - (Math.abs(sp - .5) > .42 ? .32 : 0) + q.gauss() * .06, Math.atan2(v, u) + 1.57]; }, shell, 16, 5, .7);
  dab(x, 2200, r, q => { const a = q.range(80, 440), u = (a - 260) / 186, top = 214 - 164 * Math.sqrt(Math.max(0, 1 - u * u)), k = Math.abs(q.gauss()) * 46; if (fbm(a * .02, 2, 3) * 90 < k) return null; return [a, top + k, .9 - k / 90, u]; }, moss, 10, 6, .9); x.restore(); s(); x.stroke();
  x.strokeStyle = 'rgba(78,48,40,.6)'; x.lineWidth = 7; x.beginPath(); for (let i = 0; i < 90; i++) { const a = i / 90 * TAU * 2.3 + 1, d = 12 + i * 1.62; x.lineTo(268 + Math.cos(a) * d, 218 + Math.sin(a) * d * .88); } x.stroke();
  // windows, because it is a bus
  for (const [a, y] of [[176, 178], [262, 160], [344, 182]]) { x.fillStyle = '#ffe3a0'; x.beginPath(); x.ellipse(a, y, 25, 29, 0, 0, TAU); x.fill(); x.lineWidth = 6; x.strokeStyle = '#5b4036'; x.stroke(); } grain(x, 7); return x;
}
export function poppies() { // right up against the lens
  const x = sheet(1100, 760), r = rng(52), red = ramp([[0, '#7d2a2c'], [.4, '#c44d3e'], [.7, '#ea7a55'], [1, '#ffc48e']]), fl = [];
  for (let i = 0; i < 64; i++) blade(x, r.range(130, 970), 770, r.range(160, 460), r.range(-90, 100), r.range(9, 18), css(moss(r.range(.05, .5))));
  for (let i = 0; i < 17; i++) { const b = 170 + i / 16 * 750 + r.range(-24, 24), h = r.range(250, 640) * mix(1, .62, Math.sin(i / 16 * Math.PI)), l = r.range(-70, 80), a = b + l, y = 766 - h; x.strokeStyle = css(moss(r.range(.2, .5))); x.lineWidth = 6; x.beginPath(); x.moveTo(b, 770); x.quadraticCurveTo(b + l * .1, 766 - h * .5, a, y); x.stroke(); fl.push([a, y, r.range(34, 58), l / 90, i % 4 === 3]); }
  for (const [a, y, s, t, white] of fl) { const C = white ? ramp([[0, '#a9a08c'], [.5, '#eae0c8'], [1, '#fffaf0']]) : red; x.save(); x.translate(a, y); x.rotate(t * .5); for (const [px, py, w, h, k] of [[-.5, -.35, .8, .8, .45], [.5, -.35, .8, .8, .3], [0, .1, 1.08, .66, .66]]) { x.save(); x.beginPath(); x.ellipse(px * s, py * s, w * s, h * s, px * .5, 0, TAU); x.fillStyle = css(C(k)); x.fill(); x.clip(); for (let i = 0; i < 60; i++) { const u = r.range(-1, 1), v = r(); x.strokeStyle = css(C(k + v * .4 - u * .12), .4); x.lineWidth = s * .08; x.beginPath(); x.moveTo(px * s, (py + h) * s * .5); x.lineTo((px + u * w) * s, (py - h * v) * s); x.stroke(); } x.restore(); } if (!white) { x.fillStyle = 'rgba(56,30,36,.85)'; x.beginPath(); x.ellipse(0, -s * .1, s * .2, s * .13, 0, 0, TAU); x.fill(); } else { x.fillStyle = '#e8b94f'; x.beginPath(); x.ellipse(0, -s * .1, s * .24, s * .17, 0, 0, TAU); x.fill(); } x.restore(); }
  return x;
}
export function ferns() { const x = sheet(1000, 760), r = rng(63); for (let i = 0; i < 13; i++) { const bx = r.range(-40, 620), len = r.range(420, 760), a0 = -Math.PI / 2 + r.range(-.25, .55), c = r.range(.5, 1.1), v = i / 13; let px = bx, py = 790, a = a0; const n = 34; for (let k = 0; k < n; k++) { const u = k / n; a += c / n; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; const w = Math.sin(Math.min(1, u * 1.15 + .12) * Math.PI) * 104 * (1 - u * .35); for (const s of [-1, 1]) { x.fillStyle = css(moss(clamp(.08 + v * .34 + (s < 0 ? .1 : 0) + r.gauss() * .05))); x.save(); x.translate(px, py); x.rotate(a + s * 1.15); x.beginPath(); x.moveTo(0, -5); x.quadraticCurveTo(w * .5, -11, w, 3); x.quadraticCurveTo(w * .5, 9, 0, 6); x.fill(); x.restore(); } x.strokeStyle = css(moss(.3 + v * .2)); x.lineWidth = 5 * (1 - u) + 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px - Math.cos(a) * len / n, py - Math.sin(a) * len / n); x.stroke(); } } return x; }
