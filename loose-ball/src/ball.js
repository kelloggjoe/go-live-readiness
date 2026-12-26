import * as THREE from 'three';
import { BALL } from './sim.js';
import { EGG } from './egg.js';
import { surface, canvasTexture } from './materials.js';
import { rope, block } from './build.js';

// Turns a height function into a normal map. wrap: how much x is stretched at each row, for globes.
function relief(w, h, height, strength) {
  const H = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = height(i / w, j / h);
  const t = canvasTexture(w, h, (c) => { const img = c.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, dx = (H[j * w + ((i + 1) % w)] - H[j * w + ((i + w - 1) % w)]) * strength / Math.max(0.15, Math.sin(((j + 0.5) / h) * Math.PI)), dy = (H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i]) * strength, l = Math.hypot(dx, dy, 1); img.data[k] = 127 - (dx / l) * 127; img.data[k + 1] = 127 + (dy / l) * 127; img.data[k + 2] = 127 + (1 / l) * 127; img.data[k + 3] = 255; } c.putImageData(img, 0, 0); }); t.colorSpace = THREE.NoColorSpace; return t;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Balls you can roll as in the soccer game. stars: how many season stars unlock it (there are 99).
// paint(p) returns [r, g, b] for a point on the ball. p has the direction x, y, z, the distance to the
// nearest seam, whether it is a pentagon, the panel number, and the position on the map u, v.
const dim = (c, k) => c.map((n) => n * k), blend = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
const wave = (p) => Math.sin(p.x * 5.1 + p.y * 3.3) * 0.5 + Math.sin(p.z * 6.7 - p.y * 4.1 + 1.3) * 0.35 + Math.sin((p.x - p.z) * 11 + p.y * 7) * 0.15;
export const BALLS = [
  { id: 'classic', name: 'Classic', stars: 0, paint: (p) => (p.pent ? [26, 26, 26] : [236, 236, 236]) },
  { id: 'leather', name: 'Old leather', stars: 6, worn: 2, look: { roughness: 0.62 }, paint: (p) => dim([150, 84, 40], 0.82 + 0.3 * hash(p.panel, 3)) },
  { id: 'home', name: 'Home kit', stars: 13, paint: (p) => (p.pent ? [240, 240, 236] : [196, 18, 28]) },
  { id: 'beach', name: 'Beach ball', stars: 22, plain: true, look: { roughness: 0.18 }, paint: (p) => (Math.abs(p.y) > 0.965 ? [245, 245, 245] : [[228, 38, 40], [245, 245, 245], [22, 98, 220], [250, 196, 20], [245, 245, 245], [24, 160, 84]][Math.floor(p.u * 6) % 6]) },
  { id: 'tiger', name: 'Tiger', stars: 33, paint: (p) => { const s = Math.sin(p.y * 17 + wave(p) * 3.4) + 0.25 * Math.sin(p.x * 9); return blend([20, 14, 12], p.pent ? [250, 226, 196] : [240, 116, 18], smooth(-0.42, -0.24, s)); } },
  { id: 'melon', name: 'Watermelon', stars: 45, plain: true, look: { roughness: 0.3 }, paint: (p) => { const s = Math.sin(p.u * Math.PI * 18 + wave(p) * 1.5 + Math.sin(p.y * 22) * 0.35); return blend(blend([18, 70, 30], [28, 92, 38], hash(Math.floor(p.u * 90), Math.floor(p.v * 60))), [128, 186, 84], smooth(-0.1, 0.35, s) * (1 - smooth(0.9, 0.99, Math.abs(p.y)))); } },
  { id: 'disco', name: 'Disco', stars: 58, tiles: true, look: { roughness: 0.12, metalness: 1 }, paint: (p) => dim([226, 234, 246], 0.6 + 0.4 * hash(p.tile, 5)) },
  { id: 'lava', name: 'Lava', stars: 74, glow: (p) => dim([255, 92 + 90 * (1 - smooth(0, 0.02, p.seam)), 14], Math.max(1 - smooth(0.004, 0.05, p.seam), 0.55 * smooth(0.45, 0.8, wave(p)))), look: { roughness: 0.75 }, paint: (p) => dim([44, 34, 32], 0.6 + 0.6 * hash(p.panel, 9)) },
  { id: 'gold', name: 'Solid gold', stars: 90, look: { roughness: 0.2, metalness: 1 }, paint: (p) => (p.pent ? [214, 140, 40] : [255, 198, 84]) },
];
export const ballFor = (id) => BALLS.find((b) => b.id === id) ?? BALLS[0];

