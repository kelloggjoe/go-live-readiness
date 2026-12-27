import * as THREE from 'three';

// Small modelling kit. Parts are added to a Builder, which joins everything that
// shares a material into one mesh, so a detailed stand is still a handful of draws.

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), NM = new THREE.Matrix3();

// A box with its edges cut back. c is the width of the cut in metres and should suit
// the material: a few millimetres on steel, a few centimetres on cast concrete.
// A stand has thousands of these, all put together the same way, so that is worked out once: which
// corner each point belongs to, which way it faces, and how the points join up.
const cutBox = (() => {
  const S = [], A = [], N = [], I = [], six = [], at = {}, key = (s, a) => `${s}${a}`;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) { at[key([x, y, z], a)] = A.length; S.push(x, y, z); A.push(a); N.push(a === 0 ? x : 0, a === 1 ? y : 0, a === 2 ? z : 0); }
  const spot = (i) => V(...[0, 1, 2].map((k) => S[i * 3 + k] * (A[i] === k ? 1 : 0.8)));
  const face = (ids, n) => { const p = ids.map(spot), flip = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(n) < 0, q = flip ? ids.slice().reverse() : ids; for (let i = 1; i < q.length - 1; i++) I.push(q[0], q[i], q[i + 1]); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, e = (a + 2) % 3;
    for (const s of [-1, 1]) { const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const k = [0, 0, 0]; k[a] = s; k[b] = u; k[e] = v; return at[key(k, a)]; }), n = V(0, 0, 0); n.setComponent(a, s); const from = I.length; face(c4, n); six.push(...I.slice(from)); }
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const k0 = [0, 0, 0], k1 = [0, 0, 0]; k0[a] = -1; k1[a] = 1; k0[b] = k1[b] = u; k0[e] = k1[e] = v; const n = V(0, 0, 0); n.setComponent(b, u); n.setComponent(e, v); face([at[key(k0, b)], at[key(k1, b)], at[key(k1, e)], at[key(k0, e)]], n); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([0, 1, 2].map((a) => at[key([x, y, z], a)]), V(x, y, z));
  return { S, A, N: new Float32Array(N), index: new THREE.BufferAttribute(new Uint16Array(I), 1), plain: new THREE.BufferAttribute(new Uint16Array(six), 1) }; // plain: edges left square, so only the six big faces
})();
export function block(w, h, d, c = 0.02) {
  c = Math.min(c, w * 0.45, h * 0.45, d * 0.45); const { S, A, N, index, plain } = cutBox, H = [w / 2, h / 2, d / 2], P = new Float32Array(72), T = new Float32Array(48);
  for (let i = 0; i < 24; i++) { const a = A[i], j = i * 3; for (let k = 0; k < 3; k++) P[j + k] = S[j + k] * (H[k] - (a === k ? 0 : c)); T[i * 2] = P[j + (a === 0 ? 2 : 0)]; T[i * 2 + 1] = P[j + (a === 1 ? 2 : 1)]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(c ? index : plain); g.solid = true; return g;
}
// UVs in metres, so tiled textures keep their real size.
export function metres(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); if (y >= x && y >= z) uv.setXY(i, p.getX(i), p.getZ(i)); else if (x > z) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getY(i)); }
  return g;
}
// A round bar from a to b. The ring it is made from is only worked out once for each number of sides.
const rings = {};
export const between = (a, b, r, seg = 8, r2 = r) => {
  const p = V(...a), q = V(...b), d = q.clone().sub(p), l = d.length(), unit = rings[seg] ??= new THREE.CylinderGeometry(1, 1, 1, seg, 1), from = unit.attributes, n = from.position.count, g = new THREE.BufferGeometry();
  if (r2 !== r) return new THREE.CylinderGeometry(r2, r, l, seg, 1).applyMatrix4(M.compose(p.add(q).multiplyScalar(0.5), Q.setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)));
  const e = M.compose(p.add(q).multiplyScalar(0.5), Q.setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)).elements, P = new Float32Array(n * 3), N = new Float32Array(n * 3), u = from.position.array, v = from.normal.array;
  for (let i = 0; i < n * 3; i += 3) { const x = u[i] * r, y = u[i + 1] * l, z = u[i + 2] * r, X = v[i], Y = v[i + 1], Z = v[i + 2]; for (let k = 0; k < 3; k++) { P[i + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; N[i + k] = e[k] * X + e[4 + k] * Y + e[8 + k] * Z; } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', from.uv); g.setIndex(unit.index); g.solid = true; return g;
};
// Free surface from a grid of points: f(u, v) -> [x, y, z], u and v from 0 to 1.
export function sheet(nu, nv, f, uv = (u, v) => [u, v]) {
  const P = [], T = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); T.push(...uv(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// A rope laid from strands that really wind round each other along a path.
export function rope(path, r, { strands = 3, twist = 14, seg = 4, closed = false } = {}) {
  const c = new THREE.CatmullRomCurve3(path.map((p) => V(...p)), closed), len = c.getLength(), n = Math.ceil(len / (r * 2.4)), f = c.computeFrenetFrames(n, closed), out = [];
  for (let s = 0; s < strands; s++) {
    const pts = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * len * twist + (s / strands) * 6.283, k = i % (n + 1); return c.getPointAt(i / n).addScaledVector(f.normals[k], Math.cos(a) * r * 0.55).addScaledVector(f.binormals[k], Math.sin(a) * r * 0.55); });
    out.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false), n, r * 0.52, seg, false));
  }
  return out;
}

