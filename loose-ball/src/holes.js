import * as THREE from 'three';
import { holeAt } from './sim.js';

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
  const rings = [[0, '#6b4a2e'], [-0.12, '#7a5232'], [-0.7, '#5c3b23'], [-2.2, '#3b2517'], [-8, '#0b0706']];

  function wall(h, self) {
    const N = 72, pos = [], col = [], idx = [], c = new THREE.Color();
    rings.forEach(([y, hex], j) => {
      c.set(hex);
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
        const r = 1 / holeAt(h, h.x + x * h.rx, h.z + z * h.rz), rough = j ? 1 + 0.018 * Math.sin(i * 2.7 + j * 5) + j * 0.006 : 1, k = 0.85 + 0.3 * Math.abs(Math.sin(i * 1.9 + j));
        pos.push(x * r * rough, y, z * r * rough); col.push(c.r * k, c.g * k, c.b * k);
        if (j && i < N) { const p = (j - 1) * (N + 1) + i, q = p + N + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true });
    m.onBeforeCompile = (s) => patchHoles(s, self); // so overlapping holes join up
    const o = new THREE.Mesh(g, m); o.position.set(h.x, 0, h.z); group.add(o); return o;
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