// The 32-panel pattern, worked out from the shape itself: a point on the ball belongs to
// whichever pentagon or hexagon face it pokes through.
const FACES = (() => {
  const g = (1 + Math.sqrt(5)) / 2, h = 1 / g, faces = [];
  const add = (x, y, z, d, pent) => { const l = Math.hypot(x, y, z); faces.push([x / l / d, y / l / d, z / l / d, pent]); };
  for (const a of [-1, 1]) for (const b of [-g, g]) { add(0, a, b, 2.327, 1); add(a, b, 0, 2.327, 1); add(b, 0, a, 2.327, 1); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const c of [-1, 1]) add(a, b, c, 2.267, 0);
    add(0, a * h, b * g, 2.267, 0); add(a * h, b * g, 0, 2.267, 0); add(a * g, 0, b * h, 2.267, 0);
  }
  return faces;
})();
function panels(kind, w, hh) {
  const points = new Array(w * hh), seam = new Float32Array(w * hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / hh, th = v * Math.PI, ph = u * Math.PI * 2, x = -Math.cos(ph) * Math.sin(th), y = Math.cos(th), z = Math.sin(ph) * Math.sin(th); let one = -1, two = -1, pent = 0, panel = 0, tile = 0, edge;
    if (kind.tiles) { const r = v * 26, row = Math.floor(r), n = Math.max(4, Math.round(Math.sin(((row + 0.5) / 26) * Math.PI) * 52)), q = u * n; tile = row * 60 + Math.floor(q); edge = Math.min(Math.min(r % 1, 1 - (r % 1)), Math.min(q % 1, 1 - (q % 1))) * 0.12; }
    else if (kind.plain) edge = 1;
    else { for (let f = 0; f < 32; f++) { const F = FACES[f], d = x * F[0] + y * F[1] + z * F[2]; if (d > one) { two = one; one = d; pent = F[3]; panel = f; } else if (d > two) two = d; } edge = one - two; }
    seam[j * w + i] = edge; points[j * w + i] = { x, y, z, u, v, seam: edge, pent, panel, tile };
  }
  const at = (u, v) => Math.min(hh - 1, Math.floor(v * hh)) * w + (Math.floor(u * w) % w), worn = kind.worn ?? 1;
  const sheet = (fill) => canvasTexture(w, hh, (ctx) => { const img = ctx.createImageData(w, hh); for (let k = 0; k < w * hh; k++) { const c = fill(points[k], k); for (let q = 0; q < 3; q++) img.data[k * 4 + q] = c[q]; img.data[k * 4 + 3] = 255; } ctx.putImageData(img, 0, 0); });
  const map = sheet((p, k) => {
    const e = seam[k], i = ((k % w) * 1024) / w, j = (Math.floor(k / w) * 512) / hh, dirt = hash(i >> 5, j >> 5) * 0.5 + hash(i >> 3, j >> 3) * 0.3 + hash(i, j) * 0.2, line = smooth(0.001, 0.008, e);
    const m = kind.tiles || kind.look?.metalness ? 0 : (smooth(0.62, 0.95, dirt) * 0.22 + (1 - smooth(0.004, 0.03, e)) * 0.16) * worn, c = kind.paint(p); return [0, 1, 2].map((q) => (c[q] * line + 40 * (1 - line)) * (1 - m * [0.75, 0.7, 1.1][q]));
  });
  // Panels are padded: they swell in the middle and dip to a stitched seam. Mirror tiles are flat, each at its own angle.
  const normal = relief(w, hh, (u, v) => { const k = at(u, v), e = seam[k]; if (kind.tiles) { const p = points[k]; return smooth(0, 0.012, e) * 0.5 + (hash(p.tile, 1) - 0.5) * p.u * 60 + (hash(p.tile, 2) - 0.5) * p.v * 30; } return smooth(0, 0.02, e) * 1.2 + smooth(0, 0.09, e) * 0.5 + 0.03 * hash(Math.floor(u * w), Math.floor(v * hh)); }, kind.tiles ? 1.2 : 1.7 * (w / 1024));
  return { map, normal, glow: kind.glow ? sheet(kind.glow) : null };
}

