// Exhibition-mode stylization: motion afterimages, a spotlight that follows the fight, drifting embers,
// and a darker, higher-contrast lighting preset. Everything here is toggled by Style.set(on).
import * as THREE from '../vendor/three.module.min.js';

const GHOSTS_PER_FIGHTER = 7;

class Ghosts {
  // Snapshots of a fighter's rig, drawn additively and fading out. Clones share geometry with the rig.
  constructor(scene, fighter, color) {
    this.f = fighter;
    this.src = [];
    fighter.rig.root.traverse((o) => this.src.push(o));
    this.pool = [];
    for (let i = 0; i < GHOSTS_PER_FIGHTER; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const g = fighter.rig.root.clone(true);
      const list = [];
      g.traverse((o) => {
        list.push(o);
        if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; }
      });
      g.visible = false;
      g.matrixAutoUpdate = true;
      scene.add(g);
      this.pool.push({ g, list, mat, life: 0, max: 0.22 });
    }
    this.next = 0;
    this.acc = 0;
  }
  snap(strength = 1) {
    const s = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    const n = Math.min(this.src.length, s.list.length);
    for (let i = 0; i < n; i++) {
      const a = this.src[i], b = s.list[i];
      b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale);
    }
    s.life = s.max = 0.16 + 0.12 * strength;
    s.str = 0.26 * strength;
    s.g.visible = true;
  }
  update(dt, on) {
    const f = this.f;
    // emit while moving fast: strikes from late startup through active frames, dodges, throws and takedowns
    let rate = 0, str = 0;
    if (on) {
      if (f.state === 'attack' && f.move && f.t > f.move.startup * 0.4 && f.t < f.move.startup + f.move.active + 0.05) { rate = 0.028; str = f.move.heavy || f.move.focus ? 1 : 0.7; }
      else if (f.state === 'dodge') { rate = 0.03; str = 0.8; }
      else if (f.state === 'finisher') { rate = 0.05; str = 0.6; }
      else if (Math.hypot(f.vel.x, f.vel.z) > 5) { rate = 0.04; str = 0.5; }
    }
    if (rate > 0) {
      this.acc += dt;
      if (this.acc >= rate) { this.acc = 0; this.snap(str); }
    } else this.acc = 1;
    for (const s of this.pool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.g.visible = false; continue; }
      const k = s.life / s.max;
      s.mat.opacity = s.str * k * k;
    }
  }
  hide() { for (const s of this.pool) { s.life = 0; s.g.visible = false; } }
}

class Embers {
  constructor(scene) {
    const N = 260;
    const pos = new Float32Array(N * 3);
    this.v = new Float32Array(N);
    for (let i = 0; i < N; i++) this.respawn(pos, i, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffa050, size: 0.045, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.pts = new THREE.Points(geo, mat);
    this.pts.visible = false;
    this.pts.frustumCulled = false;
    scene.add(this.pts);
  }
  respawn(p, i, any) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 8.2;
    p[i * 3] = Math.sin(a) * r; p[i * 3 + 2] = Math.cos(a) * r;
    p[i * 3 + 1] = any ? Math.random() * 5 : 0;
    this.v[i] = 0.15 + Math.random() * 0.35;
  }
  update(dt, t) {
    if (!this.pts.visible) return;
    const p = this.pts.geometry.attributes.position.array;
    for (let i = 0; i < this.v.length; i++) {
      p[i * 3 + 1] += this.v[i] * dt;
      p[i * 3] += Math.sin(t * 0.7 + i) * 0.08 * dt;
      p[i * 3 + 2] += Math.cos(t * 0.6 + i * 1.3) * 0.08 * dt;
      if (p[i * 3 + 1] > 5.2) this.respawn(p, i, false);
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
}

export class Style {
  constructor(game) {
    this.g = game;
    this.on = false;
    const s = game.scene;
    this.ghosts = [new Ghosts(s, game.player, 0x46e0d0), new Ghosts(s, game.enemy, 0xff5a3c)];
    this.embers = new Embers(s);
    // spotlight pool that follows the fight
    this.spot = new THREE.SpotLight(0xffe2b8, 0, 30, 0.42, 0.55, 1.4);
    this.spot.position.set(0, 13, 0);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(2048, 2048);
    this.spot.shadow.bias = -0.0004; this.spot.shadow.normalBias = 0.02;
    s.add(this.spot); s.add(this.spot.target);
    this.t = 0;
  }

  set(on) {
    this.on = on;
    const L = this.g.lights, s = this.g.scene;
    if (!this.base) this.base = { hemi: L.hemi.intensity, key: L.key.intensity, rim: L.rim.intensity, rimC: L.rim.color.getHex(),
      pts: L.points.map((p) => p.intensity), bg: s.background.getHex(), fogN: s.fog.near, fogF: s.fog.far, exp: this.g.renderer.toneMappingExposure };
    const b = this.base;
    L.hemi.intensity = on ? 0.32 : b.hemi;
    L.key.intensity = on ? 0.55 : b.key;
    L.key.castShadow = !on;
    L.rim.intensity = on ? 2.4 : b.rim;
    L.rim.color.setHex(on ? 0x5fb8ff : b.rimC);
    L.points.forEach((p, i) => { p.intensity = on ? b.pts[i] * 0.35 : b.pts[i]; });
    s.background.setHex(on ? 0x070504 : b.bg);
    s.fog.color.setHex(on ? 0x070504 : b.bg);
    s.fog.near = on ? 9 : b.fogN; s.fog.far = on ? 22 : b.fogF;
    this.g.renderer.toneMappingExposure = on ? 1.15 : b.exp;
    this.spot.intensity = on ? 220 : 0;
    this.embers.pts.visible = on;
    if (!on) for (const gh of this.ghosts) gh.hide();
    document.body.classList.toggle('exhibition', on);
  }

  update(dt, rdt) {
    this.t += rdt;
    for (const gh of this.ghosts) gh.update(dt, this.on);
    if (!this.on) return;
    this.embers.update(rdt, this.t);
    const p = this.g.player.pos, e = this.g.enemy.pos;
    const mx = (p.x + e.x) / 2, mz = (p.z + e.z) / 2;
    const k = 1 - Math.exp(-3 * rdt);
    this.spot.target.position.x += (mx - this.spot.target.position.x) * k;
    this.spot.target.position.z += (mz - this.spot.target.position.z) * k;
    this.spot.position.x = this.spot.target.position.x * 0.6;
    this.spot.position.z = this.spot.target.position.z * 0.6;
  }
}
