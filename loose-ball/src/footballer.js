import * as THREE from 'three';
import { SPELLS } from './sim.js';
import { DETAIL } from './assets.js';
import { kit, personMaterial, skeleton } from './people.js';

// A footballer: a real human model, dressed by role and posed in code.
// main.js only uses { group, update(d, dt, camera), setGhost(on), dispose() }.

const LIME = '#19d65b'; // sprinters' boots and socks
export const SKIN = ['#7a4630', '#d9a07c', '#4a2c1e', '#c08558', '#96603f', '#e0ae8d', '#5e3825'];
export const HAIR = ['#0c0908', '#3a2212', '#090706', '#8f6430', '#16100c', '#5f2c12', '#0a0a0b'];
const FACE = [1, 0, 1, 2, 2, 0, 1], STYLE = ['crop', 'swept', null, 'crop', 'curls', 'swept', 'curls'];
const BASE = ['head', 'arms', 'legs', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles'];

// One stride of a run, from footstrike to footstrike, in degrees. Hip is forward,
// knee is bend, ankle is toes down. Read off sprint footage, smoothed between.
const GAIT = { t: [0, 0.14, 0.33, 0.48, 0.62, 0.78, 0.91], hip: [27, 6, -24, -12, 26, 52, 42], knee: [18, 38, 14, 78, 106, 76, 30], ankle: [-4, -20, 30, 32, 6, -6, -6] };
function gait(key, t) {
  t -= Math.floor(t); const T = GAIT.t, V = GAIT[key], n = T.length; let i = n - 1; while (T[i] > t) i--;
  const at = (k) => V[(k + n) % n], when = (k) => T[(k + n) % n] + Math.floor(k / n), span = when(i + 1) - when(i), u = (t - when(i)) / span;
  const m0 = ((at(i + 1) - at(i - 1)) / (when(i + 1) - when(i - 1))) * span, m1 = ((at(i + 2) - at(i)) / (when(i + 2) - when(i))) * span, a = at(i), b = at(i + 1);
  return ((2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * m1) * (Math.PI / 180);
}

function dress(def, index, game) {
  const keeper = def.role === 'keeper', ref = def.role === 'ref', fb = game === 'football' && !ref, K = kit(fb ? 'football' : 'soccer'), magic = ref ? SPELLS[def.spell].color : null, skin = SKIN[index % 7];
  const main = keeper ? '#e8b90c' : ref ? '#101014' : fb ? '#132c78' : '#c8141c', other = keeper ? '#15181f' : ref ? '#26262e' : fb ? '#f0b429' : '#f3f3f0', sock = def.sprint ? LIME : main, boots = def.sprint ? LIME : ['#101116', '#eef0f2', '#12b5a6'][index % 3];
  const style = fb ? null : ref ? null : STYLE[index % 7], face = FACE[index % 7];
  return {
    K, face, pieces: [...BASE, keeper || ref ? 'gloves' : 'hands', ...(style ? ['hair_' + style] : []), ...(fb ? ['helmet', 'mask', 'strap'] : []), ...(ref ? ['hat', 'band'] : [])],
    look: {
      colors: { skin, jersey: main, shorts: keeper ? '#15181f' : ref ? '#101014' : fb ? '#c9ced8' : '#efefec', socks: sock, boots, hair: HAIR[index % 7], eyes: '#fff6ee', helmet: '#e0a012', gloves: ref ? '#1a1a22' : '#f4f4f4', mask: '#c4c8d0', hat: '#20143c', band: ref ? magic : '#e8e8e8', sole: def.sprint ? '#f4f4f4' : '#1a1b20' },
      trim: { jersey: other, shorts: fb ? '#132c78' : keeper || ref ? '#101014' : main, socks: def.sprint ? '#101116' : other, boots: boots === '#eef0f2' ? '#101116' : '#f4f4f4', helmet: '#132c78', gloves: main },
      face, iris: ['#2e1a0e', '#4d6a7a', '#1f1109', '#4a3018', '#33200f', '#566b4a', '#24140b'][index % 7], hair: HAIR[index % 7], number: ref ? 0 : keeper ? 1 : index + 2, ink: keeper ? '#15181f' : '#fff', zebra: ref && game === 'football', glow: magic,
    },
  };
}

export function createFootballer(def, index, game = 'soccer') {
  const { K, face, pieces, look } = dress(def, index, game), ref = def.role === 'ref', mat = personMaterial(K, look), U = mat.userData.u;
  const S = skeleton(K, face), B = S.bones, size = 1 + (((index * 37) % 9) - 4) * 0.008, group = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(K.geometry(face, pieces, 1), mat); mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9); // covers every pose
  group.add(B.hips, mesh); group.updateMatrixWorld(true); mesh.bind(S.skeleton); group.scale.setScalar(size);

  // Pose values ease toward their targets, so states blend into each other.
  // h hip, k knee, f foot, a arm, o arm out, e elbow, l left, r right. low: how far the body is off its standing height, when the feet are not what holds it up.
  const pose = { lean: 0, twist: 0, sway: 0, tilt: 0, lh: 0, lk: 0, lf: 0, rh: 0, rk: 0, rf: 0, la: 0, ra: 0, lo: 0.12, ro: 0.12, le: -0.6, re: -0.6, nod: 0, sp: 0, low: 0, air: 0, lift: 0 };
  let stride = index * 0.37, lod = 1;

  // Height of the lowest point of a foot below the hip joint.
  const reach = (h, k, f) => { const a = pose.tilt + h, b = a + k, c = b + f, y = -(S.thigh * Math.cos(a) + S.shin * Math.cos(b)); return Math.min(y - S.ankle * Math.cos(c) + 0.07 * Math.sin(c), y - S.ankle * Math.cos(c) - 0.16 * Math.sin(c)); };

  function update(d, dt, camera) {
    const v = Math.hypot(d.vx, d.vz), run = Math.min(1, v / 4.2), fast = Math.min(1, v / 8);
    stride += (v * (0.4 - 0.13 * fast) + 0.35 * (1 - run)) * dt;
    const still = 1 - run, L = stride, R = stride + 0.5, w = Math.PI * 2 * stride, sway = Math.sin(w), breathe = Math.sin(w * 1.3) * 0.03, amp = run * (0.72 + 0.28 * fast);
    // Ready stance: knees bent, on the toes, shifting from foot to foot.
    const shift = Math.sin(w * 2 + index) * 0.08 * still, mix = (key, t, rest) => gait(key, t) * amp + rest * still;
    let p = {
      lean: 0.12 + run * 0.1 + fast * 0.12 + still * 0.16, twist: Math.cos(w) * 0.2 * run, sway: sway * 0.05 * run + shift * 0.4, tilt: 0,
      lh: -mix('hip', L, 0.42 + shift), lk: mix('knee', L, 0.68 + shift), lf: mix('ankle', L, -0.2), rh: -mix('hip', R, 0.42 - shift), rk: mix('knee', R, 0.68 - shift), rf: mix('ankle', R, -0.2),
      la: Math.cos(w + 0.3) * 0.75 * amp - 0.1 - still * 0.25 + breathe, ra: -Math.cos(w + 0.3) * 0.75 * amp - 0.1 - still * 0.25 - breathe, lo: 0.2 + still * 0.28, ro: 0.2 + still * 0.28, le: -0.7 - run * 0.85, re: -0.7 - run * 0.85,
      nod: 0.1 + still * 0.14, sp: d.under ? 0.4 : 0.02 + still * 0.16, low: 0, air: 0, lift: run * 0.045 * Math.max(0, Math.cos(w * 2 - 2.6)),
    };
    let ease = 20;
    const set = (o) => { p = { ...p, lift: 0, twist: 0, sway: 0, lf: 0, rf: 0, ...o }; };
    if (d.role === 'keeper' && (d.state === 'windup' || d.state === 'swing')) {
      const out = d.state === 'swing' && d.t < 0.45;
      set({ lean: out ? 1.0 : 0.6, lh: out ? -1.5 : -0.9, lk: out ? 1.9 : 1.2, rh: out ? -0.7 : -0.9, rk: out ? 1.7 : 1.2, la: -1.6, ra: -1.6, lo: 0.3, ro: 0.3, le: -0.1, re: -0.1, lf: -0.3, rf: 0.3 });
    } else if (d.state === 'windup') set({ lean: 0.02, twist: -0.35, rh: 0.95, rk: 1.55, rf: 0.6, lh: -0.18, lk: 0.32, lf: -0.14, la: -0.9, ra: 0.8, lo: 0.8, ro: 0.55, le: -0.4, re: -0.7 });
    else if (d.state === 'swing') {
      ease = 34;
      if (d.hook) { // reach a foot round the ball, then drag it back
        if (d.t < 0.1) set({ lean: 0.1, rh: -1.45, rk: 0.1, rf: -0.4, lh: -0.5, lk: 0.95, lf: -0.4, la: 0.9, ra: -0.6, lo: 0.8, ro: 0.8, low: -0.18, air: 1 });
        else if (d.t < 0.45) set({ lean: 0.45, rh: 0.7, rk: 0.9, rf: 0.4, lh: -0.5, lk: 0.7, lf: -0.2, la: -0.8, ra: 0.6, lo: 0.8, ro: 0.8 });
      } else if (d.t < 0.3) set({ lean: -0.22, twist: 0.4, rh: -1.4, rk: 0.12, rf: 0.5, lh: 0.1, lk: 0.12, lf: 0.05, la: 0.85, ra: -0.7, lo: 0.95, ro: 0.8, le: -0.5, re: -0.4 });
    } else if (d.state === 'crouch') set({ lean: 0.6, lh: -1.1, lk: 1.5, lf: -0.4, rh: -0.3, rk: 1.25, rf: 0.2, la: 0.8, ra: 0.8 });
    else if (d.state === 'slide') set({ lean: -0.3, tilt: -0.78, low: -0.74, air: 1, rh: -0.82, rk: 0.06, rf: 0.25, lh: -0.55, lk: 1.75, lf: 0.6, la: 0.9, ra: 0.5, lo: 0.8, ro: 1.0, nod: 0.7 });
    else if (d.state === 'getup') { ease = 7; set({ lean: 0.55, lh: -1.45, lk: 1.75, lf: -0.3, rh: -0.05, rk: 1.75, rf: 0.7, la: -0.3, ra: -0.6 }); }
    else if (d.state === 'gutted') { ease = 6; set({ lean: 0.5, lh: -0.1, lk: 0.2, lf: -0.1, rh: -0.1, rk: 0.2, rf: -0.1, la: -2.6, ra: -2.6, lo: 0.45, ro: 0.45, le: -2.1, re: -2.1, nod: 0.5 }); }
    else if (d.state === 'cheer') { const j = Math.abs(Math.sin(w * 2.6 + index)); set({ lean: -0.1, lift: j * 0.3, la: -2.9, ra: -2.9, lo: 0.45, ro: 0.45, le: -0.25, re: -0.25, lk: 0.1 + j * 0.8, rk: 0.1 + j * 0.8, lh: -0.05 - j * 0.35, rh: -0.05 - j * 0.35, lf: j * 0.6, rf: j * 0.6, nod: -0.2 }); }
    else if (d.state === 'cast') { const q = Math.sin(d.t * 16) * 0.12; set({ lean: -0.1, la: -2.0 + q, ra: -2.0 - q, lo: 0.4, ro: 0.4, le: -0.45, re: -0.45, nod: 0.1, lh: -0.2, lk: 0.3, lf: -0.1, rh: 0.05, rk: 0.15, rf: -0.15 }); }
    else if (d.state === 'fallen') { const q = Math.sin(d.t * 22) * 0.6; set({ lean: 0.2, la: -2.5 + q, ra: -2.5 - q, lo: 0.7, ro: 0.7, le: -0.4, re: -0.4, lh: q, rh: -q, lk: 0.8, rk: 0.8, nod: -0.4, low: 0, air: 1 }); }
    if (ref) U.uGlowing.value = d.state === 'cast' ? 0.8 + d.t * 3 : 0.6;
    // A run is already smooth. Easing it would blunt the stride, so only changes of state are eased.
    const k = 1 - Math.exp(-(d.state === 'run' || !d.state ? 26 : ease) * dt);
    for (const key in pose) pose[key] += (p[key] - pose[key]) * k;

    group.position.set(d.x, d.y || 0, d.z); group.visible = !(d.y < -7.5); group.rotation.y = d.heading;
    const planted = Math.max(-reach(pose.lh, pose.lk, pose.lf), -reach(pose.rh, pose.rk, pose.rf)) + S.drop + pose.lift + 0.012;
    B.hips.position.y = planted * (1 - pose.air) + (S.rest + pose.low) * pose.air; B.hips.rotation.set(pose.tilt, pose.twist * 0.6, pose.sway);
    B.spine.rotation.set(pose.lean * 0.4, -pose.twist * 0.5, -pose.sway * 0.8); B.chest.rotation.set(pose.lean * 0.6, -pose.twist * 0.75, -pose.sway * 0.4);
    B.neck.rotation.set(pose.nod * 0.4 - pose.lean * 0.35, pose.twist * 0.3, 0); B.head.rotation.set(pose.nod * 0.6 - pose.lean * 0.35, pose.twist * 0.35, pose.sway * 0.3);
    B.hipL.rotation.set(pose.lh, 0, pose.sp - pose.sway); B.hipR.rotation.set(pose.rh, 0, -pose.sp - pose.sway); B.knL.rotation.set(pose.lk, 0, -pose.sp * 0.3); B.knR.rotation.set(pose.rk, 0, pose.sp * 0.3); B.anL.rotation.set(pose.lf, 0.1, -pose.sp * 0.6); B.anR.rotation.set(pose.rf, -0.1, pose.sp * 0.6);
    B.shL.rotation.set(pose.la, 0, pose.lo); B.shR.rotation.set(pose.ra, 0, -pose.ro); B.elL.rotation.set(pose.le, -0.35, 0); B.elR.rotation.set(pose.re, 0.35, 0); B.wrL.rotation.set(-0.12, 0, 0); B.wrR.rotation.set(-0.12, 0, 0);

    // Level of detail by how big the player is on screen. The gap between the two
    // thresholds stops anyone flickering back and forth on the boundary.
    if (camera) {
      const far = group.position.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360) / 0.6 / DETAIL.lod, near = far < (lod === 0 ? 9 : 7.5) ? 0 : far < (lod === 2 ? 27 : 31) ? 1 : 2;
      if (near !== lod) { lod = near; mesh.geometry = K.geometry(face, pieces, lod); }
    }
  }
  return {
    group, update, feet: [B.anL, B.anR],
    // See-through when standing between the camera and the ball.
    setGhost(on) { U.uGhost.value = on ? 0.8 : 0; },
    dispose() { mat.dispose(); S.skeleton.dispose(); },
  };
}
