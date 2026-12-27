import * as THREE from 'three';
import { file, grab, early } from './assets.js';
import { picture } from './materials.js';
import { rig } from './bones.js';

// Loads the player models made by tools/players.py: real human shapes with three
// levels of detail, one texture atlas per kit, and one skeleton.
// A whole player is a single draw call. The shader looks up each part's colour.

const kits = {};
const bytes = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const t = atob(s), out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out.buffer; };
const texture = (url) => picture(url, { first: true }).then((t) => { t.anisotropy = 8; return t; });

// The model as tools/pack.py leaves it: columns of numbers, each kept as its difference from the one before, squeezed
// together. Browsers that cannot unsqueeze it get the same thing written out as text, which is over twice the size.
async function compact(name) {
  const file = new Response((await early(`models/${name}.bin`)).stream().pipeThrough(new DecompressionStream('gzip'))), all = await file.arrayBuffer(), size = new DataView(all).getUint32(0, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, size)));
  const from = new Uint8Array(all, 4 + size), n = d.count; let at = 0;
  const plain = () => from.subarray(at, at += n), column = (Type, n) => { const lo = from.subarray(at, at + n), hi = from.subarray(at + n, at += n * 2), out = new Type(n); let sum = 0; for (let i = 0; i < n; i++) { const z = lo[i] | hi[i] << 8; out[i] = sum += z & 1 ? -(z + 1) / 2 : z / 2; } return out; };
  const weave = (Type, cols) => { const k = cols.length, out = new Type(n * k); cols.forEach((c, j) => { for (let i = 0; i < n; i++) out[i * k + j] = c[i]; }); return out; }, times = (k, f) => Array.from({ length: k }, f);
  if (d.wide) { const lo = column(Uint32Array, d.corners), hi = column(Uint32Array, d.corners); d.index = lo.map((v, i) => v + hi[i] * 65536); } else d.index = column(Uint16Array, d.corners);
  d.uv = weave(Uint16Array, times(2, () => column(Uint16Array, n))); d.part = plain().slice(); d.skin = weave(Uint8Array, times(4, plain)); d.weight = weave(Uint8Array, times(4, plain));
  const unit = d.scale * d.step / 32767; let one = null;
  for (const f of d.faces) { // the other faces are kept as how they differ from the first
    const p = times(3, () => column(Int32Array, n)), q = times(3, () => new Int8Array(plain())); f.position = new Float32Array(n * 3); f.normal = new Int8Array(n * 4);
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { if (one) { p[k][i] += one.p[k][i]; q[k][i] += one.q[k][i]; } f.position[i * 3 + k] = p[k][i] * unit; f.normal[i * 4 + k] = q[k][i]; }
    one ??= { p, q };
  }
  return d;
}
async function written(name) {
  const d = await (await grab(file(`models/${name}.json`))).json();
  for (const f of d.faces) { const p = new Int16Array(bytes(f.position)); f.position = new Float32Array(d.count * 3); for (let i = 0; i < d.count; i++) for (let k = 0; k < 3; k++) f.position[i * 3 + k] = (p[i * 4 + k] / 32767) * d.scale; f.normal = new Int8Array(bytes(f.normal)); }
  d.index = new (d.wide ? Uint32Array : Uint16Array)(bytes(d.index)); d.uv = new Uint16Array(bytes(d.uv)); for (const k of ['part', 'skin', 'weight']) d[k] = new Uint8Array(bytes(d[k])); return d;
}
const model = (name) => ('DecompressionStream' in window ? compact(name).catch(() => written(name)) : written(name));

