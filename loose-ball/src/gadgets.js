import * as THREE from 'three';
import { PAD, TORCH, POWERS, SPRINKLER } from './sim.js';
import { SHAPES } from './powers.js';
import { STAR } from './balls.js';
import { cutHoles } from './holes.js';
import { surface, canvasTexture } from './materials.js';
import { Builder, block, sheet, rope } from './build.js';
import { kit, personMaterial, skeleton, SHADE } from './people.js';

// Draws the extras a level can have: trampolines, mowers, torches, sprinklers.
const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide, forceSinglePass: true });

function beam() { // a torch beam on the grass, bright near the player and fading out
  const pos = [0, 0, 0], col = [1, 1, 1, 0.75], idx = [], N = 14, R = 5;
  for (let r = 1; r <= R; r++) for (let i = 0; i <= N; i++) {
    const across = i / N * 2 - 1, a = across * TORCH.half, d = (r / R) * TORCH.range;
    pos.push(Math.sin(a) * d, 0, Math.cos(a) * d); col.push(1, 1, 1, 0.5 * (1 - (r / R) ** 2) * (Math.abs(across) > 0.95 ? 0 : 1));
    const n = 1 + (r - 1) * (N + 1) + i; if (i === N) continue;
    if (r === 1) idx.push(0, n, n + 1); else idx.push(n - N - 1, n, n + 1, n - N - 1, n + 1, n - N);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

// A sprinkler's water: every drop's flight is worked out on the graphics card. Three jets turn, and a few big soft
// drops among the small ones are the spray hanging in the air.
function water() {
  const N = 330, seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random(); const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), SPRINKLER.r + 0.6); return g;
}
const WATER = { transparent: true, depthWrite: false, vertexShader: `attribute vec4 seed; uniform float time, on, tall; varying float vA;
  void main() {
    float mist = step(.9, seed.w), life = .62, t = fract(seed.x + time / life) * life, born = time - t, a = born * 3.4 + floor(seed.y * 3.) * 2.0944 + (seed.z - .5) * .12, far = ${(SPRINKLER.r / 0.62).toFixed(2)} * (.3 + .7 * sqrt(seed.w));
    vec3 p = vec3(sin(a) * far * t, .3 + (3.4 - 5.9 * t) * t * (.75 + .5 * seed.z), cos(a) * far * t); vec4 m = modelViewMatrix * vec4(p, 1.);
    vA = on * (1. - smoothstep(.75, 1., t / life)) * mix(.75, .07, mist); gl_Position = projectionMatrix * m; gl_PointSize = min(mix(.03, .9, mist) * (.7 + t) * projectionMatrix[1][1] * tall / -m.z, mix(tall * .005, 90., mist));
  }`, fragmentShader: 'uniform vec3 color; varying float vA; void main() { float d = length(gl_PointCoord - .5); if (d > .5 || vA < .004) discard; gl_FragColor = vec4(color, vA * smoothstep(.5, .1, d)); }' };

const starGeo = () => { const R = 0.4, D = 0.03; return new THREE.ExtrudeGeometry(new THREE.Shape(STAR.map(([x, y]) => new THREE.Vector2(x * R, y * R))), { depth: D, bevelSize: 0.035, bevelThickness: 0.018, bevelSegments: 4 }).translate(0, 0, -D / 2); };

// All the torches are drawn at once. lay() puts number i at x, y, z. s and c: the way it faces, times its size. up: how tall.
const CALM = new THREE.Color('#ffe9a0'), ALARM = new THREE.Color('#ff3b2b');
function lay(mesh, i, x, y, z, s, c, up) { const a = mesh.instanceMatrix.array; i *= 16; a[i] = c; a[i + 2] = -s; a[i + 5] = up; a[i + 8] = s; a[i + 10] = c; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1; }

