import * as THREE from 'three';
import { BALL } from './sim.js';
import { EGG } from './egg.js';
import { surface, canvasTexture } from './materials.js';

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
  return canvasTexture(1024, 512, (ctx, w, hh) => {
    const img = ctx.createImageData(w, hh);
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const th = (j / hh) * Math.PI, ph = (i / w) * Math.PI * 2;
      const x = -Math.cos(ph) * Math.sin(th), y = Math.cos(th), z = Math.sin(ph) * Math.sin(th);
      let one = -1, two = -1, pent = 0;
      for (const f of faces) {
        const v = x * f[0] + y * f[1] + z * f[2];
        if (v > one) { two = one; one = v; pent = f[3]; } else if (v > two) two = v;
      }
      const s = one - two < 0.007 ? 70 : pent ? 24 : 246, k = (j * w + i) * 4;
      img.data[k] = s; img.data[k + 1] = s; img.data[k + 2] = s + 4; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Leather, two white hoops, seams and laces. x goes round the ball, y runs tip to tip.
const leather = () => canvasTexture(1024, 512, (c, w, h) => {
  c.fillStyle = '#84431f'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? '#0002' : '#ffb07a18'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  c.fillStyle = '#4c2410'; for (let i = 0; i < 4; i++) c.fillRect((i * w) / 4 - 2, 0, 4, h);
  c.fillStyle = '#f7f3ea'; for (const y of [0.24, 0.72]) c.fillRect(0, h * y, w, h * 0.045);
  const x = w / 2; c.fillRect(x - 5, h * 0.36, 10, h * 0.28); for (let i = 0; i < 8; i++) c.fillRect(x - 34, h * (0.37 + i * 0.035), 68, 7);
});
const eggShape = () => new THREE.LatheGeometry(Array.from({ length: 33 }, (_, i) => {
  const t = (i / 32) * Math.PI - Math.PI / 2; return new THREE.Vector2(Math.max(0.0005, EGG.b * Math.cos(t) ** 1.12), EGG.a * 1.04 * Math.sin(t));
}), 40);

let maps; const shared = () => (maps ??= { soccer: panels(), football: leather(), ball: new THREE.SphereGeometry(BALL.r, 48, 32), egg: eggShape() });

// color tints decoys. Pass game = 'football' for the egg.
export function createBall(game = 'soccer', color = '#fff') {
  const S = shared(), egg = game === 'football';
  const mesh = new THREE.Mesh(egg ? S.egg : S.ball, surface(egg ? 'football' : 'ball', { map: egg ? S.football : S.soccer, roughness: egg ? 0.6 : 0.42, color }));
  mesh.castShadow = true; if (egg) mesh.rotation.z = Math.PI / 2;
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
