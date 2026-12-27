import * as THREE from 'three';
import { PITCH, GOAL, BALL } from './sim.js';
import { surface } from './materials.js';
import { Builder, block, between } from './build.js';

const CELL = 0.12, CORD = 0.0027;

// A knotted net. Every cord is real: at each crossing it passes over one neighbour
// and under the next, and the next cord along does the opposite.
// step 3 keeps every cord but bends it a third as often, for a net seen from far off.
function netting(step = 1) {
  const { halfW: hw, height: H, depth: D } = GOAL, pos = [], nor = [], rad = [], rank = [], idx = [], roof = D, drop = H, nx = Math.round((hw * 2) / CELL), nd = Math.round((roof + drop) / CELL), sideN = Math.round(D / CELL), hN = Math.round(H / CELL);
  // The main sheet hangs from the crossbar, over the back rail and down to the ground. It is tied along those lines and sags between them.
  const sheet = (u, s) => { const x = (u - 0.5) * 2 * hw, tie = Math.sin(Math.PI * u); if (s < roof) { const t = s / roof; return [x, H - Math.sin(Math.PI * t) * 0.13 * (0.5 + 0.5 * tie), -t * D]; } const t = (s - roof) / drop; return [x, H * (1 - t) + 0.015, -D - Math.sin(Math.PI * t) * 0.1 * (0.35 + 0.65 * tie) + t * t * 0.08]; };
  const wall = (e) => (d, y) => [e * (hw + Math.sin((Math.PI * d) / D) * Math.sin((Math.PI * y) / H) * 0.06), y + 0.015, -d];
  const cord = (pts, flip, at) => {
    const kind = at % 6 ? (at % 3 ? 0 : 1) : 2;
    const n = pts.length, start = pos.length / 3, a = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, n - 1)], r = pts[Math.max(i - 1, 0)]; t.set(q[0] - r[0], q[1] - r[1], q[2] - r[2]).normalize(); up.set(...p[3]); side.crossVectors(t, up).normalize(); up.crossVectors(side, t);
      const over = step > 1 ? 0 : ((i + flip) & 1 ? 1 : -1) * CORD * 1.15 * (p[4] ? 1 : 0);
      for (let k = 0; k < 3; k++) { const g = (k / 3) * 6.283; a.copy(side).multiplyScalar(Math.cos(g)).addScaledVector(up, Math.sin(g)); pos.push(p[0] + up.x * over, p[1] + up.y * over, p[2] + up.z * over); nor.push(a.x, a.y, a.z); rad.push(CORD * (p[4] ? 1.55 : 1)); rank.push(kind); }
      if (i) for (let k = 0; k < 3; k++) { const b = start + (i - 1) * 3, j = (k + 1) % 3; idx.push(b + k, b + j, b + 3 + k, b + 3 + k, b + j, b + 3 + j); }
    }
  };
  const points = (n) => Array.from({ length: Math.ceil(n / step) + 1 }, (_, i) => Math.min(n, i * step));
  const lay = (f, nu, nv, U, V, out) => { // cords both ways across a surface
    const P = (i, j) => { const p = f((i / nu) * U, (j / nv) * V), e = 0.01, a = f((i / nu) * U + e, (j / nv) * V), b = f((i / nu) * U, (j / nv) * V + e), x = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], y = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = new THREE.Vector3(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]).normalize().multiplyScalar(out); return [p[0], p[1], p[2], n.toArray(), 1]; };
    for (let i = 0; i <= nu; i++) cord(points(nv).map((j) => P(i, j)), i, i); for (let j = 0; j <= nv; j++) cord(points(nu).map((i) => P(i, j)), j + 1, j);
  };
  lay(sheet, nx, nd, 1, roof + drop, 1); for (const e of [-1, 1]) lay(wall(e), sideN, hN, D, H, e);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('rad', new THREE.Float32BufferAttribute(rad, 1)); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, -1.6), 7); return g;
}

