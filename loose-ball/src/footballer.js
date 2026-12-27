import * as THREE from 'three';
import { SPELLS, BOSSES } from './sim.js';
import { DETAIL } from './assets.js';
import { kit, personMaterial, skeleton, SHADE } from './people.js';
import { strideLength, footAt, bodyAt, leg, smooth } from './gait.js';

// A footballer: a real human model, dressed by role and posed in code.
// main.js only uses { group, update(d, dt, camera), setGhost(on), dispose() }.

const LIME = '#19d65b'; // sprinters' boots and socks
export const SKIN = ['#7a4630', '#d9a07c', '#4a2c1e', '#c08558', '#96603f', '#e0ae8d', '#5e3825'];
export const HAIR = ['#0c0908', '#3a2212', '#090706', '#8f6430', '#16100c', '#5f2c12', '#0a0a0b'];
const FACE = [1, 0, 1, 2, 2, 0, 1], STYLE = ['crop', 'swept', null, 'crop', 'curls', 'swept', 'curls'];
const UP_BONES = ['hips', 'spine', 'chest', 'neck', 'head'], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const KICK = [-0.15, -0.085, 0, 0.13, 0.5]; // seconds from the ball: leg back, knee through, strike, follow through, down
const REST = { lean: 0, py: 0, cy: 0, roll: 0, sway: 0, tilt: 0, lh: 0, ls: 0, lk: 0, lf: 0, lr: 0, rh: 0, rs: 0, rk: 0, rf: 0, rr: 0, la: 0, ra: 0, lo: 0.12, ro: 0.12, le: -0.6, re: -0.6, nod: 0, low: 0, air: 0, lift: 0, x: 0, z: 0 };
// Worked out afresh for one player after another, so everyone shares these: the run, a strike, and any other pose.
const MOODS = { slide: 1.15, fist: 1.3, beaten: 1.05, blame: 1.2 }; // how long each lasts
const RUN = { ...REST }, STRIKE = { ...REST }, OTHER = { ...REST };
// out = from a towards b by k. Written out field by field, as a loop over names makes garbage for every number.
function blend(out, a, b, k) {
  out.lean = a.lean + (b.lean - a.lean) * k; out.py = a.py + (b.py - a.py) * k; out.cy = a.cy + (b.cy - a.cy) * k; out.roll = a.roll + (b.roll - a.roll) * k;
  out.sway = a.sway + (b.sway - a.sway) * k; out.tilt = a.tilt + (b.tilt - a.tilt) * k; out.lh = a.lh + (b.lh - a.lh) * k; out.ls = a.ls + (b.ls - a.ls) * k;
  out.lk = a.lk + (b.lk - a.lk) * k; out.lf = a.lf + (b.lf - a.lf) * k; out.lr = a.lr + (b.lr - a.lr) * k; out.rh = a.rh + (b.rh - a.rh) * k; out.rs = a.rs + (b.rs - a.rs) * k;
  out.rk = a.rk + (b.rk - a.rk) * k; out.rf = a.rf + (b.rf - a.rf) * k; out.rr = a.rr + (b.rr - a.rr) * k; out.la = a.la + (b.la - a.la) * k; out.ra = a.ra + (b.ra - a.ra) * k;
  out.lo = a.lo + (b.lo - a.lo) * k; out.ro = a.ro + (b.ro - a.ro) * k; out.le = a.le + (b.le - a.le) * k; out.re = a.re + (b.re - a.re) * k; out.nod = a.nod + (b.nod - a.nod) * k;
  out.low = a.low + (b.low - a.low) * k; out.air = a.air + (b.air - a.air) * k; out.lift = a.lift + (b.lift - a.lift) * k; out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k;
}
const BASE = ['head', 'arms', 'legs', 'eyes', 'jersey', 'shorts', 'socks', 'boots', 'soles'];

