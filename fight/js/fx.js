// Visual effects: impact sparks, dust, shockwave rings, limb trails, unblockable warnings.
import * as THREE from '../vendor/three.module.min.js';

const MAXP = 600;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class FX {
  constructor(scene) {
    this.scene = scene;
    // ---- particles
    const geo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAXP * 3);
    this.pCol = new Float32Array(MAXP * 3);
    this.pSize = new Float32Array(MAXP);
    this.pAlpha = new Float32Array(MAXP);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.pAlpha, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA;
        void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*(300.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;
        float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vC*(0.6+a), a*vA); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.parts = [];
    for (let i = 0; i < MAXP; i++) this.parts.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, g: 0, drag: 0, r: 1, gC: 1, b: 1 });
    this.pi = 0;

    // ---- rings
    this.rings = [];
    // ---- trails: one per fighter
    this.trails = new Map();
  }

  emit(n, at, o) {
    for (let i = 0; i < n; i++) {
      const p = this.parts[this.pi]; this.pi = (this.pi + 1) % MAXP;
      const sp = o.speed * (0.4 + Math.random() * 0.8);
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      if (o.dir) { dx = dx * o.spread + o.dir.x; dy = dy * o.spread + o.dir.y; dz = dz * o.spread + o.dir.z; }
      const l = Math.hypot(dx, dy, dz) || 1;
      p.x = at.x; p.y = at.y; p.z = at.z;
      p.vx = dx / l * sp; p.vy = dy / l * sp + (o.up ?? 0); p.vz = dz / l * sp;
      p.max = p.life = o.life * (0.6 + Math.random() * 0.6);
      p.size = o.size * (0.6 + Math.random() * 0.8);
      p.g = o.gravity ?? 0; p.drag = o.drag ?? 3;
      const c = new THREE.Color(o.color);
      if (o.color2 && Math.random() < 0.5) c.set(o.color2);
      p.r = c.r; p.gC = c.g; p.b = c.b;
    }
  }

  sparks(at, dir, kind) {
    const presets = {
      hit: { color: 0xfff2d0, color2: 0xff8a3a, speed: 7, size: 0.09, life: 0.32, spread: 0.9, gravity: -9 },
      heavy: { color: 0xffe0a0, color2: 0xff5a2a, speed: 10, size: 0.12, life: 0.42, spread: 1.0, gravity: -9 },
      block: { color: 0xa8d8ff, color2: 0xffffff, speed: 5, size: 0.07, life: 0.22, spread: 1.2, gravity: -6 },
      parry: { color: 0xffe066, color2: 0xffffff, speed: 11, size: 0.1, life: 0.45, spread: 1.4, gravity: -4 },
    };
    const o = { ...presets[kind], dir };
    this.emit(kind === 'block' ? 14 : kind === 'parry' ? 40 : kind === 'heavy' ? 34 : 20, at, o);
    // core flash
    this.emit(1, at, { color: 0xffffff, speed: 0, size: kind === 'heavy' || kind === 'parry' ? 0.9 : 0.55, life: 0.09, spread: 0 });
  }

  dust(pos, n = 8) {
    this.emit(n, { x: pos.x, y: 0.05, z: pos.z }, { color: 0x8a7a68, speed: 1.6, size: 0.18, life: 0.6, spread: 1, dir: { x: 0, y: 0.15, z: 0 }, gravity: 0.6, drag: 4 });
  }

  ring(pos, color, scale = 1, y = 0.03, vertical = null) {
    const geo = new THREE.RingGeometry(0.82, 1, 48);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    if (vertical) { m.position.copy(vertical); m.lookAt(vertical.x + 0, vertical.y, vertical.z + 1); }
    else { m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z); }
    m.scale.setScalar(0.1);
    this.scene.add(m);
    this.rings.push({ m, t: 0, dur: 0.45, scale: scale * 1.6 });
  }

  burst(at, color, scale = 1, cam) {
    // camera-facing shock ring
    const geo = new THREE.RingGeometry(0.7, 1, 40);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(at);
    if (cam) m.quaternion.copy(cam.quaternion);
    m.scale.setScalar(0.05);
    this.scene.add(m);
    this.rings.push({ m, t: 0, dur: 0.16, scale: scale * 0.38 });
  }

  warn(f) {
    this.ring(f.pos, 0xff2a1a, 0.9);
    this.emit(16, { x: f.pos.x, y: 1.6, z: f.pos.z }, { color: 0xff3020, speed: 2.4, size: 0.12, life: 0.4, spread: 1, gravity: 1 });
  }

  // ---- trails: ribbon following a limb tip with a short history
  getTrail(f) {
    let tr = this.trails.get(f);
    if (!tr) {
      const N = 16;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 2 * 3);
      const al = new Float32Array(N * 2);
      const idx = [];
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { color: { value: new THREE.Color(f.isPlayer ? 0x9ffcf0 : 0xffb0a0) } },
        vertexShader: `attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 color; varying float vA; void main(){ gl_FragColor=vec4(color, vA*vA*0.75); }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      tr = { N, mesh, pos, al, hist: [], on: false, limb: 'haL', width: 1, f };
      this.trails.set(f, tr);
    }
    return tr;
  }
  trailOn(f, limb, width = 1) { const t = this.getTrail(f); if (!t.on || t.limb !== limb) { t.hist.length = 0; } t.on = true; t.limb = limb; t.width = width; }
  trailOff(f) { const t = this.trails.get(f); if (t) t.on = false; }

  update(dt, rdt = dt) {
    // particles
    for (let i = 0; i < MAXP; i++) {
      const p = this.parts[i];
      if (p.life > 0) {
        p.life -= dt;
        const dr = Math.exp(-p.drag * dt);
        p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.vz *= dr;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; }
      }
      const k = Math.max(0, p.life / p.max);
      this.pPos[i * 3] = p.x; this.pPos[i * 3 + 1] = p.y; this.pPos[i * 3 + 2] = p.z;
      this.pCol[i * 3] = p.r; this.pCol[i * 3 + 1] = p.gC; this.pCol[i * 3 + 2] = p.b;
      this.pSize[i] = p.size * (0.4 + 0.6 * k);
      this.pAlpha[i] = p.life > 0 ? k : 0;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true; g.attributes.alpha.needsUpdate = true;

    // rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += rdt;
      const k = r.t / r.dur;
      r.m.scale.setScalar(0.1 + (1 - Math.pow(1 - k, 3)) * r.scale);
      r.m.material.opacity = Math.max(0, 1 - k);
      if (k >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.rings.splice(i, 1); }
    }

    // trails
    for (const tr of this.trails.values()) {
      const f = tr.f;
      if (tr.on) {
        const tip = f.rig.tipWorld(tr.limb, _a);
        const baseName = { haL: 'elL', haR: 'elR', ftL: 'knL', ftR: 'knR', elR: 'elR', knR: 'knR' }[tr.limb] ?? tr.limb;
        const base = f.rig.tipWorld(baseName, _b);
        // shorten the ribbon toward the tip
        const w = 0.55 * tr.width;
        base.lerp(tip, 1 - Math.min(1, w));
        tr.hist.unshift({ t: tip.clone(), b: base.clone(), age: 0 });
      }
      for (const h of tr.hist) h.age += rdt;
      while (tr.hist.length > tr.N || (tr.hist.length && tr.hist[tr.hist.length - 1].age > 0.12)) tr.hist.pop();
      const n = tr.hist.length;
      for (let i = 0; i < tr.N; i++) {
        const h = tr.hist[Math.min(i, n - 1)];
        const o = i * 6;
        if (!h) { tr.al[i * 2] = tr.al[i * 2 + 1] = 0; continue; }
        tr.pos[o] = h.t.x; tr.pos[o + 1] = h.t.y; tr.pos[o + 2] = h.t.z;
        tr.pos[o + 3] = h.b.x; tr.pos[o + 4] = h.b.y; tr.pos[o + 5] = h.b.z;
        const a = i < n ? Math.max(0, 1 - h.age / 0.12) * (1 - i / tr.N) : 0;
        tr.al[i * 2] = a; tr.al[i * 2 + 1] = a * 0.15;
      }
      tr.mesh.geometry.attributes.position.needsUpdate = true;
      tr.mesh.geometry.attributes.alpha.needsUpdate = true;
    }
  }
}
