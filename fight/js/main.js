import * as THREE from '../vendor/three.module.min.js';
import { Fighter, TUNE } from './fighter.js';
import { AI, DIFFICULTY } from './ai.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { Input, EMPTY_INPUT } from './input.js';
import { CLIPS } from './moves.js';
import { Style } from './style.js';

const ARENA_R = 7.4;
const CAM_R = 7.85; // camera must stay inside the screen walls (at ~8.37)
// distance from p along unit vector v (xz) to the circle of radius R
const rayRoom = (p, v, R) => { const b = p.x * v.x + p.z * v.z, c = p.x * p.x + p.z * p.z - R * R; return Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c))); };
const STEP = 1 / 120;
const $ = (id) => document.getElementById(id);
// exhibition camera: a rotating set of framings, cut between every few seconds
const EX_SHOTS = [
  { yaw: 0.52, dist: 1, h: 0, fov: 50 },
  { yaw: 1.45, dist: 0.92, h: -0.4, fov: 46 },
  { yaw: -1.45, dist: 0.92, h: -0.4, fov: 46 },
  { yaw: 0.3, dist: 0.78, h: -1.15, fov: 44, lookY: 1.25 },
  { yaw: 2.7, dist: 0.95, h: 0, fov: 48 },
  { yaw: 0.95, dist: 1.45, h: 1.7, fov: 44 },
  { yaw: -0.6, dist: 1.1, h: -0.2, fov: 40 },
];
const EX_SPEEDS = [1, 1.25, 1.5];

class Game {
  constructor() {
    const canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
    this.buildWorld();
    this.fx = new FX(this.scene);
    this.audio = new Audio();
    this.input = new Input(canvas);

    this.player = new Fighter(this, { name: 'You', isPlayer: true, hp: 100,
      colors: { body: 0xe9e3d6, accent: 0x1fb3a5, trim: 0x2a2e36 } });
    this.enemy = new Fighter(this, { name: 'Crimson Sash', hp: 150,
      colors: { body: 0x3a3a42, accent: 0xd6332a, trim: 0x17171b, headColor: 0x4a4a52 } });
    this.player.opponent = this.enemy;
    this.enemy.opponent = this.player;
    this.ai = new AI(this.enemy, 'adept');
    this.ai2 = new AI(this.player, 'exhibition', { kit: 'player' }); // drives the player fighter in exhibition
    this.exhibition = false;
    this.ex = { round: 1, score: [0, 0], speed: 1.25, autoCam: true, shot: 0, shotT: 0, drift: 0, impactT: -9 };
    this.style = new Style(this);

    this.time = 0;
    this.timeScale = 1;
    this.slow = { scale: 1, t: 0 };
    this.hitstopT = 0;
    this.trauma = 0;
    this.fovKick = 0;
    this.camPunch = 0;
    this.camRoll = 0;
    this.mode = 'title';
    this.cam = { yaw: 0, pivot: new THREE.Vector3(), look: new THREE.Vector3(), dist: 5, cine: null };
    this.stats = {};
    this.debug = false;
    this.paused = false;
    this.lastFrame = performance.now();
    this.fpsAvg = 60;
    this.difficulty = 'adept';

    this.resetRound();
    this.snapCamera();
    this.bindUI();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame((t) => this.frame(t));
  }

