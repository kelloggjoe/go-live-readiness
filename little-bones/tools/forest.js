// A sunlit clearing under camphor trees. The middle is kept to quiet mid-greens
// so both white paper and black soot read against it.
import { W, H, TAU, clamp, mix, smooth, rng, noise, fbm, hex, ramp, css, sheet, foliage, bough, blade, grain } from './brush.js';

export function clearing() {
  const x = sheet(), r = rng(61), floor = 985;
  const air = ramp([[0, '#eaf6bd'], [.3, '#c5e39a'], [.6, '#86bf83'], [1, '#3f8168']]);
  for (let i = 0; i < 9000; i++) { const px = r.range(-60, W + 60), y = r.range(-60, floor + 60), d = Math.hypot((px - 1240) / 1150, (y - 470) / 760); x.fillStyle = css(air(d + r.gauss() * .07), .5); const s = r.range(24, 90); x.beginPath(); x.ellipse(px, y, s, s * .6, r.range(-.6, .6), 0, TAU); x.fill(); }
  // distant trunks and leaf haze
  for (let i = 0; i < 26; i++) { const px = r.range(0, W), d = Math.abs(px - 1240) / 1200, w = r.range(9, 26); x.strokeStyle = css(air(.42 + d * .5), .55); x.lineWidth = w; x.beginPath(); x.moveTo(px, floor); x.bezierCurveTo(px + r.range(-20, 20), 700, px + r.range(-40, 40), 400, px + r.range(-90, 90), -20); x.stroke(); }
  const ring = (n, r0, r1, size, seed) => { const q = rng(seed), c = []; for (let i = 0; i < n; i++) { const a = q.range(-Math.PI * 1.08, .08 * Math.PI), k = q.range(r0, r1); c.push({ x: 1240 + Math.cos(a) * 1200 * k, y: 640 + Math.sin(a) * 700 * k, r: size * q.range(.6, 1.3) }); } return c; };
  foliage(x, ring(80, .74, 1.05, 74, 3), ['#6fae83', '#8cc487', '#afd98c', '#d5ec9f'], { size: 13, seed: 8, light: [.1, -1], density: .8 });
  const low = []; for (let i = 0; i < 70; i++) { const px = r.range(-40, W + 40), d = Math.abs(px - 1240) / 1200; low.push({ x: px, y: floor - 20 - d * 95 * r.range(.5, 1.3), r: mix(34, 86, d) * r.range(.7, 1.2) }); }
  foliage(x, low.sort((a, b) => a.y - b.y), ['#4a8f6a', '#66ab68', '#8fca6a', '#c0e27d'], { size: 11, seed: 14, light: [.1, -1], density: .9 });
  // floor
  const moss = ramp([[0, '#23613f'], [.3, '#3f8a45'], [.55, '#6db04d'], [.78, '#a9d35c'], [1, '#e6ef94']]);
  x.fillStyle = '#4a9148'; x.fillRect(0, floor, W, H - floor);
  for (let y = floor - 6; y < H + 30;) { const t = clamp((y - floor) / 365), s = mix(5, 15, t); for (let px = -20; px < W + 20; px += s * .6) { const bx = px + r.range(-s, s), by = y + r.range(-s, s), d = Math.abs(bx - 1240) / 1200; const sun = smooth(.5, .74, fbm(bx * .0042 + 11, by * .016, 3) + .17 * (1 - d)); let v = .36 + sun * .5 - d * d * .34 + r.gauss() * .1 + (noise(bx * .03, by * .06) - .5) * .2 - t * .05; blade(x, bx, by, s * r.range(1, 2.1), s * r.range(-.7, .9), s * .45, css(moss(v), .92)); } y += s * .55; }
  // big trunks
  const bark = [c => c ? '#8f7a52' : '#4a3e30', c => c ? '#7c7a54' : '#3c3a2e'];
  const tree = (px, w, lean, seed, b) => { const q = rng(seed), top = -40, base = floor + 95 + w * .14, c = (y, s) => { const t = (y - top) / (base - top); return px + lean * (1 - t) + s * w * .5 * (1 + 1.25 * t ** 7 + .12 * Math.sin(y * .01 + s)); };
    x.fillStyle = 'rgba(20,60,44,.42)'; for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(px + q.range(-.3, 1) * w, base + q.range(-22, 24), w * q.range(.6, 1.4), 20, 0, 0, TAU); x.fill(); }
    x.fillStyle = b(0); x.beginPath(); x.moveTo(c(top, -1), top); for (let y = top; y <= base; y += 10) x.lineTo(c(y, -1), y); for (let k = 0; k < 4; k++) { const e = k / 4, a = mix(c(base, -1), c(base, 1), e), b2 = mix(c(base, -1), c(base, 1), e + .25); x.quadraticCurveTo((a + b2) / 2, base + 34, b2, base); } for (let y = base; y >= top; y -= 10) x.lineTo(c(y, 1), y); x.fill();
    x.save(); x.clip(); const inner = px < 1240 ? 1 : -1; const tone = ramp([[0, '#2c2a26'], [.35, '#4d4233'], [.6, '#7a6644'], [.85, '#ad9560'], [1, '#e0cd8c']]);
    for (let i = 0; i < w * 17; i++) { const s = q.range(-1.4, 1.4), y = q.range(top, base + 30), l = q.range(30, 130), px0 = c(y, s); x.strokeStyle = css(tone(.4 + inner * s * .36 + (fbm(s * 5, y * .006 + seed, 3) - .5) * .9), .5); x.lineWidth = q.range(2, 9); x.beginPath(); x.moveTo(px0, y); x.quadraticCurveTo(c(y + l / 2, s) + q.range(-5, 5), y + l / 2, c(y + l, s), y + l); x.stroke(); }
    for (let i = 0; i < w * 9; i++) { const y = base + 20 - Math.abs(q.gauss()) * 330, s = q.range(-1.4, 1.4); if (noise(s * 3 + seed, y * .012) < .48) continue; x.fillStyle = css(moss(.32 + inner * s * .3 + q.gauss() * .15), .8); x.beginPath(); x.ellipse(c(y, s), y, 9, 5, q.range(-1, 1), 0, TAU); x.fill(); } x.restore();
    for (let i = 0; i < w * 2.2; i++) { const px0 = mix(c(base, -1) - 30, c(base, 1) + 30, q()); blade(x, px0, base + q.range(8, 40), q.range(16, 46), q.range(-12, 14), q.range(5, 9), css(moss(q.range(.1, .62)))); } };
  const tips = []; [[250, 360, -.5, 260, 60], [2170, 330, -2.6, 270, 64], [300, 120, -.15, 300, 46], [2100, 90, 3.3, 300, 46]].forEach(([a, b, c, l, w]) => bough(x, a, b, c, l, w, 2, r, k => k ? '#6b5a40' : '#463b2e', tips));
  tree(270, 250, 60, 4, bark[0]); tree(2190, 300, -90, 9, bark[1]); tree(1890, 74, 40, 12, bark[0]); tree(640, 62, -40, 15, bark[1]);
  // canopy
  const can = tips.map(([a, b]) => ({ x: a, y: b, r: r.range(70, 120) })); for (let i = 0; i < 60; i++) { const px = r.range(-40, W + 40), d = Math.abs(px - 1240) / 1200; can.push({ x: px, y: r.range(-70, 20) + d * d * r.range(40, 330), r: r.range(70, 135) }); }
  foliage(x, can.sort((a, b) => a.y - b.y), ['#1d5440', '#2c7448', '#4d9a48', '#86c24d', '#c9e673'], { size: 14, seed: 31, light: [.15, -1], density: .95 });
  // shafts of light
  x.globalCompositeOperation = 'screen'; for (let i = 0; i < 9; i++) { const px = 700 + i * 130 + r.range(-40, 40), w = r.range(30, 110), g = x.createLinearGradient(0, 0, 0, 1100); g.addColorStop(0, 'rgba(255,248,190,.22)'); g.addColorStop(1, 'rgba(255,248,190,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(px, -10); x.lineTo(px + w, -10); x.lineTo(px + w * 2.1 - 260, 1120); x.lineTo(px - 300, 1120); x.fill(); } x.globalCompositeOperation = 'source-over';
  // ferns and blades at the edges
  for (let i = 0; i < 900; i++) { const e = r(), px = e < .5 ? r() ** 1.6 * 760 : W - r() ** 1.6 * 760, h = r.range(60, 210) * (1 - Math.min(px, W - px) / 1050); blade(x, px, H + 10, h, r.range(-50, 60), r.range(6, 13), css(moss(r.range(-.05, .5)))); }
  for (let i = 0; i < 260; i++) { const px = r.range(0, W), y = r.range(floor + 30, H); if (noise(px * .006, y * .02) < .55) continue; const s = r.range(3, 6); x.fillStyle = r() < .7 ? '#fffdf0' : '#ffe26b'; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; x.beginPath(); x.arc(px + Math.cos(a) * s, y + Math.sin(a) * s * .7, s * .6, 0, TAU); x.fill(); } x.fillStyle = '#eba72f'; x.beginPath(); x.arc(px, y, s * .5, 0, TAU); x.fill(); }
  grain(x, 6); return x;
}

