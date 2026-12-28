import * as THREE from 'three';
import { BALL } from './sim.js';
import { EGG } from './egg.js';
import { SHELF } from './balls.js';
import { surface, canvasTexture } from './materials.js';
import { rope, block } from './build.js';
import { length2, length3 } from './gait.js';

// Turns a height function into a normal map. wrap: how much x is stretched at each row, for globes.
// These are done a few rows at a time, with a pause (yield) after each: see ballLook and paintLook.
function* relief(w, h, height, strength) {
  const H = new Float32Array(w * h); for (let j = 0; j < h; j++) { if (j % 16 === 0) yield; for (let i = 0; i < w; i++) H[j * w + i] = height(i / w, j / h); }
  const img = new ImageData(w, h); for (let j = 0; j < h; j++) { if (j % 32 === 0) yield; for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, dx = (H[j * w + ((i + 1) % w)] - H[j * w + ((i + w - 1) % w)]) * strength / Math.max(0.15, Math.sin(((j + 0.5) / h) * Math.PI)), dy = (H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i]) * strength, l = length3(dx, dy, 1); img.data[k] = 127 - (dx / l) * 127; img.data[k + 1] = 127 + (dy / l) * 127; img.data[k + 2] = 127 + (1 / l) * 127; img.data[k + 3] = 255; } }
  yield; const t = canvasTexture(w, h, (c) => c.putImageData(img, 0, 0)); t.colorSpace = THREE.NoColorSpace; return t;
}
const finish = (job) => { let r; while (!(r = job.next()).done); return r.value; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// How each ball on the shelf looks.
// paint(p) returns [r, g, b] for a point on the ball. p has the direction x, y, z, the distance to the
// nearest seam, whether it is a pentagon, the panel number, and the position on the map u, v.
const dim = (c, k) => c.map((n) => n * k), blend = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
const wave = (p) => Math.sin(p.x * 5.1 + p.y * 3.3) * 0.5 + Math.sin(p.z * 6.7 - p.y * 4.1 + 1.3) * 0.35 + Math.sin((p.x - p.z) * 11 + p.y * 7) * 0.15;
const LOOKS = {
  classic: { paint: (p) => (p.pent ? [26, 26, 26] : [236, 236, 236]) },
  leather: { worn: 2, look: { roughness: 0.62 }, paint: (p) => dim([150, 84, 40], 0.82 + 0.3 * hash(p.panel, 3)) },
  home: { paint: (p) => (p.pent ? [240, 240, 236] : [196, 18, 28]) },
  beach: { plain: true, look: { roughness: 0.18 }, paint: (p) => (Math.abs(p.y) > 0.965 ? [245, 245, 245] : [[228, 38, 40], [245, 245, 245], [22, 98, 220], [250, 196, 20], [245, 245, 245], [24, 160, 84]][Math.floor(p.u * 6) % 6]) },
  tiger: { paint: (p) => { const s = Math.sin(p.y * 17 + wave(p) * 3.4) + 0.25 * Math.sin(p.x * 9); return blend([20, 14, 12], p.pent ? [250, 226, 196] : [240, 116, 18], smooth(-0.42, -0.24, s)); } },
  melon: { plain: true, look: { roughness: 0.3 }, paint: (p) => { const s = Math.sin(p.u * Math.PI * 18 + wave(p) * 1.5 + Math.sin(p.y * 22) * 0.35); return blend(blend([18, 70, 30], [28, 92, 38], hash(Math.floor(p.u * 90), Math.floor(p.v * 60))), [128, 186, 84], smooth(-0.1, 0.35, s) * (1 - smooth(0.9, 0.99, Math.abs(p.y)))); } },
  disco: { tiles: true, look: { roughness: 0.12, metalness: 1 }, paint: (p) => dim([226, 234, 246], 0.6 + 0.4 * hash(p.tile, 5)) },
  lava: { glow: (p) => dim([255, 92 + 90 * (1 - smooth(0, 0.02, p.seam)), 14], Math.max(1 - smooth(0.004, 0.05, p.seam), 0.55 * smooth(0.45, 0.8, wave(p)))), look: { roughness: 0.75 }, paint: (p) => dim([44, 34, 32], 0.6 + 0.6 * hash(p.panel, 9)) },
  gold: { look: { roughness: 0.2, metalness: 1 }, paint: (p) => (p.pent ? [214, 140, 40] : [255, 198, 84]) },
};
export const BALLS = SHELF.map((b) => ({ ...b, ...LOOKS[b.id] }));
export const ballFor = (id) => BALLS.find((b) => b.id === id) ?? BALLS[0];

// The 32-panel pattern, worked out from the shape itself: a point on the ball belongs to
// whichever pentagon or hexagon face it pokes through.
const FACES = (() => {
  const g = (1 + Math.sqrt(5)) / 2, h = 1 / g, faces = [];
  const add = (x, y, z, d, pent) => { const l = length3(x, y, z); faces.push([x / l / d, y / l / d, z / l / d, pent]); };
  for (const a of [-1, 1]) for (const b of [-g, g]) { add(0, a, b, 2.327, 1); add(a, b, 0, 2.327, 1); add(b, 0, a, 2.327, 1); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const c of [-1, 1]) add(a, b, c, 2.267, 0);
    add(0, a * h, b * g, 2.267, 0); add(a * h, b * g, 0, 2.267, 0); add(a * g, 0, b * h, 2.267, 0);
  }
  return faces;
})();
// Every face has another straight across from it, so sixteen looks do for all of them: the sign says which of the two it is.
const PAIRS = FACES.flatMap(([x, y, z, pent], a) => { const b = FACES.findIndex((q) => length3(q[0] + x, q[1] + y, q[2] + z) < 1e-6); return a < b ? [[x, y, z, pent, a, b]] : []; });
function* panels(kind, w, hh) {
  const N = w * hh, seam = new Float32Array(N), pents = new Uint8Array(N), panel = new Uint8Array(N), tile = new Uint16Array(N), sin = new Float64Array(w), cos = new Float64Array(w), p = {};
  for (let i = 0; i < w; i++) { sin[i] = Math.sin((i / w) * Math.PI * 2); cos[i] = Math.cos((i / w) * Math.PI * 2); }
  for (let j = 0; j < hh; j++) {
    if (j % 32 === 0) yield; const v = j / hh, st = Math.sin(v * Math.PI), y = Math.cos(v * Math.PI);
    for (let i = 0; i < w; i++) {
      const k = j * w + i; let edge = 1;
      if (kind.tiles) { const r = v * 26, row = Math.floor(r), n = Math.max(4, Math.round(Math.sin(((row + 0.5) / 26) * Math.PI) * 52)), q = (i / w) * n; tile[k] = row * 60 + Math.floor(q); edge = Math.min(Math.min(r % 1, 1 - (r % 1)), Math.min(q % 1, 1 - (q % 1))) * 0.12; }
      else if (!kind.plain) { const x = -cos[i] * st, z = sin[i] * st; let one = -1, two = -1, best = 0; for (let f = 0; f < 16; f++) { const F = PAIRS[f], q = x * F[0] + y * F[1] + z * F[2], d = q < 0 ? -q : q; if (d > one) { two = one; one = d; best = F[q < 0 ? 5 : 4]; } else if (d > two) two = d; } edge = one - two; panel[k] = best; pents[k] = FACES[best][3]; }
      seam[k] = edge;
    }
  }
  // One point is filled in again and again, as half a million separate ones would take a lot of memory.
  const down = Float64Array.from({ length: hh }, (_, j) => Math.sin((j / hh) * Math.PI)), up = Float64Array.from({ length: hh }, (_, j) => Math.cos((j / hh) * Math.PI));
  const point = (k) => { const i = k % w, j = (k - i) / w, st = down[j]; p.x = -cos[i] * st; p.y = up[j]; p.z = sin[i] * st; p.u = i / w; p.v = j / hh; p.seam = seam[k]; p.pent = pents[k]; p.panel = panel[k]; p.tile = tile[k]; return p; };
  const at = (u, v) => Math.min(hh - 1, Math.floor(v * hh)) * w + (Math.floor(u * w) % w), worn = kind.worn ?? 1;
  const sheet = function* (fill) { const img = new ImageData(w, hh); for (let k = 0; k < N; k++) { if (k % (w * 16) === 0) yield; const c = fill(point(k), k); for (let q = 0; q < 3; q++) img.data[k * 4 + q] = c[q]; img.data[k * 4 + 3] = 255; } return canvasTexture(w, hh, (ctx) => ctx.putImageData(img, 0, 0)); };
  // Big and small blotches of dirt are the same all over each square of theirs, so work them out once.
  const blotch = (bits) => { const n = 1024 >> bits, t = new Float64Array(n * (512 >> bits)); for (let q = 0; q < t.length; q++) t[q] = hash(q % n, Math.floor(q / n)); return (i, j) => t[(j >> bits) * n + (i >> bits)]; }, large = blotch(5), little = blotch(3);
  const map = yield* sheet((p, k) => {
    const e = seam[k], i = ((k % w) * 1024) / w, j = (Math.floor(k / w) * 512) / hh, dirt = large(i, j) * 0.5 + little(i, j) * 0.3 + hash(i, j) * 0.2, line = smooth(0.001, 0.008, e);
    const m = kind.tiles || kind.look?.metalness ? 0 : (smooth(0.62, 0.95, dirt) * 0.22 + (1 - smooth(0.004, 0.03, e)) * 0.16) * worn, c = kind.paint(p); return [0, 1, 2].map((q) => (c[q] * line + 40 * (1 - line)) * (1 - m * [0.75, 0.7, 1.1][q]));
  });
  // Panels are padded: they swell in the middle and dip to a stitched seam. Mirror tiles are flat, each at its own angle.
  const normal = yield* relief(w, hh, (u, v) => { const k = at(u, v), e = seam[k]; if (kind.tiles) { const p = point(k); return smooth(0, 0.012, e) * 0.5 + (hash(p.tile, 1) - 0.5) * p.u * 60 + (hash(p.tile, 2) - 0.5) * p.v * 30; } return smooth(0, 0.02, e) * 1.2 + smooth(0, 0.09, e) * 0.5 + 0.03 * hash(Math.floor(u * w), Math.floor(v * hh)); }, kind.tiles ? 1.2 : 1.7 * (w / 1024));
  return { map, normal, glow: kind.glow ? yield* sheet(kind.glow) : null };
}

