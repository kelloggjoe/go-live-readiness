import * as THREE from 'three';
import { holeAt } from './sim.js';
import { surface, unpack, laterReady } from './materials.js';

// Holes are cut in the shader, so no ground mesh has to change. cutHoles() works
// on any material that lies on the pitch, including one with HD textures.
const MAX = 16;
const U = {
  holes: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 1, 1)) },
  holeOpen: { value: new Float32Array(MAX) }, holeWarn: { value: new Float32Array(MAX) }, holeCount: { value: 0 }, holeMap: { value: null },
};
// Which square metres of the pitch have a hole anywhere near, so the rest can skip all the working out.
const MW = 80, ML = 120, near = new Uint8Array(MW * ML); U.holeMap.value = new THREE.DataTexture(near, MW, ML, THREE.RedFormat);

// soilAt() gives how dark the torn earth round the holes is at p, or -1 inside one.
export const HOLES = `uniform vec4 holes[${MAX}]; uniform float holeOpen[${MAX}], holeWarn[${MAX}]; uniform int holeCount; uniform sampler2D holeMap;
  float holeAt(vec2 q, vec4 h) { // same formula as holeAt() in sim.js
    float a = atan(q.y, q.x + 1e-6), s = h.x * 1.7 + h.y; return length(q) / (1. + .1 * sin(3. * a + s) + .06 * sin(7. * a + 2. * s));
  }
  float soilAt(vec2 p, int self) {
    float soil = 0.; if (textureLod(holeMap, p / vec2(${MW}., ${ML}.) + .5, 0.).r < .5) return soil;
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= holeCount) break; if (i == self) continue;
      vec2 q = (p - holes[i].xy) / holes[i].zw; if (dot(q, q) > 1.56) continue; // nowhere near this one
      float d = holeAt(q, holes[i]), o = holeOpen[i];
      if (o > 0. && d < o) return -1.;
      if (o > 0. && self < 0) soil = max(soil, .75 * (1. - smoothstep(o, o + .07, d)));
      if (holeWarn[i] > 0. && d < 1.) { // cracks before it gives way
        vec2 g = p * 1.3 + sin(p.yx * 2.1) * .5; float c = min(abs(fract(g.x) - .5), abs(fract(g.y + g.x * .5) - .5));
        soil = max(soil, holeWarn[i] * (.45 + .5 * (1. - smoothstep(.03, .08, c))));
      }
    }
    return soil;
  }
  vec3 soiled(vec3 c, float soil) { return mix(c, c * .12 + vec3(.05, .025, .01), soil); }\n`;
export const holeUniforms = U;

export function patchHoles(shader, self = -1) {
  Object.assign(shader.uniforms, U, { holeSelf: { value: self } });
  shader.vertexShader = 'varying vec2 vGround;\n' + shader.vertexShader
    .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 lies = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nlies = instanceMatrix * lies;\n#endif\nvGround = (modelMatrix * lies).xz;');
  shader.fragmentShader = `varying vec2 vGround; uniform int holeSelf;\n${HOLES}` + shader.fragmentShader
    .replace('void main() {', 'void main() {\n  float soil = soilAt(vGround, holeSelf); if (soil < 0.) discard;')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = soiled(gl_FragColor.rgb, soil);');
}
export function cutHoles(material) { material.onBeforeCompile = (s) => patchHoles(s); return material; }

