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

// The classic 32-panel pattern, worked out from the shape itself: a point on the
// ball belongs to whichever pentagon or hexagon face it pokes through.
function panels() {
  const g = (1 + Math.sqrt(5)) / 2, faces = [];
  const add = (x, y, z, d, pent) => { const l = Math.hypot(x, y, z); faces.push([x / l / d, y / l / d, z / l / d, pent]); };
  for (const a of [-1, 1]) for (const b of [-g, g]) { add(0, a, b, 2.327, 1); add(a, b, 0, 2.327, 1); add(b, 0, a, 2.327, 1); }
  const h = 1 / g;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const c of [-1, 1]) add(a, b, c, 2.267, 0);
    add(0, a * h, b * g, 2.267, 0); add(a * h, b * g, 0, 2.267, 0); add(a * g, 0, b * h, 2.267, 0);
  }
  const w = 1024, hh = 512, seam = new Float32Array(w * hh), pentagon = new Uint8Array(w * hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const th = (j / hh) * Math.PI, ph = (i / w) * Math.PI * 2, x = -Math.cos(ph) * Math.sin(th), y = Math.cos(th), z = Math.sin(ph) * Math.sin(th); let one = -1, two = -1, pent = 0;
    for (const f of faces) { const v = x * f[0] + y * f[1] + z * f[2]; if (v > one) { two = one; one = v; pent = f[3]; } else if (v > two) two = v; }
    seam[j * w + i] = one - two; pentagon[j * w + i] = pent;
  }
  const at = (u, v) => Math.min(hh - 1, Math.floor(v * hh)) * w + (Math.floor(u * w) % w);
  const map = canvasTexture(w, hh, (ctx) => {
    const img = ctx.createImageData(w, hh);
    for (let k = 0; k < w * hh; k++) { const e = seam[k], i = k % w, j = Math.floor(k / w), dirt = (hash(i >> 5, j >> 5) * 0.5 + hash(i >> 3, j >> 3) * 0.3 + hash(i, j) * 0.2), base = pentagon[k] ? 26 : 236, s = base * smooth(0.001, 0.008, e) + 40 * (1 - smooth(0.001, 0.008, e)), m = smooth(0.62, 0.95, dirt) * 0.22 + (1 - smooth(0.004, 0.03, e)) * 0.16; img.data[k * 4] = s * (1 - m * 0.75); img.data[k * 4 + 1] = s * (1 - m * 0.7); img.data[k * 4 + 2] = s * (1 - m * 1.1); img.data[k * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  });
  // Panels are padded: they swell in the middle and dip to a stitched seam.
  const normal = relief(w, hh, (u, v) => { const e = seam[at(u, v)]; return smooth(0, 0.02, e) * 1.2 + smooth(0, 0.09, e) * 0.5 + 0.03 * hash(Math.floor(u * w), Math.floor(v * hh)); }, 1.7);
  return { map, normal };
}

// Leather, two white hoops and seams. x goes round the ball, y runs tip to tip.
const leather = () => canvasTexture(1024, 512, (c, w, h) => {
  c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { c.fillStyle = i % 2 ? '#2a0f0512' : '#ff9a5a0c'; const r = 6 + Math.random() * 40; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, r * 1.6, r, 0, 0, 7); c.fill(); }
  c.fillStyle = '#f1ece0'; for (const y of [0.235, 0.72]) c.fillRect(0, h * y, w, h * 0.048);
  c.fillStyle = '#2d1408'; for (let i = 0; i < 4; i++) c.fillRect((i * w) / 4 - 2, 0, 4, h);
  c.fillStyle = '#e8d8b8'; for (let i = 0; i < 4; i++) for (let y = 4; y < h; y += 11) for (const s of [-8, 6]) c.fillRect((i * w) / 4 + s, y, 2, 6);
  c.fillStyle = '#f4d9a6'; c.font = 'italic 700 46px "Barlow Condensed", Impact, sans-serif'; c.save(); c.translate(w * 0.25, h * 0.5); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LOOSE BALL', 0, 0); c.restore();
});
const pebbles = () => { // staggered dots of raised leather, flat on the seams and the painted hoops
  const w = 1024, h = 512; return relief(w, h, (u, v) => { const q = Math.min((u * 4) % 1, 1 - ((u * 4) % 1)); const seam = smooth(0, 0.012, q), y = v * 86, r = Math.floor(y), x = u * 150 + (r % 2) * 0.5, d = Math.hypot((x % 1) - 0.5 + (hash(Math.floor(x), r) - 0.5) * 0.3, (y % 1) - 0.5); const hoop = (v > 0.235 && v < 0.283) || (v > 0.72 && v < 0.768) ? 0.35 : 1; return seam * 1.4 + smooth(0.48, 0.15, d) * 0.55 * hoop; }, 1.3);
};
const eggShape = () => new THREE.LatheGeometry(Array.from({ length: 41 }, (_, i) => {
  const t = (i / 40) * Math.PI - Math.PI / 2; return new THREE.Vector2(Math.max(0.0005, EGG.b * Math.cos(t) ** 1.12), EGG.a * 1.04 * Math.sin(t));
}), 56);

let kept = {}; const once = (k, f) => (kept[k] ??= f());
export function ballLook(game) {
  if (game === 'football') return once('fb', () => ({ material: surface('football', { map: leather(), normalMap: pebbles(), roughness: 0.52 }), geometry: eggShape() }));
  return once('sc', () => { const p = panels(); return { material: surface('ball', { map: p.map, normalMap: p.normal, roughness: 0.36 }), geometry: new THREE.SphereGeometry(BALL.r, 64, 40), dimples: relief(256, 128, (u, v) => hash(Math.floor(u * 90), Math.floor(v * 45)), 0.8) }; });
}

// Pass game = 'football' for the egg.
export function createBall(game = 'soccer') {
  const egg = game === 'football', look = ballLook(game), mesh = new THREE.Mesh(look.geometry, look.material.clone());
  mesh.material.onBeforeCompile = look.material.onBeforeCompile; mesh.castShadow = mesh.receiveShadow = true;
  if (egg) { // laces: a cord along the seam with eight cross ties, each going through the leather
    mesh.rotation.z = Math.PI / 2; const lace = new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.8 }), r = (y) => EGG.b * Math.max(0.01, 1 - (y / (EGG.a * 1.04)) ** 2) ** 0.56, add = (g) => { const o = new THREE.Mesh(g, lace); o.castShadow = true; mesh.add(o); };
    for (const s of [-1, 1]) for (const g of rope(Array.from({ length: 9 }, (_, i) => { const y = -0.058 + i * 0.0145; return [s * 0.0035, y, -r(y) - 0.0012]; }), 0.0032, { strands: 2, twist: 160 })) add(g);
    for (let i = 0; i < 8; i++) { const y = -0.052 + i * 0.0149; for (const g of rope(Array.from({ length: 7 }, (_, k) => { const x = (k / 6 - 0.5) * 0.044, dip = Math.abs(k - 3) === 3 ? 0.004 : 0; return [x, y, -Math.sqrt(Math.max(0, r(y) ** 2 - x * x)) - 0.0035 + dip]; }), 0.0036, { strands: 2, twist: 160 })) add(g); }
  }
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  return {
    mesh,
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