// Leather, two white hoops and seams. x goes round the ball, y runs tip to tip.
const leather = () => canvasTexture(1024, 512, (c, w, h) => {
  c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { c.fillStyle = i % 2 ? '#2a0f0512' : '#ff9a5a0c'; const r = 6 + Math.random() * 40; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, r * 1.6, r, 0, 0, 7); c.fill(); }
  c.fillStyle = '#f1ece0'; for (const y of [0.235, 0.72]) c.fillRect(0, h * y, w, h * 0.048);
  c.fillStyle = '#2d1408'; for (let i = 0; i < 4; i++) c.fillRect((i * w) / 4 - 2, 0, 4, h);
  c.fillStyle = '#e8d8b8'; for (let i = 0; i < 4; i++) for (let y = 4; y < h; y += 11) for (const s of [-8, 6]) c.fillRect((i * w) / 4 + s, y, 2, 6);
  c.fillStyle = '#f4d9a6'; c.font = '38px Ruckus, Impact, sans-serif'; c.save(); c.translate(w * 0.25, h * 0.5); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LOOSE BALL', 0, 0); c.restore();
});
const pebbles = () => { // staggered dots of raised leather, flat on the seams and the painted hoops
  const w = 1024, h = 512; return finish(relief(w, h, (u, v) => { const q = Math.min((u * 4) % 1, 1 - ((u * 4) % 1)); const seam = smooth(0, 0.012, q), y = v * 86, r = Math.floor(y), x = u * 150 + (r % 2) * 0.5, d = length2((x % 1) - 0.5 + (hash(Math.floor(x), r) - 0.5) * 0.3, (y % 1) - 0.5); const hoop = (v > 0.235 && v < 0.283) || (v > 0.72 && v < 0.768) ? 0.35 : 1; return seam * 1.4 + smooth(0.48, 0.15, d) * 0.55 * hoop; }, 1.3));
};
const eggShape = () => new THREE.LatheGeometry(Array.from({ length: 41 }, (_, i) => {
  const t = (i / 40) * Math.PI - Math.PI / 2; return new THREE.Vector2(Math.max(0.0005, EGG.b * Math.cos(t) ** 1.12), EGG.a * 1.04 * Math.sin(t));
}), 56);

