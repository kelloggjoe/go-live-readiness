import * as THREE from 'three';
import { DETAIL } from './assets.js';
import { picture } from './materials.js';
import { SKY, SKY_GLSL, ROOF_GLSL } from './light.js';

// The crowd. The same human models as the players were photographed once by tools/pictures.mjs,
// sitting and then up and cheering, and every seat shows one of those pictures. Thousands of
// fans cost a handful of draw calls, one per stand in view, and each has a face.

export const COLS = 16, WIDE = 1.08, TALL = 1.75;

// seats: [x, y, z, facing] with y at the floor of that row.
export function createCrowd(root, seats) {
  const taken = seats.filter(() => Math.random() < DETAIL.crowd), who = taken.map(() => [Math.floor(Math.random() * COLS), Math.random(), Math.random()]);
  // Everybody facing the same way sits in the same stand. The long stands are split in two.
  const stands = {}; taken.forEach((q, i) => { const long = Math.abs(Math.sin(q[3])) > 0.7; (stands[Math.round(q[3] * 4) + (long ? (q[2] < 0 ? 'n' : 's') : '')] ??= []).push(i); });
  const flat = new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3);
  const U = { uTime: { value: 0 }, uJoy: { value: 0 }, uFaces: { value: null }, ...SKY, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, fog: true, uniforms: U,
    vertexShader: `attribute vec4 at; attribute vec3 who; uniform float uTime, uJoy; varying vec2 vPic; centroid varying vec3 vLit, vShine; ${SKY_GLSL}${ROOF_GLSL}
      #include <fog_pars_vertex>
      void main() {
        // Each fan has their own threshold for getting up, and keeps their own time.
        float c = cos(at.w), sn = sin(at.w), up = step(who.y, uJoy + .07), hop = abs(sin(uTime * (5. + who.z * 3.) + who.y * 40.)) * up * (.05 + .2 * uJoy), flip = who.z > .5 ? -1. : 1.; float part = mix(.73, 1., up); /* somebody sitting fills less of the picture, and see-through edges cost as much as faces */ vec2 q = vec2(position.x * part * ${WIDE.toFixed(2)}, position.y * part * ${TALL.toFixed(2)}); q.x += sin(uTime * .8 + who.y * 50.) * .012 * position.y;
        vec3 p = vec3(at.x + c * q.x, at.y + q.y + hop, at.z - sn * q.x), soft, spec, sun, shine; vPic = vec2((who.x + .5 + position.x * part * flip * .985) / ${COLS}., (up + mix(.004, .996, position.y * part)) * .5);
        vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition; vec3 n = normalize(vec3(sn, .9, c)), eye = normalize(cameraPosition - p);
        rough(n, eye, n, 1., 0., soft, spec, sun, shine); vec2 roof = underRoof(vec3(p.x, at.y + 1., p.z)); sun *= roof.x; shine *= roof.x; soft *= roof.y; vLit = (sun + soft) * mix(.62, 1., position.y) * (.84 + .32 * who.y) * .8; vShine = spec + shine;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uFaces; varying vec2 vPic; centroid varying vec3 vLit, vShine;
      #include <fog_pars_fragment>
      void main() {
        vec4 pic = texture2D(uFaces, vPic); float cut = smoothstep(.35, .6, pic.a); if (cut < .02) discard; gl_FragColor = vec4(pic.rgb * vLit + vShine, cut);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  picture('textures/crowd.webp', { first: true }).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; U.uFaces.value = t; }).catch(() => {});
  for (const list of Object.values(stands)) {
    list.sort((a, b) => taken[a][1] - taken[b][1]); // front rows first, so whoever they hide is not worked out
    const g = new THREE.InstancedBufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); g.setAttribute('position', flat); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((i) => taken[i])), 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((i) => who[i])), 3)); g.instanceCount = list.length;
    for (const i of list) box.expandByPoint(v.fromArray(taken[i])); g.boundingBox = box; g.boundingSphere = box.expandByScalar(2).getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4; root.add(mesh);
  }
  return { count: taken.length, update(time, joy) { U.uTime.value = time; U.uJoy.value = joy; } };
}