// Leather, two white hoops and seams. x goes round the ball, y runs tip to tip.
const leather = () => canvasTexture(1024, 512, (c, w, h) => {
  c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { c.fillStyle = i % 2 ? '#2a0f0512' : '#ff9a5a0c'; const r = 6 + Math.random() * 40; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, r * 1.6, r, 0, 0, 7); c.fill(); }
  c.fillStyle = '#f1ece0'; for (const y of [0.235, 0.72]) c.fillRect(0, h * y, w, h * 0.048);
  c.fillStyle = '#2d1408'; for (let i = 0; i < 4; i++) c.fillRect((i * w) / 4 - 2, 0, 4, h);
  c.fillStyle = '#e8d8b8'; for (let i = 0; i < 4; i++) for (let y = 4; y < h; y += 11) for (const s of [-8, 6]) c.fillRect((i * w) / 4 + s, y, 2, 6);
  c.fillStyle = '#f4d9a6'; c.font = '38px Ruckus, Impact, sans-serif'; c.save(); c.translate(w * 0.25, h * 0.5); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LOOSE BALL', 0, 0); c.restore();
});
const pebbles = () => { // staggered dots of raised leather, flat on the seams and the painted hoops
  const w = 1024, h = 512; return relief(w, h, (u, v) => { const q = Math.min((u * 4) % 1, 1 - ((u * 4) % 1)); const seam = smooth(0, 0.012, q), y = v * 86, r = Math.floor(y), x = u * 150 + (r % 2) * 0.5, d = Math.hypot((x % 1) - 0.5 + (hash(Math.floor(x), r) - 0.5) * 0.3, (y % 1) - 0.5); const hoop = (v > 0.235 && v < 0.283) || (v > 0.72 && v < 0.768) ? 0.35 : 1; return seam * 1.4 + smooth(0.48, 0.15, d) * 0.55 * hoop; }, 1.3);
};
const eggShape = () => new THREE.LatheGeometry(Array.from({ length: 41 }, (_, i) => {
  const t = (i / 40) * Math.PI - Math.PI / 2; return new THREE.Vector2(Math.max(0.0005, EGG.b * Math.cos(t) ** 1.12), EGG.a * 1.04 * Math.sin(t));
}), 56);

let kept = {}; const once = (k, f) => (kept[k] ??= f());
export function ballLook(game, id, w = 1024) {
  if (game === 'football') return once('fb', () => ({ material: surface('football', { map: leather(), normalMap: pebbles(), roughness: 0.52 }), geometry: eggShape() }));
  const kind = ballFor(id);
  return once(kind.id + w, () => { const p = panels(kind, w, w / 2); return { material: surface('ball', { map: p.map, normalMap: p.normal, ...(p.glow ? { emissiveMap: p.glow } : {}), roughness: 0.36, ...kind.look }), geometry: once('sphere', () => new THREE.SphereGeometry(BALL.r, 64, 40)) }; });
}

// A small picture of one ball for the shop, lit like the stadium.
export function ballPicture(renderer, stage, id, size = 220) {
  return once('pic' + id, () => {
    const look = ballLook('soccer', id, 512), scene = new THREE.Scene(), mesh = new THREE.Mesh(look.geometry, look.material), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 5); mesh.rotation.set(0.45, -0.5, 0.2); scene.add(mesh);
    if (look.material.emissiveMap) { look.material.emissive.set('#fff'); look.material.emissiveIntensity = 1.3; }
    scene.environment = stage.environment; scene.environmentIntensity = 0.9; const sun = new THREE.DirectionalLight('#fff3e0', 2.6); sun.position.set(-1, 1.6, 1.4); scene.add(sun); cam.position.z = (BALL.r / Math.sin(Math.PI / 18)) * 1.04;
    const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(size * size * 4), was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor('#000', 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); rt.dispose();
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), img = x.createImageData(size, size); for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); x.putImageData(img, 0, 0); return c.toDataURL();
  });
}

// Pass game = 'football' for the egg.
export function createBall(game = 'soccer', id = 'classic') {
  const egg = game === 'football', look = ballLook(game, id), mesh = new THREE.Mesh(look.geometry, look.material.clone());
  mesh.material.onBeforeCompile = look.material.onBeforeCompile; mesh.castShadow = mesh.receiveShadow = true;
  if (egg) { // laces: a cord along the seam with eight cross ties, each going through the leather
    mesh.rotation.z = Math.PI / 2; const lace = new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.8 }), r = (y) => EGG.b * Math.max(0.01, 1 - (y / (EGG.a * 1.04)) ** 2) ** 0.56, add = (g) => { const o = new THREE.Mesh(g, lace); o.castShadow = true; mesh.add(o); };
    for (const s of [-1, 1]) for (const g of rope(Array.from({ length: 9 }, (_, i) => { const y = -0.058 + i * 0.0145; return [s * 0.0035, y, -r(y) - 0.0012]; }), 0.0032, { strands: 2, twist: 160 })) add(g);
    for (let i = 0; i < 8; i++) { const y = -0.052 + i * 0.0149; for (const g of rope(Array.from({ length: 7 }, (_, k) => { const x = (k / 6 - 0.5) * 0.044, dip = Math.abs(k - 3) === 3 ? 0.004 : 0; return [x, y, -Math.sqrt(Math.max(0, r(y) ** 2 - x * x)) - 0.0035 + dip]; }), 0.0036, { strands: 2, twist: 160 })) add(g); }
  }
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  return {
    mesh, glow: !egg && ballFor(id).glow ? 1.3 : 0,
    update(b, dt) {
      mesh.position.set(b.x, b.y, b.z);
      if (b.q) { mesh.quaternion.set(...b.q); return; } // the football has real physics
      const s = Math.hypot(b.vx, b.vz);
      if (s > 0.01) {
        axis.set(b.vz / s, 0, -b.vx / s);
        mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, (s / BALL.r) * dt));
      }
    },
  };
}
