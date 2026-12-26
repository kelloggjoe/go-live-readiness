import * as THREE from 'three';
import { DETAIL } from './assets.js';
import { kit, personMaterial, skeleton } from './people.js';
import { SKIN, HAIR } from './footballer.js';

// The crowd. The same human models as the players are photographed once, sitting and
// then up and cheering, and every seat shows one of those pictures. Thousands of
// fans cost one draw call, and each has a face.

const COLS = 16, CW = 128, CH = 208, WIDE = 1.08, TALL = 1.75;
const SHIRTS = ['#c8141c', '#c8141c', '#a81118', '#efefec', '#c8141c', '#1d2b4d', '#d8d4cb', '#30343c', '#c8141c', '#7c1a20', '#5b6673', '#efefec', '#c8141c', '#22304f', '#b98a4a', '#c8141c'];
const LEGS = ['#1f2a40', '#23252b', '#3a4a66', '#4d4438', '#15171c'], TOPS = [null, 'crop', 'swept', 'curls', 'crop'];

export function photographCrowd(renderer) {
  const K = kit('soccer'), rt = new THREE.WebGLRenderTarget(COLS * CW, CH * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); rt.texture.colorSpace = THREE.NoColorSpace; rt.texture.anisotropy = 4;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, TALL, 0, 0.1, 10); cam.position.set(0, 0.35, 4); cam.lookAt(0, 0.05, 0);
  const key = new THREE.DirectionalLight('#fff', 1.5), sky = new THREE.HemisphereLight('#fff', '#777', 2.2); key.position.set(1.5, 4, 3); scene.add(key, sky);
  const tone = renderer.toneMapping, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor('#000', 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.autoClear = false;
  for (let i = 0; i < COLS; i++) for (const up of [0, 1]) {
    const r = (n) => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); }, face = i % 3, top = TOPS[i % 5], shirt = SHIRTS[i], legs = LEGS[i % 5], hair = HAIR[(i * 3) % 7];
    const mat = personMaterial(K, { face, colors: { skin: SKIN[(i * 5) % 7], jersey: shirt, shorts: legs, socks: legs, boots: '#1a1a1e', hair, eyes: '#fff', sole: '#ddd' }, trim: { jersey: i % 3 ? shirt : '#efefec' }, hair }), S = skeleton(K, face), B = S.bones, g = new THREE.Group();
    const m = new THREE.SkinnedMesh(K.geometry(face, ['head', 'arms', 'legs', 'hands', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles', ...(top ? ['hair_' + top] : [])], 1), mat); m.frustumCulled = false; g.add(B.hips, m); g.updateMatrixWorld(true); m.bind(S.skeleton);
    if (up) { B.hips.position.y = 0.94; const wild = r(1); B.shL.rotation.set(-2.5 - wild * 0.5, 0, 0.25 + r(2) * 0.5); B.shR.rotation.set(wild > 0.4 ? -2.6 - r(3) * 0.4 : -1.3, 0, -0.3 - r(4) * 0.4); B.elL.rotation.x = -0.2 - r(5) * 0.8; B.elR.rotation.x = -0.3 - r(6) * 1.2; B.chest.rotation.x = -0.1; B.hipL.rotation.z = 0.06; B.hipR.rotation.z = -0.06; }
    else { B.hips.position.y = 0.46; for (const s of 'LR') { const q = s === 'L' ? 1 : -1; B['hip' + s].rotation.set(-1.45, 0, q * 0.12); B['kn' + s].rotation.x = 1.45; B['sh' + s].rotation.set(-0.55 - r(7) * 0.35, 0, q * 0.12); B['el' + s].rotation.set(-0.9 - r(8 + q) * 0.7, -q * 0.6, 0); } B.spine.rotation.x = 0.1 + r(9) * 0.25; B.head.rotation.set(-0.12, (r(10) - 0.5) * 0.7, 0); }
    g.position.z = up ? 0 : -0.25; g.rotation.y = (r(11) - 0.5) * 0.35; g.scale.setScalar(0.93 + r(12) * 0.06); scene.add(g); rt.viewport.set(i * CW, up * CH, CW, CH); renderer.setRenderTarget(rt); renderer.render(scene, cam); scene.remove(g); mat.dispose(); S.skeleton.dispose();
  }
  rt.viewport.set(0, 0, COLS * CW, CH * 2); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(color, alpha); renderer.toneMapping = tone; return rt.texture;
}

// seats: [x, y, z, facing] with y at the floor of that row.
export function createCrowd(root, seats, picture) {
  const taken = seats.filter(() => Math.random() < DETAIL.crowd), g = new THREE.InstancedBufferGeometry(), at = new Float32Array(taken.length * 4), who = new Float32Array(taken.length * 3);
  taken.forEach((s, i) => { at.set(s, i * 4); who.set([Math.floor(Math.random() * COLS), Math.random(), Math.random()], i * 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 3)); g.instanceCount = taken.length;
  const U = { uTime: { value: 0 }, uJoy: { value: 0 }, uFaces: { value: picture } }, m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 at; attribute vec3 who; uniform float uTime, uJoy; varying vec2 vPic; varying float vShade;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float c = cos(at.w), sn = sin(at.w); vec3 objectNormal = normalize(vec3(sn, .9, c));')
      .replace('#include <begin_vertex>', `
        // Each fan has their own threshold for getting up, and keeps their own time.
        float up = step(who.y, uJoy + .07), hop = abs(sin(uTime * (5. + who.z * 3.) + who.y * 40.)) * up * (.05 + .2 * uJoy), flip = who.z > .5 ? -1. : 1.; vec2 q = vec2(position.x * ${WIDE.toFixed(2)}, position.y * ${TALL.toFixed(2)}); q.x += sin(uTime * .8 + who.y * 50.) * .012 * position.y;
        vec3 transformed = vec3(at.x + c * q.x, at.y + q.y + hop, at.z - sn * q.x); vPic = vec2((who.x + .5 + position.x * flip * .985) / ${COLS}., (up + mix(.004, .996, position.y)) * .5); vShade = .84 + .32 * who.y;`);
    s.fragmentShader = 'uniform sampler2D uFaces; varying vec2 vPic; varying float vShade;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 pic = texture2D(uFaces, vPic); float cut = smoothstep(.35, .6, pic.a); if (cut < .02) discard; diffuseColor = vec4(pic.rgb / max(pic.a, .3) * vShade * .8, cut);');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; root.add(mesh);
  return { count: taken.length, update(time, joy) { U.uTime.value = time; U.uJoy.value = joy; } };
}