// The model's hands are spread flat. A runner's are loosely closed, so the fingers are bent once, here.
// u runs along the hand, w across it to the thumb, n out of the palm. Gloves are left open.
function closeHands(d) {
  const skin = d.parts.indexOf('skin'), wr = [d.bones.indexOf('wrL'), d.bones.indexOf('wrR')], from = 0.062, bend = 23;
  for (const f of d.faces) for (const [k, sx] of [[0, 1], [1, -1]]) {
    const J = f.joints[k ? 'wrR' : 'wrL'], E = f.joints[k ? 'elR' : 'elL'], u = new THREE.Vector3(...J).sub(new THREE.Vector3(...E)).normalize(); u.x *= sx; const w = new THREE.Vector3(-0.581, 0.422, 0.696); w.addScaledVector(u, -w.dot(u)).normalize(); const n = u.clone().cross(w), p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < d.count; i++) {
      if (d.part[i] !== skin || d.skin[i * 4] !== wr[k]) continue; p.set((f.position[i * 3] - J[0]) * sx, f.position[i * 3 + 1] - J[1], f.position[i * 3 + 2] - J[2]);
      const s = p.dot(u), over = s - from; if (over <= 0) continue; const side = p.dot(w), h = p.dot(n) - 0.03, a = over * bend * (side > 0.06 ? 0.5 : 1), c = Math.cos(a), t = Math.sin(a), r = over / a, close = 1 - 0.42 * Math.min(1, over / 0.05);
      p.set(0, 0, 0).addScaledVector(u, from + t * r - h * t).addScaledVector(n, 0.03 + (1 - c) * r + h * c).addScaledVector(w, 0.012 + (side - 0.012) * close);
      f.position[i * 3] = J[0] + p.x * sx; f.position[i * 3 + 1] = J[1] + p.y; f.position[i * 3 + 2] = J[2] + p.z;
      q.set(f.normal[i * 4] * sx, f.normal[i * 4 + 1], f.normal[i * 4 + 2]); const qu = q.dot(u), qn = q.dot(n), qw = q.dot(w); q.set(0, 0, 0).addScaledVector(u, qu * c - qn * t).addScaledVector(n, qu * t + qn * c).addScaledVector(w, qw); f.normal[i * 4] = q.x * sx; f.normal[i * 4 + 1] = q.y; f.normal[i * 4 + 2] = q.z;
    }
  }
}

export function loadKit(name) {
  return (kits[name] ??= Promise.all([model(name), texture(`models/${name}_color.webp`), texture(`models/${name}_normal.webp`)]).then(([d, color, normal]) => {
    closeHands(d);
    const attr = (list, n, norm) => new THREE.BufferAttribute(list, n, norm), index = d.index, cache = new Map();
    const shared = { uv: attr(d.uv, 2, true), part: attr(d.part, 1), skinIndex: attr(d.skin, 4), skinWeight: attr(d.weight, 4, true) };
    const faces = d.faces.map((f) => ({ joints: f.joints, position: attr(f.position, 3), normal: attr(f.normal, 4, true) }));
    return (kits[name].ready = {
      name, color, normal, parts: d.parts, bones: d.bones, faces,
      // One geometry per face, outfit and level of detail, shared by everyone who looks like that.
      geometry(face, pieces, lod) {
        const key = `${face}|${pieces}|${lod}`; if (cache.has(key)) return cache.get(key);
        const use = d.pieces.filter((p) => p.lod === lod && pieces.includes(p.name)), idx = new index.constructor(use.reduce((n, p) => n + p.count, 0)); let at = 0;
        for (const p of use) { idx.set(index.subarray(p.start, p.start + p.count), at); at += p.count; }
        const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', faces[face].position); g.setAttribute('normal', faces[face].normal); for (const k in shared) g.setAttribute(k, shared[k]);
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.8); cache.set(key, g); return g;
      },
    });
  }));
}
export const kit = (name) => kits[name]?.ready;

// Numbers 0 to 31, drawn once and shared.
let digits; function numbers() {
  if (digits) return digits; const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '132px "Ruckus Text", Impact, sans-serif';
  for (let i = 1; i < 32; i++) x.fillText(i, (i % 6) * 170 + 85, Math.floor(i / 6) * 170 + 94);
  digits = new THREE.CanvasTexture(c); digits.anisotropy = 8; digits.generateMipmaps = true; return digits;
}

const ROUGH = { skin: 0.52, jersey: 0.78, shorts: 0.8, socks: 0.92, boots: 0.34, hair: 0.62, eyes: 0.08, helmet: 0.16, gloves: 0.6, mask: 0.3, hat: 0.95, band: 0.5, sole: 0.4 };

// Shadows of players. Three.js would share one material between these and everything else, and look its
// shader up again at every switch from one to the other.
export const SHADE = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
Object.defineProperty(SHADE, 'map', { get: () => null, set() {} }); // the shadow map hands it the kit's picture, which a shadow has no use for