export function createGadgets(scene) {
  const root = new THREE.Group(); scene.add(root);
  const beamGeo = beam();
  const M = {
    mat: new THREE.MeshStandardMaterial({ color: '#15171d', roughness: 0.7 }), rim: new THREE.MeshStandardMaterial({ color: '#1450d8', roughness: 0.42, emissive: '#1450d8', emissiveIntensity: 0.12 }), white: new THREE.MeshStandardMaterial({ color: '#eef1f5', roughness: 0.8 }), arrow: lit('#ffffff'),
    paint: surface('mower', { color: '#d98a08', roughness: 0.28 }), dark: new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.6 }), steel: new THREE.MeshStandardMaterial({ color: '#c5ccd6', roughness: 0.32, metalness: 0.75 }),
    lane: cutHoles(new THREE.MeshBasicMaterial({ color: '#d8ff9a', transparent: true, opacity: 0.2, depthWrite: false })), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1c0').multiplyScalar(2.4) }),
    beam: cutHoles(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true })),
  };
  const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = !mat.transparent; parent.add(o); return o; };
  const starShape = starGeo(), starMat = new THREE.MeshStandardMaterial({ color: '#ffc400', roughness: 0.3, emissive: '#ffae00', emissiveIntensity: 0.55 }); let stars = [];
  // Arcade power-ups: a solid shape turning over a pool of its own colour.
  const pool = new THREE.CircleGeometry(0.62, 40).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(0.66, 0.74, 48).rotateX(-Math.PI / 2);
  const powers = Object.fromEntries(Object.entries(POWERS).map(([k, { color }]) => [k, { geo: new THREE.ExtrudeGeometry(new THREE.Shape(SHAPES[k].map(([x, y]) => new THREE.Vector2(x * 0.36, y * 0.36))), { depth: 0.07, bevelSize: 0.028, bevelThickness: 0.024, bevelSegments: 3 }).translate(0, 0, -0.035), mat: new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.5 }), floor: cutHoles(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false })) }])); let drops = [];
  const drop = (p) => { const g = new THREE.Group(), w = powers[p.kind]; g.position.set(p.x, 0, p.z); root.add(g); return { p, g, o: add(g, w.geo, w.mat, 0, 0.7, 0), f: [add(g, pool, w.floor, 0, 0.028, 0), add(g, hoop, w.floor, 0, 0.03, 0)] }; };
  // Sprinklers are made once and kept, since only a few matches have them.
  const soaked = cutHoles(new THREE.MeshStandardMaterial({ color: '#0b2a14', roughness: 0.035, metalness: 0.25, transparent: true, depthWrite: false, envMapIntensity: 1.5, alphaMap: canvasTexture(256, 256, (c, w) => { // a soft-edged pool with grass showing through
    const f = c.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w * 0.5); f.addColorStop(0, '#fff'); f.addColorStop(0.8, '#d0d0d0'); f.addColorStop(1, '#000'); c.fillStyle = f; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 620; i++) { const a = Math.random() * 6.3, r = w * (0.12 + 0.36 * Math.sqrt(Math.random())), q = 1.5 + Math.random() * 3.6; c.globalAlpha = 0.16; c.fillStyle = r > w * 0.36 || i % 3 ? '#000' : '#fff'; c.beginPath(); c.ellipse(w / 2 + Math.sin(a) * r, w / 2 + Math.cos(a) * r, q * 1.7, q, a, 0, 6.3); c.fill(); }
  }) })), discGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2); let drip = null, taps = [];
  const tapHead = new THREE.CylinderGeometry(0.045, 0.055, 0.3, 14).translate(0, 0.15, 0), tapNose = new THREE.BoxGeometry(0.05, 0.05, 0.2), tapRing = new THREE.TorusGeometry(0.085, 0.022, 8, 24).rotateX(Math.PI / 2);
  const pool3 = []; function tap(i) {
    if (pool3[i]) return pool3[i]; drip ??= water(); const g = new THREE.Group(), wetMat = soaked.clone(); wetMat.onBeforeCompile = soaked.onBeforeCompile; wetMat.customProgramCacheKey = soaked.customProgramCacheKey;
    const jet = new THREE.ShaderMaterial({ ...WATER, uniforms: { time: { value: 0 }, on: { value: 0 }, tall: { value: 700 }, color: { value: new THREE.Color('#dcecff') } } }), post = new THREE.Group(); g.add(post); add(post, tapHead, M.dark, 0, 0, 0); for (let k = 0; k < 3; k++) { const n = add(post, tapNose, M.steel, Math.sin(k * 2.0944) * 0.07, 0.29, Math.cos(k * 2.0944) * 0.07); n.rotation.y = k * 2.0944; }
    add(g, tapRing, M.dark, 0, 0.012, 0); const wet = add(g, discGeo, wetMat, 0, 0.02, 0), spray = new THREE.Points(drip, jet); wet.receiveShadow = true; wet.renderOrder = -1; g.add(spray); return pool3[i] = { g, post, wet, spray, wetMat, jet, up: 0 };
  }
  let pads = [], mowers = [], torches = [], beams, lamps, made = [];
  const own = (geo) => { made.push(geo); return geo; };
  const bedGeo = new THREE.CylinderGeometry(PAD.r * 0.765, PAD.r * 0.765, 0.008, 64), arrowGeo = new THREE.ConeGeometry(0.2, 0.22, 4), lampGeo = new THREE.SphereGeometry(0.07, 10, 8);

  // A ride-on mower. The wheels turn on axles joined to the frame, all six tyres sit on
  // the ground, and the cutting reels carry real helical blades.
  const wheelParts = (b, R, w) => { // built round x, so it spins on its own axle
    const prof = [[R * 0.6, -w / 2], [R * 0.86, -w / 2], [R * 0.97, -w * 0.42], [R, -w * 0.3], [R, w * 0.3], [R * 0.97, w * 0.42], [R * 0.86, w / 2], [R * 0.6, w / 2]]; b.add('tyre', new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), 40), 0, 0, 0, 0, 0, Math.PI / 2);
    const lugs = Math.round(R * 60); for (let i = 0; i < lugs; i++) for (const s of [-1, 1]) { const a = ((i + (s > 0 ? 0.5 : 0)) / lugs) * 6.2832; b.add('tyre', block(w * 0.44, 0.018, R * 0.085, 0.004), s * w * 0.21, Math.cos(a) * (R - 0.004), Math.sin(a) * (R - 0.004), a, s * 0.45, 0); }
    b.add('hub', new THREE.LatheGeometry([[0.001, 0.03], [R * 0.2, 0.03], [R * 0.24, 0.005], [R * 0.5, -0.012], [R * 0.58, 0.03], [R * 0.64, 0.045]].map((p) => new THREE.Vector2(p[0], p[1] * (w / 0.24))), 32), 0, 0, 0, 0, 0, -Math.PI / 2); b.add('hub', new THREE.LatheGeometry([[0.001, 0.03], [R * 0.2, 0.03], [R * 0.24, 0.005], [R * 0.5, -0.012], [R * 0.58, 0.03], [R * 0.64, 0.045]].map((p) => new THREE.Vector2(p[0], p[1] * (w / 0.24))), 32), 0, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; for (const s of [-1, 1]) b.add('steel', new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6), s * w * 0.09, Math.cos(a) * R * 0.33, Math.sin(a) * R * 0.33, 0, 0, Math.PI / 2); }
  };
  M.rim.side = M.steel.side = THREE.DoubleSide; const mowerMats = { paint: M.paint, dark: M.dark, steel: M.steel, tyre: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.88 }), hub: new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.4 }), seat: new THREE.MeshStandardMaterial({ color: '#23262c', roughness: 0.75 }), lamp: M.lamp, box: new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.55 }) };
  // Modelling a mower or a trampoline takes a while, so each part is made once and every copy shares it.
  const parts = new Map(), once = (name, make) => { if (!parts.has(name)) parts.set(name, make()); return parts.get(name).clone(); };
  const built = (name, fn) => once(name, () => { const g = new THREE.Group(), b = new Builder(mowerMats); fn(b); b.build(g, { cast: true }); return g; });
  function mower() {
    const g = built('body', (b) => {
      for (const s of [-1, 1]) b.box('dark', 0.07, 0.1, 2.0, s * 0.24, 0.42, -0.1, 0.01); b.bar('steel', [-0.6, 0.36, -0.62], [0.6, 0.36, -0.62], 0.035, 10); b.bar('steel', [-0.5, 0.23, 0.42], [0.5, 0.23, 0.42], 0.028, 10); b.box('dark', 0.12, 0.2, 0.12, 0, 0.32, 0.42, 0.015);
      const hood = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.36, 0], [0.36, 0], [0.36, 0.3], [0.27, 0.44], [-0.27, 0.44], [-0.36, 0.3]].map((p) => new THREE.Vector2(...p))), { depth: 0.98, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 4 }); b.add('paint', hood, 0, 0.5, -0.04); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) b.box('dark', 0.012, 0.018, 0.26, s * 0.387, 0.58 + i * 0.03, 0.62, 0.003); b.box('dark', 0.5, 0.2, 0.03, 0, 0.67, 0.985, 0.01); for (let i = 0; i < 6; i++) b.box('steel', 0.46, 0.008, 0.012, 0, 0.6 + i * 0.028, 1.004, 0.002);
      for (const s of [-1, 1]) { b.add('steel', new THREE.CylinderGeometry(0.075, 0.06, 0.05, 20), s * 0.24, 0.87, 0.93, Math.PI / 2); b.add('lamp', new THREE.CircleGeometry(0.062, 20), s * 0.24, 0.87, 0.957); b.add('paint', new THREE.CylinderGeometry(0.47, 0.47, 0.3, 24, 1, true, -0.9, 1.9).rotateZ(Math.PI / 2), s * 0.58, 0.36, -0.62, -0.35); }
      b.box('paint', 0.86, 0.06, 1.0, 0, 0.52, -0.5, 0.015); b.box('dark', 0.8, 0.014, 0.42, 0, 0.556, -0.24, 0.004); b.box('seat', 0.46, 0.1, 0.42, 0, 0.78, -0.62, 0.035); b.box('seat', 0.44, 0.46, 0.09, 0, 1.04, -0.86, 0.035, -0.16); b.box('dark', 0.3, 0.2, 0.3, 0, 0.64, -0.62, 0.02);
      b.bar('dark', [0, 0.6, 0.12], [0, 1.08, -0.14], 0.022, 10); b.add('seat', new THREE.TorusGeometry(0.18, 0.016, 10, 30), 0, 1.09, -0.15, -1.05); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.bar('dark', [0, 1.085, -0.145], [Math.cos(a) * 0.17, 1.09 + Math.sin(a) * 0.17 * 0.5, -0.15 - Math.sin(a) * 0.17 * 0.86], 0.009, 6); }
      for (const s of [-1, 1]) { b.bar('dark', [s * 0.38, 0.55, -1.0], [s * 0.38, 1.98, -1.02], 0.028, 10); b.bar('dark', [s * 0.38, 1.98, -1.02], [s * 0.3, 2.04, -1.02], 0.028, 10); } b.bar('dark', [-0.3, 2.04, -1.02], [0.3, 2.04, -1.02], 0.028, 10); b.add('lamp', new THREE.SphereGeometry(0.05, 14, 10), 0, 2.09, -1.02);
      for (const x of [-0.62, 0, 0.62]) { b.at(x, 0, 1.3, 0, () => { for (const s of [-1, 1]) { b.box('dark', 0.03, 0.26, 0.34, s * 0.3, 0.17, 0, 0.008); } b.box('paint', 0.62, 0.035, 0.36, 0, 0.31, -0.02, 0.012); b.add('steel', new THREE.CylinderGeometry(0.05, 0.05, 0.58, 16), 0, 0.05, 0.16, 0, 0, Math.PI / 2); b.add('steel', new THREE.CylinderGeometry(0.05, 0.05, 0.58, 16), 0, 0.05, -0.16, 0, 0, Math.PI / 2); b.box('box', 0.58, 0.24, 0.26, 0, 0.3, 0.36, 0.03, 0.12); }); b.bar('dark', [x, 0.32, 1.28], [x * 0.4, 0.44, 0.8], 0.022, 8); }
    });
    const spin = []; for (const [x, z, R, w] of [[0.6, -0.62, 0.36, 0.26], [-0.6, -0.62, 0.36, 0.26], [0.5, 0.42, 0.23, 0.18], [-0.5, 0.42, 0.23, 0.18]]) { const o = built('wheel' + R, (b) => wheelParts(b, R, w)); o.position.set(x, R - 0.004, z); g.add(o); spin.push([o, R]); }
    for (const x of [-0.62, 0, 0.62]) { const o = built('reel', (b) => { b.bar('steel', [-0.29, 0, 0], [0.29, 0, 0], 0.016, 8); for (let k = 0; k < 7; k++) b.add('steel', sheet(16, 1, (u, v) => { const a = (k / 7) * 6.2832 + u * 1.5, r = 0.045 + v * 0.055; return [(u - 0.5) * 0.56, Math.cos(a) * r, Math.sin(a) * r]; })); }); o.position.set(x, 0.135, 1.3); g.add(o); spin.push([o, 0.03]); }
    // The driver is one of the same people as everybody else, sitting on the seat.
    const K = kit('soccer'), S = skeleton(K, 0), B = S.bones, mat = personMaterial(K, { face: 0, hair: '#7a7068', colors: { skin: '#c98f6c', jersey: '#2f6b3a', shorts: '#4a4233', socks: '#4a4233', boots: '#2a1c12', hair: '#7a7068', eyes: '#fff', sole: '#333' }, trim: { jersey: '#dfe4d6' } }), who = new THREE.SkinnedMesh(K.geometry(0, ['head', 'arms', 'legs', 'hands', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles', 'hair_crop'], 1), mat), seat = new THREE.Group(); who.castShadow = who.receiveShadow = true; who.customDepthMaterial = SHADE; who.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.4);
    seat.add(who); S.attach(who); B.hips.position.y = 0.92; for (const s of 'LR') { const q = s === 'L' ? 1 : -1; B['hip' + s].rotation.set(-1.3, 0, q * 0.2); B['kn' + s].rotation.x = 1.12; B['an' + s].rotation.x = 0.15; B['sh' + s].rotation.set(-0.72, 0, q * 0.06); B['el' + s].rotation.set(-0.72, -q * 0.5, 0); } B.spine.rotation.x = 0.08; B.head.rotation.x = 0.05; S.solve(); seat.position.set(0, 0, -0.62); g.add(seat);
    g.userData = { spin, bin: [mat, S.skeleton] }; return g;
  }

  // Trampoline: a steel ring on legs, a woven bed hung from it by springs, a padded
  // cover split where the panels meet, and cord laced round to hold the cover down.
  const trampoline = () => once('trampoline', () => {
    const R = PAD.r, bed = R * 0.76, n = 48, g = new THREE.Group(), b = new Builder({ ring: M.steel, spring: M.steel, pad: M.rim, seam: M.white, cord: M.white }), y = 0.13;
    b.add('ring', new THREE.TorusGeometry(R * 0.97, 0.024, 10, 72), 0, y, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, x = Math.sin(a) * R * 0.97, z = Math.cos(a) * R * 0.97; b.bar('ring', [x, 0, z], [x, y, z], 0.02, 8); b.box('ring', 0.09, 0.012, 0.09, x, 0.008, z, 0.003); }
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, s = Math.sin(a), c = Math.cos(a); b.add('spring', rope([[s * bed, y - 0.004, c * bed], [s * (bed + 0.09), y - 0.004, c * (bed + 0.09)], [s * R * 0.95, y - 0.002, c * R * 0.95]], 0.009, { strands: 1, twist: 190, seg: 4 })); }
    for (let k = 0; k < 8; k++) { const a0 = (k / 8) * 6.2832 + 0.012, a1 = ((k + 1) / 8) * 6.2832 - 0.012; for (const f of [0, 1]) b.add('pad', sheet(16, 8, (u, v) => { const q = f ? 1 - u : u, a = a0 + (a1 - a0) * q, t = v, r = R * 0.83 + t * R * 0.21, puff = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.5) * Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.12); return [Math.sin(a) * r, y + (f ? -0.012 : 0.028 + 0.034 * puff), Math.cos(a) * r]; })); }
    const cord = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * 6.2832; return [Math.sin(a) * R * 1.045, i % 2 ? y + 0.03 : y - 0.045, Math.cos(a) * R * 1.045]; }); b.add('cord', rope(cord, 0.0055, { strands: 2, twist: 120, seg: 4 }));
    b.build(g, { cast: true }); return g;
  });
  const weave = canvasTexture(64, 64, (c) => { c.fillStyle = '#17191e'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#24272e' : '#1b1d23'; c.fillRect(i * 8 + 0.5, j * 8 + 0.5, 7, 7); c.fillStyle = '#ffffff10'; if ((i + j) % 2) c.fillRect(i * 8 + 1, j * 8 + 1, 6, 1); else c.fillRect(i * 8 + 1, j * 8 + 1, 1, 6); } }); weave.repeat.set(22, 22); M.mat.map = weave; M.mat.color.set('#fff');

  return {
    set(sim) {
      for (const m of mowers) for (const x of m.userData.bin) x.dispose(); root.clear(); for (const g of made) g.dispose(); made = [];
      stars = sim.stars.map((s) => ({ s, t: 0, o: add(root, starShape, starMat, s.x, 0.7, s.z) }));
      drops = []; if (sim.warmPowers) for (const kind of Object.keys(POWERS)) drop({ kind, x: 0, z: 0 });
      taps = sim.sprinklers.map((s, i) => { const t = tap(i); t.g.position.set(s.x, 0, s.z); t.wet.rotation.y = i * 1.9; t.up = 0; t.s = s; root.add(t.g); return t; });
      pads = sim.pads.map((p) => {
        const g = new THREE.Group(); g.position.set(p.x, 0, p.z); root.add(g);
        const bed = add(g, bedGeo, M.mat, 0, 0.126, 0); bed.receiveShadow = true; const rim = trampoline(); g.add(rim);
        const arrow = new THREE.Group(); g.add(arrow); for (const y of [0, 0.32]) { const c = add(arrow, arrowGeo, M.arrow, 0, y, 0); c.castShadow = false; }
        return { p, bed, rim, arrow };
      });
      mowers = sim.mowers.map((m) => {
        const g = mower(); root.add(g); g.scale.setScalar(m.size); if (m.hunt) return g;
        const lane = add(root, own(new THREE.PlaneGeometry(2.1, m.len + 2.4).rotateX(-Math.PI / 2)), M.lane, (m.x0 + m.x1) / 2, 0.012, (m.z0 + m.z1) / 2); lane.rotation.y = Math.atan2(m.x1 - m.x0, m.z1 - m.z0);
        return g;
      });
      torches = sim.dark ? sim.defenders.filter((d) => d.role !== 'keeper' && d.role !== 'ref') : [];
      if (torches.length) { [beams, lamps] = [[beamGeo, M.beam], [lampGeo, M.lamp]].map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, torches.length); o.frustumCulled = false; root.add(o); made.push(o); return o; }); for (let i = 0; i < torches.length; i++) beams.setColorAt(i, CALM); }
    },
    update(sim, dt, time, tall = 700) {
      stars.forEach((q, i) => { // a collected one goes at once, as its picture takes over and flies to the top of the screen
        if (q.s.got) q.t += dt; const k = Math.min(1, q.t / 0.1), size = 1 - k;
        q.o.visible = k < 1; q.o.scale.setScalar(Math.max(0.001, size)); q.o.rotation.y = time * 1.7 + i * 2 + k * 9; q.o.position.y = 0.72 + Math.sin(time * 2.4 + i) * 0.06;
      });
      while (drops.length < sim.drops.length) drops.push(drop(sim.drops[drops.length]));
      drops.forEach(({ p, g, o, f }, i) => {
        const left = 8 - p.t, k = p.got ? 0 : Math.min(1, p.t / 0.35), pop = k * (1 + 0.5 * Math.sin(k * Math.PI)); g.visible = !p.got && left > 0 && (left > 2 || Math.sin(p.t * 16) > -0.35); if (!g.visible) return;
        o.scale.setScalar(Math.max(0.001, pop)); o.rotation.y = Math.sin(time * 2.4 + i) * 0.85; o.position.y = 0.72 + Math.sin(time * 2.8 + i) * 0.07; f[0].scale.setScalar(Math.max(0.001, k)); const w = (time * 0.8 + i * 0.3) % 1; f[1].scale.setScalar(Math.max(0.001, k * (0.7 + w * 0.7)));
      });
      for (const { p, bed, rim, arrow } of pads) {
        p.hit += dt; const k = Math.exp(-p.hit * 5) * Math.cos(p.hit * 26); bed.position.y = 0.126 + k * 0.1; rim.position.y = Math.abs(k) * 0.012;
        arrow.position.y = 0.75 + ((time * 0.9) % 1) * 0.5; arrow.rotation.y = time * 1.5;
      }
      sim.mowers.forEach((m, i) => { mowers[i].position.set(m.x, 0, m.z); mowers[i].rotation.y = m.heading; for (const [w, R] of mowers[i].userData.spin) w.rotation.x += (m.speed / R / m.size) * dt * (R < 0.05 ? 0.3 : 1); });
      for (const t of taps) {
        t.up += ((t.s.on ? 1 : 0) - t.up) * (1 - Math.exp(-9 * dt)); const w = t.s.wet; t.post.position.y = -0.33 * (1 - t.up); t.post.rotation.y = time * 3.4; t.post.visible = t.up > 0.02;
        t.wet.visible = w > 0.01; t.wet.scale.setScalar(SPRINKLER.r * (0.3 + 0.7 * Math.min(1, w * 2))); t.wetMat.opacity = Math.min(1, w * 1.8) * 0.95;
        t.spray.visible = t.up > 0.03; t.jet.uniforms.time.value = time; t.jet.uniforms.on.value = t.up; t.jet.uniforms.tall.value = tall;
      }
      torches.forEach((d, i) => {
        const s = Math.sin(d.heading), c = Math.cos(d.heading), up = d.state !== 'fallen' && d.state !== 'getup' && d.state !== 'slide' ? 1 : 0, far = up * (d.boss === 'lamp' ? 1.7 : 1);
        lay(beams, i, d.x + s * 0.3, 0.035, d.z + c * 0.3, s * far, c * far, far); beams.setColorAt(i, d.alert > 0 ? ALARM : CALM); lay(lamps, i, d.x + (s * 0.32 - c * 0.2) * d.size, 1.05 * d.size, d.z + (c * 0.32 + s * 0.2) * d.size, 0, up * d.size, up * d.size);
      });
      if (torches.length) beams.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = beams.instanceColor.needsUpdate = true;
    },
  };
}