// Goalkeepers wear what they do.
const GLOVES = { '': '#e8b90c', line: '#1f6fe0', rush: '#7a35d8', dive: '#0aa59b' };
function dress(def, index, game) {
  const keeper = def.role === 'keeper', ref = def.role === 'ref', fb = game === 'football' && !ref, K = kit(fb ? 'football' : 'soccer'), magic = ref ? SPELLS[def.spell].color : null, skin = SKIN[index % 7];
  const giant = !!def.boss && !ref; const main = giant ? '#15181f' : keeper ? GLOVES[def.gk || ''] : ref ? '#101014' : fb ? '#132c78' : '#c8141c', other = giant ? '#c8141c' : keeper ? '#15181f' : ref ? '#26262e' : fb ? '#f0b429' : '#f3f3f0', sock = def.sprint ? LIME : main, boots = def.sprint ? LIME : ['#101116', '#eef0f2', '#12b5a6'][index % 3];
  const style = fb ? null : ref ? null : STYLE[index % 7], face = FACE[index % 7];
  return {
    K, face, pieces: [...BASE, keeper || ref ? 'gloves' : 'hands', ...(style ? ['hair_' + style] : []), ...(fb ? ['helmet', 'mask', 'strap'] : []), ...(ref ? ['hat', 'band'] : [])],
    look: {
      colors: { skin, jersey: main, shorts: keeper || giant ? '#15181f' : ref ? '#101014' : fb ? '#c9ced8' : '#efefec', socks: sock, boots, hair: HAIR[index % 7], eyes: '#fff6ee', helmet: '#e0a012', gloves: ref ? '#1a1a22' : giant ? '#c8141c' : '#f4f4f4', mask: '#c4c8d0', hat: '#20143c', band: ref ? magic : '#e8e8e8', sole: def.sprint ? '#f4f4f4' : '#1a1b20' },
      trim: { jersey: other, shorts: fb ? '#132c78' : giant ? '#c8141c' : keeper || ref ? '#101014' : main, socks: def.sprint ? '#101116' : other, boots: boots === '#eef0f2' ? '#101116' : '#f4f4f4', helmet: '#132c78', gloves: main },
      face, iris: ['#2e1a0e', '#4d6a7a', '#1f1109', '#4a3018', '#33200f', '#566b4a', '#24140b'][index % 7], hair: HAIR[index % 7], number: ref ? 0 : keeper ? 1 : index + 2, ink: keeper && !giant && !def.gk ? '#15181f' : '#fff', zebra: ref && game === 'football', glow: magic,
    },
  };
}

