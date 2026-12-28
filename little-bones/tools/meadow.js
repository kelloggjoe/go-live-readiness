import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, wash, billow, cloud, foliage, blade, grain } from './brush.js';

export function sky() {
  const x = sheet();
  wash(x, 0, H, ramp([[0, '#12549a'], [.17, '#1f71bb'], [.32, '#4497d3'], [.44, '#7fc0e3'], [.53, '#c3e3ea'], [1, '#e9f3e2']]), { n: 3600, seed: 4, len: 560, thick: 34, slope: -.03 });
  const r = rng(12); // high wisps
  for (let k = 0; k < 7; k++) { const cx = r.range(0, W), cy = r.range(90, 520), L = r.range(260, 620);
    for (let i = 0; i < 190; i++) { const t = r(), px = cx + (t - .5) * L, py = cy + Math.sin(t * 4 + k) * 13 + r.gauss() * 20 * Math.sin(t * Math.PI) - t * 40; x.strokeStyle = `rgba(255,255,255,${r.range(.02, .085)})`; x.lineWidth = r.range(2, 11); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 40, py - 9, px + r.range(50, 130), py - r.range(4, 24)); x.stroke(); } }
  grain(x, 5); return x;
}
const day = ramp([[0, '#6b97c6'], [.3, '#8db3d8'], [.5, '#b4cfe5'], [.66, '#dfeaf0'], [.82, '#fff9ec'], [1, '#fffef9']]);
export function cumulus() { // the big one
  const x = sheet(1700, 1250), r = rng(41);
  const back = billow([[1250, 860, 210], [1480, 900, 190], [300, 960, 150], [520, 930, 170]], r, { n: 8 });
  cloud(x, back, day, { base: 1130, fade: 200, seed: 9, haze: [700, 1150, hex('#cfe5ea'), .8] });
  const s = billow([[860, 400, 175, 40], [1010, 540, 215, 60], [760, 610, 230, 80], [1180, 740, 220, 60], [560, 800, 210, 90], [880, 830, 270, 130], [1330, 900, 180, 60], [360, 930, 160, 60], [640, 970, 200, 150], [1080, 960, 220, 150]], r, { n: 7, shrink: [.44, .66], up: .62 });
  cloud(x, s, day, { base: 1160, fade: 230, warp: 10, haze: [760, 1150, hex('#cfe5ea'), .75] });
  return x;
}
export function puff(seed, cores) { const x = sheet(900, 420); cloud(x, billow(cores, rng(seed), { n: 8 }), day, { base: 330, fade: 110, warp: 7, seed }); return x; }