  // ------------------------------------------------------------------ world
  buildWorld() {
    const s = this.scene;
    s.background = new THREE.Color(0x15110e);
    s.fog = new THREE.Fog(0x15110e, 14, 34);
    const hemi = new THREE.HemisphereLight(0xffe8cc, 0x2a2018, 0.9);
    s.add(hemi);
    const key = new THREE.DirectionalLight(0xfff0dd, 2.4);
    this.lights = { hemi, key, points: [] };
    key.position.set(6, 12, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 30;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    s.add(key);
    const rim = new THREE.DirectionalLight(0x88aaff, 0.9);
    this.lights.rim = rim;
    rim.position.set(-6, 5, -8);
    s.add(rim);

    // floor: procedural wood planks
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const g = cv.getContext('2d');
    for (let i = 0; i < 16; i++) {
      const l = 34 + Math.random() * 10;
      g.fillStyle = `hsl(24, 32%, ${l * 0.55}%)`;
      g.fillRect(0, i * 64, 1024, 64);
      for (let k = 0; k < 40; k++) {
        g.strokeStyle = `rgba(30,18,10,${0.05 + Math.random() * 0.08})`;
        g.beginPath(); const y = i * 64 + Math.random() * 64; g.moveTo(0, y);
        g.bezierCurveTo(300, y + Math.random() * 8 - 4, 700, y + Math.random() * 8 - 4, 1024, y); g.stroke();
      }
      g.fillStyle = 'rgba(10,6,4,0.6)'; g.fillRect(0, i * 64, 1024, 2);
      const seam = Math.random() * 1024; g.fillRect(seam, i * 64, 2, 64);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    s.add(floor);
    // arena circle marking
    const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA_R - 0.06, ARENA_R + 0.06, 96),
      new THREE.MeshBasicMaterial({ color: 0xc8a060, transparent: true, opacity: 0.5 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.005; s.add(ring);
    const inner = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.46, 64), new THREE.MeshBasicMaterial({ color: 0xc8a060, transparent: true, opacity: 0.25 }));
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.005; s.add(inner);

    // pillars, screens and lanterns
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8a1f17, roughness: 0.45 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.8 });
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x9c8a6c, emissive: 0x6a3e18, emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffb060 });
    const N = 10, PR = ARENA_R + 1.4;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const x = Math.sin(a) * PR, z = Math.cos(a) * PR;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5, 12), pillarMat);
      p.position.set(x, 2.5, z); p.castShadow = true; s.add(p);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.3, 12), capMat);
      base.position.set(x, 0.15, z); s.add(base);
      // screen panel between this pillar and the next
      const a2 = ((i + 0.5) / N) * Math.PI * 2;
      const w = 2 * PR * Math.sin(Math.PI / N) - 0.5;
      const sc2 = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), screenMat);
      sc2.position.set(Math.sin(a2) * PR * Math.cos(Math.PI / N), 1.6, Math.cos(a2) * PR * Math.cos(Math.PI / N));
      sc2.lookAt(0, 1.6, 0); s.add(sc2);
      // lattice
      for (let k = -2; k <= 2; k++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.6, 0.03), capMat);
        bar.position.copy(sc2.position); bar.quaternion.copy(sc2.quaternion);
        bar.translateX(k * w / 5); bar.translateZ(0.02); s.add(bar);
      }
      const hb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, 0.03), capMat);
      hb.position.copy(sc2.position); hb.quaternion.copy(sc2.quaternion); hb.translateZ(0.02); s.add(hb);
      if (i % 2 === 0) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lampMat);
        lamp.scale.y = 1.3;
        lamp.position.set(x * 0.92, 3.4, z * 0.92); s.add(lamp);
      }
    }
    const beam = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.18, 6, 48), capMat);
    beam.rotation.x = Math.PI / 2; beam.position.y = 4.9; s.add(beam);
    for (let i = 0; i < 3; i++) {
      const L = new THREE.PointLight(0xff9a40, 9, 14, 1.6);
      const a = i / 3 * Math.PI * 2 + 0.4;
      L.position.set(Math.sin(a) * 6, 3.2, Math.cos(a) * 6); s.add(L); this.lights.points.push(L);
    }
  }

  // ------------------------------------------------------------------ flow
  bindUI() {
    document.querySelectorAll('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => { this.audio.unlock(); this.audio.play('ui'); this.startFight(b.dataset.diff); });
    });
    $('ex-pause').addEventListener('click', () => this.setPause(!this.paused));
    $('ex-exit').addEventListener('click', () => { this.setPause(false); this.toMenu(); });
    $('btn-exhibition').addEventListener('click', () => { this.audio.unlock(); this.audio.play('ui'); this.startExhibition(); });
    $('btn-rematch').addEventListener('click', () => this.startFight(this.difficulty));
    $('btn-menu').addEventListener('click', () => this.toMenu());
    $('btn-resume').addEventListener('click', () => this.setPause(false));
    $('btn-quit').addEventListener('click', () => { this.setPause(false); this.toMenu(); });
    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.mode === 'fight' || this.mode === 'intro' || (this.exhibition && this.mode === 'ko')) this.setPause(!this.paused); }
      if (e.code === 'Backquote' || e.code === 'F2') { this.debug = !this.debug; $('debug').hidden = !this.debug; }
      if (e.code === 'KeyM') { const m = this.audio.toggleMute(); this.callout(m ? 'MUTED' : 'SOUND ON', 'small'); }
      if (e.code === 'KeyH') $('hints').classList.toggle('hidden');
      if (this.exhibition && !this.paused) {
        const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
        if (n >= 0) { this.ex.speed = EX_SPEEDS[n]; this.callout(`SPEED ${EX_SPEEDS[n]}×`, 'small'); }
        if (e.code === 'KeyC') { this.ex.autoCam = !this.ex.autoCam; this.callout(this.ex.autoCam ? 'DIRECTED CAMERA' : 'FOLLOW CAMERA', 'small'); this.cutShot(this.ex.autoCam ? 1 : 0); }
      }
      if (e.code === 'KeyX' && this.mode === 'title') this.startExhibition();
      if (e.code === 'Enter') {
        if (this.mode === 'title') this.startFight(this.difficulty);
        else if (this.mode === 'end') this.startFight(this.difficulty);
      }
      if (e.code === 'KeyR' && (this.mode === 'end' || this.paused)) { this.setPause(false); if (this.exhibition) this.startExhibition(); else this.startFight(this.difficulty); }
    });
    window.addEventListener('mousedown', () => this.audio.unlock());
  }

  setPause(p) {
    this.paused = p;
    $('pause').hidden = !p;
  }

  toMenu() {
    if (this.exhibition) this.exitExhibition();
    this.mode = 'title';
    $('end').hidden = true;
    $('title').hidden = false;
    $('hud').classList.add('hidden');
    this.resetRound();
  }

  startFight(diff) {
    if (this.exhibition) this.exitExhibition();
    this.difficulty = diff;
    this.ai.setDifficulty(diff);
    this.enemy.maxHp = DIFFICULTY[diff].hp;
    this.resetRound();
    this.snapCamera();
    $('title').hidden = true;
    $('end').hidden = true;
    $('hud').classList.remove('hidden');
    $('enemy-diff').textContent = DIFFICULTY[diff].name;
    this.mode = 'intro';
    this.introT = 0;
    this.player.emote('intro', true);
    this.enemy.emote('intro', true);
    this.callout('READY', 'big');
    this.audio.play('gong');
  }

  // ------------------------------------------------------------------ exhibition: AI vs AI, flat out
  startExhibition() {
    this.exhibition = true;
    this.ex.round = 1; this.ex.score = [0, 0]; this.ex.tally = { hits: [0, 0], parries: [0, 0], named: [0, 0] };
    this.ai.setDifficulty('exhibition'); this.ai.setKit('player');
    this.ai2.setDifficulty('exhibition');
    this.player.maxHp = this.enemy.maxHp = DIFFICULTY.exhibition.hp;
    this.style.set(true);
    document.querySelector('.bars.player .nm').textContent = 'Jade Sash';
    $('title').hidden = true; $('end').hidden = true;
    $('hud').classList.remove('hidden');
    this.startRound();
  }

  exitExhibition() {
    this.exhibition = false;
    this.ai.setKit('enemy');
    this.player.maxHp = 100;
    this.style.set(false);
    document.querySelector('.bars.player .nm').textContent = 'You';
    this.cam.cut = true;
  }

  startRound() {
    this.resetRound();
    // alternate starting sides each round
    if (this.ex.round % 2 === 0) { this.player.reset(0, 2.2, Math.PI); this.enemy.reset(0, -2.2, 0); }
    this.ex.shotT = 0; this.cutShot(this.ex.autoCam ? 3 : 0);
    this.snapCamera();
    this.mode = 'intro';
    this.introT = 0.4;
    const crane = this.ex.round % 2 === 1;
    this.player.emote(crane ? 'intro_crane' : 'intro', true);
    this.enemy.emote(crane ? 'intro' : 'intro_crane', true);
    $('enemy-diff').textContent = `${this.ex.score[1]} win${this.ex.score[1] === 1 ? '' : 's'}`;
    $('p-hp-num').textContent = '';
    this.callout(`ROUND ${this.ex.round}`, 'big ex-round');
    this.audio.play('gong');
  }

  cutShot(i) {
    const c = this.ex;
    c.shot = i ?? (c.shot + 1 + Math.floor(Math.random() * (EX_SHOTS.length - 1))) % EX_SHOTS.length;
    c.shotT = 3.2 + Math.random() * 2.6;
    c.drift = 0;
    this.cam.cut = true;
  }

  impactFrame() {
    // a two-frame high-contrast flash on the biggest moments (rate limited)
    if (!this.exhibition || this.time - this.ex.impactT < 0.6) return;
    this.ex.impactT = this.time;
    const c = $('c'); c.classList.remove('impact'); void c.offsetWidth; c.classList.add('impact');
    setTimeout(() => c.classList.remove('impact'), 70);
  }

  // in exhibition, callouts are ink stamps on the side of the fighter they belong to
  fcall(f, text, cls) {
    if (!this.exhibition) { this.callout(text, cls); return; }
    // stack live stamps per side so they never overlap
    const side = f.isPlayer ? 'jade' : 'crimson', big = cls.includes('big');
    const live = [...document.querySelectorAll(`#callouts .callout.ex.${side}`)].length;
    const el = this.callout(text, `ex ${side} ${big ? 'big' : ''}`);
    if (el) el.style.top = `${(big ? 22 : 34) + (live % 4) * 8.5}vh`;
  }

  skipIntro() {
    this.mode = 'fight';
    for (const f of [this.player, this.enemy]) if (f.state === 'emote') f.setState('idle', 'guard', 0.12);
  }

  resetRound() {
    this.player.reset(0, -2.2, 0);
    this.enemy.reset(0, 2.2, Math.PI);
    this.ai.reset();
    this.ai2.reset();
    this.slow = { scale: 1, t: 0 };
    this.timeScale = 1;
    this.hitstopT = 0;
    this.cam.cine = null;
    this.koT = -1;
    this.combo = { n: 0, t: 0, dmg: 0 };
    this.stats = { time: 0, parries: 0, perfect: 0, maxCombo: 0, dealt: 0, taken: 0, breaks: 0, takedowns: 0 };
    this.hpTrail = { p: 1, e: 1 };
    $('combo').classList.remove('show');
  }

  // ------------------------------------------------------------------ events
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  slowmo(scale, dur) { if (scale <= this.slow.scale || this.slow.t <= 0) { this.slow.scale = scale; this.slow.t = dur; } }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }

  contactPoint(att, def, limb) {
    const a = att.rig.tipWorld(limb, new THREE.Vector3());
    const c = def.rig.joints.chest.getWorldPosition(new THREE.Vector3()); c.y += 0.15;
    return a.lerp(c, 0.35);
  }

  onHit(att, def, m, info) {
    const at = info.at ?? this.contactPoint(att, def, m.limb);
    const dir = new THREE.Vector3(def.pos.x - att.pos.x, 0.25, def.pos.z - att.pos.z).normalize();
    const heavy = m.heavy || info.counter;
    this.fx.sparks(at, dir, heavy ? 'heavy' : 'hit');
    if (heavy) this.fx.burst(at, info.counter ? 0xffd040 : 0xffffff, 1.0, this.camera);
    this.hitstop(m.hitstop * (info.counter ? 1.35 : 1));
    def.vis.shake = 0.025;
    this.shake(m.shake * (att.isPlayer ? 0.8 : 1.1));
    if (m.heavy) this.fovKick = Math.max(this.fovKick, att.isPlayer ? 3 : 2);
    if (m.heavy || info.counter) this.camPunch = Math.max(this.camPunch, info.counter ? 0.55 : 0.35);
    if (info.counter || m.knockdown) this.camRoll = (Math.random() < 0.5 ? -1 : 1) * (m.knockdown ? 0.035 : 0.025);
    this.audio.play(m.sfx);
    if (info.ground) { this.fx.dust(def.pos, 10); this.audio.play('thud'); this.camPunch = Math.max(this.camPunch, 0.4); }
    if (m.focus) { this.fx.ring(def.pos, 0xffd040, 1.4); this.impactFrame(); }
    if (info.counter && this.exhibition) this.fcall(att, 'COUNTER', 'small');
    else if (info.counter) { this.audio.play('light'); this.callout('COUNTER', att.isPlayer ? 'gold small' : 'red small'); }
    if (this.exhibition) {
      const i = att.isPlayer ? 0 : 1;
      this.ex.tally.hits[i]++;
      this.combo.n = this.combo.t > 0 && this.combo.who === att ? this.combo.n + 1 : 1;
      this.combo.who = att; this.combo.t = 1.3;
      if (this.combo.n >= 2) {
        const el = $('combo');
        el.querySelector('b').textContent = this.combo.n;
        el.classList.toggle('crimson', !att.isPlayer);
        el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      }
    } else if (att.isPlayer) {
      this.stats.dealt += info.dmg;
      this.combo.n = this.combo.t > 0 ? this.combo.n + 1 : 1;
      this.combo.t = 1.3;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo.n);
      if (this.combo.n >= 2) {
        const el = $('combo');
        el.querySelector('b').textContent = this.combo.n;
        el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      }
    } else {
      this.stats.taken += info.dmg;
      this.combo.t = 0;
      $('vignette').classList.remove('hit'); void $('vignette').offsetWidth; $('vignette').classList.add('hit');
    }
    if (m.knockdown) setTimeout(() => { this.fx.dust(def.pos, 14); this.audio.play('thud'); }, 260);
  }

  onBlock(att, def, m) {
    const at = this.contactPoint(att, def, m.limb);
    const dir = new THREE.Vector3(att.pos.x - def.pos.x, 0.3, att.pos.z - def.pos.z).normalize();
    this.fx.sparks(at, dir, 'block');
    this.hitstop(m.heavy ? 0.07 : 0.045);
    this.shake(m.heavy ? 0.18 : 0.08);
    this.audio.play('block');
  }

  onParry(def, att, m) {
    const at = this.contactPoint(att, def, m.limb);
    const dir = new THREE.Vector3(att.pos.x - def.pos.x, 0.4, att.pos.z - def.pos.z).normalize();
    this.fx.sparks(at, dir, 'parry');
    this.fx.burst(at, 0xffd860, 1.4, this.camera);
    this.hitstop(this.exhibition ? 0.09 : 0.11);
    if (this.exhibition) this.slowmo(0.55, 0.1); else this.slowmo(0.35, 0.28);
    this.shake(0.3);
    this.audio.play('parry');
    def.rig.flash(0xffd040, 0.8);
    if (this.exhibition) { this.ex.tally.parries[def.isPlayer ? 0 : 1]++; this.fcall(def, 'PARRY', ''); }
    else if (def.isPlayer) { this.stats.parries++; this.callout('PARRY', 'gold'); }
    else this.callout('PARRIED', 'red');
  }

  onPerfectDodge(dodger, att) {
    att.exposed = 1.0;
    const avoid = dodger.dodgeClip === 'duck' || dodger.dodgeClip === 'hop';
    if (this.exhibition) {
      this.slowmo(0.4, 0.22);
      this.audio.play('perfect');
      dodger.rig.flash(0x7fd8ff, 0.7);
      this.fcall(dodger, avoid ? (dodger.dodgeClip === 'duck' ? 'DUCK' : 'HOP') : 'EVADE', '');
      return;
    }
    if (dodger.isPlayer) {
      if (avoid) {
        this.stats.perfect++;
        this.slowmo(0.3, 0.4);
        this.callout(dodger.dodgeClip === 'duck' ? 'PERFECT DUCK' : 'PERFECT HOP', 'blue');
        this.audio.play('perfect');
        dodger.rig.flash(0x7fd8ff, 0.7);
        return;
      }
      this.stats.perfect++;
      this.slowmo(0.3, 0.45);
      this.callout('PERFECT DODGE', 'blue');
      this.audio.play('perfect');
      dodger.rig.flash(0x7fd8ff, 0.7);
      $('vignette').classList.remove('focus'); void $('vignette').offsetWidth; $('vignette').classList.add('focus');
    }
  }

  onGuardBreak(f) {
    this.hitstop(0.12);
    this.slowmo(0.4, 0.4);
    this.shake(0.5);
    this.fx.ring(f.pos, 0xffffff, 1.6);
    this.fx.burst(f.rig.joints.chest.getWorldPosition(new THREE.Vector3()), 0xffffff, 2, this.camera);
    this.audio.play('break');
    this.impactFrame();
    if (this.exhibition) this.fcall(f.opponent, 'BROKEN', 'big');
    else if (f.isPlayer) this.callout('GUARD BROKEN', 'red');
    else { this.stats.breaks++; this.callout('STRUCTURE BROKEN', 'white'); this.subcallout('HEAVY — TAKEDOWN'); }
  }

  onFinisherStart(att, def, m) {
    if (m?.paired) {
      this.cam.cine = { kind: 'throw', t: 0, who: att, side: att.isPlayer ? 1 : -1 };
      this.slowmo(0.8, 0.5);
      this.audio.play('block');
      if (this.exhibition) this.fcall(att, 'THROW', '');
      else if (att.isPlayer) this.subcallout('THROW');
      else this.subcallout('GRABBED — PRESS LIGHT TO BREAK');
      return;
    }
    this.cam.cine = { kind: 'finisher', t: 0, who: att, side: Math.random() < 0.5 ? 1 : -1 };
    this.slowmo(0.7, 1.2);
    if (this.exhibition) { this.fcall(att, 'TAKEDOWN', 'big'); this.impactFrame(); }
    if (att.isPlayer) this.stats.takedowns++;
  }
  onFinisherEnd() { if (this.cam.cine?.kind === 'finisher' || this.cam.cine?.kind === 'throw') this.cam.cine = null; }

  onThrowBreak(victim, att) {
    if (this.cam.cine?.kind === 'throw') this.cam.cine = null;
    this.hitstop(0.08);
    this.shake(0.25);
    this.audio.play('parry');
    const at = victim.rig.joints.chest.getWorldPosition(new THREE.Vector3()).lerp(att.rig.joints.chest.getWorldPosition(new THREE.Vector3()), 0.5);
    this.fx.burst(at, 0xffffff, 1.1, this.camera);
    if (this.exhibition) this.fcall(victim, 'BREAK', '');
    else this.callout('BREAK', victim.isPlayer ? 'blue' : 'red small');
  }

  onNamedCombo(att, def, c) {
    if (this.exhibition) {
      this.ex.tally.named[att.isPlayer ? 0 : 1]++;
      this.fcall(att, c.name.toUpperCase(), 'big');
      att.rig.flash(0xffd040, 0.5);
      this.audio.play('perfect');
      return;
    }
    if (!att.isPlayer) return;
    this.callout(c.name.toUpperCase(), 'gold combo-name');
    this.audio.play('perfect');
    this.stats.named = (this.stats.named ?? 0) + 1;
    att.rig.flash(0xffd040, 0.5);
  }

  onKO(loser, winner) {
    this.koT = 0;
    this.slowmo(0.22, 1.3);
    this.hitstop(0.2);
    this.shake(0.8);
    this.audio.play('ko');
    this.fx.ring(loser.pos, 0xffffff, 2.2);
    this.cam.cine = { kind: 'ko', t: 0, who: winner, loser };
    if (this.exhibition) { this.ex.score[winner.isPlayer ? 0 : 1]++; this.fcall(winner, 'K.O.', 'big'); this.impactFrame(); }
    else this.callout('K.O.', winner.isPlayer ? 'gold big' : 'red big');
    this.mode = 'ko';
    this.winner = winner;
  }

  onFocusStrike(f, m) {
    this.slowmo(0.3, 0.28);
    this.fx.ring(f.pos, 0xffd040, 1.1);
    this.audio.play('ready');
    f.rig.flash(0xffd040, 0.9);
    document.body.classList.remove('focus-fx'); void document.body.offsetWidth; document.body.classList.add('focus-fx');
    if (this.exhibition) this.fcall(f, m.name.toUpperCase(), '');
    else if (f.isPlayer) this.subcallout(m.name.toUpperCase());
  }
  onFocusGain(f) {
    if (!f.isPlayer && !this.exhibition) return;
    const el = $(f.isPlayer ? 'p-fo' : 'e-fo');
    el.classList.remove('gain'); void el.offsetWidth; el.classList.add('gain');
    if (f.isPlayer && !this.exhibition) this.audio.play('ready');
  }
  onFocusEmpty(f) { if (f.isPlayer && !this.exhibition) this.subcallout('NO FOCUS'); }
  onTechRoll(f) { if (this.exhibition) this.fcall(f, 'TECH ROLL', ''); else if (f.isPlayer) this.callout('TECH ROLL', 'blue'); }

  callout(text, cls = '') {
    const el = document.createElement('div');
    el.className = 'callout ' + cls;
    el.textContent = text;
    $('callouts').appendChild(el);
    setTimeout(() => el.remove(), 1300);
    return el;
  }
  subcallout(text) {
    const el = $('sub'); el.textContent = text;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  // ------------------------------------------------------------------ loop
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    let rdt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.fpsAvg += ((1 / Math.max(rdt, 1e-4)) - this.fpsAvg) * 0.05;
    if (this.paused) { this.input.endFrame(); this.render(0); return; }

    // time scale (slow motion) eases back toward 1
    if (this.slow.t > 0) { this.slow.t -= rdt; this.timeScale += (this.slow.scale - this.timeScale) * Math.min(1, rdt * 30); }
    else { this.timeScale += (1 - this.timeScale) * Math.min(1, rdt * 8); this.slow.scale = 1; }

    let pin = EMPTY_INPUT;
    if (this.exhibition) this.input.pollPad();
    else if (this.mode === 'fight') pin = this.input.sample();
    else if (this.mode === 'intro') { const s = this.input.sample(); pin = { ...EMPTY_INPUT, fwd: s.fwd, side: s.side }; }
    else this.input.pollPad();

    let dt = 0;
    if (this.hitstopT > 0) this.hitstopT -= rdt;
    else dt = rdt * this.timeScale;
    if (this.mode === 'title') dt = rdt; // attract mode
    if (this.exhibition) {
      dt *= this.ex.speed;
      if (this.ex.autoCam && !this.cam.cine && (this.mode === 'fight')) { this.ex.shotT -= rdt; if (this.ex.shotT <= 0) this.cutShot(); }
      this.ex.drift += rdt * 0.07;
    }

    this.simulate(dt, pin, rdt);
    this.input.endFrame();
    this.render(rdt);
  }

  simulate(dt, pin, rdt) {
    const p = this.player, e = this.enemy;
    if (this.mode === 'intro') {
      this.introT += rdt;
      if (this.introT > 1.8 && this.mode === 'intro') { this.mode = 'fight'; this.callout('FIGHT', 'big gold'); }
    }
    if (this.mode === 'fight' || this.mode === 'ko') this.stats.time += dt;
    if (this.combo.t > 0) { this.combo.t -= dt; if (this.combo.t <= 0) $('combo').classList.remove('show'); }

    let first = true;
    let remaining = dt;
    while (remaining > 1e-6) {
      const h = Math.min(STEP, remaining);
      remaining -= h;
      this.time += h;
      const pi = first ? pin : { ...pin, light: false, heavy: false, dodge: false, blockPressed: false };
      first = false;
      const ei = (this.mode === 'fight') ? this.ai.input(h) : EMPTY_INPUT;
      const xi = this.exhibition && this.mode === 'fight' ? this.ai2.input(h) : null;
      if (this.mode === 'title') { this.attract(h); }
      else {
        p.update(h, xi ?? (this.mode === 'fight' || this.mode === 'intro' ? pi : EMPTY_INPUT));
        e.update(h, ei);
      }
      this.physics(h);
    }

    if (this.mode === 'ko') {
      this.koT += rdt;
      if (this.koT > 1.4 && this.winner.state !== 'victory' && this.winner.state === 'idle') {
        this.winner.setState('victory', ['victory', 'victory2', 'victory3', 'victory4'][Math.floor(Math.random() * 4)], 0.3);
      }
      if (this.exhibition) { if (this.koT > 3.4) { this.ex.round++; this.startRound(); } }
      else if (this.koT > 2.8) this.showEnd();
    }
    // visuals (also during hitstop, to show impact vibration)
    const vdt = dt;
    for (const f of [p, e]) {
      f.updateVisual(vdt, this.time, rdt);
      if (this.hitstopT <= 0) f.vis.shake = f.state === 'charge' ? f.vis.shake : 0;
    }
  }

  attract(h) {
    // title backdrop: fighters idle and slowly circle
    this.player.update(h, { ...EMPTY_INPUT, side: 0.25 });
    this.enemy.update(h, { ...EMPTY_INPUT, side: 0.25 });
  }

  physics(h) {
    const p = this.player, e = this.enemy;
    // separation
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1e-4;
    const lock = p.state === 'finisher' || e.state === 'finisher';
    if (!lock && d < TUNE.minGap) {
      const push = (TUNE.minGap - d) / 2, nx = dx / d, nz = dz / d;
      p.pos.x -= nx * push; p.pos.z -= nz * push; e.pos.x += nx * push; e.pos.z += nz * push;
    }
    // arena wall
    for (const f of [p, e]) {
      const r = Math.hypot(f.pos.x, f.pos.z);
      if (r > ARENA_R) {
        const nx = f.pos.x / r, nz = f.pos.z / r;
        f.pos.x = nx * ARENA_R; f.pos.z = nz * ARENA_R;
        const vn = f.vel.x * nx + f.vel.z * nz;
        if (vn > 0) {
          if (vn > 3.5 && (f.state === 'hitstun' || f.state === 'knockdown')) { // wall splat
            this.fx.dust({ x: f.pos.x, z: f.pos.z }, 10); this.audio.play('thud'); this.shake(0.25);
            if (f.state === 'hitstun') {
              f.stateDur += 0.25 + (f.wallBonus ? 0.25 : 0);
              f.exposed = Math.max(f.exposed, 0.5);
              f.anim.play(CLIPS.wall_hit, 0.03, { name: 'wall_hit' });
              if (this.exhibition) this.fcall(f.opponent, 'WALL SPLAT', '');
              else if (!f.isPlayer) this.callout('WALL SPLAT', 'small');
            }
            f.springs.kick(0, 8);
          }
          f.vel.x -= vn * nx * 1.3; f.vel.z -= vn * nz * 1.3;
        }
      }
    }
  }

  showEnd() {
    if (this.mode === 'end') return;
    this.mode = 'end';
    const won = this.winner.isPlayer;
    $('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
    $('end-title').className = won ? 'win' : 'lose';
    $('end-sub').textContent = won ? `You defeated the ${DIFFICULTY[this.difficulty].name} Crimson Sash.` : 'The Crimson Sash stands. Breathe, and go again.';
    const s = this.stats;
    $('end-stats').innerHTML = [
      ['Time', s.time.toFixed(1) + 's'], ['Damage dealt', Math.round(s.dealt)], ['Damage taken', Math.round(s.taken)],
      ['Best combo', s.maxCombo], ['Parries', s.parries], ['Perfect dodges', s.perfect], ['Guard breaks', s.breaks], ['Takedowns', s.takedowns],
    ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
    $('end').hidden = false;
  }

  // ------------------------------------------------------------------ camera + render
  snapCamera() {
    this.updateCamera(1, true);
  }

  updateCamera(dt, snap = false) {
    const p = this.player, e = this.enemy, c = this.cam;
    if (c.cut) { snap = true; c.cut = false; }
    const shot = this.exhibition ? EX_SHOTS[this.ex.shot] : null;
    const off = shot ? shot.yaw + Math.sin(this.ex.drift) * 0.35 : 0.52;
    const P = new THREE.Vector3(p.pos.x, 0, p.pos.z), E = new THREE.Vector3(e.pos.x, 0, e.pos.z);
    const dirv = P.clone().sub(E); const d = Math.max(0.5, dirv.length()); dirv.divideScalar(d);
    // orbit the fight's midpoint from behind the player, offset so the line between fighters
    // runs diagonally across the screen: player near-left, opponent far-right, never occluded
    let want = Math.atan2(dirv.x, dirv.z) + off;
    const k = (r) => (snap ? 1 : 1 - Math.exp(-r * dt));
    // near the wall, swing the camera toward the arena's centre so it never ends up behind the
    // screens; the closer to the wall the fight is, the further it swings
    const dist = (4.3 + d * 0.62) * (shot?.dist ?? 1);
    {
      const pv = c.pivot, wv = { x: Math.sin(want), z: Math.cos(want) };
      const short = Math.min(1, Math.max(0, (dist - rayRoom(pv, wv, CAM_R)) / dist));
      if (short > 0) {
        // swing toward whichever side-on view has more room (never past side-on, so the
        // opponent can't end up between camera and player)
        const base = want - off, room = (a) => rayRoom(pv, { x: Math.sin(a), z: Math.cos(a) }, CAM_R);
        const sideA = room(base + 1.45) >= room(base - 1.45) ? base + 1.45 : base - 1.45;
        let dc = sideA - want; dc = Math.atan2(Math.sin(dc), Math.cos(dc));
        want += dc * Math.min(1, short * 1.6);
      }
    }
    let dy = want - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * k(2.6 + Math.min(4, Math.abs(dy) * 5)); // catch up faster when far off, so a sidestep never leaves the opponent occluded
    c.pivot.lerp(P.clone().lerp(E, 0.42), k(7));
    c.dist += (dist - c.dist) * k(2.5);
    const yawv = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    // pull in to stay inside the walls, rising and widening a little to keep both fighters framed
    const room = Math.max(2.2, rayRoom(c.pivot, yawv, CAM_R) - 0.1);
    const pull = Math.max(0, c.dist - room);
    const pos = c.pivot.clone().addScaledVector(yawv, c.dist - pull);
    pos.y = Math.max(0.55, 2.05 + d * 0.14 + pull * 0.3 + (shot?.h ?? 0));
    const lookW = c.pivot.clone(); lookW.y = shot?.lookY ?? 0.95;
    let fov = (shot?.fov ?? 50) + Math.min(10, pull * 3);

    if (c.cine) {
      c.cine.t += dt;
      const who = c.cine.who;
      if (c.cine.kind === 'finisher' && c.cine.t > 2.2) c.cine = null;
      else if (c.cine.kind === 'throw' && c.cine.t > 1.4) c.cine = null;
      else if (c.cine.kind === 'throw') {
        const o = who.opponent;
        const mid = new THREE.Vector3((who.pos.x + o.pos.x) / 2, 0, (who.pos.z + o.pos.z) / 2);
        const ax = new THREE.Vector3(o.pos.x - who.pos.x, 0, o.pos.z - who.pos.z).normalize();
        const side = new THREE.Vector3(ax.z, 0, -ax.x).multiplyScalar(c.cine.side);
        const a = Math.min(1, c.cine.t * 0.9);
        pos.copy(mid).addScaledVector(side, 4.2 - a * 0.6).addScaledVector(ax, -1.6 + a * 0.8);
        pos.y = 1.25 + a * 0.25;
        lookW.copy(mid); lookW.y = 0.95;
        fov = 46;
      }
      else if (c.cine.kind === 'finisher') {
        const o = who.opponent;
        const mid = new THREE.Vector3((who.pos.x + o.pos.x) / 2, 0, (who.pos.z + o.pos.z) / 2);
        const ax = new THREE.Vector3(o.pos.x - who.pos.x, 0, o.pos.z - who.pos.z).normalize();
        const side = new THREE.Vector3(ax.z, 0, -ax.x).multiplyScalar(c.cine.side);
        const a = Math.min(1, c.cine.t * 0.5);
        pos.copy(mid).addScaledVector(side, 3.0 - a * 0.6).addScaledVector(ax, -0.6 + a);
        pos.y = 1.25 + a * 0.3;
        lookW.copy(mid); lookW.y = 1.1;
        fov = 44;
      } else if (c.cine.kind === 'ko') {
        const L = c.cine.loser;
        const a = c.yaw + 0.9 + c.cine.t * 0.25;
        pos.set(L.pos.x + Math.sin(a) * 4.2, 1.6 + c.cine.t * 0.2, L.pos.z + Math.cos(a) * 4.2);
        lookW.set((L.pos.x + who.pos.x) / 2, 0.8, (L.pos.z + who.pos.z) / 2);
        fov = 46;
      }
    }

    // impact punch-in: briefly pull the camera toward what it is looking at
    if (this.camPunch > 0.001) pos.lerp(lookW, this.camPunch * 0.12);
    this.camPunch *= Math.exp(-dt * 7);
    // smooth the actual camera (cinematics blend in/out softly)
    const ck = c.cine ? k(4) : k(10);
    if (snap) { this.camera.position.copy(pos); c.look.copy(lookW); }
    else {
      // swing around the look target in an arc (angle, radius, height) so moves into and out of
      // cinematic angles orbit the fighters instead of cutting through them
      c.look.lerp(lookW, ck);
      const cur = this.camera.position;
      const ca = Math.atan2(cur.x - c.look.x, cur.z - c.look.z), cr = Math.hypot(cur.x - c.look.x, cur.z - c.look.z);
      const wa = Math.atan2(pos.x - c.look.x, pos.z - c.look.z), wr = Math.hypot(pos.x - c.look.x, pos.z - c.look.z);
      let da = wa - ca; da = Math.atan2(Math.sin(da), Math.cos(da));
      const na = ca + da * ck, nr = Math.max(1.6, cr + (wr - cr) * ck);
      cur.set(c.look.x + Math.sin(na) * nr, cur.y + (pos.y - cur.y) * ck, c.look.z + Math.cos(na) * nr);
    }
    // hard limit for every camera mode (cinematics included): never behind the walls
    { const cp = this.camera.position, r = Math.hypot(cp.x, cp.z); if (r > CAM_R) { cp.x *= CAM_R / r; cp.z *= CAM_R / r; } }
    this.camera.lookAt(c.look);
    this.camera.rotation.z += this.camRoll;
    this.camRoll *= Math.exp(-dt * 4);
    // shake
    const tr = this.trauma * this.trauma;
    if (tr > 0) {
      const tt = performance.now() / 1000;
      this.camera.position.x += Math.sin(tt * 71) * 0.12 * tr;
      this.camera.position.y += Math.sin(tt * 83 + 1) * 0.1 * tr;
      this.camera.rotation.z += Math.sin(tt * 61 + 2) * 0.03 * tr;
    }
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.fovKick *= Math.exp(-dt * 6);
    this.camera.fov += ((fov - this.fovKick) - this.camera.fov) * k(8);
    this.camera.updateProjectionMatrix();
  }

  render(rdt) {
    this.updateCamera(rdt);
    this.fx.update(this.hitstopT > 0 ? rdt * 0.15 : rdt * this.timeScale, rdt * (0.5 + 0.5 * this.timeScale));
    this.style.update(this.hitstopT > 0 ? 0 : rdt * this.timeScale * (this.exhibition ? this.ex.speed : 1), rdt);
    this.updateHUD(rdt);
    this.renderer.render(this.scene, this.camera);
  }

  updateHUD(rdt) {
    const p = this.player, e = this.enemy;
    const ph = p.hp / p.maxHp, eh = e.hp / e.maxHp;
    // delayed damage trail
    this.hpTrail.p = Math.max(ph, this.hpTrail.p - rdt * (this.hpTrail.p - ph > 0 ? 0.35 : 0));
    this.hpTrail.e = Math.max(eh, this.hpTrail.e - rdt * (this.hpTrail.e - eh > 0 ? 0.35 : 0));
    $('p-hp').style.transform = `scaleX(${ph})`;
    $('p-hp-trail').style.transform = `scaleX(${this.hpTrail.p})`;
    $('e-hp').style.transform = `scaleX(${eh})`;
    $('e-hp-trail').style.transform = `scaleX(${this.hpTrail.e})`;
    const setStruct = (id, f) => {
      const el = $(id);
      const v = f.struct / TUNE.structMax;
      for (const fl of el.querySelectorAll('.fill')) fl.style.transform = `scaleX(${v})`;
      el.classList.toggle('broken', f.state === 'dazed');
      el.classList.toggle('danger', v > 0.7 && f.state !== 'dazed');
    };
    setStruct('p-st', p); setStruct('e-st', e);
    const setFocus = (id, f) => {
      const pips = $(id).children;
      for (let i = 0; i < pips.length; i++) pips[i].style.setProperty('--v', Math.max(0, Math.min(1, f.focus - i)).toFixed(3));
    };
    setFocus('p-fo', p); if (this.exhibition) setFocus('e-fo', e);
    if (this.exhibition) {
      const html = `<span class="jade">${this.ex.score[0]}</span><b>ROUND ${this.ex.round}</b><span class="crimson">${this.ex.score[1]}</span>`
        + `<small>${this.ex.speed}× speed</small>`;
      if (html !== this.exHudHtml) { this.exHudHtml = html; $('ex-hud').innerHTML = html; }
    }
    $('p-hp-num').textContent = Math.ceil(p.hp);

    if (this.debug) {
      const f = (x) => `${x.state}${x.move && x.state === 'attack' ? ':' + x.move.id : ''} t=${x.t.toFixed(2)} hp=${x.hp.toFixed(0)} st=${x.struct.toFixed(0)}`;
      $('debug').textContent = `fps ${this.fpsAvg.toFixed(0)}  scale ${this.timeScale.toFixed(2)}  hitstop ${Math.max(0, this.hitstopT).toFixed(3)}\n` +
        `P ${f(p)}  node ${p.node} seq ${p.seq.join('>')}\nE ${f(e)}\ndist ${p.dirTo(e).d.toFixed(2)}  device ${this.input.lastDevice}`;
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

window.GAME = new Game();
