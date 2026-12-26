import * as THREE from 'three';
import { surface, canvasTexture } from './materials.js';
import { SPELLS } from './sim.js';

// A 1.82 m footballer built from simple parts and posed in code.
// To use a rigged model instead, return the same shape from createFootballer():
// { group, update(d, dt), setGhost(on) }. Nothing else touches the parts.

const cap = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 5, seg);
const G = {
  torso: cap(0.2, 0.3, 16), hips: cap(0.175, 0.08, 16), head: new THREE.SphereGeometry(0.125, 20, 16),
  hair: new THREE.SphereGeometry(0.136, 20, 10, 0, Math.PI * 2, 0, 1.45), bun: new THREE.SphereGeometry(0.06, 12, 10),
  neck: new THREE.CylinderGeometry(0.055, 0.06, 0.12, 10), sleeve: cap(0.068, 0.15), arm: cap(0.046, 0.24), hand: new THREE.SphereGeometry(0.055, 10, 8),
  glove: new THREE.SphereGeometry(0.085, 10, 8), short: cap(0.105, 0.2), thigh: cap(0.075, 0.28), shin: cap(0.062, 0.3),
  boot: cap(0.055, 0.17), eye: new THREE.SphereGeometry(0.017, 8, 6), helmet: new THREE.SphereGeometry(0.172, 22, 16, 0, Math.PI * 2, 0, 1.95), bar: new THREE.TorusGeometry(0.155, 0.011, 6, 18, Math.PI), pad: new THREE.SphereGeometry(0.15, 14, 10), hat: new THREE.ConeGeometry(0.12, 0.36, 16), brim: new THREE.CylinderGeometry(0.21, 0.22, 0.02, 24), brow: new THREE.BoxGeometry(0.05, 0.012, 0.02), number: new THREE.PlaneGeometry(0.26, 0.26),
};
const LIME = '#c6ff1a'; // sprinters' boots and socks
const SKIN = ['#8d5a3b', '#f0c3a0', '#5c3a28', '#d79f74', '#b97b52', '#f3cfb4', '#6f452e'];
const HAIR = ['#1c1512', '#6b3f1f', '#15110f', '#d9a441', '#2a1c14', '#a5481f', '#111'];