function hill(x, f, colour, r, { step = 5, tex = 1, bottom = H, dab = 9 } = {}) {
  x.fillStyle = css(colour(0, .5)); x.beginPath(); x.moveTo(0, bottom); for (let px = 0; px <= W; px += 6) x.lineTo(px, f(px)); x.lineTo(W, bottom); x.fill();
  for (let px = -10; px < W; px += step) for (let d = 0; ; d += step * r.range(.8, 1.5)) { const y = f(px) + d; if (y > bottom || d > 420) break; if (r() > tex) continue;
    x.fillStyle = css(colour(d, fbm(px * .006, y * .017, 3)), .75); x.save(); x.translate(px + r.range(-6, 6), y + r.range(1, 6)); x.rotate(r.range(-.3, .3)); x.beginPath(); x.ellipse(0, 0, dab * r.range(.6, 1.5), dab * .32, 0, 0, TAU); x.fill(); x.restore(); }
}
export function hills() {
  const x = sheet(), r = rng(8);
  hill(x, px => 752 - 150 * fbm(px * .0032 + 3, 1, 4) - 90 * smooth(.35, .65, fbm(px * .0011, 5, 2)), (d, n) => ramp([[0, '#7fb0c8'], [1, '#a3c9cf']])(n + d * .002), r, { bottom: 860 });
  hill(x, px => 790 - 105 * fbm(px * .003 + 40, 2, 3), (d, n) => ramp([[0, '#5f9c9c'], [.5, '#7fb59a'], [1, '#a5cd9f']])(n * 1.2 - .1 + d * .001), r, { bottom: 900 });
  // tree lines, paler with distance
  const ground = (f, c) => { for (const t of c) if (t.r > 14) { const by = f(t.x) + t.r * .5; x.fillStyle = 'rgba(28,84,62,.34)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(t.x + t.r * r.range(-.2, .9), by + r.range(-2, 5), t.r * r.range(.4, .9), t.r * .11, 0, 0, TAU); x.fill(); } x.strokeStyle = '#4b4a34'; x.lineWidth = t.r * .16; x.beginPath(); x.moveTo(t.x, by); x.lineTo(t.x + 2, by - t.r * .8); x.stroke(); } };
  const row = (f, n, size, pal, seed, den = 1) => { const q = rng(seed), c = []; for (let i = 0; i < n; i++) { const px = q.range(-40, W + 40); if (noise(px * .006 + seed, 1) < .36) continue; const k = q.range(.6, 1.35); c.push({ x: px, y: f(px) - size * k * .35, r: size * k }); c.push({ x: px + q.range(-.6, .6) * size, y: f(px) - size * k * .95, r: size * k * .62 }); } c.sort((a, b) => a.y - b.y); ground(f, c); foliage(x, c, pal, { size: size * .24, seed, density: den }); };
  const far = px => 812 - 55 * fbm(px * .0035 + 8, 3, 2);
  row(far, 150, 22, ['#3f7f78', '#5a9a80', '#7db486', '#a3cd8e'], 21);
  const mid = px => 868 - 95 * fbm(px * .0024 + 70, 4, 2) - 46 * smooth(1500, 2300, px);
  hill(x, mid, (d, n) => ramp([[0, '#4c9550'], [.4, '#74b552'], [.7, '#a2cf5c'], [1, '#cbe27a']])(n * 1.5 - .25 + (d < 26 ? .2 : 0)), r, { bottom: 1050, step: 5, dab: 10 });
  row(mid, 44, 46, ['#1f5b45', '#2f7a4a', '#55a04c', '#8ec653', '#c6e274'], 33, 1.1);
  return x;
}
export const field = (px) => 938 - 58 * smooth(900, 1750, px) + 26 * Math.sin(px * .0021 + 1) + 14 * smooth(1900, 2400, px);
export function meadow() {
  const x = sheet(), r = rng(19);
  const pal = ramp([[0, '#2c7a3f'], [.3, '#4b9d40'], [.52, '#7abb44'], [.74, '#aed652'], [1, '#e2ee86']]);
  x.fillStyle = '#58a544'; x.beginPath(); x.moveTo(0, H); for (let px = 0; px <= W; px += 6) x.lineTo(px, field(px)); x.lineTo(W, H); x.fill();
  const path = y => { const t = (y - 900) / 450; return [mix(1130, 420, t * t * .9 + .1 * t) + Math.sin(t * 5.2) * 130 * (1 - t * .3), mix(5, 105, t * t)]; };
  for (let y = 870; y < H + 90; ) {
    const t = clamp((y - 880) / 470), s = mix(3, 15, t);
    for (let px = -20; px < W + 20; px += s * .62) {
      const bx = px + r.range(-s, s), by = y + r.range(-s, s); if (by < field(bx) + 1) continue;
      const [cx, cw] = path(by), dp = Math.abs(bx - cx + (noise(by * .05, 2) - .5) * cw);
      const big = fbm(bx * .0022, by * .0085, 3), small = noise(bx * .02, by * .05);
      let v = .5 + (big - .5) * 2.1 + (small - .5) * .35 + r.gauss() * .11 + (by - field(bx) < 16 ? .22 : 0) - t * .14;
      if (dp < cw && by > 905) { x.fillStyle = css(ramp([[0, '#a58a55'], [.5, '#d3b878'], [1, '#f2dfa6']])(v + .1), .85); x.beginPath(); x.ellipse(bx, by, s * 1.5, s * .35, 0, 0, TAU); x.fill(); continue; }
      blade(x, bx, by, s * r.range(1.6, 3.4), s * r.range(-.9, 1.3), s * .38, css(pal(v), .92));
    }
    y += s * .6;
  }
  // drifts of flowers
  const fl = [['#ffffff', '#ffd94a'], ['#ffe45c', '#f2a92b'], ['#ff7a66', '#7a2d2a'], ['#d9b8f2', '#fff3c0']];
  for (let i = 0; i < 3600; i++) { const y = 900 + (r() ** .75) * 440, px = r.range(0, W), t = (y - 880) / 470; if (y < field(px) + 6) continue; const n = fbm(px * .005 + 30, y * .013, 2); if (n < .54) continue; const [cx, cw] = path(y); if (Math.abs(px - cx) < cw * 1.15) continue;
    const k = fl[Math.min(3, noise(px * .004 + 9, y * .01) * 4.4 | 0)], s = mix(1.6, 7.5, t) * r.range(.7, 1.2);
    x.fillStyle = 'rgba(38,92,44,.4)'; x.beginPath(); x.ellipse(px + s * .4, y + s * .8, s, s * .5, 0, 0, TAU); x.fill();
    x.fillStyle = k[0]; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + r(); x.beginPath(); x.ellipse(px + Math.cos(a) * s * .55, y + Math.sin(a) * s * .42, s * .5, s * .4, a, 0, TAU); x.fill(); } x.fillStyle = k[1]; x.beginPath(); x.arc(px, y, s * .33, 0, TAU); x.fill(); }
  grain(x, 6); return x;
}
export function fringe(seed = 3, pal = ['#17502f', '#236a35', '#3a8a3b', '#63aa42']) {
  const x = sheet(2400, 330), r = rng(seed);
  pal.forEach((c, k) => { for (let i = 0; i < 520; i++) { const px = r.range(-30, 2430), env = .45 + .9 * noise(px * .006 + seed, 1), h = r.range(60, 250) * env * mix(1.1, .7, k / 3); const col = hex(c), j = r.range(-12, 12); blade(x, px, 336, h, r.range(-70, 90) * env, r.range(5, 13), css([col[0] + j, col[1] + j, col[2]])); } });
  for (let i = 0; i < 46; i++) { const px = r.range(0, 2400), h = r.range(90, 230), l = r.range(-30, 40); x.strokeStyle = pal[3]; x.lineWidth = 3; x.beginPath(); x.moveTo(px, 330); x.quadraticCurveTo(px, 330 - h * .5, px + l, 330 - h); x.stroke(); const s = r.range(7, 12); x.fillStyle = r() < .6 ? '#fffdf2' : '#ffe066'; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; x.beginPath(); x.ellipse(px + l + Math.cos(a) * s * .8, 330 - h + Math.sin(a) * s * .6, s * .5, s * .32, a, 0, TAU); x.fill(); } x.fillStyle = '#eda52a'; x.beginPath(); x.ellipse(px + l, 330 - h, s * .45, s * .36, 0, 0, TAU); x.fill(); }
  return x;
}