let kept = {}; const once = (k, f) => (kept[k] ??= f());
const jobs = new Map();
function* look(kind, w) {
  const p = yield* panels(kind, w, w / 2); return { material: surface('ball', { map: p.map, normalMap: p.normal, ...(p.glow ? { emissiveMap: p.glow } : { emissiveMap: p.map }), roughness: 0.36, ...kind.look }), geometry: once('sphere', () => new THREE.SphereGeometry(BALL.r, 64, 40)) };
}
// What a ball is made of, painted here and now if it is not ready. w: 512 will do on the pitch, where it is never more than about 150 pixels across.
export function ballLook(game, id, w = 512) {
  if (game === 'football') return once('fb', () => ({ material: surface('football', { map: leather(), normalMap: pebbles(), roughness: 0.52 }), geometry: eggShape() }));
  const kind = ballFor(id), key = kind.id + w; return once(key, () => { const job = jobs.get(key) ?? look(kind, w); jobs.delete(key); return finish(job); });
}
// The same in the background, a few milliseconds at a time, so that nothing on screen stops for it. ballLook() then has it
// at once, or finishes what is left if it cannot wait.
const under = new Map(); // for anyone else who wants the same one meanwhile
export function paintLook(id, w = 512) {
  const kind = ballFor(id), key = kind.id + w; if (kept[key]) return Promise.resolve();
  if (!under.has(key)) under.set(key, paint(kind, w, key).finally(() => under.delete(key))); return under.get(key);
}
async function paint(kind, w, key) {
  const job = look(kind, w); jobs.set(key, job);
  while (jobs.get(key) === job) { const t = performance.now(); do { const r = job.next(); if (r.done) { kept[key] = r.value; jobs.delete(key); return; } } while (performance.now() - t < 5); await new Promise((r) => setTimeout(r)); }
}

