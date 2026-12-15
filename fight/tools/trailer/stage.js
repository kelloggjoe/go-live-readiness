// In-page trailer stage. Injected into the real game page by capture.js.
// Each shot resets the game, scripts both fighters through the normal Fighter state machine
// (inputs only, no state hacks except initial setup), and optionally overrides the camera.
// The node side calls TR.tick() once per output frame; TR decides the sim speed (speed ramps)
// and the overlay (letterbox, captions, cards, flashes).
window.initTrailer = async () => {
  const g = window.GAME;
  const M = await import('/js/moves.js');
  const THREE = await import('/vendor/three.module.min.js');
  const $ = (id) => document.getElementById(id);
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // ---------------------------------------------------------------- overlay
  const css = document.createElement('style');
  css.textContent = `
  #tr { position: fixed; inset: 0; pointer-events: none; z-index: 50; font-family: var(--font); }
  #tr .bar { position: absolute; left: 0; right: 0; height: 11.5vh; background: #000; transition: none; }
  #tr .bar.t { top: 0; } #tr .bar.b { bottom: 0; }
  #tr-cap { position: absolute; left: 0; right: 0; text-align: center; color: #f6eedd; }
  #tr-cap .big { white-space: nowrap; font-weight: 800; font-size: 5.94vw; letter-spacing: 0.42em; padding-left: 0.42em; text-shadow: 0 0 40px rgba(0,0,0,.85), 0 3px 3px #000; }
  #tr-cap .sub { white-space: nowrap; margin-top: 0.8vw; font-weight: 600; font-size: 1.33vw; letter-spacing: 0.34em; padding-left: 0.34em; text-transform: uppercase; color: var(--gold); text-shadow: 0 2px 6px #000; }
  #tr-cap .line { display: block; width: 0; height: 2px; margin: 1.25vw auto 0; background: linear-gradient(90deg, transparent, var(--gold), transparent); }
  #tr-card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #f6eedd; }
  #tr-card .logo { white-space: nowrap; font-weight: 800; font-size: 10.3vw; letter-spacing: 0.3em; padding-left: 0.3em; text-shadow: 0 0 60px rgba(255,190,80,.35), 0 4px 4px #000; }
  #tr-card .logo b { color: var(--gold); font-weight: 800; }
  #tr-card .tag { white-space: nowrap; margin-top: 0.6vw; font-size: 1.56vw; font-weight: 600; letter-spacing: 0.5em; padding-left: 0.5em; color: var(--gold); text-transform: uppercase; }
  #tr-card .foot { white-space: nowrap; margin-top: 2.6vw; font-size: 1.17vw; letter-spacing: 0.38em; padding-left: 0.38em; color: #cfc4b0; text-transform: uppercase; }
  #tr-flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
  #tr-black { position: absolute; inset: 0; background: #000; opacity: 0; }
  #tr-vig { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%); }
  .tr-nocall #callouts, .tr-nocall #sub { display: none !important; }
  `;
  document.head.appendChild(css);
  const root = document.createElement('div');
  root.id = 'tr';
  root.innerHTML = `<div id="tr-vig"></div><div class="bar t"></div><div class="bar b"></div>
    <div id="tr-cap"><div class="big"></div><div class="sub"></div><span class="line"></span></div>
    <div id="tr-card"><div class="logo">OPEN <b>PALM</b></div><div class="tag"></div><div class="foot"></div></div>
    <div id="tr-black"></div><div id="tr-flash"></div>`;
  document.body.appendChild(root);
  const cap = $('tr-cap'), card = $('tr-card'), bars = root.querySelectorAll('.bar');
  $('hints').classList.add('hidden');

  // ---------------------------------------------------------------- determinism
  const seeded = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------------------------------------------------------------- control
  const P = { fwd: 0, side: 0, block: false, heavyHeld: false }; let Pon = {};
  const E = { fwd: 0, side: 0, block: false }; let Eon = {};
  let autoAI = false;
  const aiInput = g.ai.input.bind(g.ai);
  g.input.sample = function () {
    this.pollPad();
    const o = { fwd: P.fwd, side: P.side, block: P.block, heavyHeld: P.heavyHeld, light: !!Pon.light, heavy: !!Pon.heavy, dodge: !!Pon.dodge, blockPressed: !!Pon.blockPressed };
    Pon = {};
    return o;
  };
  g.ai.input = function (dt) {
    if (autoAI) return aiInput(dt);
    const o = { fwd: E.fwd, side: E.side, block: E.block, light: !!Eon.light, heavy: false, heavyHeld: false, blockPressed: !!Eon.blockPressed, dodge: !!Eon.dodge, moveId: Eon.moveId || null };
    Eon = {};
    return o;
  };
  g.showEnd = () => {};

  // ---------------------------------------------------------------- camera override
  let camFn = null;
  const origCam = g.updateCamera.bind(g);
  const cs = { pos: V(), look: V(), fov: 40, init: false };
  g.updateCamera = function (dt, snap) {
    origCam(dt, snap);
    if (!camFn) return;
    const want = camFn(S.t, S);
    if (!want) return;
    const k = cs.init && !want.cut ? 1 - Math.exp(-(want.ease ?? 9) * dt) : 1;
    cs.init = true;
    cs.pos.lerp(want.pos, k); cs.look.lerp(want.look, k); cs.fov += ((want.fov ?? 40) - cs.fov) * k;
    const cam = this.camera;
    cam.position.copy(cs.pos);
    const tr = this.trauma * this.trauma, tt = S.t;
    cam.position.x += Math.sin(tt * 71) * 0.1 * tr; cam.position.y += Math.sin(tt * 83 + 1) * 0.08 * tr;
    cam.lookAt(cs.look);
    cam.rotation.z += (want.roll ?? 0) + Math.sin(tt * 61 + 2) * 0.025 * tr + this.camRoll;
    cam.fov = cs.fov - this.fovKick;
    cam.updateProjectionMatrix();
  };

  // ---------------------------------------------------------------- helpers for scripts
  const pl = () => g.player, en = () => g.enemy;
  const D = () => pl().dirTo(en()).d;
  const free = (f) => f.state === 'idle' || f.state === 'block';
  function* frames(n) { for (let i = 0; i < n; i++) yield; }
  function* wait(s) { const t0 = g.time; while (g.time - t0 < s) yield; }
  function* until(c, max = 900) { for (let i = 0; i < max && !c(); i++) yield; }
  function* approach(d, who = 'p', max = 300) {
    for (let i = 0; i < max && D() > d; i++) { if (who === 'p') P.fwd = 1; else E.fwd = 1; yield; }
    P.fwd = 0; E.fwd = 0;
  }
  function* press(k, fwd, side) {
    if (fwd !== undefined) P.fwd = fwd;
    if (side !== undefined) P.side = side;
    Pon[k] = true; yield;
    if (fwd !== undefined) P.fwd = 0;
    if (side !== undefined) P.side = 0;
  }
  // a string: entries are 'light' | 'heavy' | number (extra pause in sim seconds)
  function* str(keys, gap = 0.17) {
    for (const k of keys) {
      if (typeof k === 'number') { yield* wait(k); continue; }
      Pon[k] = true; yield* wait(gap);
    }
  }
  function* hitIn(f, s) { yield* until(() => f.state === 'attack' && f.move.hits[0].t0 - f.t <= s, 600); }
  function* parry() { yield* hitIn(en(), 0.07); P.block = true; Pon.blockPressed = true; yield* frames(5); P.block = false; }
  function* dodge(side, fwd = 0) { yield* hitIn(en(), 0.09); Pon.dodge = true; P.side = side; P.fwd = fwd; yield* frames(3); P.side = 0; P.fwd = 0; }
  function* eStr(ids) {
    for (const id of ids) {
      yield* until(() => free(en()) || (en().state === 'attack' && en().t >= en().move.chainAt), 240);
      Eon.moveId = id; yield* frames(2);
    }
  }
  const H = { P, E, pl, en, D, free, frames, wait, until, approach, press, str, hitIn, parry, dodge, eStr, M, g,
    auto: (v) => { autoAI = v; }, pressE: (k) => { Eon[k] = true; } };

  // camera helpers (world space)
  const C = {
    mid: (y = 1) => { const a = pl().pos, b = en().pos; return V((a.x + b.x) / 2, y, (a.z + b.z) / 2); },
    axis: () => { const a = pl().pos, b = en().pos; return V(b.x - a.x, 0, b.z - a.z).normalize(); },
    side: () => { const ax = C.axis(); return V(ax.z, 0, -ax.x); },
    joint: (f, j, y = 0) => { const v = f.rig.joints[j].getWorldPosition(V()); v.y += y; return v; },
    // orbit around a point: angle relative to the fight axis (0 = side view), radius, height
    orbit: (c, ang, r, h) => { const ax = C.axis(), sd = C.side(); const p = c.clone().addScaledVector(sd, Math.cos(ang) * r).addScaledVector(ax, Math.sin(ang) * r); p.y = h; return p; },
  };
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const lerp = (a, b, x) => a + (b - a) * x;

  // ---------------------------------------------------------------- shot runtime
  const S = { t: 0, f: 0, shot: null, speed: 1, ramp: null, audio: [] };
  window.TRS = S;
  // speed ramp: drop to `to` over `inS` output seconds, hold `hold`, recover over `outS`
  S.rampTo = (to, hold = 0.5, inS = 0.06, outS = 0.35) => { S.ramp = { from: S.speed, to, t: 0, inS, hold, outS }; };
  const play = g.audio.play.bind(g.audio);
  g.audio.play = (name, k = 1) => { S.audio.push({ t: S.f / 60, name, k }); play(name, k); };
  const origHit = g.onHit.bind(g);
  g.onHit = function (att, def, m, info) {
    origHit(att, def, m, info);
    const r = S.shot?.onHit?.(att, def, m, info, S);
    if (r) S.rampTo(...r);
  };
  const origPar = g.onParry.bind(g);
  g.onParry = function (d, a, m) { origPar(d, a, m); const r = S.shot?.onParry?.(S); if (r) S.rampTo(...r); };
  const origPD = g.onPerfectDodge.bind(g);
  g.onPerfectDodge = function (d, a) { origPD(d, a); const r = S.shot?.onPerfect?.(S); if (r) S.rampTo(...r); };

  window.TR = {
    shots: {},
    def(name, s) { this.shots[name] = s; },
    start(name) {
      const s = this.shots[name];
      Math.random = seeded(s.seed ?? 7);
      S.shot = s; S.t = 0; S.f = 0; S.speed = s.speed ?? 1; S.ramp = null; S.audio = [];
      cs.init = false;
      P.fwd = P.side = 0; P.block = P.heavyHeld = false; Pon = {};
      E.fwd = E.side = 0; E.block = false; Eon = {};
      autoAI = false;
      g.cam.cine = null;
      document.body.classList.toggle('tr-nocall', !s.callouts);
      $('callouts').innerHTML = '';
      if (s.title) { g.mode = 'title'; $('title').hidden = false; $('hud').classList.add('hidden'); }
      else {
        g.startFight(s.diff ?? 'dummy');
        if (!s.intro) g.skipIntro();
        const e = en();
        const d = s.dist ?? 4.4;
        e.maxHp = s.eHp ?? 150;
        pl().reset(0, -d / 2, 0); en().reset(0, d / 2, Math.PI);
        e.hp = s.eHpNow ?? e.maxHp; e.comboEscape = s.escape ?? 99;
        $('enemy-diff').textContent = 'Master';
        if (s.pHp) pl().hp = s.pHp;
        if (s.intro) { pl().emote('intro', true); en().emote('intro', true); }
        if (s.eStruct) e.struct = s.eStruct;
        g.hpTrail = { p: pl().hp / pl().maxHp, e: e.hp / e.maxHp };
        $('hud').classList.toggle('hidden', !s.hud);
        g.snapCamera();
      }
      $('callouts').innerHTML = ''; $('sub').classList.remove('show');
      camFn = s.cam ?? null;
      this.gen = s.script ? s.script(H, S) : null;
      this.overlay();
    },
    // called by the node side once per output frame; returns the sim speed used
    tick(step) {
      const sp = S.speed;
      if (this.gen) { const r = this.gen.next(); if (r.done) this.gen = null; }
      step(sp);
      S.f++; S.t = S.f / 60;
      // speed ramp in output time
      const R = S.ramp;
      if (R) {
        R.t += 1 / 60;
        if (R.t < R.inS) S.speed = lerp(R.from, R.to, ease(R.t / R.inS));
        else if (R.t < R.inS + R.hold) S.speed = R.to;
        else if (R.t < R.inS + R.hold + R.outS) S.speed = lerp(R.to, S.shot.speed ?? 1, ease((R.t - R.inS - R.hold) / R.outS));
        else { S.speed = S.shot.speed ?? 1; S.ramp = null; }
      }
      if (S.shot.speedAt) S.speed = S.shot.speedAt(S.t, S.speed);
      this.overlay();
      return sp;
    },
    overlay() {
      const s = S.shot, t = S.t, len = s.len / 60;
      const barH = s.bars === false ? 0 : 11.5;
      bars.forEach((b) => { b.style.height = barH + 'vh'; });
      // captions
      let shown = false;
      for (const c of s.caps ?? []) {
        if (t < c.at || t > c.at + c.d) continue;
        shown = true;
        const x = (t - c.at) / c.d;
        const a = Math.min(1, (t - c.at) / 0.25, (c.at + c.d - t) / 0.3);
        cap.style.opacity = a;
        cap.style.top = c.y ?? '64%';
        cap.querySelector('.big').textContent = c.big ?? '';
        cap.querySelector('.big').style.letterSpacing = (0.36 + x * 0.12) + 'em';
        cap.querySelector('.big').style.fontSize = ((c.size ?? 76) / 12.8) + 'vw';
        cap.querySelector('.sub').textContent = c.sub ?? '';
        cap.querySelector('.line').style.width = (ease(x * 2.2) * 25) + 'vw';
        cap.style.transform = `scale(${1 + x * 0.04})`;
      }
      if (!shown) cap.style.opacity = 0;
      // card
      const cd = s.card;
      if (cd && t >= cd.at) {
        const x = t - cd.at;
        card.style.opacity = Math.min(1, x / (cd.fade ?? 0.12), cd.out ? Math.max(0, (cd.out - t) / 0.3) : 1);
        card.style.transform = `scale(${1.06 - Math.min(1, x / (len - cd.at)) * 0.06})`;
        card.querySelector('.tag').textContent = cd.tag ?? '';
        card.querySelector('.foot').textContent = cd.foot ?? '';
        card.querySelector('.logo').style.letterSpacing = (0.26 + ease(x / 1.5) * 0.06) + 'em';
      } else card.style.opacity = 0;
      // blur / dim the footage
      const blur = s.blur ? s.blur(t) : 0;
      g.renderer.domElement.style.filter = blur > 0 ? `blur(${blur}px) brightness(${1 - blur * 0.06})` : '';
      // flashes and fades
      let fl = 0;
      for (const f of s.flash ?? []) { const [ft, fa] = Array.isArray(f) ? f : [f, 1]; const d = t - ft; if (d >= 0 && d < 0.2) fl = Math.max(fl, (1 - d / 0.2) * fa); }
      if (s.flashIn && t < 0.2) fl = Math.max(fl, 1 - t / 0.2);
      $('tr-flash').style.opacity = fl * 0.9;
      let bk = 0;
      if (s.fadeIn) bk = Math.max(bk, 1 - t / s.fadeIn);
      if (s.fadeOut) bk = Math.max(bk, (t - (len - s.fadeOut)) / s.fadeOut);
      $('tr-black').style.opacity = Math.max(0, Math.min(1, bk));
    },
  };
  return { H, C, ease, lerp, V };
};
