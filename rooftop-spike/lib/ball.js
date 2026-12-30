// The match ball: eighteen panels in six swirling sets of three, like a real volleyball, with stitched seams between them.
import { T, toon, ink } from './kit.js';
import { BR as R } from './sim.js';
function skins() {
  const W = 768, H = 384, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d'), P = a.createImageData(W, H), Q = b.createImageData(W, H), st = (e, f, x) => { x = Math.max(0, Math.min(1, (x - e) / (f - e))); return x * x * (3 - 2 * x); };
  const YELLOW = [255, 208, 20], BLUE = [18, 74, 214], WHITE = [255, 255, 255];
  for (let j = 0; j < H; j++) { const th = (j + .5) / H * Math.PI, y = Math.cos(th), s = Math.sin(th); for (let i = 0; i < W; i++) {
    const ph = (i + .5) / W * Math.PI * 2, x = -Math.cos(ph) * s, z = Math.sin(ph) * s, X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z);
    // the cube face this point belongs to, u across its strips and v along them
    let m, u, v, sg; if (X >= Y && X >= Z) { m = X; u = z / X; v = y / X; sg = x > 0; } else if (Y >= Z) { m = Y; u = x / Y; v = z / Y; sg = y > 0; } else { m = Z; u = y / Z; v = x / Z; sg = z > 0; }
    u = Math.atan(u) / .7854; v = Math.atan(v) / .7854; const w = u + .2 * Math.sin(v * 1.9) * (sg ? 1 : -1), edge = 1 - Math.max(Math.abs(u), Math.abs(v)), strip = Math.abs(Math.abs(w) - .36), e = Math.min(edge, strip * .9);
    const col = w < -.36 ? BLUE : w > .36 ? YELLOW : WHITE, seam = 1 - st(.012, .04, e), k = (j * W + i) * 4; for (let q = 0; q < 3; q++) P.data[k + q] = col[q] + ([26, 34, 66][q] - col[q]) * seam * .85; P.data[k + 3] = 255; const h = 255 * st(0, .12, e); Q.data[k] = Q.data[k + 1] = Q.data[k + 2] = h; Q.data[k + 3] = 255; void m;
  } }
  a.putImageData(P, 0, 0); b.putImageData(Q, 0, 0); const map = new T.CanvasTexture(A), bump = new T.CanvasTexture(B); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.generateMipmaps = true; return { map, bump };
}
export function makeBall() {
  const { map, bump } = skins(), geo = new T.SphereGeometry(R, 40, 28), out = new T.Group(), m = toon({ map, bumpMap: bump, bumpScale: 1.6 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `vec3 vw = normalize(vViewPosition); float rim = pow(1. - clamp(dot(vw, normal), 0., 1.), 3.);
#if NUM_DIR_LIGHTS > 0
      vec3 hv = normalize(directionalLights[0].direction + vw); outgoingLight += vec3(1.) * smoothstep(.95, .985, dot(normalize(vNormal), hv)) * .5;
#endif
      outgoingLight = max(outgoingLight, diffuseColor.rgb * .5) + vec3(.42, .62, .8) * smoothstep(.4, .8, rim) * .25;
#include <opaque_fragment>`); };
  const ball = new T.Mesh(geo, m); ball.castShadow = true; const g2 = geo.clone(), n = geo.attributes.position.count; g2.setAttribute('grow', g2.attributes.normal.clone()); g2.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(.35), 3)); out.add(ball, new T.Mesh(g2, ink)); out.inner = ball;
  Object.assign(out, { spin: new T.Quaternion(), w: new T.Vector3(), at: new T.Vector3(1e3, 0, 0), sq: 0, sv: 0, vy: 0 }); return out;
}
const q = new T.Quaternion(), a = new T.Quaternion(), v = new T.Vector3(), X = new T.Vector3(1, 0, 0);
// Topspin off a hit, a lazy turn off a pass, and rolling on the floor. It squashes on every touch and stretches at speed.
export function rollBall(o, b, dt, still) {
  const dx = b.x - o.at.x, dy = b.y - o.at.y, dz = b.z - o.at.z, D = Math.hypot(dx, dz), jump = D > 4; o.position.set(b.x, b.y, b.z); o.at.set(b.x, b.y, b.z); if (jump || dt <= 0) { if (jump) { o.sq = o.sv = 0; o.w.set(0, 0, 0); } return; }
  const vx = dx / dt, vz = dz / dt, sp = Math.hypot(D, dy) / dt, w = o.w; if (b.holder) w.multiplyScalar(Math.exp(-dt * 14)); else if (b.y < R + .06) { const k = 1 - Math.exp(-dt * 30); w.x += (vz / R - w.x) * k; w.z += (-vx / R - w.z) * k; w.y *= 1 - k; } else { const f = b.spin ? .55 : .12, k = 1 - Math.exp(-dt * 20); w.x += (vz / R * f - w.x) * k; w.z += (-vx / R * f - w.z) * k; w.y *= 1 - k; }
  const r = w.length(), step = Math.min(r * dt, .42); if (r > .01) { q.setFromAxisAngle(v.copy(w).divideScalar(r), step); o.spin.premultiply(q); } // any faster and the panels appear to turn backwards on a 60 a second screen
  o.sv += (-o.sq * 900 - o.sv * 30) * dt; o.sq += o.sv * dt; const long = 1 + Math.max(0, Math.min(.3, (sp - 14) * .02)) * (b.holder || still ? 0 : 1), flat = Math.max(-.12, Math.min(.3, o.sq)); v.set(vx, dy / dt, vz); if (v.lengthSq() < .01) v.copy(X); a.setFromUnitVectors(X, v.normalize()); const l = long * (1 - flat), t = 1 / Math.sqrt(l); if (Math.abs(l - 1) < .004) { a.identity(); o.scale.set(1, 1, 1); } else o.scale.set(l, t, t); o.quaternion.copy(a); o.inner.quaternion.copy(a).invert().multiply(o.spin);
}
export const thump = (o, v) => { o.sv = Math.min(11, v); };
