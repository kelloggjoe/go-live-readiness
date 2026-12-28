// Shared brushes for the background paintings. Everything is seeded, so a
// repaint gives the same picture.
export const W = 2400, H = 1350;
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.pick = a => a[r() * a.length | 0];
  r.gauss = () => (r() + r() + r() + r() - 2) / 1.2;
  return r;
}

const P = (() => { const r = rng(77), a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = r(); return a; })();
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const g = (a, b) => P[(a & 255) + ((b & 255) << 8)];
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return mix(mix(g(xi, yi), g(xi + 1, yi), s), mix(g(xi, yi + 1), g(xi + 1, yi + 1), s), t);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s / n; };

export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const ramp = (stops) => { const s = stops.map(([p, c]) => [p, hex(c)]); return t => { t = clamp(t); let i = 1; while (i < s.length - 1 && t > s[i][0]) i++; const [p0, a] = s[i - 1], [p1, b] = s[i], k = clamp((t - p0) / (p1 - p0)); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; }; };
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export function sheet(w = W, h = H) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; return x; }

// Broad gouache wash: a gradient laid down in visible, slightly uneven strokes.
export function wash(x, y0, y1, colour, { seed = 1, n = 2600, len = 420, thick = 26, alpha = .16, jitter = .035, slope = 0 } = {}) {
  const r = rng(seed), w = x.canvas.width;
  for (let y = y0; y < y1; y += 2) { x.fillStyle = css(colour((y - y0) / (y1 - y0))); x.fillRect(0, y, w, 3); }
  for (let i = 0; i < n; i++) {
    const y = r.range(y0, y1), t = (y - y0) / (y1 - y0) + r.gauss() * jitter, px = r.range(-len, w), l = len * r.range(.4, 1.2);
    x.strokeStyle = css(colour(t), alpha * r.range(.4, 1.2)); x.lineWidth = thick * r.range(.3, 1.3) * mix(1, .45, clamp(t));
    x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + r.range(-14, 14) + slope * l / 2, px + l, y + slope * l); x.stroke();
  }
}

// Cumulus. A heap of spheres lit from one side, with the outlines pushed about
// by noise so they read as painted billows.
export function billow(cores, r, { depth = 2, n = 9, shrink = [.3, .52], up = .75 } = {}) {
  const all = [];
  const grow = (s, d) => {
    all.push(s);
    if (!d) return;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + r.range(-1, 1) * Math.PI * up, k = r.range(...shrink), e = r.range(.62, .98);
      grow({ x: s.x + Math.cos(a) * s.r * e, y: s.y + Math.sin(a) * s.r * e * .92, z: s.z + r.range(-.1, .75) * s.r, r: s.r * k, p: s }, d - 1);
    }
  };
  for (const [x, y, rad, z = 0] of cores) grow({ x, y, z, r: rad }, depth);
  return all;
}
export function cloud(x, spheres, colour, { light = [-.52, -.7, .5], base = 1e9, fade = 160, warp = 9, seed = 0, alpha = 1, haze = null } = {}) {
  const { width: w, height: h } = x.canvas, id = x.getImageData(0, 0, w, h), d = id.data, B = 48, cols = Math.ceil(w / B), bins = {};
  const m = Math.hypot(...light), L = light.map(v => v / m);
  spheres.forEach(s => { for (let by = Math.floor((s.y - s.r - 20) / B); by <= (s.y + s.r + 20) / B; by++) for (let bx = Math.floor((s.x - s.r - 20) / B); bx <= (s.x + s.r + 20) / B; bx++) if (bx >= 0 && by >= 0 && bx < cols) (bins[by * cols + bx] ||= []).push(s); });
  for (let py = 0; py < Math.min(h, base + fade); py++) for (let px = 0; px < w; px++) {
    const bin = bins[(py / B | 0) * cols + (px / B | 0)]; if (!bin) continue;
    const n1 = fbm(px * .011 + seed, py * .011, 3) - .5, n2 = fbm(px * .011 + 50, py * .011 + seed, 3) - .5, f1 = noise(px * .09, py * .09) - .5, f2 = noise(px * .09 + 90, py * .09) - .5;
    const qx = px + n1 * warp * 5 + f1 * warp * .8, qy = py + n2 * warp * 5 + f2 * warp * .8;
    let best = -1e9, bs, edge = 0;
    for (const s of bin) { const dx = qx - s.x, dy = qy - s.y, q = s.r * s.r - dx * dx - dy * dy; if (q <= 0) continue; const z = s.z + Math.sqrt(q); edge = Math.max(edge, Math.min(1, (s.r - Math.sqrt(dx * dx + dy * dy)) / 2.2)); if (z > best) { best = z; bs = s; } }
    if (!bs) continue;
    const nrm = s => { const dx = (qx - s.x) / s.r, dy = (qy - s.y) / s.r; const q = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)); return dx * L[0] + dy * L[1] + q * L[2]; };
    let l = nrm(bs), k = .5, o = bs.p; let tot = l * .5;
    while (o) { k *= .55; tot += clamp(nrm(o), -.7, 1) * (o.p ? k : k + .2); o = o.p; }
    let t = tot * .62 + .3 + n1 * .28 + (noise(px * .03, py * .05) - .5) * .12;
    // quantise a little: gouache sits in flat planes with soft joins
    const q = t * 5, fl = Math.floor(q); t = (fl + smooth(.3, .7, q - fl)) / 5 * .6 + t * .4;
    let c = colour(t), a = alpha * edge;
    if (py > base - fade) { const f = (py - base + fade) / (fade * 1.6) + n1 * .7; a *= 1 - smooth(.2, 1, f); }
    if (haze) { const hz = smooth(haze[0], haze[1], py); const g = haze[2]; c = [mix(c[0], g[0], hz * haze[3]), mix(c[1], g[1], hz * haze[3]), mix(c[2], g[2], hz * haze[3])]; }
    const i = (py * w + px) * 4, da = d[i + 3] / 255, oa = a + da * (1 - a);
    if (oa > 0) { for (let j = 0; j < 3; j++) d[i + j] = (c[j] * a + d[i + j] * da * (1 - a)) / oa; d[i + 3] = oa * 255; }
  }
  x.putImageData(id, 0, 0);
}