export function createGoals(soccer, football) {
  const paint = surface('goalFrame', { color: '#f6f7f9', roughness: 0.28 }), steel = new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.4, metalness: 0.5 }), yellow = surface('goalFrame', { color: '#f5c518', roughness: 0.35 }), pad = new THREE.MeshStandardMaterial({ color: '#16307c', roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.7 });
  const { halfW: hw, height: H, depth: D } = GOAL, hit = { value: new THREE.Vector3() }, side = { value: 1 }, pull = { value: new THREE.Vector2() }, still = { value: new THREE.Vector2() }, pixel = { value: 0.0016 }, view = new THREE.Vector4(), geo = netting(), coarse = netting(3), nets = [], near = new THREE.Vector3();
  const cordMat = (h) => { const m = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.8 }); m.onBeforeCompile = (s) => { s.uniforms.uHit = hit; s.uniforms.uSide = side; s.uniforms.uPull = h; s.uniforms.uPixel = pixel; s.vertexShader = 'attribute float rad, rank; uniform float uPixel; uniform vec3 uHit; uniform vec2 uPull; uniform float uSide;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      // Never thinner than about a pixel, so the net does not sparkle or vanish far away.
      // Where the holes get as small as a pixel the cords would run together into false patterns, so two in three
      // shrink away, and further off half of what is left. cell is the size of a hole in pixels.
      vec3 transformed = position; float far = length((modelViewMatrix * vec4(position, 1.)).xyz), cell = ${CELL} / (far * uPixel), few = smoothstep(4., 2.4, cell), fewer = smoothstep(1.2, .8, cell);
      transformed += normal * max(rad, far * mix(.0007, max(.0007, uPixel * .6), few)) * (rank < .5 ? 1. - few : rank < 1.5 ? 1. - fewer : 1.);
      // Drawn out to a point round the ball, and held where it is tied to the frame. uPull is how far
      // the side netting (x) and the back netting (y) have been carried.
      float near = exp(-.8 * max(length(position - uHit) - .16, 0.)), high = smoothstep(0., .5, ${H.toFixed(2)} - position.y) * mix(.55, 1., smoothstep(0., .3, position.y));
      float back = smoothstep(${(D - 1.1).toFixed(2)}, ${(D - 0.1).toFixed(2)}, -position.z) * mix(.3, 1., smoothstep(0., .4, ${hw.toFixed(2)} - abs(position.x)));
      float wing = smoothstep(${(hw - 0.9).toFixed(2)}, ${(hw - 0.05).toFixed(2)}, abs(position.x)) * smoothstep(0., .3, -position.z) * mix(.3, 1., smoothstep(0., .4, position.z + ${D.toFixed(1)})) * step(0., position.x * uSide);
      transformed.z -= uPull.y * near * high * back; transformed.x += uSide * uPull.x * near * high * wing;`); }; return m; };
  let struck; for (const s of [1, -1]) {
    const g = new THREE.Group(); g.position.z = s * GOAL.z; if (s < 0) g.rotation.y = Math.PI; soccer.add(g); const b = new Builder({ paint, steel, white });
    // Posts are oval in section, as real ones are, and meet the bar in a sleeve.
    const post = (len) => new THREE.CylinderGeometry(0.06, 0.06, len, 24).scale(0.92, 1, 1.08); for (const e of [-1, 1]) { b.add('paint', post(H), e * (hw + 0.06), H / 2, 0); b.add('white', new THREE.CylinderGeometry(0.075, 0.085, 0.03, 24), e * (hw + 0.06), 0.012, 0); b.add('paint', new THREE.SphereGeometry(0.064, 20, 12), e * (hw + 0.06), H + 0.06, 0); }
    b.add('paint', new THREE.CylinderGeometry(0.06, 0.06, hw * 2 + 0.12, 24), 0, H + 0.06, 0, 0, 0, Math.PI / 2);
    for (const e of [-1, 1]) { b.bar('steel', [e * (hw + 0.06), H + 0.03, 0], [e * (hw + 0.03), H, -D], 0.02, 8); b.bar('steel', [e * (hw + 0.03), H + 0.03, -D], [e * (hw + 0.03), 0, -D], 0.022, 8); b.bar('steel', [e * (hw + 0.06), 0.02, 0], [e * (hw + 0.03), 0.02, -D], 0.02, 8); b.add('steel', new THREE.SphereGeometry(0.026, 10, 8), e * (hw + 0.03), H + 0.02, -D); }
    b.bar('steel', [-hw, H, -D], [hw, H, -D], 0.02, 8).bar('steel', [-hw, 0.02, -D], [hw, 0.02, -D], 0.02, 8);
    for (let x = -hw + 0.12; x < hw; x += 0.36) b.box('white', 0.02, 0.05, 0.035, x, H + 0.005, -0.045, 0.004); for (const e of [-1, 1]) for (let y = 0.2; y < H; y += 0.36) b.box('white', 0.035, 0.02, 0.05, e * (hw + 0.035), y, -0.045, 0.004); // net clips
    if (s > 0) struck = g; b.build(g, { cast: true }); const net = new THREE.Mesh(geo, cordMat(s > 0 ? pull : still)); net.castShadow = s > 0; net.receiveShadow = true; g.add(net); net.onBeforeRender = (r, _, camera) => { r.getCurrentViewport(view); pixel.value = 2 / (camera.projectionMatrix.elements[5] * view.w); }; // how much a pixel covers, a metre away
    nets.push(net);
  }
  { // Football posts: a padded gooseneck set behind the line.
    const b = new Builder({ yellow, pad, white }); for (const s of [-1, 1]) b.at(0, 0, s * (PITCH.halfL + 1.7), s < 0 ? 0 : Math.PI, () => {
      const neck = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 1.4, 0], [0, 2.3, 0.05], [0, 2.86, 0.4], [0, 3.02, 0.9], [0, 3.05, 1.4]].map((p) => new THREE.Vector3(...p))); b.add('yellow', new THREE.TubeGeometry(neck, 40, 0.09, 14)); b.add('pad', new THREE.CylinderGeometry(0.24, 0.24, 1.85, 24), 0, 0.94, 0); b.add('white', new THREE.TorusGeometry(0.243, 0.012, 6, 28), 0, 1.84, 0, Math.PI / 2).add('white', new THREE.TorusGeometry(0.243, 0.012, 6, 28), 0, 0.05, 0, Math.PI / 2);
      b.bar('yellow', [-2.82, 3.05, 1.4], [2.82, 3.05, 1.4], 0.07, 14); for (const e of [-1, 1]) { b.bar('yellow', [e * 2.82, 3.0, 1.4], [e * 2.82, 9.6, 1.4], 0.05, 12); b.add('yellow', new THREE.SphereGeometry(0.075, 14, 10), e * 2.82, 3.05, 1.4); b.box('white', 0.02, 0.9, 0.05, e * 2.82 + 0.03, 9.9, 1.4, 0.004, 0, 0, 0.25); }
    }); b.build(football, { cast: true });
  }
  const jolt = { t: 9, size: 0 }, speed = { x: 0, y: 0 }, held = { x: false, y: false };
  // Each sheet is carried by the ball while it is in it, then swings free and settles.
  const swing = (k, d, dt) => {
    const p = pull.value;
    if (d > 0.01) { speed[k] = (d - p[k]) / Math.max(dt, 1e-3); p[k] = d; held[k] = true; return; }
    if (held[k]) { speed[k] = THREE.MathUtils.clamp(speed[k], -11, 0); held[k] = false; }
    speed[k] += (-p[k] * 190 - speed[k] * 3.6) * dt; p[k] += speed[k] * dt;
  };
  return { struck, update(b, dt, camera) {
    for (const n of nets) n.geometry = near.setFromMatrixPosition(n.matrixWorld).distanceTo(camera.position) > 15 ? coarse : geo;
    const wide = b.netted ? Math.abs(b.x) - (hw - BALL.r) : 0, deep = b.netted ? GOAL.z - D + BALL.r - b.z : 0;
    if (wide > 0.01 || deep > 0.01) { hit.value.set(THREE.MathUtils.clamp(b.x, -hw, hw), b.y, Math.max(-D, b.z - GOAL.z)); if (wide > 0.01) side.value = Math.sign(b.x); }
    jolt.t = b.netted ? (jolt.t > 5 ? 0 : Math.min(5, jolt.t + dt)) : 9; struck.rotation.x = jolt.t < 2 ? -0.035 * Math.exp(-jolt.t * 5) * Math.sin(jolt.t * 38) : 0; // the whole frame rocks
    swing('x', wide, dt); swing('y', deep, dt);
  } };
}
