import * as THREE from 'three';
import { BALL } from './sim.js';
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

export function createBall() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 48, 32), surface('ball', { map: panels(), roughness: 0.42 }));
  mesh.castShadow = true;
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  return {
    mesh,
    update(b, dt) {
      mesh.position.set(b.x, b.y, b.z);
      const s = Math.hypot(b.vx, b.vz);
      if (s > 0.01) {
        axis.set(b.vz / s, 0, -b.vx / s);
        mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, (s / BALL.r) * dt));
      }
    },
  };
}
