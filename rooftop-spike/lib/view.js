// Draws a Match with three.js. Reads the engine's state and never changes it.
import { Hands } from './hands.js';
import { BR, HX, HZ, NET, BEAT, RAIL_X, RAIL_Z } from './sim.js';
import { T, COLORS, LOOK, solid, add, softDot, halo } from './kit.js';
import { Stage } from './stage.js';
import { makePlayer } from './models.js';
import { setup, pose, judge } from './anim.js';
import { makeBall, rollBall, thump } from './ball.js';
import { Camera } from './camera.js';
export { COLORS };
const N = 420, TRAIL = 26, WIDTH = [0, .16, .34, .42, .8], ALPHA = [0, .35, .8, .95, .95], SAND = [0xf0d8a8, 0xe0bd86, 0xfff0cc], WET = [0xcf9f66, 0xb8884f];
const TC = [0xffffff, 0xffffff, 0xffffff, 0x39d353].map(c => new T.Color(c)), TEAM = COLORS.map(c => new T.Color(c)), Z = new T.Vector3(0, 0, 1);
const colors = {}, col = c => c.isColor ? c : colors[c] ||= new T.Color(c);

// a cartoon puff: a few overlapping blobs, lighter on top
const cloud = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (const [col, d] of [['#bcc6d8', 0], ['#ffffff', -4]]) { x.fillStyle = col; for (const [a, b, r] of [[32, 36, 19], [19, 38, 12], [45, 39, 12], [27, 24, 12], [40, 27, 11]]) { x.beginPath(); x.arc(a, b + d, r + (d ? -2.5 : 0), 0, 7); x.fill(); } } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

