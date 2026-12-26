import * as THREE from 'three';
import { PITCH, GOAL } from './sim.js';
import { Builder, sheet, rope, block, between, metres } from './build.js';
import { canvasTexture } from './materials.js';
import { kit, personMaterial, skeleton } from './people.js';
import { ballLook } from './ball.js';

// Things at the side of the pitch. Each is built the way the real one is put
// together, so it still makes sense from close up.

const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// Stacks round things in a box: each one drops into the lowest gap it can find and
// rests on whatever is underneath, so nothing floats.
function heap(n, w, d, r, spread = 0.12) {
  const out = []; for (let i = 0; i < n; i++) { const q = r * (1 + (rnd() - 0.5) * spread); let best = null; for (let k = 0; k < 90; k++) { const x = (rnd() - 0.5) * (w - q * 2), z = (rnd() - 0.5) * (d - q * 2); let y = q; for (const o of out) { const h = Math.hypot(x - o[0], z - o[2]), R = q + o[3]; if (h < R) y = Math.max(y, o[1] + Math.sqrt(R * R - h * h)); } if (!best || y < best[1]) best = [x, y, z, q]; } out.push(best); } return out;
}

function crate(b, w, h, d) { // slatted fruit crate: corner posts, boards nailed to them, a real floor
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('wood', 0.03, h, 0.03, x * (w / 2 - 0.025), h / 2, z * (d / 2 - 0.025), 0.003);
  for (let i = 0; i < 3; i++) { const y = 0.05 + (i * (h - 0.09)) / 2, sh = (h / 3) * 0.82; for (const s of [-1, 1]) { b.box('wood', w, sh, 0.011, 0, y + 0.015, s * (d / 2 - 0.004), 0.002, 0, 0, (rnd() - 0.5) * 0.008); b.box('wood', 0.011, sh, d - 0.02, s * (w / 2 - 0.004), y + 0.015, 0, 0.002); for (const e of [-1, 1]) b.add('galv', new THREE.CylinderGeometry(0.004, 0.004, 0.003, 6), e * (w / 2 - 0.026), y + 0.015, s * (d / 2 + 0.002), Math.PI / 2); } }
  for (let i = 0; i < 4; i++) b.box('wood', w - 0.03, 0.01, (d / 4) * 0.86, 0, 0.022, (i - 1.5) * (d / 4), 0.002);
}

function barrel(b, R = 0.27, H = 0.78) { // staves bulge in the middle, hoops are cut to fit where they sit, rope lies on the lid
  const n = 18, prof = (t) => R * (0.86 + 0.14 * Math.sin(Math.PI * (0.08 + t * 0.84))); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, half = Math.PI / n * 0.965; b.add('stave', sheet(3, 10, (u, v) => { const k = (u - 0.5) * 2, r = prof(1 - v) - 0.006 * k * k * k * k, g = a + k * half; return [Math.sin(g) * r, (1 - v) * H, Math.cos(g) * r]; }, (u, v) => [u * 0.12 + i * 0.31, v * 0.9])); }
  for (const [t, w] of [[0.06, 0.045], [0.24, 0.035], [0.76, 0.035], [0.94, 0.045]]) { b.add('galv', sheet(40, 3, (u, v) => { const y = t * H + (0.5 - v) * w, out = v === 0 || v === 1 ? 0.0005 : 0.0042; const r = prof(y / H) + out; return [Math.sin(u * 6.2832) * r, y, Math.cos(u * 6.2832) * r]; })); for (const e of [-1, 1]) b.add('galv', new THREE.SphereGeometry(0.006, 8, 6), Math.sin(0.4 + e * 0.05) * (prof(t) + 0.004), t * H, Math.cos(0.4 + e * 0.05) * (prof(t) + 0.004)); }
  b.add('stave', new THREE.CircleGeometry(prof(1) * 0.97, 28), 0, H - 0.03, 0, -Math.PI / 2);
  const path = []; for (let i = 0; i <= 70; i++) { const a = i * 0.27, r = 0.07 + 0.1 * Math.min(1, i / 46); path.push([Math.cos(a) * r, H - 0.018 + (i > 46 ? (i - 46) * 0.0011 : 0), Math.sin(a) * r]); } b.add('rope', rope(path, 0.012, { twist: 95 }));
}