// Leaves: dabs laid dark to light, the light ones only where a clump faces the sun.
export function foliage(x, clumps, pal, { size = 9, density = 1, seed = 5, light = [-.6, -.8], long = 1.7, mass = 0 } = {}) { // mass: 0..1, how far leaves gather into big quiet shapes, with detail only on lit edges
  const r = rng(seed), m = Math.hypot(...light), lx = light[0] / m, ly = light[1] / m;
  pal.forEach((colour, layer) => {
    const f = layer / (pal.length - 1);
    for (const c of clumps) {
      const n = c.r * c.r * .055 * density * (9 / size) ** 2 * mix(1.5, .75, f);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * c.r * (1 + (r() < .12 ? r() * .16 : 0)), ex = Math.cos(a) * d, ey = Math.sin(a) * d * (c.sq || .82);
        const lit = (ex * lx + ey * ly) / c.r * .75 + .42 + (noise((c.x + ex) * .022, (c.y + ey) * .022) - .5) * mix(1.05, .42, mass) + mass * ((fbm((c.x + ex) * .0062 + seed, (c.y + ey) * .0085, 2) - .5) * 1.5 - .1);
        if (lit < f * .95 - .04) continue;
        const col = hex(colour), j = r.range(-11, 11);
        x.fillStyle = css([col[0] + j, col[1] + j, col[2] + j * .6], layer ? .9 : 1);
        x.save(); x.translate(c.x + ex, c.y + ey); x.rotate(r.range(-1, 1) * 1.1 + a * .15); const s = size * r.range(.55, 1.2) * mix(1.25, .8, f);
        x.beginPath(); x.ellipse(0, 0, s * long * .5, s * .5, 0, 0, TAU); x.fill(); x.restore();
      }
    }
  });
}

export function blade(x, bx, by, h, lean, w, colour) {
  x.fillStyle = colour; x.beginPath(); x.moveTo(bx - w / 2, by); x.quadraticCurveTo(bx + lean * .25 - w * .3, by - h * .6, bx + lean, by - h); x.quadraticCurveTo(bx + lean * .3 + w * .5, by - h * .5, bx + w / 2, by); x.fill();
}

// Fractal bough: one tapering limb at a time, then long broken strokes of bark along it
export function bough(x, px, py, a, len, w, depth, r, colour, tips) {
  const n = 14, pts = [[px, py]]; let ax = px, ay = py; for (let i = 0; i < n; i++) { ax += Math.cos(a) * len / n; ay += Math.sin(a) * len / n; pts.push([ax, ay]); a += r.gauss() * .085; }
  const at = (t, s) => { const i = Math.min(n - 1, t * n | 0), f = t * n - i, [x0, y0] = pts[i], [x1, y1] = pts[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, h = mix(w, w * .55, t) * .5 * s; return [mix(x0, x1, f) - (y1 - y0) / l * h, mix(y0, y1, f) + (x1 - x0) / l * h]; };
  x.fillStyle = colour(0); x.beginPath(); for (let i = 0; i <= n * 2; i++) x.lineTo(...at(i / n / 2 * .999, -1)); for (let i = n * 2; i >= 0; i--) x.lineTo(...at(i / n / 2 * .999, 1)); x.closePath(); x.fill(); x.beginPath(); x.arc(ax, ay, w * .28, 0, TAU); x.fill();
  const up = Math.cos(a) > 0 ? -1 : 1, lo = hex(colour(0)), hi = hex(colour(1)); for (let i = 0; i < len * .55; i++) { const s = r.range(-.85, .85), t = r.range(0, .8), l = r.range(.08, .24), k = clamp(.42 + s * up * .5 + r.gauss() * .16); x.strokeStyle = css([0, 1, 2].map(j => mix(lo[j] * .8, hi[j], k)), .5); x.lineWidth = w * r.range(.03, .1); x.beginPath(); x.moveTo(...at(t, s)); x.quadraticCurveTo(...at(t + l / 2, s + r.range(-.06, .06)), ...at(Math.min(.99, t + l), s)); x.stroke(); }
  if (depth <= 0) { tips.push([ax, ay]); return; }
  for (const s of [-1, 1]) bough(x, ax, ay, a + s * r.range(.25, .7), len * r.range(.62, .82), w * .55, depth - 1, r, colour, tips);
}
export function grain(x, amt = 7, seed = 3) {
  const { width: w, height: h } = x.canvas, id = x.getImageData(0, 0, w, h), d = id.data;
  for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) { const i = (y * w + px) * 4; if (!d[i + 3]) continue; const n = (noise(px * .7 + seed, y * .7) - .5) * amt + (noise(px * .16, y * .16 + seed) - .5) * amt * .7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(id, 0, 0);
}