const reversed = (g) => {
  const n = g.attributes.normal.array.map((v) => -v), I = g.index ? g.index.array.slice() : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), r = new THREE.BufferGeometry(); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
  r.setAttribute('position', g.attributes.position); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); r.setAttribute('uv', g.attributes.uv); r.setIndex(new THREE.BufferAttribute(I, 1)); return r;
};

export class Builder {
  // Edges cut back by less than fine metres are left square, for things that are never seen close up.
  constructor(mats, fine = 0) { this.mats = mats; this.fine = fine; this.parts = {}; this.stack = [new THREE.Matrix4()]; }
  // Everything added inside fn is moved and turned by this.
  at(x, y, z, turn, fn) { const m = this.stack[this.stack.length - 1].clone().multiply(M.makeRotationY(turn).setPosition(x, y, z)); this.stack.push(m); fn(this); this.stack.pop(); return this; }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    if (Array.isArray(geo)) { for (const g of geo) this.add(mat, g, x, y, z, rx, ry, rz, s); return this; }
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s)).premultiply(this.stack[this.stack.length - 1]); (this.parts[mat] ??= []).push([geo, m]); return this;
  }
  box(mat, w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) { return this.add(mat, block(w, h, d, c < this.fine ? 0 : c), x, y, z, rx, ry, rz); }
  bar(mat, a, b, r, seg) { return this.add(mat, between(a, b, r, seg)); }
  // receive: true, or the names of the materials that shadows can fall on. split(box) names the block a part
  // belongs to. Each block becomes its own mesh, so blocks out of view are not drawn. order: when to draw it.
  // paint: join the materials that share a painted one.
  build(root, { cast = false, receive = true, split = null, order = 0, paint = false } = {}) {
    const made = {}, lists = {}, box = new THREE.Box3();
    for (const [name, list] of Object.entries(this.parts)) for (const p of list) { const coat = paint && this.mats[name].userData.paint; let key = coat ? coat[0] : name; p[2] = coat ? coat[1] : 0; if (split) { p[0].computeBoundingBox(); key += '|' + split(box.copy(p[0].boundingBox).applyMatrix4(p[1])); } (lists[key] ??= []).push(p); }
    for (const [key, list] of Object.entries(lists)) {
      const name = key.split('|')[0], mat = this.mats[name]; if (!mat) throw new Error('No material called ' + name);
      // Nobody sees the inside of a closed shape, so these materials are only drawn from the front. A thin sheet gets a second one, facing the other way.
      if (mat.userData.front) for (const [g, m, coat] of list.slice()) if (!g.solid) list.push([reversed(g), m, coat]);
      let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), T = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), C = Object.values(this.mats).some((q) => paint && q.userData?.paint?.[0] === name) ? new Uint8Array(nv * 4) : null; let a = 0, b = 0;
      for (const [g, m, coat] of list) {
        const p = g.attributes.position.array, n = g.attributes.normal.array, count = p.length / 3, e = m.elements, q = NM.getNormalMatrix(m).elements; T.set(g.attributes.uv.array, a * 2);
        for (let i = 0; i < count; i++) {
          const j = i * 3, k = (a + i) * 3, x = p[j], y = p[j + 1], z = p[j + 2], u = n[j], v = n[j + 1], w = n[j + 2]; P[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          const X = q[0] * u + q[3] * v + q[6] * w, Y = q[1] * u + q[4] * v + q[7] * w, Z = q[2] * u + q[5] * v + q[8] * w, l = 127 / (Math.hypot(X, Y, Z) || 1), o = (a + i) * 4; N[o] = Math.round(X * l); N[o + 1] = Math.round(Y * l); N[o + 2] = Math.round(Z * l);
        }
        if (C) for (let i = 0; i < count; i++) C[(a + i) * 4] = coat; const c = g.index ? g.index.count : count, ix = g.index?.array; for (let i = 0; i < c; i++) I[b + i] = a + (ix ? ix[i] : i); a += count; b += c;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); if (C) g.setAttribute('paint', new THREE.BufferAttribute(C, 4));
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = cast && !mat.transparent; mesh.receiveShadow = receive === true || (receive && receive.includes(name)); mesh.renderOrder = order; root.add(mesh); (made[name] ??= mesh);
    }
    return made;
  }
}