let zebra; const stripes = () => (zebra ??= canvasTexture(256, 8, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff' : '#111'; c.fillRect(i * 16, 0, 16, 8); } }));
const merged = new Map(); // shape -> geometry, shared by every player with that shape

function mergeRig(shape, group, parts, bones, mats) {
  group.updateMatrixWorld(true);
  if (!merged.has(shape)) {
    const pos = [], nor = [], uv = [], skin = [], weight = [], idx = [], geo = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    mats.forEach((mat, mi) => {
      const start = idx.length;
      for (const p of parts) {
        if (p.material !== mat) continue;
        const a = p.geometry.attributes, base = pos.length / 3, bone = bones.indexOf(p.parent); nm.getNormalMatrix(p.matrixWorld);
        for (let i = 0; i < a.position.count; i++) {
          pos.push(...v.fromBufferAttribute(a.position, i).applyMatrix4(p.matrixWorld)); nor.push(...v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize());
          uv.push(a.uv.getX(i), a.uv.getY(i)); skin.push(bone, 0, 0, 0); weight.push(1, 0, 0, 0);
        }
        for (let i = 0; i < p.geometry.index.count; i++) idx.push(base + p.geometry.index.getX(i));
      }
      if (idx.length > start) geo.addGroup(start, idx.length - start, mi);
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4)); geo.setIndex(idx);
    merged.set(shape, geo);
  }
  for (const p of parts) p.removeFromParent();
  const mesh = new THREE.SkinnedMesh(merged.get(shape), mats);
  mesh.castShadow = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7); // covers every pose
  group.add(mesh); group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  return mesh;
}

export function createFootballer(def, index, game = 'soccer') {
  const grid = game === 'football'; // helmet, pads and different colours
  const keeper = def.role === 'keeper', ref = def.role === 'ref', magic = ref ? SPELLS[def.spell].color : '#fff', mats = [];
  const mat = (slot, opts) => { const m = surface(slot, { transparent: true, ...opts }); mats.push(m); return m; };
  const M = {
    top: mat(keeper ? 'keeperJersey' : ref ? 'refJersey' : 'jersey', { color: keeper ? '#f2c414' : ref ? '#17171c' : grid ? '#1d3a8f' : '#e23a3a', ...(ref && grid && { map: stripes(), color: '#fff' }) }),
    shorts: mat('shorts', { color: keeper ? '#1f2430' : ref ? '#17171c' : grid ? '#c9cfda' : '#fff' }), helmet: mat('helmet', { color: '#f0b429', roughness: 0.25 }), socks: mat('socks', { color: def.sprint ? LIME : keeper ? '#f2c414' : ref ? '#17171c' : grid ? '#1d3a8f' : '#e23a3a' }),
    boots: mat('boots', { color: def.sprint ? LIME : ['#16181d', '#f4f4f4', '#2bd1c2'][index % 3], roughness: 0.4 }),
    skin: mat('skin', { color: SKIN[index % 7], roughness: 0.65 }), hair: mat('hair', { color: HAIR[index % 7] }),
    gloves: mat('gloves', { color: magic, ...(ref && { emissive: magic, emissiveIntensity: 0.6 }) }), hat: mat('hat', { color: '#2a1a4a' }), numberless: mat('facemask', { color: '#e8ebf0', roughness: 0.3 }), eyes: mat('eyes', { color: '#111', roughness: 0.2 }),
    number: mat('number', { map: canvasTexture(128, 128, (c) => {
      c.fillStyle = keeper ? '#1f2430' : '#fff'; c.font = '700 108px "Barlow Condensed", Impact, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ref ? '' : keeper ? 1 : index + 2, 64, 70);
    }), alphaTest: 0.4 }),
  };
  // Parts are only placeholders for building the shape. mergeRig() then joins them
  // into one skinned mesh, which is far cheaper to draw with a full pitch.
  const parts = [], bones = [];
  const part = (parent, geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); parts.push(o); return o;
  };
  const joint = (parent, x, y, z = 0) => { const o = new THREE.Bone(); bones.push(o); o.position.set(x, y, z); parent.add(o); return o; };

  const group = new THREE.Group(), body = joint(group, 0, 0.92);
  const chest = joint(body, 0, 0.06);
  part(body, G.hips, M.shorts).scale.set(1, 1, 0.8);
  part(chest, G.torso, M.top, 0, 0.3).scale.set(1, 1, 0.74);
  part(chest, G.number, M.number, 0, 0.36, -0.156).rotation.y = Math.PI;
  part(chest, G.neck, M.skin, 0, 0.66);
  const head = joint(chest, 0, 0.78);
  part(head, G.head, M.skin).scale.set(0.92, 1.12, 1);
  part(head, G.hair, M.hair, 0, 0.022, -0.014).rotation.x = -0.35;
  if (index % 3 === 1) part(head, G.bun, M.hair, 0, 0.1, -0.13);
  if (grid && !ref) {
    part(head, G.helmet, M.helmet, 0, 0.03, -0.02).rotation.x = -0.5;
    for (const y of [-0.035, -0.09]) part(head, G.bar, M.numberless, 0, y, 0.03).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) part(chest, G.pad, M.top, s * 0.2, 0.56).scale.set(1.15, 0.8, 1.1);
  }
  if (ref) { part(head, G.brim, M.hat, 0, 0.09, -0.01); part(head, G.hat, M.hat, 0, 0.27, -0.02).rotation.x = -0.12; part(head, G.brim, M.gloves, 0, 0.115, -0.01).scale.set(0.58, 1.6, 0.58); }
  for (const s of [-1, 1]) {
    part(head, G.eye, M.eyes, s * 0.045, 0.012, 0.115);
    part(head, G.brow, M.hair, s * 0.047, 0.048, 0.116).rotation.z = s * 0.3;
  }
  const limb = (s) => {
    const shoulder = joint(chest, s * 0.235, 0.5), elbow = joint(shoulder, 0, -0.27);
    part(shoulder, G.sleeve, M.top, 0, -0.09); part(shoulder, G.arm, M.skin, 0, -0.17); part(elbow, G.arm, M.skin, 0, -0.12);
    part(elbow, keeper || ref ? G.glove : G.hand, keeper || ref ? M.gloves : M.skin, 0, -0.29);
    const hip = joint(body, s * 0.12, -0.02), knee = joint(hip, 0, -0.43);
    part(hip, G.short, M.shorts, 0, -0.12); part(hip, G.thigh, M.skin, 0, -0.24); part(knee, G.shin, M.socks, 0, -0.2);
    part(knee, G.boot, M.boots, 0, -0.4, 0.06).rotation.x = Math.PI / 2;
    return { s, shoulder, elbow, hip, knee };
  };
  const L = limb(1), R = limb(-1);
  const mesh = mergeRig(`${game}${def.role === 'keeper' || ref ? def.role : 'player'}${index % 3 === 1}`, group, parts, bones, mats);

  // Pose values ease toward their targets, so states blend into each other.
  const pose = { lean: 0, drop: 0, tilt: 0, lh: 0, lk: 0, rh: 0, rk: 0, la: 0, ra: 0, lo: 0.12, ro: 0.12, el: -0.6, nod: 0, sp: 0 };
  let stride = index, ghost = false;

  function update(d, dt) {
    const v = Math.hypot(d.vx, d.vz), run = Math.min(1, v / 5);
    stride += (2 + v * 1.55) * dt;
    const a = Math.sin(stride), still = 1 - run, breathe = Math.sin(stride * 0.8) * 0.03;
    let p = { // running, fading to a ready stance
      lean: 0.08 + run * 0.16, drop: -0.03 * run + Math.abs(Math.cos(stride)) * 0.05 * run - still * 0.05, tilt: 0,
      lh: -a * 0.85 * run - 0.2 * run - still * 0.25, lk: (0.35 + Math.max(0, Math.cos(stride)) * 1.25) * run + still * 0.45,
      rh: a * 0.85 * run - 0.2 * run - still * 0.25, rk: (0.35 + Math.max(0, -Math.cos(stride)) * 1.25) * run + still * 0.45,
      la: a * 0.8 * run + breathe, ra: -a * 0.8 * run - breathe, lo: 0.15 + still * 0.3, ro: 0.15 + still * 0.3, el: -0.5 - run * 0.9, nod: 0.1 + still * 0.2, sp: d.under ? 0.4 : still * 0.12,
    };
    let ease = 18;
    const set = (o) => { p = { ...p, ...o }; };
    if (d.role === 'keeper' && (d.state === 'windup' || d.state === 'swing')) {
      const out = d.state === 'swing' && d.t < 0.45;
      set({ lean: out ? 1.0 : 0.6, drop: out ? -0.42 : -0.2, lh: out ? -1.5 : -0.9, lk: out ? 1.9 : 1.2, rh: out ? -0.7 : -0.9, rk: out ? 1.7 : 1.2, la: -1.6, ra: -1.6, lo: 0.3, ro: 0.3, el: -0.1 });
    } else if (d.state === 'windup') set({ lean: 0.05, rh: 1.0, rk: 1.5, lh: -0.2, lk: 0.25, la: -0.9, ra: 0.9, lo: 0.7, ro: 0.6 });
    else if (d.state === 'swing') {
      ease = 34;
      if (d.hook) { // reach a foot round the ball, then drag it back
        if (d.t < 0.1) set({ lean: 0.1, drop: -0.18, rh: -1.45, rk: 0.1, lh: -0.1, lk: 0.9, la: 0.9, ra: -0.6, lo: 0.8, ro: 0.8 });
        else if (d.t < 0.45) set({ lean: 0.45, drop: -0.12, rh: 0.7, rk: 0.9, lh: -0.5, lk: 0.7, la: -0.8, ra: 0.6, lo: 0.8, ro: 0.8 });
      } else
      if (d.t < 0.3) set({ lean: -0.2, rh: -1.35, rk: 0.05, lh: 0.1, lk: 0.1, la: 0.8, ra: -0.7, lo: 0.9, ro: 0.8 });
    } else if (d.state === 'crouch') set({ lean: 0.55, drop: -0.22, lh: -0.9, lk: 1.3, rh: -0.2, rk: 1.2, la: 0.8, ra: 0.8 });
    else if (d.state === 'slide') set({ lean: -0.35, tilt: -0.75, drop: -0.7, rh: -0.95, rk: 0.05, lh: -0.5, lk: 1.5, la: 0.9, ra: 0.5, lo: 0.8, ro: 1.0, nod: 0.7 });
    else if (d.state === 'getup') { ease = 7; set({ lean: 0.5, drop: -0.4, lh: -1.3, lk: 1.7, rh: 0.1, rk: 1.4 }); }
    else if (d.state === 'gutted') { ease = 6; set({ lean: 0.5, drop: -0.06, lh: -0.1, lk: 0.2, rh: -0.1, rk: 0.2, la: -2.7, ra: -2.7, lo: 0.35, ro: 0.35, el: -2.0, nod: 0.5 }); }
    else if (d.state === 'cheer') { const j = Math.abs(Math.sin(stride * 3)); set({ lean: -0.1, drop: j * 0.25, la: -2.9, ra: -2.9, lo: 0.4, ro: 0.4, el: -0.2, lk: j * 0.9, rk: j * 0.9, lh: -j * 0.4, rh: -j * 0.4, nod: -0.2 }); }

    else if (d.state === 'cast') { const w = Math.sin(d.t * 16) * 0.15; set({ lean: -0.12, la: -2.1 + w, ra: -2.1 - w, lo: 0.3, ro: 0.3, el: -0.35, nod: 0.1 }); M.gloves.emissiveIntensity = 0.6 + d.t * 2.5; }
    else if (d.state === 'fallen') { const w = Math.sin(d.t * 22) * 0.6; set({ lean: 0.2, la: -2.6 + w, ra: -2.6 - w, lo: 0.6, ro: 0.6, el: -0.3, lh: w, rh: -w, lk: 0.8, rk: 0.8, nod: -0.4 }); }
    if (ref && d.state !== 'cast') M.gloves.emissiveIntensity = 0.6;
    const k = 1 - Math.exp(-ease * dt);
    for (const key in pose) pose[key] += (p[key] - pose[key]) * k;
    group.position.set(d.x, d.y || 0, d.z); group.visible = !(d.y < -7.5); group.rotation.y = d.heading;
    body.position.y = 0.92 + pose.drop; body.rotation.x = pose.tilt;
    chest.rotation.x = pose.lean; chest.rotation.y = -a * 0.12 * run; head.rotation.x = pose.nod - pose.lean * 0.6;
    L.hip.rotation.z = pose.sp; R.hip.rotation.z = -pose.sp;
    L.hip.rotation.x = pose.lh; L.knee.rotation.x = pose.lk; R.hip.rotation.x = pose.rh; R.knee.rotation.x = pose.rk;
    L.shoulder.rotation.set(pose.la, 0, pose.lo); R.shoulder.rotation.set(pose.ra, 0, -pose.ro);
    L.elbow.rotation.x = R.elbow.rotation.x = pose.el;
  }

  return {
    group, update,
    // See-through when standing between the camera and the ball.
    setGhost(on) { if (on !== ghost) { ghost = on; for (const m of mats) { m.opacity = on ? 0.2 : 1; m.alphaTest = on ? 0 : m === M.number ? 0.4 : 0; m.needsUpdate = true; } } },
    dispose() { for (const m of mats) m.dispose(); M.number.map.dispose(); mesh.skeleton.dispose(); },
  };
}