// look: { colors: { part: '#hex' }, trim: { part: '#hex' }, hair, number, zebra, glow }
export function personMaterial(K, look) {
  const m = new THREE.MeshStandardMaterial({ map: K.color, normalMap: K.normal, roughness: 1, metalness: 0 }), lin = (c) => new THREE.Color(c ?? '#fff');
  const U = {
    uPal: { value: K.parts.map((p) => lin(look.colors[p])) }, uTrim: { value: K.parts.map((p) => lin(look.trim?.[p] ?? look.colors[p])) }, uRough: { value: K.parts.map((p) => ROUGH[p] ?? 0.7) },
    uHair: { value: lin(look.hair) }, uNumbers: { value: numbers() }, uNumber: { value: look.number ?? 0 }, uInk: { value: lin(look.ink ?? '#fff') }, uZebra: { value: look.zebra ? 1 : 0 },
    uGlow: { value: lin(look.glow ?? '#000') }, uGlowing: { value: look.glow ? 0.6 : 0 }, uGhost: { value: 0 }, uFrost: { value: 0 }, uFire: { value: 0 }, uEye: { value: new THREE.Vector2(...K.faces[look.face ?? 0].joints.eye) }, uIris: { value: lin(look.iris ?? '#3a2415') },
  };
  m.userData.u = U;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); const N = K.parts.length, id = (p) => K.parts.indexOf(p);
    s.vertexShader = 'attribute float part; varying float vPart; varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vRest = position; if (abs(part - ' + id('skin').toFixed(1) + ') < .5 && abs(position.x) < .27) transformed -= normal * .016 * (smoothstep(.6, .68, position.y) * step(position.y, 1.) * (1. + smoothstep(.72, .8, position.y)) + 2.4 * (1. - smoothstep(.46, .53, position.y))); /* kept well inside the clothes, which bend differently */ if (abs(part - ' + id('socks').toFixed(1) + ') < .5) transformed -= normal * .018 * smoothstep(.125, .085, position.y); if (abs(part - ' + id('jersey').toFixed(1) + ') < .5 && abs(position.x) < .27) transformed -= normal * .02 * smoothstep(1.02, .97, position.y);');
    s.fragmentShader = `varying float vPart; varying vec3 vRest; uniform vec3 uPal[${N}], uTrim[${N}], uHair, uInk, uGlow; uniform float uRough[${N}], uNumber, uZebra, uGlowing, uGhost, uFrost, uFire; uniform sampler2D uNumbers; uniform vec2 uEye; uniform vec3 uIris;
      float gShine, gAO; bool gSkin;
      float printed(vec2 q) { if (abs(q.x) > .5 || abs(q.y) > .5 || uNumber < .5) return 0.; float n = floor(uNumber + .5); return texture2D(uNumbers, (vec2(mod(n, 6.) * 170. + 85. + q.x * 160., 1024. - floor(n / 6.) * 170. - 85. + q.y * 160.)) / 1024.).r; }\n` + s.fragmentShader
      // See-through players are drawn as a fine screen, so they sort correctly and keep their shape.
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (uGhost > 0. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uGhost) discard;`)
      .replace('#include <map_fragment>', `
        int P = int(vPart + .5); vec4 K = texture2D(map, vMapUv); vec3 base = uPal[P], ink = uTrim[P]; float rough = uRough[P]; gSkin = P == ${id('skin')};
        if (gSkin) { base *= mix(vec3(1.), vec3(1.08, .66, .6), K.b); base = mix(base, uHair, K.g * .94); rough = mix(rough - .12 * K.b, .75, K.g); }
        else {
          base = mix(base, ink, smoothstep(.35, .65, K.g));
          if (P == ${id('jersey')}) {
            if (uZebra > .5) base = mix(vec3(.02), vec3(.86), smoothstep(-.12, .12, sin(vRest.x * 88.)));
            float n = vRest.z < 0. ? printed(vec2(-vRest.x / .27, (vRest.y - 1.27) / .27)) : printed(vec2((vRest.x - ${'NUMX'}) / NUMW, (vRest.y - NUMY) / NUMW)); base = mix(base, uInk, smoothstep(.35, .6, n)); }
        }
 if (P == EYES) { // drawn from the real eye position, so it stays sharp up close
          vec2 q = vec2(abs(vRest.x), vRest.y) - uEye; float d = length(q), w = max(fwidth(d), 1e-5), ray = .75 + .25 * sin(atan(q.y, q.x) * 23.);
          base = mix(vec3(.72, .69, .66), vec3(.5, .33, .28), smoothstep(.007, .014, d)); base = mix(base, uIris * 1.6 * ray, smoothstep(.0061 + w, .0061 - w, d)); base = mix(base, uIris * .25, smoothstep(.0009, .0, abs(d - .0058))); base = mix(base, vec3(.004), smoothstep(.0026 + w, .0026 - w, d)); K.r = .8;
        }
        float wide = length(fwidth(vRest));
        if (P == ${id('jersey')} || P == ${id('shorts')}) { vec2 k = vRest.xy * 1300.; K.r *= 1. + .13 * sin(k.x) * sin(k.y) * smoothstep(.004, .0008, wide); } // knit, only near enough to see
        if (P == ${id('hair')}) { vec3 h = vRest * vec3(900., 160., 260.); float st = sin(h.x + 3. * sin(h.y + h.z)) * .5 + sin(h.x * 2.3 + h.z * 1.7) * .3; K.r *= 1. + .35 * st * smoothstep(.006, .001, wide); rough += .12 * st; }
        base = mix(base, vec3(.2, .62, 1.) * (.6 + .6 * dot(base, vec3(.4))), uFrost); rough = mix(rough, .16, uFrost); diffuseColor.rgb = base * K.r * 1.25;`.replace('EYES', id('eyes')).replace('NUMX', K.name === 'football' ? '0.' : '-.075').replace(/NUMW/g, K.name === 'football' ? '.21' : '.09').replace('NUMY', K.name === 'football' ? '1.24' : '1.36'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      // The normal map keeps occlusion in its blue channel, so z is worked out.
      .replace('#include <normal_fragment_maps>', 'vec3 T = texture2D(normalMap, vNormalMapUv).xyz; gAO = T.b; vec3 mapN; mapN.xy = (T.xy * 2. - 1.) * normalScale; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);')
      .replace('#include <emissivemap_fragment>', `if (P == ${id('gloves')} || P == ${id('band')}) totalEmissiveRadiance += uGlow * uGlowing;
        if (uFire > 0.) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .86, .62) * uFire * (.12 + smoothstep(-.35, .9, -normal.y) * 1.3) * gAO; /* a torch held under the chin */`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directDiffuse *= mix(1., gAO, .35);
        #if NUM_DIR_LIGHTS > 0
        if (gSkin) { // light bleeds a little way round into the shadow side, reddened by the skin
          float nl = dot(normal, directionalLights[0].direction); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.34, .12, .07) * directionalLights[0].color * RECIPROCAL_PI * smoothstep(-.4, .1, nl) * smoothstep(.55, .0, nl) * gAO; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'person-' + K.name;
  return m;
}

const down = new THREE.Vector3(0, -1, 0), v = new THREE.Vector3(), built = new Map();
// Bones point straight down their limb at zero rotation, whatever stance the model was built in.
export function skeleton(K, face) {
  const key = `${K.name} ${face}`; if (!built.has(key)) built.set(key, measure(K, face)); const { names, parent, at, inverse, order, ...sizes } = built.get(key);
  return { ...rig(names, parent, at, inverse, order), ...sizes };
}
function measure(K, face) {
  const J = Object.fromEntries(Object.entries(K.faces[face].joints).map(([k, p]) => [k, new THREE.Vector3(...p)])), B = {}, turn = {};
  const chain = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', shL: 'chest', elL: 'shL', wrL: 'elL', shR: 'chest', elR: 'shR', wrR: 'elR', hipL: 'hips', knL: 'hipL', anL: 'knL', hipR: 'hips', knR: 'hipR', anR: 'knR' };
  const aim = { shL: 'elL', elL: 'wrL', shR: 'elR', elR: 'wrR', hipL: 'knL', knL: 'anL', hipR: 'knR', knR: 'anR' };
  for (const n of K.bones) { B[n] = new THREE.Bone(); turn[n] = new THREE.Quaternion(); }
  for (const n in aim) turn[n].setFromUnitVectors(down, v.copy(J[aim[n]]).sub(J[n]).normalize());
  turn.wrL.copy(turn.elL); turn.wrR.copy(turn.elR);
  B.hips.position.copy(J.hips);
  for (const n in chain) { const p = chain[n], inv = turn[p].clone().invert(); B[p].add(B[n]); B[n].position.copy(J[n]).sub(J[p]).applyQuaternion(inv); B[n].quaternion.copy(inv).multiply(turn[n]); }
  B.hips.updateMatrixWorld(true);
  const names = K.bones, parent = names.map((n) => names.indexOf(chain[n])), order = [], add = (i) => { if (order.includes(i)) return; if (parent[i] >= 0) add(parent[i]); order.push(i); }; names.forEach((_, i) => add(i));
  const inverse = new Float64Array(names.flatMap((n) => { const e = B[n].matrixWorld.clone().invert().elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; }));
  return { names, parent, order, inverse, at: names.flatMap((n) => B[n].position.toArray()), J, thigh: J.hipL.distanceTo(J.knL), shin: J.knL.distanceTo(J.anL), ankle: J.anL.y, drop: J.hips.y - J.hipL.y, rest: B.hips.position.y };
}