// The same clearing with the sun almost gone and fireflies out.
export function evening() {
  const x = clearing(), r = rng(9);
  x.globalCompositeOperation = 'multiply'; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6d5a9c'); g.addColorStop(.45, '#e39a86'); g.addColorStop(.72, '#c98a92'); g.addColorStop(1, '#5a5a98'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'screen'; const s = x.createRadialGradient(1240, 640, 20, 1240, 640, 900); s.addColorStop(0, 'rgba(255,190,110,.62)'); s.addColorStop(.5, 'rgba(255,140,100,.2)'); s.addColorStop(1, 'rgba(255,140,100,0)'); x.fillStyle = s; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const a = r.range(0, W), b = r.range(420, 1300), k = r.range(8, 26), q = x.createRadialGradient(a, b, 0, a, b, k); q.addColorStop(0, 'rgba(255,250,190,1)'); q.addColorStop(.25, 'rgba(255,232,120,.6)'); q.addColorStop(1, 'rgba(255,220,100,0)'); x.fillStyle = q; x.fillRect(a - k, b - k, k * 2, k * 2); }
  x.globalCompositeOperation = 'source-over'; return x;
}
// Leaves hanging over the top edge of the sea.
export function canopy() {
  const x = sheet(2400, 300), r = rng(44), c = [];
  for (let px = -40; px < 2440; px += 34) { const d = 60 + 130 * noise(px * .006, 3) + 60 * noise(px * .03, 8); for (let y = -30; y < d; y += 34) c.push({ x: px + r.range(-16, 16), y: y + r.range(-10, 10), r: r.range(28, 46) }); }
  x.fillStyle = '#17452f'; x.fillRect(0, 0, 2400, 30); foliage(x, c, ['#143c2c', '#17452f', '#235a3a', '#3c7a45'], { size: 12, seed: 6, light: [.3, .9], density: 1 }); const g = x.createLinearGradient(0, 0, 0, 110); g.addColorStop(0, '#17452f'); g.addColorStop(1, 'rgba(23,69,47,0)'); x.fillStyle = g; x.fillRect(0, 0, 2400, 110); return x;
}
// Treetops where the meadow drops away into the forest; leafy on both edges.
export function treetops() {
  const x = sheet(2400, 300), r = rng(52), c = [];
  for (let px = -40; px < 2440; px += 26) { const up = 8 + 62 * noise(px * .007, 5) + 26 * noise(px * .04, 2), dn = 30 + 62 * noise(px * .008, 9); for (let y = 150 - up; y < 150 + dn; y += 26) c.push({ x: px + r.range(-14, 14), y: y + r.range(-8, 8), r: r.range(26, 42) }); }
  foliage(x, c.sort((a, b) => a.y - b.y), ['#1d5440', '#2c7448', '#4d9a48', '#86c24d', '#c9e673'], { size: 13, seed: 17, light: [.15, -1] }); return x;
}