// The earth walls inside each hole.
export function createHoles(root) {
  const group = new THREE.Group(); root.add(group);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(130, 170).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b0706', fog: false }));
  pit.position.y = -8; pit.renderOrder = 8; root.add(pit);
  // From the top: a lip of torn turf, its roots, dark topsoil, stony subsoil, then the dark.
  const rings = [[0.012, 0], [-0.03, 0.0], [-0.1, 0.012], [-0.24, 0.02], [-0.5, 0.045], [-0.95, 0.06], [-1.6, 0.1], [-2.8, 0.14], [-8, 0.2]];
  const earth = surface('soil', { color: '#4a3220', roughness: 0.95, side: THREE.DoubleSide });

  function wall(h, self) {
    const N = 120, pos = [], uv = [], idx = [], round = (h.rx + h.rz) * Math.PI;
    rings.forEach(([y, back], j) => {
      for (let i = 0; i <= N; i++) {
        const a = ((i % N) / N) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), r = 1 / holeAt(h, h.x + x * h.rx, h.z + z * h.rz), k = i % N;
        const crumble = j > 1 ? (Math.sin(k * 0.9 + j * 5) * 0.5 + Math.sin(k * 2.3 + j * 2.1) * 0.3 + Math.sin(k * 5.1 + j * 7.7) * 0.2) * Math.min(0.13, 0.03 * j) : 0, s = r + (back + crumble) / Math.min(h.rx, h.rz);
        pos.push(x * s, y + (j === 0 ? 0.01 * Math.sin(k * 3.1) : 0), z * s); uv.push(((i / N) * Math.round(round / 1.5)), y / 1.5);
        if (j && i < N) { const p = (j - 1) * (N + 1) + i, q = p + N + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mats[self] ??= soil(self)); o.receiveShadow = true; o.renderOrder = 3; o.position.set(h.x, 0, h.z); group.add(o); o.like = like(h); return o;
  }
  // One for each place in the list of holes, kept from match to match so its shader is only ever built once.
  const mats = [], like = (h) => `${h.x} ${h.z} ${h.rx} ${h.rz}`;
  const dig = (m) => { m.color.copy(earth.color); m.normalScale.copy(earth.normalScale); for (const k of ['map', 'normalMap']) if (earth[k]) { m[k] = earth[k].clone(); m[k].repeat.set(1, 1); } m.needsUpdate = true; };
  function soil(self) {
    const m = earth.clone(); dig(m);
    m.onBeforeCompile = (s) => { // self keeps a hole from cutting its own walls, so overlapping holes join up
      unpack(s); s.vertexShader = 'varying float vDeep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = -position.y;'); patchHoles(s, self);
      s.fragmentShader = 'varying float vDeep;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wob = vDeep + .05 * sin(vGround.x * 9. + vGround.y * 7.) + .03 * sin(vGround.x * 23. - vGround.y * 17.);
        diffuseColor.rgb *= mix(vec3(.55, .48, .42), vec3(1.25, 1.05, .85), smoothstep(.28, .6, wob)); diffuseColor.rgb = mix(vec3(.06, .11, .025), diffuseColor.rgb, smoothstep(.0, .05, wob)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .12, .08), .14 * step(.86, fract(sin(floor(vGround.x * 60. + vGround.y * 45.) * 12.9) * 437.)) * smoothstep(.3, .08, wob) * step(.04, wob));
        diffuseColor.rgb *= exp(-max(vDeep, 0.) * .55);`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat dim = exp(-max(vDeep, 0.) * .7); reflectedLight.indirectDiffuse *= dim; reflectedLight.indirectSpecular *= dim * dim;');
    }; m.customProgramCacheKey = () => 'earth'; return m;
  }

  let walls = [];
  return {
    ready: () => laterReady().then(() => { for (const m of mats) if (!m.map) dig(m); }), // plain brown until the pictures of soil are here
    set(holes) {
      const were = walls; walls = holes.map((h, i) => { const old = were[i]; if (old?.like !== like(h)) return wall(h, i); were[i] = null; return old; }); // the same match again keeps its walls
      for (const w of were) if (w) { group.remove(w); w.geometry.dispose(); }
      U.holeCount.value = holes.length; pit.visible = holes.length > 0;
      holes.forEach((h, i) => U.holes.value[i].set(h.x, h.z, h.rx, h.rz));
      near.fill(0); for (const h of holes) { const x = h.rx * 1.25 + 1, z = h.rz * 1.25 + 1; for (let j = Math.max(0, Math.floor(h.z - z + ML / 2)); j < Math.min(ML, h.z + z + ML / 2); j++) for (let i = Math.max(0, Math.floor(h.x - x + MW / 2)); i < Math.min(MW, h.x + x + MW / 2); i++) near[j * MW + i] = 255; } U.holeMap.value.needsUpdate = true;
      this.update(holes);
    },
    update(holes) {
      holes.forEach((h, i) => {
        U.holeOpen.value[i] = h.open; U.holeWarn.value[i] = h.open > 0 ? 0 : h.warn;
        walls[i].visible = h.open > 0; if (walls[i].open !== h.open) { walls[i].open = h.open; walls[i].scale.set(h.rx * h.open || 1, 1, h.rz * h.open || 1); walls[i].updateMatrixWorld(true); }
      });
    },
  };
}