function basket(b, R = 0.36, H = 0.46) { // wicker: 32 upright ribs, flat willow going in front of one and behind the next
  const ribs = 32, rows = 20, rad = (t) => R * (0.8 + 0.2 * t + 0.03 * Math.sin(t * 3.1)); for (let i = 0; i < ribs; i++) { const a = (i / ribs) * 6.2832; let p = null; for (let k = 0; k <= 6; k++) { const t = k / 6, q = [Math.sin(a) * rad(t), t * H, Math.cos(a) * rad(t)]; if (p) b.bar('willow', p, q, 0.0045, 5); p = q; } }
  for (let r = 0; r < rows; r++) { const y = ((r + 0.5) / rows) * H, hgt = (H / rows) * 0.9, seg = ribs * 4, over = (u) => Math.cos(u * ribs * Math.PI) * (r & 1 ? 1 : -1) * 0.0075; for (const f of [1, -1]) b.add('willow', sheet(seg, 1, (u, v) => { const q = f > 0 ? u : 1 - u, a = q * 6.2832, g = rad(y / H) + over(q) + f * 0.0014; return [Math.sin(a) * g, y + (0.5 - v) * hgt, Math.cos(a) * g]; }, (u, v) => [u * 9, v * 0.1 + r * 0.13])); }
  const rim = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 6.2832; return [Math.sin(a) * rad(1), H + 0.004, Math.cos(a) * rad(1)]; }); b.add('willow', rope(rim, 0.013, { strands: 2, twist: 60, closed: true })); b.add('willow', new THREE.CircleGeometry(rad(0), 24), 0, 0.01, 0, -Math.PI / 2);
  for (const s of [-1, 1]) b.add('willow', rope(Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = (t - 0.5) * 0.8 + (s > 0 ? 0 : Math.PI); return [Math.sin(a) * (rad(1) + 0.01), H - 0.05 + Math.sin(t * Math.PI) * 0.14, Math.cos(a) * (rad(1) + 0.01 + Math.sin(t * Math.PI) * 0.03)]; }), 0.011, { strands: 2, twist: 70 }));
}

function cart(b) { // groundsman's cart: both rims and the prop rest on the ground, and the axle carries the bed
  const R = 0.34, bed = R + 0.12, wheel = (x) => b.at(x, R, 0, 0, () => { b.add('stave', new THREE.CylinderGeometry(0.055, 0.055, 0.11, 14), 0, 0, 0, 0, 0, Math.PI / 2); b.add('galv', new THREE.CylinderGeometry(0.022, 0.022, 0.15, 10), 0, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; b.bar('stave', [0, Math.sin(a) * 0.04, Math.cos(a) * 0.04], [0, Math.sin(a) * (R - 0.045), Math.cos(a) * (R - 0.045)], 0.013, 7); } b.add('stave', new THREE.TorusGeometry(R - 0.036, 0.026, 8, 40), 0, 0, 0, 0, Math.PI / 2); b.add('galv', new THREE.CylinderGeometry(R, R, 0.046, 48, 1, true), 0, 0, 0, 0, 0, Math.PI / 2); for (const e of [-1, 1]) b.add('galv', new THREE.RingGeometry(R - 0.009, R, 48), e * 0.023, 0, 0, 0, (e * Math.PI) / 2); });
  wheel(-0.52); wheel(0.52); b.bar('galv', [-0.56, R, 0], [0.56, R, 0], 0.018, 10); for (const s of [-1, 1]) { b.box('stave', 0.06, 0.12, 0.1, s * 0.36, R + 0.05, 0, 0.008); b.box('stave', 0.05, 0.06, 1.9, s * 0.36, bed, 0.2, 0.008); b.bar('stave', [s * 0.36, bed, 1.1], [s * 0.36, bed + 0.1, 1.45], 0.02, 8); b.box('stave', 0.05, bed, 0.05, s * 0.36, bed / 2, 0.86, 0.006); }
  for (let i = 0; i < 8; i++) b.box('stave', 0.84, 0.022, 0.135, 0, bed + 0.042, -0.6 + i * 0.14, 0.003); for (const [w, d, x, z] of [[0.84, 0.022, 0, -0.68], [0.022, 1.1, -0.41, -0.12], [0.022, 1.1, 0.41, -0.12]]) for (const y of [0.1, 0.2]) b.box('stave', w, 0.085, d, x, bed + 0.05 + y - 0.05, z, 0.003); return bed + 0.055;
}