// Light behind the ball for first person: a yellow ring with a dark edge, so it shows against the sky, the lights and the crowd
function ring(through) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, k] of through ? [[.5, '255,225,60,0'], [.52, '255,225,60,1'], [.64, '255,225,60,1'], [.67, '255,225,60,0']] : [[0, '255,225,60,1'], [.66, '255,225,60,1'], [.7, '9,11,16,.75'], [.76, '9,11,16,.6'], [1, '9,11,16,0']]) g.addColorStop(a, `rgba(${k})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, depthTest: !through, transparent: true, fog: false })); /* and the edge of it shows through anyone stood in the way */ s.visible = false; s.renderOrder = through ? 3 : -1; return s; }
export class View {
  constructor(canvas, quality = 'auto') {
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.phone = matchMedia('(pointer: coarse)').matches; this.noShake = false;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = this.phone ? T.PCFShadowMap : T.PCFSoftShadowMap; r.toneMapping = T.NoToneMapping;
    const s = this.s = new T.Scene(); s.background = new T.Color(0x101d45); s.fog = new T.Fog(0x14224e, 60, 165);
    this.cam3 = new Camera(this.calm); this.cam = this.cam3.cam; this.stage = new Stage(s); if (this.phone) this.stage.sun.shadow.mapSize.set(1024, 1024);
    this.m = new T.Matrix4(); this.v = new T.Vector3(); this.e = new T.Vector3(); this.q = new T.Quaternion(); this.roll = new T.Quaternion();
    this.cheer = 0; this.flash = 0; this.confetti = 0; this.auto = 1; this.slow = 0; this.good = 0; this.lift = 0; this.quality = quality;
    this.actors(); this.hands = new Hands(this.s); this.effects(); this.cast([0, 1]); this.size(); this.warm();
  }
  // Compile everything up front, so the first big hit of a match doesn't cause a hitch.
  warm() { const hid = []; this.s.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); this.r.compile(this.s, this.cam); this.cam3.menu(0); this.r.render(this.s, this.cam); for (const o of hid) o.visible = false; }
  size() {
    const w = innerWidth, h = innerHeight, top = Math.min(devicePixelRatio || 1, w < 900 ? 1.6 : 2), q = this.quality === 'high' ? 1 : this.quality === 'low' ? .6 : this.auto;
    this.r.setPixelRatio(Math.max(.6, top * q)); this.r.setSize(w, h, false); this.cam3.size(w / h);
  }
  // Watches real frame times. If the device can't hold 50 a second the picture gets a little softer, never slower.
  pace(ms) {
    if (this.quality !== 'auto' || ms > 200) return; this.avg = this.avg ? this.avg + (ms - this.avg) * .05 : ms; if (this.capped) { if (ms < 25) this.fast = (this.fast || 0) + 1; else this.fast = 0; if (this.fast < 60) return; this.capped = false; }
    this.slow = ms > 21 ? this.slow + 1 : Math.max(0, this.slow - .5); this.good = ms < 18 ? this.good + 1 : 0;
    if (this.slow > 40) {
      // A phone saving battery holds everything at 30 a second. Softening the picture can't help that, so put it back.
      if (this.auto <= .75 && Math.abs(this.avg - 33.3) < 1.6 && Math.abs(this.was - this.avg) < 1.6) { this.capped = true; this.auto = 1; this.slow = 0; this.fast = 0; this.lite(false); this.size(); return; }
      this.was = this.avg; this.slow = 0; this.good = 0;
      if (this.auto > .5) { this.auto = Math.max(.5, this.auto - .15); this.size(); } else if (!this.light) this.lite(true); // still struggling: shadows go too, the round ones under the feet stay
    }
    if (this.good > 900 && this.lift < 2 && (this.auto < 1 || this.light)) { if (this.light) this.lite(false); else this.auto = Math.min(1, this.auto + .15); this.good = 0; this.lift++; this.size(); }
  }
  lite(v) { if (this.light === v) return; this.light = v; this.stage.sun.castShadow = !v; }
  actors() {
    const s = this.s; this.act = []; this.bench = {};
    const inst = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; s.add(o); return o; };
    this.blobs = inst(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot, color: 0x3a2412, transparent: true, opacity: .55, depthWrite: false }), 12);
    this.under = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2a1a12, transparent: true, opacity: .5, depthWrite: false })); s.add(this.under); // the ball's own shadow, always straight below it
    this.stars = inst(new T.OctahedronGeometry(.11), new T.MeshBasicMaterial({ color: 0xffffff }), 24);
    this.ball = makeBall(); s.add(this.ball); this.halo = ring(); this.ghost = ring(true); s.add(this.halo, this.ghost);
    const g = new T.Group(); for (const [y, w] of [[-.1, 1.7], [.55, 1.5]]) { add(g, 'b', 0x7b5a45, 0, y, 0, w, .6, w * .9); for (const e of [-1, 1]) add(g, 'b', 0x5d4336, e * w * .4, y, 0, .14, .62, w * .92); } solid(g); g.position.set(0, .12, -HZ - 2.6); s.add(g); this.crate = g;
  }
  build(t, k) { const a = makePlayer(t, k); a.tilt = new T.Group(); a.tilt.rotation.order = 'YXZ'; a.root = new T.Group(); a.tilt.add(a.g); a.root.add(a.tilt); setup(a, k); return a; }
  // Puts two teams on the sand, as places in the engine's list. Players are built the first time they're needed.
  cast(teams, kinds = [[0, 1, 2, 3], [0, 1, 2, 3]]) {
    this.teams = teams; const key = teams + '/' + kinds.join('|'); if (key === this.castKey) return; this.castKey = key; for (const a of this.act) this.s.remove(a.root); if (this.ref) this.s.remove(this.ref.root);
    teams.forEach((t, i) => { COLORS[i] = LOOK[t].ui; TEAM[i].set(LOOK[t].glow || LOOK[t].ui); this.tags[i].material.color.set(LOOK[t].glow || LOOK[t].ui); this.arrows[i].material.color.set(LOOK[t].glow || LOOK[t].ui); this.aims[i].children.forEach(c => c.material.color.set(LOOK[t].dark ? 0xffffff : LOOK[t].glow || LOOK[t].ui)); });
    const get = (t, k, w = '') => this.bench[t + '-' + k + w] ||= this.build(t, k); this.blobs.count = kinds[0].length * 2; this.act = kinds.flatMap((L, tm) => L.map(k => [tm, k])).map(([tm, k]) => { const a = get(teams[tm], k, teams[0] === teams[1] ? tm : ''); a.face = null; this.s.add(a.root); return a; });
    this.ref = get(teams[0] === 1 || teams[1] === 1 ? 1 : teams[1], 'ref'); this.s.add(this.ref.root);
  }
  // A stadium with two teams in it
  venue(name, teams = [0, 1], kinds, hx, hz = HZ) { this.cast(teams, kinds); this.stage.theme(name, teams, hx, hz); this.refZ = -hz - 2.6; this.crate.position.z = this.refZ; }
  effects() {
    const s = this.s, ring = (a, b, c, n = 48) => { const m = new T.Mesh(new T.RingGeometry(a, b, n), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; s.add(m); return m; };
    this.tags = [0, 1].map(() => ring(.52, .66, 0xffffff)); this.arrows = [0, 1].map(() => { const m = new T.Mesh(new T.ConeGeometry(.2, .3, 4), new T.MeshBasicMaterial({ color: 0xffffff })); m.rotation.x = Math.PI; s.add(m); return m; });
    // where the ball will come down, and the ring that closes on it
    this.spots = [0, 1].map(() => { const o = { disc: new T.Mesh(new T.CircleGeometry(.5, 36), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })), rim: ring(.5, .6, 0xffffff), close: ring(.93, 1, 0xffffff, 64), back: ring(.9, 1.03, 0x101d45, 64) }; o.disc.rotation.x = -Math.PI / 2; o.disc.renderOrder = 2; o.close.renderOrder = 3; s.add(o.disc); return o; });
    this.cross = new T.Group(); for (const r of [.785, -.785]) { const m = new T.Mesh(new T.PlaneGeometry(.95, .15), new T.MeshBasicMaterial({ color: 0xf52232, transparent: true, depthWrite: false })); m.rotation.set(-Math.PI / 2, 0, r); m.renderOrder = 2; this.cross.add(m); } s.add(this.cross);
    // rings that close on the ball in the air, always facing the camera
    this.post = new T.Mesh(new T.CylinderGeometry(.5, .5, 1, 28, 1, true), new T.ShaderMaterial({ uniforms: { c: { value: new T.Color() }, o: { value: 0 } }, vertexShader: 'varying float h; void main(){ h = position.y + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float h; void main(){ gl_FragColor = vec4(c, o * (1. - h) * (1. - h)); }', transparent: true, depthWrite: false, side: T.DoubleSide })); this.post.scale.y = 2.6; this.post.frustumCulled = false; this.post.visible = false; s.add(this.post); // first person: a patch of light where the ball's coming down, tall enough to see while you're looking up
    this.hoops = [0, 1].map(() => { const g = new T.Group(), mk = (a, b, c, o) => { const m = new T.Mesh(new T.RingGeometry(a, b, 48), new T.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, opacity: o })); m.renderOrder = 8; g.add(m); return m; }; g.back = mk(.92, 1.09, 0x090b10, .5); g.line = mk(.95, 1.06, 0xffffff, 1); s.add(g); return g; });
    this.aims = [0, 1].map(() => { const g = new T.Group(); for (const [a, b, o] of [[.62, .74, .95], [.16, .26, .95], [0, .74, .22]]) { const m = new T.Mesh(new T.RingGeometry(a, b, 36), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); } for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.PlaneGeometry(.34, .1), g.children[0].material); m.rotation.set(-Math.PI / 2, 0, i * Math.PI / 2); m.position.set(Math.cos(i * Math.PI / 2) * .86, 0, -Math.sin(i * Math.PI / 2) * .86); m.renderOrder = 2; g.add(m); } s.add(g); return g; });
    this.waves = Array.from({ length: 10 }, () => { const m = ring(.86, 1, 0xffffff); m.visible = false; m.life = 0; return m; });
    this.pops = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.RingGeometry(.8, 1, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide })); m.visible = false; m.life = 0; m.renderOrder = 7; s.add(m); return m; }); // the flash where a hand meets the ball
    const G = new T.BufferGeometry(), ix = []; G.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 9), 3)); G.setAttribute('color', new T.BufferAttribute(new Float32Array(TRAIL * 12), 4)); for (let i = 0; i < TRAIL - 1; i++) for (const k of [0, 1]) ix.push(i * 3 + k, i * 3 + k + 1, i * 3 + k + 3, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3); G.setIndex(ix);
    this.ribbon = new T.Mesh(G, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); this.ribbon.frustumCulled = false; this.ribbon.renderOrder = 5; s.add(this.ribbon); this.hist = Array.from({ length: TRAIL }, () => new Float32Array(4));
    this.ballGlow = halo(0, 0, 0, 3, 0xffffff, .55); this.aura = halo(0, 0, 0, 6, 0xffffff, .6); s.add(this.ballGlow, this.aura);
    this.pool = new T.InstancedMesh(new T.BoxGeometry(1.15, .7, .1), new T.MeshBasicMaterial(), N); this.pool.frustumCulled = false; this.pool.count = 0; this.pool.setColorAt(0, col(0xffffff)); s.add(this.pool); this.grit = new T.InstancedMesh(new T.IcosahedronGeometry(.55, 0), new T.MeshLambertMaterial(), N); this.grit.frustumCulled = false; this.grit.count = 0; this.grit.setColorAt(0, col(0xffffff)); s.add(this.grit); this.parts = []; this.free = Array.from({ length: N }, () => ({}));
    this.puffs = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: cloud(), transparent: true, opacity: .8, depthWrite: false }), 110); this.puffs.frustumCulled = false; this.puffs.count = 0; this.puffs.setColorAt(0, col(0xffffff)); this.puffs.renderOrder = 4; s.add(this.puffs);
  }
  put(x, y, z, vx, vy, vz, t, c, s, slow) { const p = this.free.pop(); if (!p) return; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = t; p.c = c.isColor ? c : col(c); p.s = s; p.slow = slow; p.puff = 0; p.grit = false; this.parts.push(p); }
  // dust: swells, drifts and shrinks away
  dust(x, z, n = 1, sp = 2, size = .6, c = 0xf3e0b8) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, l = this.parts.length; this.put(x + Math.cos(a) * .2, .12 + Math.random() * .2, z + Math.sin(a) * .2, Math.cos(a) * sp * Math.random(), 0, Math.sin(a) * sp * Math.random(), .35 + Math.random() * .3, c, size * (.7 + Math.random() * .6), .6); const p = this.parts[l]; if (p) { p.puff = p.t; p.r = Math.random() * 7; } } }
  // grains thrown up, mostly along dx, dz
  spray(x, z, n, sp, up, dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = sp * Math.random(); this.put(x + Math.cos(a) * .15, .08, z + Math.sin(a) * .15, Math.cos(a) * v + dx * (.4 + Math.random() * .8), up * (.35 + Math.random() * .75), Math.sin(a) * v + dz * (.4 + Math.random() * .8), .35 + Math.random() * .45, SAND[i % 3], .05 + Math.random() * .09); const p = this.parts[this.parts.length - 1]; if (p) p.grit = true; } }
  burst(x, y, z, c, n, sp, up = 5, size = .16) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); this.put(x, y, z, Math.cos(a) * v, up * Math.random() + 1, Math.sin(a) * v, .3 + Math.random() * .5, Array.isArray(c) ? c[i % c.length] : c, size * (.6 + Math.random())); } }
  wave(x, z, c, size, y = .05, wait = 0) { const w = this.waves.reduce((a, b) => a.life < b.life ? a : b); w.life = 1 + wait; w.size = size; w.position.set(x, y, z); w.material.color.set(c); w.visible = true; }
  pop(x, y, z, c, size) { const w = this.pops.reduce((a, b) => a.life < b.life ? a : b); w.life = 1; w.size = size; w.position.set(x, y, z); w.material.color.set(c); w.visible = true; }
  // A hit driven into the sand: a crater, a wall of sand thrown the way the ball was going, dust rolling out, and the ground kicks
  slam(e) {
    const tone = this.stage.sand.material.color, S = [...SAND, ...WET, 0xf3e0b8, 0xd9b987].map(c => new T.Color(c).multiply(tone)), n = e.slam, x = e.x, z = e.z, v = Math.hypot(e.dx, e.dz) || 1, ux = e.dx / v, uz = e.dz / v, pit = Math.abs(x) < RAIL_X - .4 && Math.abs(z) < RAIL_Z - .4;
    if (pit) {
      this.stage.crater(x, z, Math.atan2(uz, ux), [0, 1.5, 2.3, 3.5][n]);
      for (let i = 0, N = [0, 65, 100, 170][n]; i < N; i++) { const l = this.parts.length, a = Math.random() * 7, r = .15 + .35 * Math.random(), out = (1.2 + 2.2 * n * Math.random()), f = (1 + 2.4 * n * Math.random()) * .8, big = Math.random() < .22; this.put(x + Math.cos(a) * r, .08, z + Math.sin(a) * r, Math.cos(a) * out + ux * f, (4.5 + 3.3 * n) * (.25 + .8 * Math.random()), Math.sin(a) * out + uz * f, .45 + Math.random() * (.35 + .16 * n), S[i % 3 ? i % 2 : 3 + i % 2], big ? .2 + .08 * n * Math.random() : .06 + Math.random() * .1); const p = this.parts[l]; if (p) { p.grit = true; p.x += p.vx * .05; p.y += p.vy * .05; p.z += p.vz * .05; } } // already on its way up when the frame holds
      for (let i = 0, N = [0, 8, 14, 22][n]; i < N; i++) { const a = i / N * 6.283 + Math.random() * .3, s = 2.6 + 2.1 * n, l = this.parts.length; this.put(x + Math.cos(a) * (.5 + .25 * n), .18, z + Math.sin(a) * (.5 + .25 * n), Math.cos(a) * s, 0, Math.sin(a) * s, .4 + .1 * n + Math.random() * .15, S[i % 3 ? 5 : 6], .5 + .18 * n, .5); const p = this.parts[l]; if (p) { p.puff = p.t; p.r = Math.random() * 7; } }
    }
    this.wave(x, z, 0xffffff, 2 + 1.5 * n); if (n > 1) this.wave(x, z, 0xfff0cc, 1.4 + 1.1 * n, .06, .12); this.stage.ripple(NET - .5, z, Math.sign(e.dx || 1) * 3 * n);
    this.cam3.hold = [0, .3, .5, .75][n]; this.cam3.hit = { x, z, k: [0, 0, .25, .5][n] }; this.jolt([0, .22, .42, .75][n]); if (!this.calm && !this.noShake) { this.cam3.kick = -[0, 5, 7.5, 11.5][n]; this.cam3.punch = Math.max(this.cam3.punch, [0, .5, 1.3, 2.4][n]); }
  }
  jolt(v) { if (!this.calm && !this.noShake) this.cam3.shake = Math.max(this.cam3.shake, v); }
  cut() { this.cam3.still(); this.hist.forEach(h => { h[3] = 0; }); for (const a of this.act) a.face = null; }
  clear() { this.cut(); while (this.parts.length) this.free.push(this.parts.pop()); this.pool.count = this.grit.count = 0; for (const w of [...this.waves, ...this.pops]) { w.life = 0; w.visible = false; } this.confetti = this.cheer = this.flash = 0; this.stage.sweep(); }
  onEvent(e, M) {
    if (e.type === 'grade') (this.called ||= [])[e.p.team] = { q: e.q, left: -(e.e || 0), t: M.t };
    const p = e.p, t = e.type, c = p ? COLORS[p.team] : 0xffffff, mark = q => q === 2 ? 0x39d353 : 0xffffff;
    if (t === 'dig') { thump(this.ball, e.hard ? 9 : 5); this.pop(e.x, e.y, e.z, mark(e.q), e.hard ? 1.1 : .75); this.spray(p.x, p.z, e.hard ? 10 : 4, 2, 2.4); if (e.q === 2) this.wave(p.x, p.z, 0x39d353, 1.9); if (e.hard) { this.dust(p.x, p.z, 3, 2.4); this.jolt(.05); } }
    if (t === 'set' || t === 'lob' || t === 'tip' || t === 'dump') { thump(this.ball, 4); this.pop(e.x, e.y, e.z, mark(e.q), .7); if (e.q === 2 && t === 'set') this.wave(p.x, p.z, 0x39d353, 1.9); }
    if (t === 'serve') { thump(this.ball, e.soft ? 4 : 8); this.pop(e.x, e.y, e.z, mark(e.q), e.q === 2 ? 1.4 : 1); if (e.q === 2) this.burst(e.x, e.y, e.z, [0x39d353, 0xffffff], 14, 6, 4, .12); }
    if (t === 'spike') { thump(this.ball, 11); this.pop(e.x, e.y, e.z, mark(e.q), e.perfect ? 2.1 : 1.1 + e.q * .3); this.burst(e.x, e.y, e.z, e.perfect ? [0x39d353, 0xffffff] : 0xffffff, e.perfect ? 20 : 5 + e.q * 5, e.perfect ? 7.5 : 5, 4, .12); if (e.perfect) { this.jolt(.17); this.cam3.punch = this.calm ? 0 : 1.1; } else if (e.q) this.jolt(.07); }
    if (t === 'super') { thump(this.ball, 11); this.pop(e.x, e.y, e.z, 0xffffff, 3.6); this.pop(e.x, e.y, e.z, c, 2.4); this.burst(e.x, e.y, e.z, [0xffffff, c], 60, 11, 8, .19); this.jolt(.42); this.cam3.punch = this.calm ? 0 : 2.4; this.superBy = p.team; this.flash = 1; }
    if (t === 'jump' || t === 'blockjump') { this.spray(p.x, p.z, 10, 1.6, 3.2, -p.vx * .3, -p.vz * .3); this.dust(p.x, p.z, 2, 2); }
    if (t === 'leap') { this.spray(p.x, p.z, 34, 4, 6); this.dust(p.x, p.z, 9, 6, .9); this.wave(p.x, p.z, c, 3.4); this.wave(p.x, p.z, 0xffffff, 2.2, .06, .15); this.jolt(.12); }
    if (t === 'land') { this.spray(p.x, p.z, 7, 1.8, 2); this.dust(p.x, p.z, 2, 2.2, .5); this.stage.step(p.x, p.z, p.face, .62, .5); }
    if (t === 'dive') { this.spray(p.x, p.z, 10, 1.5, 3, -p.vx * .25, -p.vz * .25); this.dust(p.x, p.z, 3, 2); }
    if (t === 'stuff') { thump(this.ball, 11); this.pop(e.x, e.y, e.z, 0xffffff, 2.2); this.burst(e.x, e.y, e.z, [0xffffff, c], 26, 7, 4, .14); this.jolt(.24); this.cam3.punch = this.calm ? 0 : 1.2; this.stage.ripple(NET - .2, e.z, M.ball.vx * .8); }
    if (t === 'touch') { thump(this.ball, 5); this.pop(e.x, e.y, e.z, 0xffffff, .9); }
    if (t === 'net' || t === 'tape') { thump(this.ball, 5); this.stage.ripple(e.y, e.z, Math.sign(this.lastVx || 1) * Math.min(14, e.v)); if (t === 'tape') this.pop(e.x, e.y, e.z, 0xffffff, .7); }
    if (t === 'blown') { this.spray(p.x, p.z, 30, 4, 6, p.vx * .3, p.vz * .3); this.dust(p.x, p.z, 8, 5, .9); this.burst(p.x, 1, p.z, [0xffffff, c], 18, 7, 6); this.jolt(.3); }
    if (t === 'floor') { const k = Math.min(1.5, e.v / 9); thump(this.ball, 10); if (Math.abs(e.x) < RAIL_X && Math.abs(e.z) < RAIL_Z) { this.spray(e.x, e.z, 14 + 26 * k | 0, 1.4 + 2.4 * k, 2.6 + 4.6 * k, M.ball.vx * .16, M.ball.vz * .16); this.dust(e.x, e.z, 3 + 5 * k | 0, 2 + 3 * k, .5 + .35 * k); this.stage.step(e.x, e.z, Math.random() * 7, .75, .7); } if (e.slam) this.slam(e); else { this.wave(e.x, e.z, e.inside ? 0xffffff : 0xf52232, 1.1 + 1.3 * k); this.jolt(.04 + .1 * k); } }
    if (t === 'bounce') { if (Math.abs(e.x) < RAIL_X && Math.abs(e.z) < RAIL_Z) { this.spray(e.x, e.z, 5, 1.2, 1.8); this.stage.step(e.x, e.z, 0, .45, .4); } thump(this.ball, Math.min(8, e.v)); }
    if (t === 'point') { const C = [COLORS[e.team], 0xffffff], big = e.pts > 1 || e.end; this.cheer = big ? 1 : e.how === 'error' || e.how === 'out' ? .3 : Math.min(1, .45 + e.rally * .06); if (big) { this.confetti = 2.4; this.confC = [...C, 0x00d8ff]; this.confS = 0; } else if (this.cheer > .6) { this.confetti = .5; this.confC = [...C, 0x00d8ff]; } }
  }
  party(tm) { this.cheer = 1; this.confetti = 2; this.confC = [COLORS[tm], 0xffffff, 0xffd014]; this.confS = 0; }
  // Hitting lines: a pole marked off in feet, a pointer that climbs it with the ball, and a line at the best of the round
  pole(M) {
    const L = M?.bounce; if (!L) { if (this.rule) this.rule.visible = false; return; } const H = 27;
    if (!this.rule) {
      const g = this.rule = new T.Group(), c = document.createElement('canvas'); c.width = 128; c.height = 2048; const x = c.getContext('2d'), px = 2048 / (H * 3); x.fillStyle = '#f2f5fa'; x.fillRect(0, 0, 128, 2048); x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let f = 0; f < H * 3; f += 10) { const y = 2048 - f * px; if (f / 10 % 2) { x.fillStyle = '#f52232'; x.fillRect(0, y - 10 * px, 128, 10 * px); } x.fillStyle = f / 10 % 2 ? '#fff' : '#090b10'; if (f) { x.fillRect(0, y - 4, 128, 8); x.font = '400 92px Ruckus'; x.fillText(f, 64, y - 58); } }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const back = new T.Mesh(new T.PlaneGeometry(1.36, H + .2), new T.MeshBasicMaterial({ color: 0x090b10, fog: false })), m = new T.Mesh(new T.PlaneGeometry(1.16, H), new T.MeshBasicMaterial({ map: t, fog: false })); back.position.set(0, H / 2, -.03); m.position.y = H / 2;
      const tri = new T.Mesh(new T.ConeGeometry(.5, .9, 3), new T.MeshBasicMaterial({ color: 0xffffff, fog: false })), bar = new T.Mesh(new T.PlaneGeometry(2.3, .22), new T.MeshBasicMaterial({ color: 0xffd014, fog: false })); bar.position.z = .05; tri.rotation.z = Math.PI / 2; g.add(back, m, tri, bar); g.tri = tri; g.bar = bar; this.s.add(g);
    }
    const g = this.rule, s = -M.side(L.me); g.visible = true; if (M.one >= 0) { g.position.set(s * 8.2, 0, -.6); g.rotation.y = -s * Math.PI / 2; } else if (this.cam3.upright) { g.position.set(s * 4.6, 0, -1.5); g.rotation.y = -s * Math.PI / 2; } else { g.position.set(s * 7.6, 0, 2); g.rotation.y = 0; }
    g.bar.visible = L.best > 0; g.bar.position.y = L.best; const on = L.up && (L.live ? L.top : L.h) > .3; g.tri.visible = on; g.tri.position.set(1.3, L.live ? L.top : Math.max(0, L.h), .05);
  }
  // menu hides match markers. shot is null for play, or 'intro', 'replay', 'lineup'.
  render(M, dt, menu, now = performance.now() / 1000, shot = null) {
    this.shot = shot; if (M.players.length !== this.act.length) this.cast(M.teams || [0, 1], [0, 1].map(t => M.players.filter(p => p.team === t).map(p => p.kind))); const t = now, b = M.ball, wdt = dt * M.timeScale * (M.stop > 0 ? .22 : 1), m = this.m; let ns = 0; this.lastVx = b.vx || this.lastVx;
    for (const p of M.players) {
      const a = this.act[p.id], sp = Math.hypot(p.vx, p.vz), run = a.run; pose(a, p, M, wdt, t, this.calm); const k = Math.max(.35, 1 - p.h * .22) * (p.state === 'dive' || p.state === 'recover' ? 1.25 : 1); this.blobs.setMatrixAt(p.id, m.makeScale(k, 1, k).setPosition(p.x, .02, p.z));
      if (wdt > 0 && p.h <= 0 && shot !== 'lineup') {
        const n = Math.floor(a.run / Math.PI); if (n !== Math.floor(run / Math.PI) && sp > 1.4 && p.state === 'run') { const s = n % 2 ? 1 : -1, d = Math.atan2(p.vz, p.vx), q = Math.sin(d), r = Math.cos(d); this.stage.step(p.x - q * s * .2, p.z + r * s * .2, d, .42, .26); if (sp > 4) this.spray(p.x - q * s * .2, p.z + r * s * .2, 3, .5, 1.6, -p.vx * .22, -p.vz * .22); if (sp > 6.4) this.dust(p.x - p.vx * .04, p.z - p.vz * .04, 1, .8, .34); }
        if ((p.state === 'dive' || p.state === 'recover' || p.state === 'blown') && sp > 1.5 && a.cur[0] < .32) { if (Math.random() < wdt * 34) { this.spray(p.x, p.z, 3, 1.6, 2.2, p.vx * .3, p.vz * .3); this.dust(p.x, p.z, 1, 1.4, .5); } if (Math.random() < wdt * 26) this.stage.step(p.x, p.z, Math.atan2(p.vz, p.vx), .8, .42); }
      }
      if (p.state === 'blown' && a.t0 > .35) for (let i = 0; i < 4 && ns < 24; i++) { const r = t * 5 + i * 1.57; this.stars.setMatrixAt(ns++, m.makeRotationY(r * 2).setPosition(p.x + Math.cos(r) * .55, 1.15 + Math.sin(r * 2) * .08, p.z + Math.sin(r) * .55)); }
    }
    this.blobs.instanceMatrix.needsUpdate = true; this.stars.count = ns; if (ns) this.stars.instanceMatrix.needsUpdate = true; const hs = .3 + Math.min(.16, b.y * .02); this.under.scale.set(hs, 1, hs); const out = Math.abs(b.x) > RAIL_X || Math.abs(b.z) > RAIL_Z; this.under.position.set(b.x, out ? -.33 : .03, b.z); this.under.material.opacity = Math.max(.2, .62 - b.y * .045);
    judge(this.ref, M, wdt, t, 0, .98, this.refZ); this.crate.visible = this.ref.root.visible = shot !== 'lineup';
    rollBall(this.ball, b, wdt); const eyes = !menu && !shot && M.one >= 0; this.trail(b, wdt, eyes && M.phase === 'play'); this.far = eyes ? Math.min(1.8, Math.max(1, this.ball.position.distanceTo(this.cam.position) / 7)) : 1; this.ball.scale.multiplyScalar(this.far); this.halo.visible = this.ghost.visible = eyes && !b.holder; /* in first person the ball never gets too small to see, and it has a ring of light behind it */ this.markers(M, menu, t); this.pole(menu ? null : M);
    const lp = M.players.find(p => p.state === 'leap'), sup = b.trail === 4; this.aura.visible = !!lp; if (lp) { this.aura.position.set(b.x, b.y, b.z); this.aura.scale.setScalar(3.4 + Math.sin(t * 30) * .3); this.aura.material.color.copy(TEAM[lp.team]).lerp(TC[0], .35); if (wdt > 0 && !this.calm && Math.random() < wdt * 90) this.put(lp.x + (Math.random() - .5), lp.h + Math.random() * 1.6, lp.z + (Math.random() - .5), 0, -2, 0, .4, Math.random() < .5 ? 0xffffff : COLORS[lp.team], .1, -1.5); }
    for (const tm of [0, 1]) if (M.meter[tm] >= 1 && wdt > 0 && !this.calm && !menu) for (const p of M.players) if (p.team === tm && Math.random() < wdt * 5) this.put(p.x + (Math.random() - .5) * .8, .2 + Math.random() * 1.2, p.z + (Math.random() - .5) * .8, 0, 1.4, 0, .45, Math.random() < .5 ? 0xffffff : COLORS[tm], .075, 1.4); // sparks while the meter's full
    this.dim = (this.dim || 0) + ((lp || sup ? 1 : 0) - (this.dim || 0)) * Math.min(1, dt * 7); if (this.dim < .002) this.dim = 0; this.stage.dim(this.dim);
    this.particles(wdt, dt, b); this.flash = Math.max(0, this.flash - dt * 3); this.cheer = Math.max(0, this.cheer - dt * .42);
    for (const w of this.waves) if (w.visible) { w.life -= dt * 2.6; if (w.life <= 0) { w.visible = false; continue; } const u = Math.max(0, 1 - w.life); w.scale.setScalar(.3 + w.size * (1 - (1 - u) ** 3)); w.material.opacity = w.life > 1 ? 0 : w.life * .9; }
    for (const w of this.pops) if (w.visible) { w.life -= dt * 5; if (w.life <= 0) { w.visible = false; continue; } const u = 1 - w.life; w.scale.setScalar((.25 + w.size * (1 - (1 - u) ** 3)) * (M.one >= 0 ? Math.min(1, Math.max(.3, w.position.distanceTo(this.cam.position) / 4)) : 1)); w.material.opacity = w.life ** .7; }
    this.stage.tick(t, dt, this.calm ? 0 : this.cheer, this.flash); const you = !menu && !shot && M.one >= 0 ? M.players[M.one] : null; M.players.forEach(p => { this.act[p.id].root.visible = p !== you && !(you && this.cam.near < .1 && Math.hypot(p.x - this.cam.position.x, p.z - this.cam.position.z, (p.h + 1.2 - this.cam.position.y) * .6) < (this.cam3.back > .3 ? 1.35 : .95)); }); if (you) this.blobs.instanceMatrix.needsUpdate = true; this.cam3.close(!!you); if (!you) this.hands.hide(); if (menu) this.cam3.menu(t); else if (you) { this.cam3.first(M, you, this.act[you.id].k, dt); if (M.sv && M.sv.p === you && (M.phase === 'serve' || M.phase === 'ready')) { const h = b.holder === you || M.phase === 'ready' ? 1 : Math.max(0, 1 - (M.t - (this.up0 ?? M.t)) / .3); if (h === 1) this.up0 = M.t; const B = this.ball.position; if (h > 0) { this.v.set(.02, -.55, -1.3).applyQuaternion(this.cam.quaternion).add(this.cam.position); B.lerp(this.v, h * h * (3 - 2 * h)); } } { const B = this.ball.position, c = this.v.copy(B).sub(this.cam.position), l = c.length(); if (l < .8) { this.cam.getWorldDirection(this.e); B.addScaledVector(this.e, (.8 - l) * 1.3); } } /* never lets the ball go through your eyes */ this.halo.position.copy(this.ball.position); this.halo.scale.setScalar(BR * 3.9 * this.far); this.ghost.position.copy(this.ball.position); this.ghost.scale.copy(this.halo.scale); this.hands.pose(M, you, this.cam, wdt, (M.teams || this.teams || [0, 1])[you.team], you.kind, this.ball.position); } else this.cam3.update(M, dt, t, shot); for (const o of [...this.hoops, ...this.pops]) o.quaternion.copy(this.cam.quaternion); this.r.render(this.s, this.cam);
  }
  // Where a spot in the world lands on the page
  point(x, y, z) { const v = this.v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z < 1]; }
  // Where on the edge of the picture to point when the ball's out of it, and which way: x and y from the middle, and the angle
  offscreen(b) { const v = this.v.set(b.x, b.y, b.z).applyMatrix4(this.cam.matrixWorldInverse), k = Math.tan(this.cam.fov * Math.PI / 360), h = -v.z * k, w = h * this.cam.aspect; if (v.z < 0 && Math.abs(v.x) < w * .97 && Math.abs(v.y) < h * .97) return null; const a = Math.atan2(-v.y, v.x || .001), W = innerWidth / 2 - 64, H = innerHeight / 2 - 120, c = Math.cos(a), s = Math.sin(a), r = Math.min(W / (Math.abs(c) || .001), H / (Math.abs(s) || .001)); return [c * r, s * r, a]; }
  trail(b, wdt, always) {
    const H = this.hist; if (wdt > 0) { const h = H.pop(); h[0] = b.x; h[1] = b.y; h[2] = b.z; h[3] = b.holder ? 0 : b.trail || (always ? 1 : 0); H.unshift(h); }
    const lvl = b.holder ? 0 : b.trail; const live = H.some(h => h[3]); this.ribbon.visible = live; this.ballGlow.visible = lvl > 1; if (!live) return; // the streak hangs in the air a moment after the ball has gone
    const tint = l => l === 4 ? TEAM[this.superBy || 0] : TC[l] || TC[1], P = this.ribbon.geometry.attributes.position, C = this.ribbon.geometry.attributes.color, side = this.v, eye = this.e;
    for (let i = 0; i < TRAIL; i++) {
      const h = H[i], g = H[Math.min(i + 1, TRAIL - 1)], f = 1 - i / (TRAIL - 1), at = h[3] || 1, tc = tint(at), core = at === 2 ? .8 : .5, on = h[3] && i < TRAIL - 1 && Math.hypot(h[0] - g[0], h[2] - g[2]) < 4.5; side.set(h[0] - g[0], h[1] - g[1], h[2] - g[2]); eye.set(h[0], h[1], h[2]).sub(this.cam.position); side.cross(eye); if (side.lengthSq() < 1e-6) side.set(0, 1, 0); side.setLength(WIDTH[at] * f);
      for (let k = -1; k < 2; k++) { const j = i * 3 + k + 1, mid = k === 0, w = mid ? core : 0; P.setXYZ(j, h[0] + side.x * k, h[1] + side.y * k, h[2] + side.z * k); C.setXYZW(j, tc.r + (1 - tc.r) * w * f, tc.g + (1 - tc.g) * w * f, tc.b + (1 - tc.b) * w * f, on && mid ? f * ALPHA[at] : 0); }
    }
    P.needsUpdate = C.needsUpdate = true; this.ballGlow.position.copy(this.ball.position); this.ballGlow.material.color.copy(tint(lvl)); this.ballGlow.scale.setScalar(lvl === 4 ? 4 : lvl === 3 ? 2.1 : 1.6);
  }
  markers(M, menu, t) {
    const F = M.flight, off = menu || this.shot, G = BEAT.good, solo = M.humans[0] !== M.humans[1], rings = M.practice || this.rings !== false, outs = M.practice || this.outs !== false; // both can be turned off, to go by the ball alone. The practice is about the rings, so it keeps them
    for (const tm of [0, 1]) {
      const on = !off && M.humans[tm], c = on ? M.cue(tm) : null, p = c?.p || M.players[M.active[tm]], S = this.spots[tm], H = this.hoops[tm], A = M.aim[tm], fade = 1, H0 = this.called?.[tm], held = c && c.pressed && H0 && H0.t >= (F ? F.t0 : M.t - 2) ? H0 : null, age = held ? M.t - held.t : 0; /* once you've pressed, the ring stops where it was and shows how good that was */
      const fp = M.one >= 0; this.tags[tm].visible = on && p.h <= .05 && !fp; this.arrows[tm].visible = on && !fp; if (on) { this.arrows[tm].scale.setScalar(M.size > 4 ? 1.45 : 1); this.tags[tm].position.set(p.x, .045, p.z); this.arrows[tm].position.set(p.x, 2.62 + (p.captain ? .42 : 0) + Math.sin(t * 5) * .06 + this.act[p.id].air, p.z); }
      const spot = c && (c.kind === 'dig' || c.kind === 'set' || c.kind === 'jump' || c.kind === 'block'), left = held ? Math.max(0, held.left) : c ? Math.max(0, c.left || 0) : 0, near = c && !held && Math.abs(c.left) < G * .8, tint = held ? [0xf52232, 0xffffff, 0x39d353][held.q] : c && c.out && outs ? 0xf52232 : near ? 0x39d353 : M.duel ? COLORS[tm] : 0xffffff;
      if (fp && tm === M.players[M.one].team) { const far = c && rings && !off && ['dig', 'set', 'jump'].includes(c.kind) ? Math.min(1, Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - .7)) : 0; this.post.visible = far > 0; if (far) { this.post.position.set(c.x, 1.3, c.z); this.post.material.uniforms.c.value.set(tint); this.post.material.uniforms.o.value = far * .4; } } else if (!fp) this.post.visible = false;
      const show = rings && spot && !(c.kind === 'block' && c.up); for (const k in S) S[k].visible = !!show && !(k === 'disc' && !near && !(c.out && outs) && c.kind !== 'dig');
      if (show) { const x = c.kind === 'block' ? p.x : c.kind === 'jump' ? p.x : c.x, z = c.kind === 'block' ? c.z : c.kind === 'jump' ? p.z : c.z, r = .58 + Math.min(1.5, left) * 1.7; for (const k in S) { S[k].position.set(x, k === 'disc' ? .035 : k === 'close' ? .044 : .04, z); S[k].material.color.set(k === 'back' ? 0x101d45 : tint); } S.disc.material.opacity = (near ? .5 : .2) * fade; S.rim.material.opacity = .95 * fade; const a = Math.min(1, (1.35 - left) * 1.6) * (held ? Math.max(.25, 1 - age * 2.5) : 1); S.close.scale.setScalar(r); S.back.scale.setScalar(r); S.close.material.opacity = Math.max(0, a); S.back.material.opacity = Math.max(0, a * .35); }
      H.visible = rings && !!c && (c.kind === 'swing' || fp && (c.kind === 'dig' || c.kind === 'set') && left < .9) && (!c.pressed || !!held); if (H.visible) { const b = M.ball; H.position.set(b.x, b.y, b.z); H.scale.setScalar(BR * 1.25 + Math.min(left, .42 + left * .12) * (fp ? 1.9 : 3.2)); if (fp) H.position.copy(this.ball.position); H.line.material.color.set(tint); }
      const G2 = this.aims[tm], see = on && A && solo && M.phase === 'serve'; /* only for a serve: you know where you're setting and hitting it */ G2.visible = !!see; if (see) { G2.position.set(A.x, .05, A.z); G2.rotation.y = t * 1.4; G2.scale.setScalar(1 + Math.sin(t * 7) * .05); }
    }
    // a cross if it's going out. Where a set or a hit is headed is never drawn
    const live = !menu && this.shot !== 'lineup' && F && F.land && !F.net && M.phase === 'play'; this.cross.visible = outs && !!live && !!F.out && F.touch < 2 && this.shot !== 'replay'; if (live) { this.cross.position.set(Math.max(-RAIL_X + .4, Math.min(RAIL_X - .4, F.land.x)), .05, Math.max(-RAIL_Z + .4, Math.min(RAIL_Z - .4, F.land.z))); }
  }
  particles(wdt, dt, b) {
    if (this.confetti > 0 && !this.calm) { this.confetti -= dt; for (let i = 0; i < 2; i++) this.put((Math.random() - .5) * 24, 8 + Math.random() * 3, (Math.random() - .5) * 14 - 2, Math.random() - .5, 0, Math.random() - .5, 2.4, this.confC[i + (Math.random() * 2 | 0)], .17, -3.2); }
    const A = this.parts, m = this.m, pool = this.pool; const grit = this.grit; let n = 0, sn = 0, pn = 0, gn = 0;
    for (let i = 0; i < A.length; i++) { const p = A[i]; if ((p.t -= wdt) <= 0) { this.free.push(p); continue; } if (p.slow) p.vy = p.slow; else p.vy -= 18 * wdt; p.x += p.vx * wdt; p.y = Math.max(.04, p.y + p.vy * wdt); p.z += p.vz * wdt; if (p.puff) { if (pn < 110) { const u = 1 - p.t / p.puff, k = p.s * (.55 + .9 * Math.min(1, u * 2.4)) * Math.min(1, (1 - u) * 2.6); this.puffs.setMatrixAt(pn, m.compose(this.v.set(p.x, p.y + k * .2, p.z), this.q.copy(this.cam.quaternion).multiply(this.roll.setFromAxisAngle(Z, Math.sin(p.r) * .5)), this.e.set(k, k, k))); this.puffs.setColorAt(pn++, p.c); } A[n++] = p; continue; } const s = p.s * Math.min(1, p.t * 3); m.compose(this.v.set(p.x, p.y, p.z), this.q.setFromAxisAngle(this.e.set(Math.sin(p.s * 400), .5, Math.cos(p.s * 900)).normalize(), p.t * 9 + p.s * 50), this.e.set(s, s, s)); if (p.grit) { grit.setMatrixAt(gn, m); grit.setColorAt(gn++, p.c); } else { pool.setMatrixAt(sn, m); pool.setColorAt(sn++, p.c); } A[n++] = p; }
    A.length = n; this.puffs.count = pn; if (pn) { this.puffs.instanceMatrix.needsUpdate = true; this.puffs.instanceColor.needsUpdate = true; } grit.count = gn; if (gn) { grit.instanceMatrix.needsUpdate = true; grit.instanceColor.needsUpdate = true; } pool.count = sn; if (sn) { pool.instanceMatrix.needsUpdate = true; pool.instanceColor.needsUpdate = true; }
  }
}
