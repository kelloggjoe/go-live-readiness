// Procedural mannequin rig: a hierarchy of joints with simple capsule/box meshes.
// Poses are flat Float32Arrays: [rootX, rootY, rootZ, j0x, j0y, j0z, j1x, ...].
import * as THREE from '../vendor/three.module.min.js';

export const JOINTS = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'shL', 'elL', 'haL',
  'shR', 'elR', 'haR',
  'thL', 'knL', 'ftL',
  'thR', 'knR', 'ftR',
];
export const JI = Object.fromEntries(JOINTS.map((n, i) => [n, 3 + i * 3]));
export const POSE_LEN = 3 + JOINTS.length * 3;
export const HIP_HEIGHT = 0.98;

const _v = new THREE.Vector3();

const _w = new THREE.Vector3(), _dv = new THREE.Vector3(), _dir = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Rig {
  constructor({ body, accent, trim, headColor }) {
    this.root = new THREE.Group();          // world position + facing
    this.joints = {};
    this.materials = [];

    const bodyMat = this.mat(body, 0.55);
    const accentMat = this.mat(accent, 0.4);
    const trimMat = this.mat(trim, 0.7);
    const headMat = this.mat(headColor ?? body, 0.5);
    this.bodyMat = bodyMat;

    const J = (name, parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      (parent ?? this.root).add(g);
      this.joints[name] = g;
      return g;
    };
    const capsule = (parent, len, r, mat, y = -len / 2) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len - r * 2), 4, 10), mat);
      m.position.y = y;
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const box = (parent, w, h, d, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const sphere = (parent, r, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    const hips = J('hips', null, 0, HIP_HEIGHT, 0);
    box(hips, 0.32, 0.16, 0.2, trimMat, 0, -0.02, 0);
    // sash
    box(hips, 0.345, 0.07, 0.225, accentMat, 0, 0.06, 0);
    this.dangles = [];
    this.dangle(hips, accentMat, 0.09, 0.04, -0.12, 3, 0.11, 0.07, 0.018);
    this.dangle(hips, accentMat, 0.15, 0.04, -0.1, 3, 0.09, 0.06, 0.018);

    const spine = J('spine', hips, 0, 0.08, 0);
    capsule(spine, 0.24, 0.13, bodyMat, 0.1);
    const chest = J('chest', spine, 0, 0.2, 0);
    const torso = box(chest, 0.4, 0.3, 0.22, bodyMat, 0, 0.16, 0);
    torso.scale.set(1, 1, 1);
    sphere(chest, 0.11, bodyMat, 0.17, 0.27, 0); // deltoid caps
    sphere(chest, 0.11, bodyMat, -0.17, 0.27, 0);

    const neck = J('neck', chest, 0, 0.33, 0);
    capsule(neck, 0.1, 0.05, bodyMat, 0.04);
    const head = J('head', neck, 0, 0.08, 0);
    sphere(head, 0.12, headMat, 0, 0.1, 0.01).scale.set(0.92, 1.08, 1);
    // headband / face marker so facing is readable
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.018, 6, 20), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.14, 0.01);
    head.add(band);
    this.dangle(head, accentMat, 0.02, 0.14, -0.11, 3, 0.085, 0.035, 0.012);
    this.dangle(head, accentMat, -0.03, 0.14, -0.11, 3, 0.075, 0.03, 0.012);
    box(head, 0.12, 0.03, 0.04, trimMat, 0, 0.09, 0.1); // brow / eyes line

    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? 1 : -1;
      const sh = J('sh' + side, chest, 0.22 * sx, 0.27, 0);
      capsule(sh, 0.29, 0.06, bodyMat);
      const el = J('el' + side, sh, 0, -0.28, 0);
      capsule(el, 0.27, 0.052, bodyMat);
      // wrist wrap
      const wrap = capsule(el, 0.08, 0.058, accentMat, -0.22);
      wrap.scale.set(1, 1, 1);
      const ha = J('ha' + side, el, 0, -0.27, 0);
      sphere(ha, 0.062, trimMat, 0, -0.02, 0).scale.set(1, 1.1, 1.15);

      const th = J('th' + side, hips, 0.1 * sx, -0.04, 0);
      capsule(th, 0.45, 0.085, trimMat);
      const kn = J('kn' + side, th, 0, -0.44, 0);
      capsule(kn, 0.44, 0.07, trimMat);
      const ft = J('ft' + side, kn, 0, -0.44, 0);
      box(ft, 0.1, 0.07, 0.24, bodyMat, 0, -0.025, 0.05);
    }

    for (const k of JOINTS) this.joints[k].rotation.order = 'YXZ';

    // limb tips for trails / effects
    this.tips = {
      haL: this.addTip('haL', 0, -0.04, 0), haR: this.addTip('haR', 0, -0.04, 0),
      ftL: this.addTip('ftL', 0, -0.03, 0.12), ftR: this.addTip('ftR', 0, -0.03, 0.12),
      elL: this.addTip('elL', 0, 0, 0), elR: this.addTip('elR', 0, 0, 0),
      knL: this.addTip('knL', 0, 0, 0), knR: this.addTip('knR', 0, 0, 0),
    };
    this.flashColor = new THREE.Color();
    this.flashAmt = 0;
    this.glowColor = new THREE.Color();
    this.glowAmt = 0;
  }

  mat(color, rough) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });
    this.materials.push(m);
    return m;
  }

  addTip(joint, x, y, z) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    this.joints[joint].add(o);
    return o;
  }

  tipWorld(name, out) {
    return this.tips[name].getWorldPosition(out);
  }

  apply(p) {
    const j = this.joints;
    j.hips.position.set(p[0], HIP_HEIGHT + p[1], p[2]);
    for (let i = 0; i < JOINTS.length; i++) {
      const o = 3 + i * 3;
      j[JOINTS[i]].rotation.set(p[o], p[o + 1], p[o + 2]);
    }
  }

  // Lowest foot height in root space after pose applied (used for ground snapping).
  lowestFootY() {
    this.root.updateMatrixWorld(true);
    const a = this.tips.ftL.getWorldPosition(_v).y;
    const b = this.tips.ftR.getWorldPosition(_v).y;
    return Math.min(a, b) - this.root.position.y;
  }

  flash(color, amt = 1) {
    this.flashColor.set(color);
    this.flashAmt = amt;
  }

  // a hanging strip of cloth made of short hinged segments, driven by world motion
  dangle(parent, mat, x, y, z, segs, len, w, d) {
    const chain = [];
    let at = parent, py = 0;
    for (let i = 0; i < segs; i++) {
      const g = new THREE.Group();
      g.position.set(i === 0 ? x : 0, i === 0 ? y : -len, i === 0 ? z : 0);
      at.add(g);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w * (1 - i * 0.12), len, d), mat);
      m.position.y = -len / 2;
      m.castShadow = true;
      g.add(m);
      chain.push({ g, ax: 0.3, az: 0, vx: 0, vz: 0 });
      at = g;
    }
    this.dangles.push({ parent, chain, prev: null, vel: new THREE.Vector3() });
  }

  updateDangles(dt) {
    if (dt <= 0) return;
    this.root.updateMatrixWorld(true);
    for (const dg of this.dangles) {
      const g0 = dg.chain[0].g;
      g0.getWorldPosition(_w);
      if (!dg.prev) dg.prev = _w.clone();
      _dv.subVectors(_w, dg.prev).divideScalar(dt);
      if (_dv.lengthSq() > 144) _dv.setLength(12);
      dg.vel.lerp(_dv, 1 - Math.exp(-dt * 25));
      dg.prev.copy(_w);
      // desired hang direction (world): gravity plus drag against motion
      _dir.set(-dg.vel.x * 0.16, -1 - Math.max(0, dg.vel.y) * 0.05, -dg.vel.z * 0.16);
      dg.parent.getWorldQuaternion(_q).invert();
      _dir.applyQuaternion(_q).normalize();
      const tx = Math.atan2(-_dir.z, -_dir.y), tz = Math.atan2(_dir.x, -_dir.y);
      let accX = 0, accZ = 0;
      for (let i = 0; i < dg.chain.length; i++) {
        const c = dg.chain[i];
        const k = 160 - i * 40, damp = 9 - i * 1.5;
        const wantX = i === 0 ? tx + 0.15 : (tx + 0.15 - accX) * 0.7;
        const wantZ = i === 0 ? tz : (tz - accZ) * 0.7;
        c.vx += ((wantX - c.ax) * k - c.vx * damp) * dt;
        c.vz += ((wantZ - c.az) * k - c.vz * damp) * dt;
        c.ax = Math.max(-2.6, Math.min(2.6, c.ax + c.vx * dt));
        c.az = Math.max(-2.2, Math.min(2.2, c.az + c.vz * dt));
        c.g.rotation.set(c.ax, 0, c.az);
        accX += c.ax; accZ += c.az;
      }
    }
  }

  updateMaterials(dt) {
    this.flashAmt = Math.max(0, this.flashAmt - dt * 11);
    const f = this.flashAmt * this.flashAmt * 0.6, g = this.glowAmt;
    for (const m of this.materials) {
      m.emissive.setRGB(
        this.flashColor.r * f + this.glowColor.r * g,
        this.flashColor.g * f + this.glowColor.g * g,
        this.flashColor.b * f + this.glowColor.b * g,
      );
    }
  }
}