function dugout(b, w = 9) { // canvas awning tied to a steel frame: it hangs between the ties and pulls tight at the ropes
  const d = 2.1, hb = 2.5, hf = 2.15, bays = 4; for (let i = 0; i <= bays; i++) { const x = -w / 2 + (i * w) / bays; b.bar('steel', [x, 0, 0], [x, hb, 0], 0.03, 10); b.bar('steel', [x, 0, d], [x, hf, d], 0.03, 10); b.bar('steel', [x, hb, 0], [x, hf, d], 0.022, 8); for (const z of [0, d]) b.box('galv', 0.16, 0.014, 0.16, x, 0.007, z, 0.003); b.add('rope', rope([[x, hf, d], [x, hf * 0.55, d + 0.42], [x, 0.03, d + 0.85]], 0.007, { twist: 120 })); b.box('galv', 0.03, 0.09, 0.03, x, 0.03, d + 0.86, 0.004, 0.3); }
  b.bar('steel', [-w / 2, hb, 0], [w / 2, hb, 0], 0.026, 8).bar('steel', [-w / 2, hf, d], [w / 2, hf, d], 0.026, 8);
  const hang = (u, v) => { const bay = u * bays, f = bay - Math.floor(bay), belly = Math.sin(Math.PI * f) * Math.sin(Math.PI * Math.min(v, 1)), tie = Math.exp(-Math.min(f, 1 - f) * 9); return [(u - 0.5) * (w + 0.1), hb + 0.035 + (hf - hb) * v - 0.12 * belly + 0.012 * Math.sin(v * 26) * tie * (1 - v), v * d]; };
  b.add('cloth', sheet(64, 14, hang, (u, v) => [(u * w) / 1.6, v])); b.add('cloth', sheet(64, 5, (u, v) => { const p = hang(u, 1), f = (u * w) / 0.45; return [p[0], p[1] - v * (0.24 + 0.05 * Math.abs(Math.sin(f * Math.PI))), d + 0.045 + 0.02 * Math.sin(u * 70) * v]; }, (u, v) => [(u * w) / 1.6, v]));
  for (const s of [-1, 1]) b.add('glass', sheet(1, 1, (u, v) => [(s * w) / 2, 0.15 + (1 - v) * (hb - 0.35 - u * 0.3), u * d])); b.add('glass', sheet(1, 1, (u, v) => [(u - 0.5) * w, 0.15 + (1 - v) * (hb - 0.4), 0]));
  b.box('wood', w - 0.5, 0.04, 0.4, 0, 0.45, 0.55, 0.008); b.box('wood', w - 0.5, 0.28, 0.03, 0, 0.8, 0.33, 0.006); for (let x = -w / 2 + 0.6; x < w / 2; x += 1.6) { b.box('frame', 0.05, 0.44, 0.36, x, 0.22, 0.55, 0.006); b.box('frame', 0.05, 0.5, 0.04, x, 0.68, 0.34, 0.006); }
}

