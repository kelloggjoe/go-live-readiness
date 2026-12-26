import * as THREE from 'three';
import { holeAt } from './sim.js';
import { surface, unpack } from './materials.js';

// Holes are cut in the shader, so no ground mesh has to change. cutHoles() works
// on any material that lies on the pitch, including one with HD textures.
const MAX = 16;
const U = {
  holes: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 1, 1)) },
  holeOpen: { value: new Float32Array(MAX) }, holeWarn: { value: new Float32Array(MAX) }, holeCount: { value: 0 },
};

export function patchHoles(shader, self = -1) {
  Object.assign(shader.uniforms, U, { holeSelf: { value: self } });
  shader.vertexShader = 'varying vec2 vGround;\n' + shader.vertexShader
    .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xz;');
  shader.fragmentShader = `varying vec2 vGround; uniform vec4 holes[${MAX}]; uniform float holeOpen[${MAX}], holeWarn[${MAX}]; uniform int holeCount, holeSelf;
    float holeAt(vec4 h, vec2 p) { // same formula as holeAt() in sim.js
      vec2 q = (p - h.xy) / h.zw; float a = atan(q.y, q.x + 1e-6), s = h.x * 1.7 + h.y;
      return length(q) / (1. + .1 * sin(3. * a + s) + .06 * sin(7. * a + 2. * s));
    }\n` + shader.fragmentShader
    .replace('void main() {', `void main() {
      float soil = 0.;
      for (int i = 0; i < ${MAX}; i++) {
        if (i >= holeCount) break; if (i == holeSelf) continue;
        float d = holeAt(holes[i], vGround), o = holeOpen[i];
        if (o > 0. && d < o) discard;
        if (o > 0. && holeSelf < 0) soil = max(soil, .75 * (1. - smoothstep(o, o + .07, d)));
        if (holeWarn[i] > 0. && d < 1.) { // cracks before it gives way
          vec2 g = vGround * 1.3 + sin(vGround.yx * 2.1) * .5; float c = min(abs(fract(g.x) - .5), abs(fract(g.y + g.x * .5) - .5));
          soil = max(soil, holeWarn[i] * (.45 + .5 * (1. - smoothstep(.03, .08, c))));
        }
      }`)
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * .12 + vec3(.05, .025, .01), soil);');
}
export function cutHoles(material) { material.onBeforeCompile = (s) => patchHoles(s); return material; }

// The earth walls inside each hole.
export function createHoles(root) {
  const group = new THREE.Group(); root.add(group);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(130, 170).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b0706', fog: false }));
  pit.position.y = -8; root.add(pit);
  // From the top: a lip of torn turf, its roots, dark topsoil, stony subsoil, then the dark.
  const rings = [[0.012, 0], [-0.03, 0.0], [-0.1, 0.012], [-0.24, 0.02], [-0.5, 0.045], [-0.95, 0.06], [-1.6, 0.1], [-2.8, 0.14], [-8, 0.2]];
  const earth = surface('soil', { roughness: 0.95, side: THREE.DoubleSide });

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
    const m = earth.clone(); for (const k of ['map', 'normalMap']) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(1, 1); }
    m.onBeforeCompile = (s) => { // self keeps a hole from cutting its own walls, so overlapping holes join up
      unpack(s); s.vertexShader = 'varying float vDeep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = -position.y;'); patchHoles(s, self);
      s.fragmentShader = 'varying float vDeep;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wob = vDeep + .05 * sin(vGround.x * 9. + vGround.y * 7.) + .03 * sin(vGround.x * 23. - vGround.y * 17.);
        diffuseColor.rgb *= mix(vec3(.55, .48, .42), vec3(1.25, 1.05, .85), smoothstep(.28, .6, wob)); diffuseColor.rgb = mix(vec3(.06, .11, .025), diffuseColor.rgb, smoothstep(.0, .05, wob)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .12, .08), .14 * step(.86, fract(sin(floor(vGround.x * 60. + vGround.y * 45.) * 12.9) * 437.)) * smoothstep(.3, .08, wob) * step(.04, wob));
        diffuseColor.rgb *= exp(-max(vDeep, 0.) * .55);`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat dim = exp(-max(vDeep, 0.) * .7); reflectedLight.indirectDiffuse *= dim; reflectedLight.indirectSpecular *= dim * dim;');
    }; m.customProgramCacheKey = () => 'earth';
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.position.set(h.x, 0, h.z); group.add(o); return o;
  }

  let walls = [];
  return {
    set(holes) {
      for (const w of walls) { group.remove(w); w.geometry.dispose(); w.material.dispose(); }
      U.holeCount.value = holes.length; pit.visible = holes.length > 0;
      holes.forEach((h, i) => U.holes.value[i].set(h.x, h.z, h.rx, h.rz));
      walls = holes.map(wall); this.update(holes);
    },
    update(holes) {
      holes.forEach((h, i) => {
        U.holeOpen.value[i] = h.open; U.holeWarn.value[i] = h.open > 0 ? 0 : h.warn;
        walls[i].visible = h.open > 0; walls[i].scale.set(h.rx * h.open || 1, 1, h.rz * h.open || 1);
      });
    },
  };
}