// Small pictures of the balls for the shop, made by tools/pictures.mjs.

// Pass game = 'football' for the egg.
export function createBall(game = 'soccer', id = 'classic') {
  const egg = game === 'football', look = ballLook(game, id), mesh = new THREE.Mesh(look.geometry, look.material.clone());
  mesh.material.onBeforeCompile = look.material.onBeforeCompile; mesh.castShadow = mesh.receiveShadow = true;
  if (egg) { // laces: a cord along the seam with eight cross ties, each going through the leather
    mesh.rotation.z = Math.PI / 2; const lace = new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.8 }), r = (y) => EGG.b * Math.max(0.01, 1 - (y / (EGG.a * 1.04)) ** 2) ** 0.56, add = (g) => { const o = new THREE.Mesh(g, lace); o.castShadow = true; mesh.add(o); };
    for (const s of [-1, 1]) for (const g of rope(Array.from({ length: 9 }, (_, i) => { const y = -0.058 + i * 0.0145; return [s * 0.0035, y, -r(y) - 0.0012]; }), 0.0032, { strands: 2, twist: 160 })) add(g);
    for (let i = 0; i < 8; i++) { const y = -0.052 + i * 0.0149; for (const g of rope(Array.from({ length: 7 }, (_, k) => { const x = (k / 6 - 0.5) * 0.044, dip = Math.abs(k - 3) === 3 ? 0.004 : 0; return [x, y, -Math.sqrt(Math.max(0, r(y) ** 2 - x * x)) - 0.0035 + dip]; }), 0.0036, { strands: 2, twist: 160 })) add(g); }
  }
  const MOST = 0.62; // never so dirty that you cannot tell which ball it is
  // Mud and grass picked up on the way, worked out only for the ball's own pixels. x: mud, y: grass, z: how it is spread this time.
  const dirt = { value: new THREE.Vector3() }, inner = mesh.material.onBeforeCompile;
  if (!egg) { mesh.material.customProgramCacheKey = () => 'dirtyBall' + inner; mesh.material.onBeforeCompile = (s, r) => {
    inner.call(mesh.material, s, r); s.uniforms.uDirt = dirt; s.vertexShader = 'varying vec3 vOn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvOn = position / ${BALL.r};`);
    s.fragmentShader = `uniform vec3 uDirt; varying vec3 vOn;
      float speck(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(speck(i), speck(i + vec3(1., 0., 0.)), f.x), mix(speck(i + vec3(0., 1., 0.)), speck(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(speck(i + vec3(0., 0., 1.)), speck(i + vec3(1., 0., 1.)), f.x), mix(speck(i + vec3(0., 1., 1.)), speck(i + vec3(1.)), f.x), f.y), f.z); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float muck = 0.; if (uDirt.x + uDirt.y > .01) { vec3 q = vOn + 20. + uDirt.z; float a = cloud(q * 2.3), b = cloud(q * 8. + a * 3.), n = a * .62 + b * .38;
          float grass = smoothstep(.86 - uDirt.y * .5, 1.02 - uDirt.y * .5, a * .45 + cloud(q * vec3(5., 14., 5.) + b * 2. + 9.) * .55) * .6, mud = smoothstep(.82 - uDirt.x * .46, .9 - uDirt.x * .42, n) * (.72 + .28 * b);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .14, .03), grass); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .06, .03) * (.7 + .6 * b), mud); muck = max(mud, grass * .6); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, muck);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - muck;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1. - muck * .8;');
  }; }
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion(), pull = new THREE.Matrix4(); let flat = 0, rate = 0, long = 0, soiledBefore = true; mesh.matrixAutoUpdate = false;
  // Leather gives: flat is how far it is squashed from top to bottom, long how far it is drawn out along its flight.
  const place = (b) => {
    mesh.matrix.makeRotationFromQuaternion(mesh.quaternion); const v = length3(b.vx, b.vy, b.vz), up = 1 - flat, wide = 1 + flat * 0.5;
    if (Math.abs(flat) > 0.002) mesh.matrix.premultiply(pull.makeScale(wide, up, wide));
    if (long > 0.002 && v > 1) { const x = b.vx / v, y = b.vy / v, z = b.vz / v, a = 1 - long * 0.4, k = long * 1.4; mesh.matrix.premultiply(pull.set(a + k * x * x, k * x * y, k * x * z, 0, k * x * y, a + k * y * y, k * y * z, 0, k * x * z, k * y * z, a + k * z * z, 0, 0, 0, 0, 1)); }
    mesh.matrix.setPosition(b.x, b.y - BALL.r * Math.max(0, flat) * (b.y < 0.3 ? 1 : 0), b.z); mesh.matrixWorldNeedsUpdate = true;
  };
  return {
    mesh, clean() { dirt.value.set(0, 0, Math.random() * 40); },
    // Rolling, and landing most of all. A wet pitch is muddier.
    soil(b, dt, wet) { if (egg) return; const d = dirt.value, low = b.y < BALL.r + 0.05, v = length2(b.vx, b.vz); if (low && !soiledBefore) { d.x += (MOST - d.x) * 0.06; d.y += (MOST - d.y) * 0.06; } soiledBefore = low; if (!low) return; d.x += (MOST - d.x) * v * dt * (0.008 + wet * 0.02); d.y += (MOST - d.y) * v * dt * 0.018; },
    squash(k) { if (!egg) { flat = k; rate = 0; } }, glow: !egg && ballFor(id).glow ? 1.3 : 0,
    update(b, dt) {
      mesh.position.set(b.x, b.y, b.z); const t = Math.min(dt, 1 / 60), fast = length3(b.vx, b.vy, b.vz); rate += (-flat * 900 - rate * 26) * t; flat += rate * t; long += (Math.min(0.16, Math.max(0, fast - 11) * 0.02) - long) * Math.min(1, dt * 18);
      if (b.q) { mesh.quaternion.set(...b.q); flat = long = 0; place(b); return; } // the football has real physics
      const s = length2(b.vx, b.vz);
      if (s > 0.01) {
        axis.set(b.vz / s, 0, -b.vx / s);
        mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, (s / BALL.r) * dt));
      }
      place(b);
    },
  };
}
