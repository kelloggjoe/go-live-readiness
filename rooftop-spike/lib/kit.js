// Shared drawing parts: materials, primitive shapes, and the merger that turns many shapes into one draw call.
import * as T from '../vendor/three.module.min.js';
export { T };
// Every team's colours, in the engine's order. ui is the one used for the scoreboard, goals and markers, glow the one for light effects.
export const LOOK = [
  { ui: 0xf52232, deep: 0xb3101f, shorts: 0x14171f, court: '#9c1a2b' },
  { ui: 0x175cff, deep: 0x0d3fc0, shorts: 0x101d45, court: '#1744b8', bird: true },
  { ui: 0x2fb648, deep: 0x1c7a30, shorts: 0x292d35, court: '#1f7a35', glow: 0x39d353 },
  { ui: 0xf2f5fa, deep: 0x9fabc0, shorts: 0x292d35, court: '#8d98ad', ink: '#14171f', dark: true },
  { ui: 0x00b8dd, deep: 0x007fa3, shorts: 0x101d45, court: '#087b98', glow: 0x00d8ff },
  { ui: 0x26407c, deep: 0x16264f, shorts: 0xe9eef7, court: '#1b2f63', glow: 0x5f93ff, bird: true },
  { ui: 0x171a24, deep: 0x00b8dd, shorts: 0x090b10, court: '#0b5f7c', glow: 0x00d8ff, bird: true },
];
// The two teams on the pitch. View.cast() changes these before a match.
export const COLORS = [LOOK[0].ui, LOOK[1].ui];
// Light falls off in three soft-edged bands rather than hard steps.
const ramp = (() => { const n = 64, a = new Uint8Array(n * 4), st = (u, e) => { u = Math.max(0, Math.min(1, (u - e) / .05 + .5)); return u * u * (3 - 2 * u); }; for (let i = 0; i < n; i++) { const u = i / (n - 1), v = 104 + 74 * st(u, .4) + 77 * st(u, .7); a.set([v, v, v, 255], i * 4); } const t = new T.DataTexture(a, n, 1); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
const cache = {};
export const mat = c => cache[c] ||= new T.MeshToonMaterial({ color: c, gradientMap: ramp });
// Surface types the character shader knows: 1 is fur or feathers, 2 is anything shiny.
const typed = tp => c => cache[c + '/' + tp] ||= Object.assign(new T.MeshToonMaterial({ color: c, gradientMap: ramp }), { tp });
export const fur = typed(1), shiny = typed(2), shirt = typed(3); // a shirt gets hoops painted round the chest
export const toon = o => new T.MeshToonMaterial({ gradientMap: ramp, ...o });
export const glow = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
const ball = [new T.SphereGeometry(1, 8, 6), new T.SphereGeometry(1, 12, 8), new T.SphereGeometry(1, 20, 14)];
export const geo = { s: ball[2], b: new T.BoxGeometry(1, 1, 1), c: new T.CylinderGeometry(1, 1, 1, 14), q: new T.CylinderGeometry(.86, 1, 1, 12), k: new T.ConeGeometry(1, 1, 8), t: new T.TorusGeometry(1, .28, 6, 18) };
// A box with rounded edges, and a pill, both at their real size so the curves stay round.
export const rbox = (w, h, d, r) => { const n0 = Math.max(w, h, d) > 1 ? 7 : 3, m = (n0 - 1) / 2, g = new T.BoxGeometry(2, 2, 2, n0, n0, n0), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { let l = 0; for (let k = 0; k < 3; k++) { const j = Math.round((p.getComponent(i, k) + 1) * n0 / 2), a = j <= m ? -H[k] + r * j / m : H[k] - r * (n0 - j) / m; q[k] = Math.max(r - H[k], Math.min(H[k] - r, a)); v[k] = a - q[k]; l += v[k] * v[k]; } l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) { p.setComponent(i, k, q[k] + v[k] / l * r); n.setComponent(i, k, v[k] / l); } } return g; };
export const pill = (r, len, seg = 8) => new T.CapsuleGeometry(r, len, 2, seg);
export function add(g, kind, m, x, y, z, sx, sy = sx, sz = sx, rot) {
  sx ??= 1; sy ??= sx; sz ??= sx; const big = Math.max(sx, sy, sz), o = new T.Mesh(kind.isBufferGeometry ? kind : kind === 's' ? ball[big < .12 ? 0 : big < .3 ? 1 : 2] : geo[kind], m.isMaterial ? m : mat(m));
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); if (rot) o.rotation.set(...rot); o.castShadow = true; o.userData.kind = kind.isBufferGeometry ? 'g' : kind; g.add(o); return o;
}
export const pivot = (g, x, y, z, bone) => { const p = bone ? new T.Bone() : new T.Group(); p.position.set(x, y, z); g.add(p); return p; };