export function createFootballer(def, index, game = 'soccer') {
  const { K, face, pieces, look } = dress(def, index, game), ref = def.role === 'ref', mat = personMaterial(K, look), U = mat.userData.u;
  const S = skeleton(K, face), B = S.bones, size = def.boss ? BOSSES[def.boss].size : 1 + (((index * 37) % 9) - 4) * 0.008, group = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(K.geometry(face, pieces, 1), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = SHADE;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9); // covers every pose
  group.add(mesh); S.attach(mesh); group.scale.setScalar(size);

  for (const n of UP_BONES) B[n].rotation.order = 'YXZ'; // turn first, then lean the way you are facing

  // Pose values ease toward their targets, so states blend into each other.
  // h hip, s leg out to the side, k knee, f foot, r foot roll, a arm, o arm out, e elbow, l left, r right.
  // low and air: height of the hips, when standing on the lower foot is not what sets it. x and z shift the hips.
  const pose = { ...REST };
  // Nobody runs quite like anybody else.
  const own = (k) => (((index * 7919 + k * 104729) % 97) / 48.5) - 1, mine = { stride: 1 + own(1) * 0.05, arms: 1 + own(2) * 0.16, elbow: own(3) * 0.14, out: own(4) * 0.05, lean: own(5) * 0.025, toes: 0.1 + own(6) * 0.06 };
  let stride, clock, last, yaw, since, before, plant, lod = 1, dive = 1, mood = '', moodAt = 0;
  const push = { x: 0, z: 0 }, target = new THREE.Vector3(), turn = new THREE.Quaternion(), tip = new THREE.Euler(0, 0, 0, 'YXZ'), at = {}, body = {}, bend = {};

  // Bones are only worked out once a frame, here, and not at all for players nobody can see.
  const place = group.updateMatrixWorld; group.updateMatrixWorld = () => {}; const body3 = new THREE.Sphere(new THREE.Vector3(), 2.1 * (def.boss ? size : 1));

  // Height of the lowest point of a foot below the hip joint.
  const reach = (h, k, f) => { const a = pose.tilt + h, b = a + k, c = b + f, y = -(S.thigh * Math.cos(a) + S.shin * Math.cos(b)); return Math.min(y - S.ankle * Math.cos(c) + 0.07 * Math.sin(c), y - S.ankle * Math.cos(c) - 0.16 * Math.sin(c)); };

  // Points one leg of pose p at an ankle position in the player's own space.
  function aim(p, side, x, y, z, pitch, grip, flex) {
    const hip = side > 0 ? B.hipL : B.hipR, n = side > 0 ? 'l' : 'r';
    target.set(x - p.x, y - (S.rest + p.low), z - p.z).applyQuaternion(turn).sub(hip.position); leg(target.x, target.y, target.z, S.thigh, S.shin, bend);
    p[n + 'h'] = bend.h; p[n + 's'] = bend.s; p[n + 'k'] = bend.k; const shin = p.tilt + bend.h + bend.k;
    p[n + 'f'] = clamp(mix(flex, pitch - shin, grip), -0.65, 1); p[n + 'r'] = -(bend.s + p.sway + p.roll) * grip;
  }
  // Back to how a player starts a match, so trying again does not mean making everyone again.
  function reset() { blend(pose, REST, REST, 0); stride = index * 0.37; clock = index * 1.7; last = null; yaw = plant = 0; since = 1; before = mood = ''; push.x = push.z = 0; U.uGhost.value = U.uFrost.value = U.uFire.value = 0; group.visible = true; }
  reset();
  const settle = (p) => turn.setFromEuler(tip.set(p.tilt, p.py, p.sway + p.roll)).invert();

  // view: { sees(sphere), x, z }, where x and z are the middle of the shadow map.
  function update(d, dt, camera, view, ball) {
    body3.center.set(d.x, (d.y || 0) + (def.boss ? size : 1), d.z); group.visible = !(d.y < -7.5) && (!view || Math.hypot(d.x - view.x, d.z - view.z) < 24 || view.sees(body3));
    if (!group.visible) { group.position.set(d.x, d.y || 0, d.z); if (last) { last.vx = d.vx; last.vz = d.vz; last.heading = d.heading; } push.x = push.z = plant = 0; since = 1; before = d.state; return; }
    // How the body is really moving, in its own frame: along, sideways, turning, speeding up.
    const c = Math.cos(d.heading), n = Math.sin(d.heading), v = Math.hypot(d.vx, d.vz) / size, vs = (d.vx * c - d.vz * n) / size, vf = (d.vx * n + d.vz * c) / size;
    if (!last) last = { vx: d.vx, vz: d.vz, heading: d.heading };
    const h = Math.max(dt, 1e-4), near = 1 - Math.exp(-9 * dt), gx = clamp((d.vx - last.vx) / h, -14, 14), gz = clamp((d.vz - last.vz) / h, -14, 14), turning = Math.min(6, Math.abs(Math.atan2(Math.sin(d.heading - last.heading), Math.cos(d.heading - last.heading))) / h);
    if (dt > 0) { push.x += (gx * c - gz * n - push.x) * near; push.z += (gx * n + gz * c - push.z) * near; last.vx = d.vx; last.vz = d.vz; last.heading = d.heading; }
    clock += dt; const shuffle = Math.min(1.5, turning * 0.45) * (1 - smooth(0.8, 2.5, v)); // small steps to turn on the spot
    stride += (v / (strideLength(v) * mine.stride) + shuffle) * dt;
    const go = Math.max(smooth(0.1, 1.1, v), smooth(0.2, 1, shuffle)), idle = 1 - go, breathe = Math.sin(clock * 1.9);

    // Moving sideways, the hips turn toward the run while the shoulders stay on the ball. Moving back, they square up.
    const way = v > 0.05 ? Math.atan2(vs, vf) : 0, away = Math.abs(way) > 1.9, want = (away ? clamp(way - Math.sign(way) * Math.PI, -0.45, 0.45) : clamp(way * 0.9, -0.85, 0.85)) * smooth(0.5, 2, v);
    yaw += (want - yaw) * (1 - Math.exp(-10 * dt)); const forward = Math.cos(way - yaw), ux = v > 0.05 ? vs / v : 0, uz = v > 0.05 ? vf / v : 1;
    bodyAt(stride, v, body); const lf = clamp(push.z / 9.8, -0.9, 0.9), ls = clamp(push.x / 9.8, -0.9, 0.9), fast = smooth(1, 4, v);
    const reverse = away ? -0.4 : 1, front = body.front, lean = mix(0.34, body.lean * reverse + mine.lean + lf * 0.42, go);
    let p = RUN;
    p.tilt = lean * 0.38; p.lean = lean * 0.62; p.py = yaw + body.pelvis * go; p.cy = -yaw + body.chest * go; p.roll = -ls * 0.42 * go; p.sway = body.drop * go + Math.sin(clock * 0.9) * 0.02 * idle;
    p.la = body.la * mine.arms * go + (-0.25 + breathe * 0.02) * idle; p.ra = body.ra * mine.arms * go + (-0.25 - breathe * 0.02) * idle; p.lo = p.ro = mix(0.42, 0.17 + mine.out + Math.abs(ls) * 0.35, go);
    p.le = mix(-0.95, body.le + mine.elbow, go); p.re = mix(-0.95, body.re + mine.elbow, go); p.nod = mix(0.16, 0.04, go); p.air = 1; p.lift = 0;
    p.low = mix(0.885 + breathe * 0.004, body.hip - Math.hypot(lf, ls) * 0.05, go) + S.drop - S.rest; p.x = ls * 0.2 * go + Math.sin(clock * 0.9) * 0.025 * idle + body.sway * go; p.z = lf * 0.16 * go - 0.03 * idle;
    settle(p); const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const side of [1, -1]) {
      footAt(stride + (side > 0 ? 0 : 0.5), v, forward, at); const wide = body.width * side + (1 - Math.abs(forward)) * side * 0.05, still = side * 0.17, q = at.f * Math.min(1, v / 0.6);
      aim(p, side, mix(still, ux * q + fx * at.foot + fz * wide, go), mix(0.078, at.up, go), mix(side * 0.07, uz * q + fz * at.foot - fx * wide, go), at.pitch * go, mix(1, at.grip, go), at.flex);
    }
    const running = p, armed = d.windup || 0.4, gliding = v * dt; if (d.state !== 'windup' && d.state !== 'swing') plant = 0; else if (d.t > armed * 0.45 || d.state === 'swing') plant += gliding;
    let ease = 20;
    const set = (o) => { p = OTHER; blend(p, running, running, 0); p.lift = p.py = p.cy = p.sway = p.roll = p.tilt = p.low = p.air = p.x = p.z = p.lf = p.rf = 0; p.ls = p.rr = 0.02; p.rs = p.lr = -0.02; for (const k in o) p[k] = o[k]; };
    // How they feel about it, shown over an ordinary run. It waits for a kick to be over, and any new tackle ends it.
    if (mood && d.state === 'run') { moodAt += dt; if (moodAt > MOODS[mood]) { if (mood === 'slide') before = ''; mood = ''; } } else if (mood && d.state !== 'swing') mood = '';
    if (mood && d.state === 'run' && moodAt > 0) {
      const t = moodAt, e = smooth(0, 0.16, t) * (1 - smooth(MOODS[mood] - 0.3, MOODS[mood], t));
      if (mood === 'slide' && t > 0.2) { ease = 13; const w = smooth(0.25, 0.6, t); set({ tilt: -0.3 * w, lean: -0.12, lh: 0.02, rh: 0.02, lk: 1.6 + 0.3 * w, rk: 1.6 + 0.3 * w, lf: 1, rf: 1, ls: 0.12, rs: -0.12, la: -0.5 - 1.3 * w, ra: -0.5 - 1.3 * w, lo: 1.05, ro: 1.05, le: -0.35, re: -0.35, nod: -0.25, lift: 0.045 }); }
      else if (mood === 'slide') { p.la = mix(p.la, -0.5, e); p.ra = mix(p.ra, -0.5, e); p.lo = mix(p.lo, 1.05, e); p.ro = mix(p.ro, 1.05, e); p.le = mix(p.le, -0.35, e); p.re = mix(p.re, -0.35, e); }
      else if (mood === 'fist') { const j = Math.sin(t * 15) * 0.28; p.ra = mix(p.ra, -2.65 + j, e); p.ro = mix(p.ro, 0.32, e); p.re = mix(p.re, -0.75 - j, e); p.nod -= 0.12 * e; }
      else if (mood === 'beaten') { const up = 1 - smooth(0.42, 0.62, t); p.la = mix(p.la, mix(0.15, -2.5, up), e); p.ra = mix(p.ra, mix(0.15, -2.5, up), e); p.lo = mix(p.lo, mix(0.35, 0.55, up), e); p.ro = mix(p.ro, mix(0.35, 0.55, up), e); p.le = mix(p.le, mix(-0.3, -0.7, up), e); p.re = mix(p.re, mix(-0.3, -0.7, up), e); p.lean += (0.32 - 0.4 * up) * e; p.nod += (0.42 - 0.6 * up) * e; }
      else { const shake = Math.sin(t * 13) * 0.05; p.la = mix(p.la, -0.85 + shake, e); p.ra = mix(p.ra, -0.85 - shake, e); p.lo = mix(p.lo, 0.8, e); p.ro = mix(p.ro, 0.8, e); p.le = mix(p.le, -0.75, e); p.re = mix(p.re, -0.75, e); p.lean -= 0.1 * e; p.nod -= 0.1 * e; }
    } else if (d.role === 'keeper' && (d.state === 'windup' || d.state === 'swing')) {
      const out = d.state === 'swing' && d.t < 0.45;
      set({ lean: out ? 1.0 : 0.6, lh: out ? -1.5 : -0.9, lk: out ? 1.9 : 1.2, rh: out ? -0.7 : -0.9, rk: out ? 1.7 : 1.2, la: -1.6, ra: -1.6, lo: 0.3, ro: 0.3, le: -0.1, re: -0.1, lf: -0.3, rf: 0.3 });
    } else if (d.state === 'dive') { // down and across, both hands behind the ball, then flat along the grass
      const s = d.dive, l = s > 0, up = d.t < 0.1; ease = up ? 26 : 18;
      if (up) set({ lean: 0.5, roll: -s * 0.25, low: -0.24, air: 1, lh: -0.9, rh: -0.9, lk: 1.3, rk: 1.3, ls: 0.2, rs: -0.2, la: -0.8, ra: -0.8, lo: 0.6, ro: 0.6, le: -0.5, re: -0.5 });
      else set({ lean: 0.12, roll: -s * 1.42, low: -(0.68 - 0.24 * Math.max(0, 1 - (d.t - 0.1) / 0.34)), air: 1, x: s * 0.35, lh: l ? -0.15 : -0.75, lk: l ? 0.25 : 1.1, rh: l ? -0.75 : -0.15, rk: l ? 1.1 : 0.25, lf: 0.7, rf: 0.7, la: l ? -2.95 : -2.6, ra: l ? -2.6 : -2.95, lo: 0.15, ro: 0.15, le: -0.12, re: -0.12, nod: 0 });
    } else if (d.state === 'stomp') { // the knee comes right up, and the boot comes down
      ease = 22; const t = d.t; if (t < 0.6) set({ lean: -0.12, rh: -1.75, rk: 1.7, rf: 0.1, lh: 0.02, lk: 0.08, la: -0.5, ra: -0.9, lo: 1.15, ro: 1.15, le: -0.5, re: -0.5, nod: 0.25 }); else set({ lean: 0.55, rh: -0.75, rk: 0.75, rf: 0, lh: -0.35, lk: 0.7, lf: -0.3, la: 0.55, ra: 0.55, lo: 0.75, ro: 0.75, le: -0.4, re: -0.4, nod: 0.2 });
    } else if (d.boss === 'tall' && d.state === 'swing' && ball && d.t < 0.45 && ball.y > 1.2) { ease = 30; set({ lean: d.t < 0.1 ? -0.3 : 0.55, lift: Math.sin(Math.min(1, d.t / 0.4) * Math.PI) * 0.22, la: 0.6, ra: 0.6, lo: 0.8, ro: 0.8, lk: 0.7, rk: 0.9, lh: -0.1, rh: 0.1, lf: 0.5, rf: 0.5, nod: d.t < 0.1 ? -0.5 : 0.7 });
    } else if (d.dummy) { set({ ls: 0.2, rs: -0.2, lh: -0.12, rh: -0.12, lk: 0.2, rk: 0.2, lf: -0.1, rf: -0.1, lo: 0.55, ro: 0.55, la: -0.3, ra: -0.3, le: -0.7, re: -0.7, lean: 0.18, nod: 0.35 });
    } else if (d.hook && d.state === 'windup') { // flat out beside the ball, getting an arm across
      p.lo += 0.35; p.ro += 0.35; p.lean += 0.1;
    } else if (!d.hook && (d.state === 'windup' || (d.state === 'swing' && d.t < 0.5))) {
      // A strike: run in, plant the left foot, draw the right leg back, whip it through the ball. The boot arrives as windup ends.
      const q = d.state === 'windup' ? d.t - armed : d.t, w = smooth(-armed * 0.72, -armed * 0.36, q) * (1 - smooth(0.3, 0.5, q)); ease = 70;
      let i = 0; while (i < 3 && q > KICK[i + 1]) i++; const x = smooth(KICK[i], KICK[i + 1], q), key = (a, b, c, d, e) => (i === 0 ? mix(a, b, x) : i === 1 ? mix(b, c, x) : i === 2 ? mix(c, d, x) : mix(d, e, x));
      const s = STRIKE; s.lift = 0; s.tilt = key(-0.02, 0.05, -0.1, -0.16, 0); s.lean = key(0.05, 0.12, 0.3, 0.32, 0.2); s.py = key(-0.42, -0.3, 0.2, 0.42, 0.1); s.cy = key(0.75, 0.6, -0.3, -0.72, -0.1); s.roll = key(0.12, 0.16, 0.16, 0.08, 0); s.sway = 0;
        s.la = key(0.7, 0.55, -0.35, -0.75, -0.2); s.ra = key(-0.5, -0.4, 0.35, 0.7, 0.2); s.lo = key(1.15, 1.15, 0.8, 0.5, 0.3); s.ro = key(0.45, 0.5, 0.6, 0.6, 0.3); s.le = key(-0.35, -0.35, -0.5, -0.8, -1); s.re = key(-1, -0.9, -0.7, -0.6, -0.9); s.nod = key(0.4, 0.45, 0.45, 0.2, 0.1); s.low = 0.9 + key(0, -0.03, -0.02, 0.03, 0) + S.drop - S.rest; s.air = 1; s.x = 0.05; s.z = 0;
      settle(s); const f = clamp(0.3 - plant, -0.42, 0.34), heel = smooth(0.12, -0.42, f) * 0.6; aim(s, 1, 0.13, 0.078 + 0.12 * Math.sin(heel), f + 0.02 * heel, heel, 1, 0);
      s.rh = key(0.62, 0.35, -0.55, -1.3, -0.5); s.rk = key(1.5, 1.75, 0.3, 0.12, 0.7); s.rf = key(0.6, 0.7, 0.65, 0.5, 0); s.rs = key(-0.3, -0.32, -0.08, 0.16, 0); s.rr = 0;
      p = OTHER; blend(p, running, s, w);
    }
    else if (d.state === 'swing') {
      ease = 34;
      if (d.hook) { // reach a foot round the ball, then drag it back
        if (d.t < 0.1) set({ lean: 0.1, rh: -1.45, rk: 0.1, rf: -0.4, lh: -0.5, lk: 0.95, lf: -0.4, la: 0.9, ra: -0.6, lo: 0.8, ro: 0.8, low: -0.18, air: 1 });
        else if (d.t < 0.45) set({ lean: 0.45, rh: 0.7, rk: 0.9, rf: 0.4, lh: -0.5, lk: 0.7, lf: -0.2, la: -0.8, ra: 0.6, lo: 0.8, ro: 0.8 });
      }
    } else if (d.state === 'crouch') set({ lean: 0.6, lh: -1.1, lk: 1.5, lf: -0.4, rh: -0.3, rk: 1.25, rf: 0.2, la: 0.8, ra: 0.8 });
    else if (d.state === 'slide') set({ lean: -0.3, tilt: -0.78, low: -0.74, air: 1, rh: -0.82, rk: 0.06, rf: 0.25, lh: -0.55, lk: 1.75, lf: 0.6, la: 0.9, ra: 0.5, lo: 0.8, ro: 1.0, nod: 0.7 });
    else if (d.state === 'getup') { ease = 7; set({ lean: 0.55, lh: -1.45, lk: 1.75, lf: -0.3, rh: -0.05, rk: 1.75, rf: 0.7, la: -0.3, ra: -0.6, low: -0.41, air: 1 }); }
    else if (d.role === 'keeper' && d.state === 'gutted' && before === 'gutted' && since < 0.55) { // beaten: a full stretch toward the ball, too late
      ease = 16; if (since < dt * 1.5) dive = Math.sign((ball.x - d.x) * Math.cos(d.heading) - (ball.z - d.z) * Math.sin(d.heading)) || 1; const l = dive > 0; set({ lean: 0.35, roll: -dive * 0.55, x: dive * 0.3, la: l ? -1.9 : -0.6, ra: l ? -0.6 : -1.9, lo: l ? 1.1 : 0.5, ro: l ? 0.5 : 1.1, le: l ? -0.1 : -0.7, re: l ? -0.7 : -0.1, lh: l ? -0.9 : -0.1, lk: l ? 1.1 : 0.15, rh: l ? -0.1 : -0.9, rk: l ? 0.15 : 1.1, ls: 0.25, rs: -0.25 });
    } else if (d.state === 'gutted' && d.role !== 'keeper' && before === 'gutted' && since < (index % 5) * 0.11) { /* it takes a moment to sink in */ }
    else if (d.role === 'keeper' && d.state === 'run' && ball && Math.hypot(ball.x - d.x, ball.z - d.z) < 9) { p.le = p.re = -0.75; p.la = p.ra = -0.35; p.lo = p.ro = 0.6; p.lean += 0.16; } // set, hands ready
    else if (d.state === 'gutted' && d.role !== 'keeper' && index % 4) { // everyone takes it differently
      ease = 6; const sag = Math.sin(clock * 1.6) * 0.02;
      if (index % 4 === 1) set({ lean: 0.95 + sag, lh: -0.5, lk: 0.7, lf: -0.2, rh: -0.5, rk: 0.7, rf: -0.2, ls: 0.12, rs: -0.12, la: -0.95, ra: -0.95, lo: 0.12, ro: 0.12, le: -0.12, re: -0.12, nod: 0.45 }); // bent double, hands on knees
      else if (index % 4 === 2) set({ lean: 0.75 + sag, lh: 0.02, rh: 0.02, lk: 1.6, rk: 1.6, lf: 1, rf: 1, ls: 0.1, rs: -0.1, la: -0.5, ra: -0.5, lo: 0.1, ro: 0.1, le: -0.35, re: -0.35, nod: 0.7, lift: 0.045 }); // down on their knees
      else { const down = smooth(0.7, 1.2, since); set({ lean: mix(-0.12, 0.25, down), la: mix(-0.9, 0.1, down), ra: mix(-0.9, 0.1, down), lo: mix(0.95, 0.2, down), ro: mix(0.95, 0.2, down), le: mix(-0.6, -0.2, down), re: mix(-0.6, -0.2, down), lh: -0.06, lk: 0.12, rh: 0.02, rk: 0.1, nod: mix(-0.3, 0.6, down) }); } // arms out in disbelief, then they drop
    }
    else if (d.state === 'gutted') { ease = 6; set({ lean: 0.5, lh: -0.1, lk: 0.2, lf: -0.1, rh: -0.1, rk: 0.2, rf: -0.1, la: -2.6, ra: -2.6, lo: 0.45, ro: 0.45, le: -2.1, re: -2.1, nod: 0.5 }); }
    else if (d.state === 'cheer') { const j = Math.abs(Math.sin(clock * 5.5 + index)); set({ lean: -0.1, lift: j * 0.3, la: -2.9, ra: -2.9, lo: 0.45, ro: 0.45, le: -0.25, re: -0.25, lk: 0.1 + j * 0.8, rk: 0.1 + j * 0.8, lh: -0.05 - j * 0.35, rh: -0.05 - j * 0.35, lf: j * 0.6, rf: j * 0.6, nod: -0.2 }); }
    else if (d.state === 'cast') { const q = Math.sin(d.t * 16) * 0.12; set({ lean: -0.1, la: -2.0 + q, ra: -2.0 - q, lo: 0.4, ro: 0.4, le: -0.45, re: -0.45, nod: 0.1, lh: -0.2, lk: 0.3, lf: -0.1, rh: 0.05, rk: 0.15, rf: -0.15 }); }
    else if (d.state === 'fallen') { const q = Math.sin(d.t * 22) * 0.6; set({ lean: 0.2, la: -2.5 + q, ra: -2.5 - q, lo: 0.7, ro: 0.7, le: -0.4, re: -0.4, lh: q, rh: -q, lk: 0.8, rk: 0.8, nod: -0.4, low: 0, air: 1 }); }
    // Caught with the ball at his feet: they shoot apart, too late, and he folds up looking for it between his knees.
    if (d.open && d.state !== 'swing' && d.state !== 'fallen') { ease = 34; set({ ls: 0.3, rs: -0.3, lh: -0.2, rh: -0.2, lk: 0.3, rk: 0.3, lf: -0.1, rf: -0.1, lean: 0.6, nod: 0.75, la: 0.2, ra: 0.2, lo: 0.75, ro: 0.75, le: -0.5, re: -0.5 }); }
    if (ref) U.uGlowing.value = d.state === 'cast' ? 0.8 + d.t * 3 : 0.6;
    // Changes of state are eased. A run is already smooth, and easing it would drag the planted
    // foot, so the easing fades out once the player is back in stride.
    since = d.state === before ? since + dt : 0; before = d.state;
    const k = p === running ? Math.max(1 - Math.exp(-11 * dt), smooth(0.1, 0.4, since)) : 1 - Math.exp(-ease * dt);
    blend(pose, pose, p, k);

    group.position.set(d.x, d.y || 0, d.z); group.rotation.y = d.heading;
    const planted = Math.max(-reach(pose.lh, pose.lk, pose.lf), -reach(pose.rh, pose.rk, pose.rf)) + S.drop + pose.lift + 0.012;
    const { py, cy, roll, sway } = pose, level = -(py + cy);
    B.hips.position.set(pose.x, planted * (1 - pose.air) + (S.rest + pose.low) * pose.air, pose.z); B.hips.rotation.set(pose.tilt, py, sway + roll);
    B.spine.rotation.set(pose.lean * 0.4, cy * 0.4, -sway * 0.9); B.chest.rotation.set(pose.lean * 0.6, cy * 0.6, -sway * 0.5);
    const up = pose.nod - (pose.lean + pose.tilt) * 0.7; // eyes stay level and on the ball
    B.neck.rotation.set(up * 0.4, level * 0.45, -roll * 0.35); B.head.rotation.set(up * 0.6, level * 0.55, sway * 0.4 - roll * 0.35);
    B.hipL.rotation.set(pose.lh, 0, pose.ls); B.hipR.rotation.set(pose.rh, 0, pose.rs); B.knL.rotation.set(pose.lk, 0, 0); B.knR.rotation.set(pose.rk, 0, 0); B.anL.rotation.set(pose.lf, mine.toes, pose.lr); B.anR.rotation.set(pose.rf, -mine.toes, pose.rr);
    B.shL.rotation.set(pose.la, -0.25, pose.lo); B.shR.rotation.set(pose.ra, 0.25, -pose.ro); B.elL.rotation.set(pose.le, -0.3, 0); B.elR.rotation.set(pose.re, 0.3, 0); B.wrL.rotation.set(-0.12, 0, 0); B.wrR.rotation.set(-0.12, 0, 0);

    // Level of detail by how big the player is on screen. The gap between the two
    // thresholds stops anyone flickering back and forth on the boundary.
    if (camera) {
      const far = group.position.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360) / 0.6 / DETAIL.lod / (def.boss ? size : 1), close = far < (lod === 0 ? 9 : 7.5) ? 0 : far < (lod === 2 ? 27 : 31) ? 1 : 2;
      if (close !== lod) { lod = close; mesh.geometry = K.geometry(face, pieces, lod); }
    }
    place.call(group, true); S.solve(); S.place('anL', group.matrixWorld); S.place('anR', group.matrixWorld);
  }
  return {
    group, update, reset, cycle: () => { const v = Math.hypot(last.vx, last.vz) / size; return (strideLength(v) * mine.stride) / Math.max(0.5, v); }, feet: [B.anL, B.anR],
    act(m, wait = 0) { mood = m; moodAt = -wait; }, kneeling: () => mood === 'slide' && moodAt > 0.35,
    // See-through when standing between the camera and the ball.
    setFrost(k) { U.uFrost.value = k; }, setFire(k) { U.uFire.value = k; }, size, setGhost(on) { U.uGhost.value = on ? 0.8 : 0; },
    dispose() { mat.dispose(); S.skeleton.dispose(); },
  };
}
