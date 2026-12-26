// Runs inside the game's page. tools/pictures.mjs uses it to make the pictures of the crowd and the balls.
import * as THREE from 'three';
import { kit, personMaterial, skeleton } from '../src/people.js';
import { SKIN, HAIR } from '../src/footballer.js';
import { BALL } from '../src/sim.js';
import { COLS, WIDE, TALL } from '../src/crowd.js';
import { ballLook } from '../src/ball.js';

const CW = 128, CH = 208;
const SHIRTS = ['#c8141c', '#c8141c', '#a81118', '#efefec', '#c8141c', '#1d2b4d', '#d8d4cb', '#30343c', '#c8141c', '#7c1a20', '#5b6673', '#efefec', '#c8141c', '#22304f', '#b98a4a', '#c8141c'];
const LEGS = ['#1f2a40', '#23252b', '#3a4a66', '#4d4438', '#15171c'], TOPS = [null, 'crop', 'swept', 'curls', 'crop'];

// The same human models as the players, sitting along the bottom and cheering along the top.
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
  rt.viewport.set(0, 0, COLS * CW, CH * 2); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(color, alpha); renderer.toneMapping = tone; return pixels(renderer, rt, COLS * CW, CH * 2);
}
const pixels = (renderer, rt, w, h) => { const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); let s = ''; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768)); return { w, h, data: btoa(s) }; };

// One ball for the shop, lit like the stadium.
export function ballPicture(renderer, stage, id, size = 220) {
  const look = ballLook('soccer', id, 512), scene = new THREE.Scene(), mesh = new THREE.Mesh(look.geometry, look.material), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 5); mesh.rotation.set(0.45, -0.5, 0.2); scene.add(mesh);
  if (look.material.emissiveMap) { look.material.emissive.set('#fff'); look.material.emissiveIntensity = 1.3; }
  scene.environment = stage.environment; scene.environmentIntensity = 0.9; const sun = new THREE.DirectionalLight('#fff3e0', 2.6); sun.position.set(-1, 1.6, 1.4); scene.add(sun); cam.position.z = (BALL.r / Math.sin(Math.PI / 18)) * 1.04;
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }), was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor('#000', 0); renderer.clear(); renderer.render(scene, cam); const out = pixels(renderer, rt, size, size); renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); rt.dispose();
  return out;
}