// Characters: toon shading with a cool rim light, plus an ink outline drawn as a slightly larger back-facing shell.
export const skin = toon({ vertexColors: true });
skin.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float tp; varying float vTp; varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = tp; vAt = position;');
  sh.fragmentShader = ('varying float vTp; varying vec3 vAt;\nfloat hsh(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat nse(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hsh(i), hsh(i + vec3(1, 0, 0)), f.x), mix(hsh(i + vec3(0, 1, 0)), hsh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hsh(i + vec3(0, 0, 1)), hsh(i + vec3(1, 0, 1)), f.x), mix(hsh(i + vec3(0, 1, 1)), hsh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n' + sh.fragmentShader)
    // streaks in fur and feathers, a faint weave in cloth, and everything a little darker low down
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (vTp > .5 && vTp < 1.5) diffuseColor.rgb *= .84 + .32 * smoothstep(.25, .75, nse(vAt * vec3(26., 9., 26.))); else if (vTp < .5 || vTp > 2.5) diffuseColor.rgb *= .97 + .05 * nse(vAt * 14.);\nif (vTp > 2.5) { float e = fwidth(vAt.y), y = vAt.y; float h = smoothstep(.028 + e, .028 - e, abs(y - 1.)) + smoothstep(.013 + e, .013 - e, abs(y - .93)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), clamp(h, 0., 1.)); }\ndiffuseColor.rgb *= mix(.78, 1., smoothstep(.0, .75, vAt.y));')
    .replace('#include <opaque_fragment>', `vec3 vw = normalize(vViewPosition); float rim = pow(1. - clamp(dot(vw, normal), 0., 1.), 3.);
#if NUM_DIR_LIGHTS > 0
      vec3 sd = directionalLights[0].direction; float nl = dot(normal, sd); outgoingLight *= mix(vec3(.9, .91, 1.08), vec3(1.02), smoothstep(-.1, .45, nl));
      if (vTp > 1.5 && vTp < 2.5) outgoingLight += vec3(1.) * smoothstep(.93, .965, dot(normal, normalize(sd + vw))) * .7;
      else outgoingLight += directionalLights[0].color * smoothstep(.3, .62, rim) * smoothstep(-.2, .5, nl) * .1;
#endif
      outgoingLight += vec3(.42, .62, .8) * smoothstep(.35, .6, rim) * .42;
#include <opaque_fragment>`);
};
export const paint = toon({ vertexColors: true });
// The outline is a deep shade of whatever it goes round, not flat black.
export const ink = new T.MeshBasicMaterial({ color: new T.Color(.13, .11, .16), vertexColors: true, side: T.BackSide });
ink.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec3 grow;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + grow * .028;'); };

// Pulls every shape made with add() out of root and returns them as one geometry. With bones, each shape follows its nearest one.
export function gather(root, bones, pick = () => true) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), list = [];
  root.traverse(o => { if (o.isMesh && o.userData.kind && !o.userData.keep && pick(o)) list.push(o); });
  const P = [], N = [], C = [], W = [], X = [], Y = [], B = [], K = [], v = new T.Vector3(), nm = new T.Matrix3(), mx = new T.Matrix4();
  for (const o of list) {
    mx.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(mx); const q = o.geometry, ps = q.attributes.position, ns = q.attributes.normal, c = o.material.color, lit = o.material.isMeshBasicMaterial ? 1.7 : 1, kind = o.userData.kind, base = P.length / 3;
    let bone = 0; if (bones) for (let a = o.parent; a; a = a.parent) { const i = bones.indexOf(a); if (i >= 0) { bone = i; break; } }
    for (let i = 0; i < ps.count; i++) {
      v.fromBufferAttribute(ps, i).applyMatrix4(mx); P.push(v.x, v.y, v.z); v.fromBufferAttribute(ns, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r * lit, c.g * lit, c.b * lit);
      if ('bckq'.includes(kind)) { v.fromBufferAttribute(ps, i); if (kind === 'b') v.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)); else { const h = Math.hypot(v.x, v.z) || 1; v.set(v.x / h, Math.sign(v.y), v.z / h); } v.applyMatrix3(nm).normalize(); }
      W.push(v.x, v.y, v.z); B.push(bone, 0, 0, 0); K.push(o.material.tp || 0);
    }
    q.boundingBox || q.computeBoundingBox(); const bb = q.boundingBox, dim = [(bb.max.x - bb.min.x) * o.scale.x, (bb.max.y - bb.min.y) * o.scale.y, (bb.max.z - bb.min.z) * o.scale.z].sort((a, b) => a - b), big = dim[1] > .15;
    for (let i = 0; i < q.index.count; i++) { X.push(q.index.getX(i) + base); if (big) Y.push(q.index.getX(i) + base); }
    o.parent.remove(o);
  }
  const G = new T.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C], ['grow', W]]) G.setAttribute(n, new T.Float32BufferAttribute(a, 3)); G.setIndex(X);
  G.setAttribute('tp', new T.Float32BufferAttribute(K, 1));
  if (bones) { G.setAttribute('skinIndex', new T.Uint16BufferAttribute(B, 4)); G.setAttribute('skinWeight', new T.Float32BufferAttribute(B.map((_, i) => i % 4 ? 0 : 1), 4)); }
  G.big = Y; return G;
}
// Only the larger pieces get an outline and a shadow. The small ones are too small to need either.
const shell = G => { const S = new T.BufferGeometry(); for (const n in G.attributes) S.setAttribute(n, G.attributes[n]); S.setIndex(G.big); return S; };
// One jointed mesh plus its outline, however many shapes went in.
export function rig(g) {
  const bones = []; g.traverse(o => { if (o.isBone) bones.push(o); }); const G = gather(g, bones), sk = new T.Skeleton(bones);
  for (const m of [skin, ink]) { const o = new T.SkinnedMesh(m === ink ? shell(G) : G, m); o.frustumCulled = false; o.castShadow = m === ink; g.add(o); o.updateMatrixWorld(true); o.bind(sk); }
}
export function solid(g) { const G = gather(g), a = new T.Mesh(G, skin); a.castShadow = true; g.add(a, new T.Mesh(G, ink)); return g; }
export const softDot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
export const halo = (x, y, z, size, color, o = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: softDot, color, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.setScalar(size); return m; };
