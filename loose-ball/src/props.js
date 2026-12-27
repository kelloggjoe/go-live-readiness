import * as THREE from 'three';
import { PITCH } from './sim.js';
import { Builder, sheet, rope } from './build.js';
import { canvasTexture } from './materials.js';
import { kit, personMaterial, skeleton } from './people.js';

// Things at the side of the pitch. Each is built the way the real one is put
// together, so it still makes sense from close up.

const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

function dugout(b, near, far, w = 9) { // canvas awning tied to a steel frame: it hangs between the ties and pulls tight at the ropes
  const d = 2.1, hb = 2.5, hf = 2.15, bays = 4; for (let i = 0; i <= bays; i++) { const x = -w / 2 + (i * w) / bays; b.bar('steel', [x, 0, 0], [x, hb, 0], 0.03, 10); b.bar('steel', [x, 0, d], [x, hf, d], 0.03, 10); b.bar('steel', [x, hb, 0], [x, hf, d], 0.022, 8); for (const z of [0, d]) b.box('galv', 0.16, 0.014, 0.16, x, 0.007, z, 0.003); near.stack = b.stack; near.add('rope', rope([[x, hf, d], [x, hf * 0.55, d + 0.42], [x, 0.03, d + 0.85]], 0.007, { twist: 120 })); far.stack = b.stack; far.bar('rope', [x, hf, d], [x, hf * 0.55, d + 0.42], 0.008, 4).bar('rope', [x, hf * 0.55, d + 0.42], [x, 0.03, d + 0.85], 0.008, 4); b.box('galv', 0.03, 0.09, 0.03, x, 0.03, d + 0.86, 0.004, 0.3); }
  b.bar('steel', [-w / 2, hb, 0], [w / 2, hb, 0], 0.026, 8).bar('steel', [-w / 2, hf, d], [w / 2, hf, d], 0.026, 8);
  const hang = (u, v) => { const bay = u * bays, f = bay - Math.floor(bay), belly = Math.sin(Math.PI * f) * Math.sin(Math.PI * Math.min(v, 1)), tie = Math.exp(-Math.min(f, 1 - f) * 9); return [(u - 0.5) * (w + 0.1), hb + 0.035 + (hf - hb) * v - 0.12 * belly + 0.012 * Math.sin(v * 26) * tie * (1 - v), v * d]; };
  b.add('cloth', sheet(64, 14, hang, (u, v) => [(u * w) / 1.6, v])); b.add('cloth', sheet(64, 5, (u, v) => { const p = hang(u, 1), f = (u * w) / 0.45; return [p[0], p[1] - v * (0.24 + 0.05 * Math.abs(Math.sin(f * Math.PI))), d + 0.045 + 0.02 * Math.sin(u * 70) * v]; }, (u, v) => [(u * w) / 1.6, v]));
  for (const s of [-1, 1]) b.add('glass', sheet(1, 1, (u, v) => [(s * w) / 2, 0.15 + (1 - v) * (hb - 0.35 - u * 0.3), u * d])); b.add('glass', sheet(1, 1, (u, v) => [(u - 0.5) * w, 0.15 + (1 - v) * (hb - 0.4), 0]));
  b.box('wood', w - 0.5, 0.04, 0.4, 0, 0.45, 0.55, 0.008); b.box('wood', w - 0.5, 0.28, 0.03, 0, 0.8, 0.33, 0.006); for (let x = -w / 2 + 0.6; x < w / 2; x += 1.6) { b.box('frame', 0.05, 0.44, 0.36, x, 0.22, 0.55, 0.006); b.box('frame', 0.05, 0.5, 0.04, x, 0.68, 0.34, 0.006); }
}