export function createProps(root, M, { W, L }) {
  const grain = canvasTexture(256, 256, (c) => { c.fillStyle = '#a9794c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { c.fillStyle = i % 3 ? `rgba(70,38,16,${0.04 + rnd() * 0.13})` : 'rgba(255,220,170,.07)'; c.fillRect(rnd() * 256, 0, 0.6 + rnd() * 2.4, 256); } for (let i = 0; i < 3; i++) { c.strokeStyle = '#4a2a1466'; for (let r = 3; r < 13; r += 3) { c.beginPath(); c.ellipse(40 + i * 80, 60 + i * 66, r * 0.6, r * 1.6, 0, 0, 7); c.stroke(); } } });
  const look = ballLook('soccer'), S = { ...M, wood: new THREE.MeshStandardMaterial({ map: grain, color: '#f4dfc3', roughness: 0.8 }), stave: new THREE.MeshStandardMaterial({ map: grain, color: '#d0b48c', roughness: 0.7 }), rope: new THREE.MeshStandardMaterial({ color: '#c9ac7c', roughness: 0.95 }), willow: new THREE.MeshStandardMaterial({ color: '#d8b57c', roughness: 0.75, side: THREE.DoubleSide, map: grain }), balls: look.material, orange: new THREE.MeshStandardMaterial({ color: '#f07a10', roughness: 0.45, normalMap: look.dimples, normalScale: new THREE.Vector2(0.35, 0.35) }), leaf: new THREE.MeshStandardMaterial({ color: '#2f5d1f', roughness: 0.6, side: THREE.DoubleSide }), flag: new THREE.MeshStandardMaterial({ color: '#f2c414', roughness: 0.8, side: THREE.DoubleSide }) };
  for (const k of ['wood', 'stave', 'rope', 'orange']) S[k].side = THREE.DoubleSide;
  const b = new Builder(S), fruit = (n) => { crate(b, 0.52, 0.27, 0.36); for (const [x, y, z, r] of heap(n, 0.46, 0.3, 0.038)) { const rx = rnd() * 0.9 - 0.45, rz = rnd() * 0.9 - 0.45, g = new THREE.SphereGeometry(r, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / r; p.setY(i, p.getY(i) * (k > 0.8 ? 1 - (k - 0.8) * 0.45 : 0.96)); } g.computeVertexNormals(); b.add('orange', g, x, y + 0.028, z, rx, 0, rz); const top = new THREE.Vector3(0, r * 0.9, 0).applyEuler(new THREE.Euler(rx, 0, rz)); b.add('leaf', new THREE.CylinderGeometry(0.003, 0.004, 0.006, 6), x + top.x, y + 0.028 + top.y, z + top.z, rx, 0, rz); if (rnd() < 0.16) b.add('leaf', sheet(4, 2, (u, v) => [(u - 0.1) * 0.05, 0.01 + Math.sin(u * 3) * 0.008, (v - 0.5) * 0.024 * Math.sin(u * 3.0 + 0.1)]), x + top.x, y + 0.028 + top.y, z + top.z, 0, rnd() * 6, 0); } };
  const ballsIn = (n, w, y0, r = 0.11) => { for (const [x, y, z] of heap(n, w, w, r, 0)) b.add('balls', new THREE.SphereGeometry(r, 24, 16), x, y + y0, z, rnd() * 6, rnd() * 6, 0); };
  const group = () => { // half-time supplies
    b.at(0, 0, 0, 0.3, () => { const y = cart(b); b.at(-0.13, y, -0.25, 0.08, () => fruit(46)); b.at(0.1, y, 0.16, -0.12, () => fruit(40)); }); b.at(1.25, 0, -0.25, 0.4, () => barrel(b)); b.at(1.85, 0, 0.1, 1.9, () => barrel(b, 0.25, 0.72)); b.at(-1.25, 0, -0.1, 0.7, () => { basket(b); ballsIn(8, 0.6, 0.02); });
  };
  b.at(1.1, 0, -L - 0.75, 0, group); b.at(-W - 1.1, 0, 14.5, Math.PI / 2, group); b.at(W + 1.2, 0, -10, -Math.PI / 2, group);
  for (const z of [-9, 9]) b.at(-W - 2.55, 0, z, Math.PI / 2, () => dugout(b));
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * PITCH.halfW, 0, z * PITCH.halfL, 0, () => { b.bar('white', [0, 0, 0], [0, 1.5, 0], 0.013, 10); b.add('rubber', new THREE.CylinderGeometry(0.02, 0.03, 0.05, 10), 0, 0.025, 0); b.add('flag', sheet(12, 6, (u, v) => [-x * u * 0.42, 1.49 - v * 0.32 - u * 0.05, Math.sin(u * 7 + v * 1.4) * 0.035 * u])); });
  b.build(root, { cast: true });

  // Substitutes on the benches, sitting on the seat and not in it.
  const K = kit('soccer'); for (const z of [-9, 9]) for (let i = 0; i < 6; i++) {
    const n = i + (z > 0 ? 3 : 0), S2 = skeleton(K, n % 3), B = S2.bones, bib = z > 0 ? '#e8b90c' : '#1f7a4a', m = new THREE.SkinnedMesh(K.geometry(n % 3, ['head', 'arms', 'legs', 'hands', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles', n % 2 ? 'hair_crop' : 'hair_curls'], 2), personMaterial(K, { face: n % 3, hair: ['#0c0908', '#3a2212', '#8f6430'][n % 3], colors: { skin: ['#7a4630', '#d9a07c', '#c08558'][(n + 1) % 3], jersey: bib, shorts: '#efefec', socks: '#c8141c', boots: '#111', hair: ['#0c0908', '#3a2212', '#8f6430'][n % 3], eyes: '#fff', sole: '#ddd' } })), g = new THREE.Group();
    g.add(B.hips, m); g.updateMatrixWorld(true); m.bind(S2.skeleton); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.4); B.hips.position.y = 0.58; for (const s of 'LR') { const q = s === 'L' ? 1 : -1; B['hip' + s].rotation.set(-1.42, 0, q * 0.16); B['kn' + s].rotation.x = 1.42; B['sh' + s].rotation.set(-0.75, 0, q * 0.1); B['el' + s].rotation.set(-0.8, -q * 0.3, 0); } B.chest.rotation.x = 0.25; B.head.rotation.set(-0.2, (n - 4) * 0.07, 0);
    g.position.set(-W - 2.55 + 0.6, 0, z + (i - 2.5) * 1.25); g.rotation.y = Math.PI / 2; root.add(g); g.updateMatrixWorld(true);
  }
}