export function createProps(root, M, { W, L }) {
  const grain = canvasTexture(256, 256, (c) => { c.fillStyle = '#a9794c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { c.fillStyle = i % 3 ? `rgba(70,38,16,${0.04 + rnd() * 0.13})` : 'rgba(255,220,170,.07)'; c.fillRect(rnd() * 256, 0, 0.6 + rnd() * 2.4, 256); } for (let i = 0; i < 3; i++) { c.strokeStyle = '#4a2a1466'; for (let r = 3; r < 13; r += 3) { c.beginPath(); c.ellipse(40 + i * 80, 60 + i * 66, r * 0.6, r * 1.6, 0, 0, 7); c.stroke(); } } });
  const S = { ...M, wood: new THREE.MeshStandardMaterial({ map: grain, color: '#f4dfc3', roughness: 0.8, side: THREE.DoubleSide }), rope: new THREE.MeshStandardMaterial({ color: '#c9ac7c', roughness: 0.95 }), flag: new THREE.MeshStandardMaterial({ map: canvasTexture(4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }), /* plain, but then it shares the wood's shader */ color: '#c8141c', roughness: 0.8, side: THREE.DoubleSide }) };
  const b = new Builder(S), near = new Builder(S), far = new Builder(S);
  for (const z of [-9, 9]) b.at(-W - 2.55, 0, z, Math.PI / 2, () => dugout(b, near, far));
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * PITCH.halfW, 0, z * PITCH.halfL, 0, () => { b.bar('white', [0, 0, 0], [0, 1.5, 0], 0.013, 10); b.add('rubber', new THREE.CylinderGeometry(0.02, 0.03, 0.05, 10), 0, 0.025, 0); b.add('flag', sheet(12, 6, (u, v) => [-x * u * 0.42, 1.49 - v * 0.32 - u * 0.05, Math.sin(u * 7 + v * 1.4) * 0.035 * u])); });
  b.build(root, { cast: true, order: 1, paint: true, split: ({ min, max }) => (min.x + max.x > 0 ? 'e' : 'w') + (min.z + max.z > 0 ? 's' : 'n') });
  const ropes = [near.build(root, { cast: true }).rope, far.build(root).rope];

  root.userData.near = (p) => { const close = Math.abs(p.x + W + 2.5) < 9 && Math.abs(Math.abs(p.z) - 9) < 12; ropes[0].visible = close; ropes[1].visible = !close; };

  // Substitutes on the benches, sitting on the seat and not in it.
  const K = kit('soccer'); for (const z of [-9, 9]) for (let i = 0; i < 6; i++) {
    const n = i + (z > 0 ? 3 : 0), S2 = skeleton(K, n % 3), B = S2.bones, bib = z > 0 ? '#e8b90c' : '#1f7a4a', m = new THREE.SkinnedMesh(K.geometry(n % 3, ['head', 'arms', 'legs', 'hands', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles', n % 2 ? 'hair_crop' : 'hair_curls'], 2), personMaterial(K, { face: n % 3, hair: ['#0c0908', '#3a2212', '#8f6430'][n % 3], colors: { skin: ['#7a4630', '#d9a07c', '#c08558'][(n + 1) % 3], jersey: bib, shorts: '#efefec', socks: '#c8141c', boots: '#111', hair: ['#0c0908', '#3a2212', '#8f6430'][n % 3], eyes: '#fff', sole: '#ddd' } })), g = new THREE.Group();
    g.add(m); S2.attach(m); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.4); B.hips.position.y = 0.58; for (const s of 'LR') { const q = s === 'L' ? 1 : -1; B['hip' + s].rotation.set(-1.42, 0, q * 0.16); B['kn' + s].rotation.x = 1.42; B['sh' + s].rotation.set(-0.75, 0, q * 0.1); B['el' + s].rotation.set(-0.8, -q * 0.3, 0); } B.chest.rotation.x = 0.25; B.head.rotation.set(-0.2, (n - 4) * 0.07, 0); S2.solve();
    g.position.set(-W - 2.55 + 0.6, 0, z + (i - 2.5) * 1.25); g.rotation.y = Math.PI / 2; root.add(g); g.updateMatrixWorld(true);
  }
}
