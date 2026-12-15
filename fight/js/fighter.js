// Fighter: state machine, movement, combat resolution, procedural animation layers.
import * as THREE from '../vendor/three.module.min.js';
import { Rig, JI, POSE_LEN } from './rig.js';
import { Animator, Springs } from './anim.js';
import { MOVES, CLIPS, TREE, DODGE_COUNTER, FIDGETS, COMBOS } from './moves.js';

export const TUNE = {
  buffer: 0.2,            // input buffer window
  parryWindow: 0.17,      // block press -> hit within this = parry
  parryMashLock: 0.32,    // presses closer than this do not open a new parry window
  structMax: 100,
  structDelay: 1.3,
  walk: 3.3, back: 2.7, blockWalk: 1.5, accel: 30,
  dodgeDur: 0.34, dodgeIFrom: 0.02, dodgeITo: 0.24, dodgeSpeed: 9.5,
  minGap: 0.78,
  chainGrace: 0.5,        // after a string move ends, the next press still continues the combo tree within this time
  pauseBeat: 0.1,
  throwBreak: 0.3,        // window to break a throw by pressing light
  focusMax: 3,            // focus bars; a focus strike spends one
  duckDur: 0.42, duckI: [0.02, 0.32],   // avoids: invulnerable to one hit height only
  hopDur: 0.44, hopI: [0.04, 0.34],
};

const S = { // springs
  chestX: 0, chestY: 1, headX: 2, headZ: 3, rootZ: 4, spineZ: 5,
};

const _v = new THREE.Vector3();
let attackSerial = 0;

export class Fighter {
  constructor(game, o) {
    this.game = game;
    this.name = o.name;
    this.isPlayer = !!o.isPlayer;
    this.maxHp = o.hp;
    this.stats = o.stats ?? {};
    this.rig = new Rig(o.colors);
    game.scene.add(this.rig.root);
    this.anim = new Animator();
    this.springs = new Springs(6, 260, 0.38);
    this.radius = 0.38;
    this.pose = new Float32Array(POSE_LEN);
    this.reset(0, 0, 0);
  }

  reset(x, z, facing) {
    this.pos = { x, z };
    this.vel = { x: 0, z: 0 };
    this.facing = facing;
    this.hp = this.maxHp;
    this.struct = 0;
    this.structDelay = 0;
    this.state = 'idle';
    this.t = 0;
    this.move = null;
    this.hitFlags = [];
    this.moveConnected = false;
    this.attackId = 0;
    this.chainTimer = 0;
    this.buffer = null;
    this.blockHeld = false;
    this.lastBlockPress = -9;
    this.parryOpen = -9;      // time the current parry window opened
    this.stateDur = 0;
    this.dodgeDir = { f: 0, s: 0 };
    this.dodgeDist0 = 99;
    this.perfectDodged = false;
    this.exposed = 0;         // time remaining where hits on us count as counters
    this.chargeT = 0;
    this.comboHits = 0;       // consecutive hits we've taken
    this.locoPhase = 0;
    this.locoAmt = 0;
    this.localVel = { f: 0, s: 0 };
    this.vis = { shake: 0 };
    this.lungeLeft = 0;
    this.lungeRate = 0;
    this.glowTarget = 0;
    this.rig.glowAmt = 0;
    this.finTarget = null;
    this.node = 'root';
    this.seq = [];
    this.grabbedBy = null;
    this.nodeEndT = -9;
    this.lastParryT = -9;
    this.lastDodgeEnd = -9;
    this.dodgeClip = 'dodge_back';
    this.idleT = 0;
    this.idleNext = 2 + Math.random() * 2;
    this.fidgeting = false;
    this.downFront = false;
    this.parryFlip = false;
    this.accel = { f: 0, s: 0 };
    this.prevLV = { f: 0, s: 0 };
    this.focus = 0;
    this.otgUsed = false;
    this.wallHitT = -9;
    this.anim.play(CLIPS.guard, 0, { name: 'guard' });
    this.anim.out.set(this.anim.cur);
    this.rig.root.position.set(x, 0, z);
    this.rig.root.rotation.y = facing;
  }

  get alive() { return this.hp > 0; }
  get opp() { return this.opponent; }

  dirTo(o) {
    const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    return { x: dx / d, z: dz / d, d };
  }

  setState(s, clipName, fade = 0.08, dur = 0) {
    this.fidgeting = false;
    if (clipName === 'guard' && this.hp < this.maxHp * 0.3 && this.hp > 0) clipName = 'guard_hurt';
    if (s !== 'finished') this.grabbedBy = null;
    if (s === 'knockdown') this.otgUsed = false;
    this.state = s;
    this.t = 0;
    this.stateDur = dur;
    if (clipName) this.anim.play(CLIPS[clipName], fade, { name: clipName });
  }

  // ---------------------------------------------------------------- update
  update(dt, inp) {
    const g = this.game;
    this.t += dt;
    this.exposed = Math.max(0, this.exposed - dt);
    if (this.chainTimer > 0) { this.chainTimer -= dt; if (this.chainTimer <= 0 && this.state !== 'attack') this.node = 'root'; }

    // ---- inputs -> buffer
    if (inp.moveId) this.buffer = { a: 'move', id: inp.moveId, time: g.time, f: inp.fwd };
    if (inp.light) {
      const paused = (this.state === 'idle' || this.state === 'block') && this.chainTimer > 0 && g.time - this.nodeEndT >= TUNE.pauseBeat;
      this.buffer = { a: 'light', time: g.time, f: inp.fwd, s: inp.side, paused };
    }
    if (inp.heavy) this.buffer = { a: 'heavy', time: g.time, f: inp.fwd, s: inp.side };
    if (inp.dodge) this.buffer = { a: 'dodge', time: g.time, f: inp.fwd, s: inp.side };
    if (inp.avoid) this.buffer = { a: 'dodge', time: g.time, f: 0, s: 0, avoid: inp.avoid };
    if (inp.focus) this.buffer = { a: 'focus', time: g.time, f: inp.fwd, s: inp.side };
    if (this.buffer && g.time - this.buffer.time > TUNE.buffer) this.buffer = null;
    if (inp.blockPressed) {
      if (g.time - this.lastBlockPress > TUNE.parryMashLock) this.parryOpen = g.time;
      this.lastBlockPress = g.time;
    }
    this.blockHeld = !!inp.block;
    this.heavyHeld = !!inp.heavyHeld;

    // ---- structure regen
    if (this.structDelay > 0) this.structDelay -= dt;
    else if (this.state !== 'dazed' && this.struct > 0) {
      const hpR = this.hp / this.maxHp;
      const rate = (6 + 16 * hpR) * (this.state === 'block' ? 0.5 : 1);
      this.struct = Math.max(0, this.struct - rate * dt);
    }

    const opp = this.opponent;
    const to = this.dirTo(opp);
    let turnRate = 0;
    let wantMove = false;

    switch (this.state) {
      case 'idle':
      case 'block':
        this.tryAct(inp, to);
        if (this.state === 'idle' || this.state === 'block') {
          if (this.state === 'idle' && this.blockHeld) this.setState('block', 'block', 0.05);
          else if (this.state === 'block' && !this.blockHeld) this.setState('idle', 'guard', 0.1);
          wantMove = true;
          turnRate = 18;
          this.updateFidget(dt, inp);
        }
        break;
      case 'emote':
        turnRate = 6;
        if (!this.emoteLocked) this.tryAct(inp, to);
        if (this.state === 'emote' && this.t >= this.stateDur) this.setState('idle', 'guard', 0.15);
        break;
      case 'attack': this.updateAttack(dt, inp, to); turnRate = this.t < this.move.startup ? this.move.track : 0; break;
      case 'charge': this.updateCharge(dt, inp); turnRate = 10; break;
      case 'dodge': this.updateDodge(dt, inp, to); turnRate = 6; break;
      case 'parry':
        turnRate = 18;
        if (this.t > 0.05) this.tryAct(inp, to);
        if (this.state === 'parry' && this.t > 0.22) this.setState(this.blockHeld ? 'block' : 'idle', this.blockHeld ? 'block' : 'guard', 0.12);
        break;
      case 'blockstun':
        turnRate = 8;
        if (this.t >= this.stateDur) {
          this.state = this.blockHeld ? 'block' : 'idle';
          this.t = 0;
          if (!this.blockHeld) this.anim.play(CLIPS.guard, 0.12, { name: 'guard' });
          this.tryAct(inp, to);
        }
        break;
      case 'hitstun':
        turnRate = 2;
        if (this.t >= this.stateDur) { this.comboHits = 0; this.setState('idle', 'guard', 0.14); this.tryAct(inp, to); }
        break;
      case 'stagger':
        turnRate = 2;
        if (this.t >= this.stateDur) { this.setState('idle', 'guard', 0.15); }
        break;
      case 'dazed':
        turnRate = 1;
        if (this.t >= this.stateDur) { this.struct = TUNE.structMax * 0.45; this.structDelay = 0.5; this.setState('idle', 'guard', 0.25); }
        break;
      case 'knockdown':
        if (this.alive && this.t >= 0.42 && (this.isPlayer || this.canTech) && this.buffer?.a === 'dodge') {
          this.buffer = null; this.setState('getup', 'techroll', 0.06, 0.4);
          this.vel.x = -to.x * 6; this.vel.z = -to.z * 6;
          g.onTechRoll ? g.onTechRoll(this) : g.callout('TECH ROLL', 'blue');
        } else if (this.t >= this.stateDur) {
          // get up: front-down fighters push up; back-down ones sometimes kip up
          if (this.downFront) this.setState('getup', 'getup_front', 0.06, 0.58);
          else if (Math.random() < 0.4) this.setState('getup', 'kipup', 0.05, 0.5);
          else this.setState('getup', 'getup', 0.06, 0.55);
        }
        break;
      case 'getup':
        turnRate = 6;
        if (this.t >= this.stateDur) { this.comboHits = 0; this.setState('idle', 'guard', 0.12); this.tryAct(inp, to); }
        break;
      case 'finisher': this.updateFinisher(dt, to); break;
      case 'finished':
        // locked in place in front of attacker by the attacker's update; a throw can be broken early
        if (this.grabbedBy && this.t < TUNE.throwBreak && inp.light) this.breakThrow();
        break;
      case 'ko': case 'victory': break;
    }

    // ---- facing
    if (turnRate > 0 && to.d > 0.05) {
      const target = Math.atan2(to.x, to.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const step = turnRate * dt;
      this.facing += Math.abs(d) < step ? d : Math.sign(d) * step;
    }

    // ---- locomotion
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    if (wantMove) {
      const f = inp.fwd ?? 0, s = inp.side ?? 0;
      const block = this.state === 'block';
      const sp = block ? TUNE.blockWalk : (f < -0.1 ? TUNE.back : TUNE.walk);
      // move relative to opponent (lock-on): forward = toward opponent, side = circle
      const rx = -to.z, rz = to.x; // right of the line toward the opponent
      let tx = (to.x * f + rx * s), tz = (to.z * f + rz * s);
      const m = Math.hypot(tx, tz);
      if (m > 1) { tx /= m; tz /= m; }
      tx *= sp; tz *= sp;
      // don't walk into the opponent
      if (to.d < TUNE.minGap + 0.15 && f > 0) { tx -= to.x * sp * f; tz -= to.z * sp * f; }
      const a = TUNE.accel * dt;
      this.vel.x += clampAbs(tx - this.vel.x, a);
      this.vel.z += clampAbs(tz - this.vel.z, a);
      this.circling = Math.abs(s) > 0.3 && Math.abs(f) < 0.3;
    } else {
      this.circling = false;
      const fric = this.state === 'dodge' ? 2 : (this.state === 'hitstun' || this.state === 'knockdown' || this.state === 'ko' || this.state === 'stagger') ? 4.5 : 9;
      const fr = Math.exp(-fric * dt);
      this.vel.x *= fr; this.vel.z *= fr;
    }

    // lunge (root motion of attacks) — sticky but never pushes through the opponent
    if (this.lungeLeft > 0) {
      let step = Math.min(this.lungeLeft, this.lungeRate * dt);
      const gap = to.d - (TUNE.minGap + 0.12);
      if (step > gap) step = Math.max(0, gap);
      this.pos.x += fx * step; this.pos.z += fz * step;
      this.lungeLeft -= Math.max(step, this.lungeRate * dt * 0.5);
    }

    const d0 = to.d;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    if (this.circling) { // keep the radius while strafing
      const n = this.dirTo(opp);
      this.pos.x = opp.pos.x - n.x * d0;
      this.pos.z = opp.pos.z - n.z * d0;
    }

    // local velocity for animation
    const lf = this.vel.x * fx + this.vel.z * fz;
    const ls = this.vel.x * fz - this.vel.z * fx; // +left
    this.localVel.f = lf; this.localVel.s = ls;
  }

  // ---------------------------------------------------------------- actions
  canCancel(kind) {
    const st = this.state, t = this.t;
    if (st === 'idle' || st === 'block') return true;
    if (st === 'parry') return t > 0.05;
    if (st === 'finisher') return false;
    if (st === 'attack') {
      const m = this.move;
      if (kind === 'attack') return t >= m.chainAt && (m.light || this.moveConnected || t >= m.cancelRecoveryAt);
      if (kind === 'dodge') return t < m.startup * 0.5 || t >= m.startup + m.active + 0.02;
      if (kind === 'block') return (!m.grab && t < m.startup * 0.45) || t >= m.cancelRecoveryAt;
    }
    if (st === 'dodge') {
      if (kind === 'attack') return t >= 0.16;
      if (kind === 'dodge') return t >= 0.27;
      if (kind === 'block') return t >= 0.2;
    }
    return false;
  }

  tryAct(inp, to) {
    const b = this.buffer;
    if (b) {
      if (b.a === 'dodge' && this.canCancel('dodge')) { this.buffer = null; this.startDodge(b, to); return true; }
      if (b.a === 'focus' && this.canCancel('attack')) {
        this.buffer = null;
        if (this.focus >= 1) { this.startAttack(b.f < -0.5 || b.low ? 'f_legs' : 'f_throat', to); return true; }
        this.game.onFocusEmpty?.(this);
      }
      if ((b.a === 'light' || b.a === 'heavy' || b.a === 'move') && this.canCancel('attack')) {
        const id = b.a === 'move' ? b.id : this.resolveMove(b, to);
        if (id) { this.buffer = null; this.startAttack(id, to); return true; }
      }
    }
    if (this.blockHeld && this.state !== 'block' && this.canCancel('block')) {
      this.setState('block', 'block', 0.04);
      return true;
    }
    return false;
  }

  resolveMove(b, to) {
    const g = this.game, opp = this.opponent;
    if (b.a === 'heavy' && opp.state === 'dazed' && to.d < 2.6) return 'finisher';
    // ground attack on a downed opponent
    if (opp.state === 'knockdown' && !opp.otgUsed && opp.t > 0.15 && opp.t < opp.stateDur - 0.15 && to.d < 2.4) return TREE.root.ground;
    const afterParry = this.state === 'parry' || g.time - this.lastParryT < 0.45;
    if (b.a === 'heavy' && afterParry && to.d < 1.9) return 'grab';
    if (b.a === 'light') {
      // counters: right after a parry, or out of a dodge
      if (afterParry) return 'riposte';
      if (this.blockHeld && (this.state === 'block' || this.state === 'idle')) return TREE.root.blockLight;
      if (this.state === 'dodge' || g.time - this.lastDodgeEnd < 0.22) return DODGE_COUNTER[this.dodgeClip] ?? 'upper';
    }
    let nodeId = null;
    if (this.state === 'attack' && TREE[this.move.id]) nodeId = this.move.id;
    else if (this.chainTimer > 0 && TREE[this.node]) nodeId = this.node;
    const node = nodeId ? TREE[nodeId] : null;
    if (node) {
      if (b.a === 'light') { if (b.paused && node.pause) return node.pause; if (node.light) return node.light; }
      else if (node.heavy) return node.heavy;
    }
    const R = TREE.root;
    if (b.a === 'light') return b.f > 0.5 && to.d > 2.3 ? R.fwdLight : b.f < -0.5 ? R.backLight : R.light;
    if (b.f < -0.5) return R.backHeavy;
    if (Math.abs(b.s ?? 0) > 0.6 && Math.abs(b.f ?? 0) < 0.4) return R.sideHeavy;
    if (b.f > 0.5) return to.d > 2.3 ? R.fwdHeavy : R.fwdHeavyNear;
    return R.heavy;
  }

  updateFidget(dt, inp) {
    const still = Math.abs(inp.fwd ?? 0) < 0.1 && Math.abs(inp.side ?? 0) < 0.1 && this.state === 'idle' && !this.buffer && this.locoAmt < 0.15;
    if (!still) {
      if (this.fidgeting) { this.fidgeting = false; this.anim.play(CLIPS.guard, 0.18, { name: 'guard' }); }
      this.idleT = 0;
      return;
    }
    this.idleT += dt;
    if (this.fidgeting) {
      if (this.anim.t >= this.anim.clip.dur) { this.fidgeting = false; this.idleT = 0; this.idleNext = 2.2 + Math.random() * 2.5; }
    } else if (this.idleT > this.idleNext) {
      const name = this.hp < this.maxHp * 0.4 && Math.random() < 0.6 ? 'fidget_breathe' : FIDGETS[Math.floor(Math.random() * FIDGETS.length)];
      this.anim.play(CLIPS[name], 0.25, { name });
      this.fidgeting = true;
    }
  }

  emote(name, locked = false) {
    this.setState('emote', name, 0.2, CLIPS[name].dur);
    this.emoteLocked = locked;
  }

  startAttack(id, to, t0 = 0) {
    const m = MOVES[id];
    const g = this.game;
    this.fidgeting = false;
    this.node = TREE[id] ? id : 'root';
    this.state = 'attack';
    this.move = m;
    this.t = t0;
    this.attackId = ++attackSerial;
    this.hitFlags = m.hits.map(() => false);
    this.moveConnected = false;
    this.perfectChecked = false;
    this.anim.play(m.clip, t0 > 0 ? 0.05 : m.fadeIn, { name: id, t0 });
    // magnetism: lunge to put the target at ~78% of our reach, capped by the move's lunge
    const want = to.d - (m.range * 0.72 + this.opponent.radius * 0.3);
    this.lungeLeft = Math.max(0, Math.min(m.lunge, want));
    this.lungeRate = this.lungeLeft / Math.max(0.05, m.startup + m.active * 0.5 - t0);
    if (m.focus) {
      this.focus = Math.max(0, this.focus - 1);
      this.glowTarget = 1; this.rig.glowColor.set(0xffd040);
      g.onFocusStrike?.(this, m);
    } else if (m.unblockable) { this.glowTarget = 1; this.rig.glowColor.set(0xff2a1a); g.fx.warn(this); g.audio.play('warn'); }
    else if (m.id === 'chargedpalm') { this.rig.glowColor.set(0xffb020); this.glowTarget = 0.9; }
    else if (m.grab && !this.isPlayer) { this.rig.glowColor.set(0x5c7cff); this.glowTarget = 0.85; g.audio.play('warn'); }
    else this.glowTarget = 0;
    if (m.finisher) {
      this.state = 'finisher';
      const o = this.opponent;
      if (m.paired) { o.setState('finished', 'grabbed', 0.05, 2); o.grabbedBy = this; }
      else o.setState('finished', 'finished', 0.06, 1.5);
      o.vel.x = o.vel.z = 0;
      o.lungeLeft = 0; o.glowTarget = 0; g.fx.trailOff(o);
      this.finTarget = o;
      g.onFinisherStart(this, o, m);
    }
    this.whooshed = false;
    this.vel.x *= 0.3; this.vel.z *= 0.3;
    if (m.lunge > 1.2) g.fx.dust(this.pos, 5);
  }

  updateAttack(dt, inp, to) {
    const m = this.move, g = this.game, opp = this.opponent;
    // charge transition for chargeable heavies
    if (m.chargeable && this.isPlayer && this.t >= 0.13 && this.t - dt < 0.13 && this.heavyHeld) {
      this.state = 'charge'; this.t = 0; this.chargeT = 0;
      this.anim.play(CLIPS.charge, 0.12, { name: 'charge' });
      this.rig.glowColor.set(0xffb020);
      this.lungeLeft = 0;
      g.audio.play('charge');
      return;
    }
    if (!this.whooshed && this.t >= m.startup * 0.55) { this.whooshed = true; g.audio.play('whoosh', m.whoosh); }
    if (this.t >= m.startup - 0.02) g.fx.trailOn(this, m.limb, m.trail);

    // perfect dodge detection: opponent dodging right as our active frames begin, while in reach
    if (!this.perfectChecked && this.t >= m.startup) {
      this.perfectChecked = true;
      const h0 = m.hits[0].height ?? m.height;
      const avoidOk = opp.dodgeClip === 'duck' ? h0 === 'high' : opp.dodgeClip === 'hop' ? h0 === 'low' : true;
      if (opp.state === 'dodge' && avoidOk && !opp.perfectDodged && opp.t < 0.24 && opp.dodgeDist0 < m.range + opp.radius + 0.35 && !m.finisher) {
        opp.perfectDodged = true;
        opp.gainFocus(0.45);
        g.onPerfectDodge(opp, this);
      }
    }

    for (let i = 0; i < m.hits.length; i++) {
      const h = m.hits[i];
      if (this.hitFlags[i] || this.t < h.t0 || this.t > h.t1) continue;
      if (m.finisher) { this.hitFlags[i] = true; this.resolveFinisherHit(h); continue; }
      if (m.grab) {
        if (this.contact(m, to) && this.grabbable(opp)) { this.hitFlags[i] = true; this.startAttack('throw_exec', to); return; }
        continue;
      }
      if (this.contact(m, to)) {
        if (opp.invulnerable(m, h)) continue;
        this.hitFlags[i] = true;
        this.resolveHit(m, h, to);
        if (this.state !== 'attack') return; // we got parried
      }
    }
    if (this.t >= m.startup + m.active) { this.glowTarget = 0; }
    if (this.t >= m.startup + m.active + 0.05) g.fx.trailOff(this);

    // cancels / chains
    if (this.tryAct(inp, to)) { g.fx.trailOff(this); return; }
    if (this.t >= m.total) {
      g.fx.trailOff(this);
      if (TREE[m.id]) { this.chainTimer = TUNE.chainGrace; this.nodeEndT = g.time; } else this.node = 'root';
      this.state = 'idle'; this.t = 0;
      this.anim.play(CLIPS.guard, 0.1, { name: 'guard' });
    }
  }

  updateCharge(dt, inp) {
    const g = this.game;
    this.chargeT += dt;
    const lvl = Math.min(1, this.chargeT / 0.42);
    this.glowTarget = 0.25 + lvl * 0.75;
    this.vis.shake = lvl * 0.012;
    if (lvl >= 1 && !this.chargeReady) { this.chargeReady = true; g.fx.ring(this.pos, 0xffb020, 1.2); g.audio.play('ready'); }
    if (!this.heavyHeld || this.chargeT > 1.3) {
      const to = this.dirTo(this.opponent);
      this.vis.shake = 0;
      const full = this.chargeReady;
      this.chargeReady = false;
      if (full) this.startAttack('chargedpalm', to);
      else { this.startAttack('palm', to, 0.13); }
    } else if (this.buffer?.a === 'dodge') {
      this.vis.shake = 0; this.chargeReady = false; this.glowTarget = 0;
      const b = this.buffer; this.buffer = null;
      this.startDodge(b, this.dirTo(this.opponent));
    }
  }

  contact(m, to) {
    const opp = this.opponent;
    if (to.d > m.range + opp.radius) return false;
    const ang = Math.atan2(to.x, to.z) - this.facing;
    const a = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
    return a <= m.arc;
  }

  invulnerable(m, h) {
    if (this.state === 'dodge') {
      const c = this.dodgeClip;
      if (c === 'duck' || c === 'hop') {
        // avoids only beat one height: duck under highs, hop over lows; anything else hits (as a counter)
        const w = c === 'duck' ? TUNE.duckI : TUNE.hopI, ht = h?.height ?? m?.height;
        return this.t >= w[0] && this.t <= w[1] && ht === (c === 'duck' ? 'high' : 'low');
      }
      if (this.t >= TUNE.dodgeIFrom && this.t <= TUNE.dodgeITo) return true;
    }
    if (this.state === 'knockdown' && m?.otg && !this.otgUsed && this.alive) return false;
    if (this.state === 'getup' || this.state === 'knockdown' || this.state === 'ko') return true;
    if (this.state === 'finished' || this.state === 'finisher') return true;
    return false;
  }

  facingTowards(o, lim = 1.75) {
    const d = this.dirTo(o);
    const ang = Math.atan2(d.x, d.z) - this.facing;
    return Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < lim;
  }

  canBlockNow() {
    return this.state === 'block' || this.state === 'blockstun' || this.state === 'parry'
      || (this.state === 'idle' && this.blockHeld);
  }

  // ---------------------------------------------------------------- hit resolution
  resolveHit(m, h, to) {
    const g = this.game, d = this.opponent;
    const facing = d.facingTowards(this);
    const parryOk = !m.unblockable && facing && g.time - d.parryOpen <= TUNE.parryWindow
      && (d.canBlockNow() || d.state === 'idle') && d.state !== 'attack';
    const kb = (v) => { d.vel.x = to.x * v; d.vel.z = to.z * v; };

    if (parryOk) {
      d.parryOpen = -9;
      d.parryFlip = !d.parryFlip;
      d.lastParryT = g.time;
      d.gainFocus(0.3);
      d.setState('parry', d.parryFlip ? 'parry' : 'parry_in', 0.03);
      d.struct = Math.max(0, d.struct - 6);
      this.addStruct(m.struct * 0.9 + 10);
      kb(0.8); this.vel.x = -to.x * 2.5; this.vel.z = -to.z * 2.5;
      this.lungeLeft = 0;
      this.glowTarget = 0;
      g.fx.trailOff(this);
      if (this.state !== 'dazed') {
        this.setState('stagger', 'stagger', 0.04, m.heavy ? 0.62 : 0.5);
        this.exposed = this.stateDur;
      }
      g.onParry(d, this, m);
      return;
    }

    const blocking = facing && d.canBlockNow();
    if (blocking && !m.unblockable) {
      const sd = m.struct * (m.guardCrush ? 1.5 : 1);
      d.addStruct(sd);
      if (d.state !== 'dazed') {
        d.setState('blockstun', m.heavy ? 'block_heavy' : 'blockstun', 0.03, m.blockstun);
        this.seq.length = 0;
        d.springs.kick(S.chestX, -3);
      }
      kb(m.heavy ? 3.2 : 1.8);
      this.vel.x = -to.x * 1.2; this.vel.z = -to.z * 1.2;
      this.lungeLeft = 0;
      g.onBlock(this, d, m);
      return;
    }

    // combo breaker: after too many consecutive hits the defender recovers into guard
    if (!m.unblockable && facing && d.state === 'hitstun' && d.comboHits >= (d.comboEscape ?? 99)) {
      d.comboHits = 0;
      d.addStruct(m.struct * 0.5);
      if (d.state !== 'dazed') d.setState('blockstun', 'blockstun', 0.03, 0.16);
      kb(2.6);
      this.vel.x = -to.x * 1.5; this.vel.z = -to.z * 1.5;
      this.lungeLeft = 0;
      d.brokeCombo = true;
      g.onBlock(this, d, m);
      g.callout('GUARD UP', 'small');
      return;
    }

    // ground hit on a downed fighter: they stay down a little longer and bounce
    if (d.state === 'knockdown') {
      const dmg = Math.min(d.hp, h.dmg ?? m.dmg);
      d.hp = Math.max(0, d.hp - dmg);
      d.otgUsed = true;
      this.moveConnected = true;
      this.gainFocus(0.1);
      d.rig.flash(0xffffff, 1.0);
      d.springs.kick(S.chestX, -10);
      if (d.hp <= 0) { d.setState('ko', 'ko', 0.04); g.onHit(this, d, m, { dmg, ko: true, ground: true }); g.onKO(d, this); return; }
      d.anim.play(CLIPS[d.downFront ? 'knockdown_front' : 'down_hit'], 0.03, { name: 'down_hit', t0: d.downFront ? 0.3 : 0 });
      d.stateDur = Math.max(d.stateDur, d.t + 0.45);
      g.onHit(this, d, m, { dmg, ground: true });
      return;
    }

    // clean hit
    const counter = d.exposed > 0 || d.state === 'stagger' || d.state === 'dazed'
      || (d.state === 'attack' && d.t < d.move.startup)
      || (d.state === 'dodge' && (d.dodgeClip === 'duck' || d.dodgeClip === 'hop')); // a wrong-height avoid gets punished
    const dmg = Math.min(d.hp, (h.dmg ?? m.dmg) * (counter ? 1.25 : 1));
    d.hp = Math.max(0, d.hp - dmg);
    d.addStruct(m.struct * 0.6 * (counter ? 1.6 : 1), true);
    if (!h.sub) d.comboHits++;
    this.moveConnected = true;
    if (!m.focus) this.gainFocus(h.sub ? 0.02 : m.heavy ? 0.1 : 0.06);
    if (d.state === 'charge') d.chargeReady = false;
    g.fx.trailOff(d);
    d.glowTarget = 0;
    d.lungeLeft = 0;
    d.exposed = 0;

    // reaction springs: direction relative to defender
    const side = Math.sign(Math.sin(Math.atan2(-to.x, -to.z) - d.facing + Math.PI / 2)) || 1;
    if (m.height === 'mid') { d.springs.kick(S.chestX, 9); d.springs.kick(S.headX, -6); }
    else if (m.height === 'low') { d.springs.kick(S.rootZ, -4); }
    else { d.springs.kick(S.headX, -12); d.springs.kick(S.headZ, side * 8); d.springs.kick(S.chestY, side * 6); }
    d.springs.kick(S.spineZ, side * 3);
    d.rig.flash(0xffffff, 1.0);

    if (d.hp <= 0) {
      kb(m.knockback + 4);
      d.setState('ko', m.knockdown || m.knockback > 4 ? 'ko' : 'ko_crumple', 0.04);
      g.onHit(this, d, m, { dmg, counter, ko: true });
      g.onKO(d, this);
      return;
    }
    // a named combo is a sequence of clean hits with no long gap (pause branches and enders may let the target recover)
    if (g.time - (this.lastSeqT ?? -9) > 0.9) this.seq.length = 0;
    this.lastSeqT = g.time;
    d.seq.length = 0;
    if (!h.sub) this.seq.push(m.id);
    if (this.seq.length > 8) this.seq.shift();
    if (!h.sub) for (const c of COMBOS) {
      const n = c.seq.length;
      if (this.seq.length >= n && c.seq.every((id, i) => this.seq[this.seq.length - n + i] === id)) {
        d.addStruct(c.bonus, true);
        g.onNamedCombo?.(this, d, c);
        break;
      }
    }
    const dazedHit = d.state === 'dazed';
    if (m.knockdown) {
      kb(m.knockback);
      d.downFront = m.downFront;
      d.setState('knockdown', m.downFront ? 'knockdown_front' : 'knockdown', 0.04, 1.05);
    } else if (dazedHit) {
      // a plain hit wakes a dazed fighter up: the takedown is the real reward for a break
      kb(m.knockback);
      d.struct = TUNE.structMax * 0.3; d.structDelay = 0.6;
      d.setState('hitstun', h.react ?? m.react, 0.025, m.hitstun);
    } else {
      kb(m.knockback);
      const scale = Math.max(0.6, 1 - 0.07 * (d.comboHits - 1)); // combo scaling
      d.setState('hitstun', h.react ?? m.react, 0.025, m.hitstun * scale + (counter ? 0.08 : 0));
    }
    d.wallBonus = m.wallBonus;
    g.onHit(this, d, m, { dmg, counter });
  }

  gainFocus(v) {
    const before = Math.floor(this.focus);
    this.focus = Math.min(TUNE.focusMax, this.focus + v);
    if (Math.floor(this.focus) > before) this.game.onFocusGain?.(this);
  }

  addStruct(v, fromHit = false) {
    if (this.state === 'dazed' || v <= 0) return;
    this.struct += v;
    this.structDelay = TUNE.structDelay;
    if (this.struct >= TUNE.structMax) {
      this.struct = TUNE.structMax;
      this.guardBreak();
    }
  }

  guardBreak() {
    const g = this.game;
    this.lungeLeft = 0;
    this.glowTarget = 0;
    g.fx.trailOff(this);
    this.setState('dazed', 'dazed', 0.05, this.isPlayer ? 1.1 : 1.9);
    this.springs.kick(S.headX, -10);
    g.onGuardBreak(this);
  }

  // ---------------------------------------------------------------- throws
  grabbable(o) {
    if (o.invulnerable()) return false;
    if (o.state === 'attack') return o.t > o.move.startup + o.move.active; // only in recovery: strikes beat grabs
    return ['idle', 'block', 'blockstun', 'hitstun', 'stagger', 'parry', 'charge', 'emote'].includes(o.state);
  }

  breakThrow() {
    const a = this.grabbedBy, g = this.game;
    if (!a) return;
    const to = this.dirTo(a);
    this.grabbedBy = null;
    for (const [f, sgn] of [[this, -1], [a, 1]]) {
      f.setState('blockstun', 'throw_break', 0.04, 0.34);
      f.vel.x = to.x * 5 * sgn; f.vel.z = to.z * 5 * sgn;
      f.springs.kick(S.chestX, -6);
    }
    a.finTarget = null;
    g.onThrowBreak(this, a);
  }

  // ---------------------------------------------------------------- finisher
  updateFinisher(dt, to) {
    const m = this.move, g = this.game, o = this.finTarget;
    // hold the victim in front of us
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const tx = this.pos.x + fx * 1.0, tz = this.pos.z + fz * 1.0;
    if (!o) return;
    const hold = m.paired ? 0.82 : 1.0;
    const tx2 = this.pos.x + fx * hold, tz2 = this.pos.z + fz * hold;
    const k = 1 - Math.exp(-18 * dt);
    if (o.state === 'finished') {
      o.pos.x += (tx2 - o.pos.x) * k; o.pos.z += (tz2 - o.pos.z) * k;
      o.facing = this.facing + Math.PI;
    }
    for (let i = 0; i < m.hits.length; i++) {
      const h = m.hits[i];
      if (!this.hitFlags[i] && this.t >= h.t0) { this.hitFlags[i] = true; this.resolveFinisherHit(h); }
    }
    if (this.t >= m.total) {
      this.state = 'idle'; this.t = 0;
      this.anim.play(CLIPS.guard, 0.12, { name: 'guard' });
      g.onFinisherEnd(this, o);
    }
  }

  resolveFinisherHit(h) {
    const g = this.game, o = this.finTarget;
    const to = this.dirTo(o);
    let dmg = Math.min(o.hp, h.dmg);
    if (h.final && this.move.id === 'finisher' && (o.hp - dmg <= o.maxHp * 0.35)) dmg = o.hp; // lethal takedown on low health
    o.hp = Math.max(0, o.hp - dmg);
    o.rig.flash(0xffffff, 1);
    o.springs.kick(S.headX, -14); o.springs.kick(S.chestX, h.final ? -10 : 8);
    g.fx.trailOn(this, h.limb, 2);
    setTimeout(() => g.fx.trailOff(this), 90);
    const tip = this.rig.tipWorld(h.limb, _v);
    g.onHit(this, o, { ...this.move, heavy: !!h.final, hitstop: h.final ? 0.16 : 0.08, shake: h.final ? 0.9 : 0.35,
      sfx: h.final ? 'heavy' : 'light' }, { dmg, finisher: true, at: tip.clone() });
    if (h.final) {
      const sp = h.toss ? 6 : 7;
      o.vel.x = to.x * sp; o.vel.z = to.z * sp;
      o.downFront = false;
      if (o.hp <= 0) { o.setState('ko', 'ko', 0.04); g.onKO(o, this); }
      else {
        if (!h.toss) o.struct = 0;
        o.setState('knockdown', 'knockdown', 0.04, h.toss ? 1.0 : 1.2);
      }
      if (h.toss) { g.fx.dust(o.pos, 10); g.shake(0.6); g.audio.play('thud'); }
    }
  }

  // ---------------------------------------------------------------- dodge
  startDodge(b, to) {
    // avoids: block + dodge ducks (forward: hops). The AI asks for one directly.
    const avoid = b.avoid ?? (this.blockHeld ? ((b.f ?? 0) > 0.5 ? 'hop' : 'duck') : null);
    if (avoid) {
      this.dodgeDir = { f: 0, s: 0 };
      this.dodgeDist0 = to.d;
      this.perfectDodged = false;
      this.glowTarget = 0; this.lungeLeft = 0;
      this.game.fx.trailOff(this);
      this.dodgeClip = avoid;
      this.dodgeLateral = false;
      this.setState('dodge', avoid, 0.03, avoid === 'duck' ? TUNE.duckDur : TUNE.hopDur);
      this.vel.x *= 0.2; this.vel.z *= 0.2;
      this.game.audio.play('dodge');
      if (avoid === 'hop') this.game.fx.dust(this.pos, 3);
      return;
    }
    const f = b.f ?? 0, s = b.s ?? 0;
    let df = f, ds = s;
    if (Math.abs(df) < 0.3 && Math.abs(ds) < 0.3) { df = -1; ds = 0; }
    const n = Math.hypot(df, ds); df /= n; ds /= n;
    this.dodgeDir = { f: df, s: ds };
    this.dodgeDist0 = to.d;
    this.perfectDodged = false;
    this.glowTarget = 0;
    this.lungeLeft = 0;
    this.game.fx.trailOff(this);
    let c = 'dodge_back';
    if (Math.abs(ds) > Math.abs(df)) c = ds > 0 ? 'dodge_right' : 'dodge_left';
    else if (df > 0) c = 'slip';
    this.dodgeClip = c;
    this.setState('dodge', c, 0.03, TUNE.dodgeDur);
    const sp = TUNE.dodgeSpeed * (c === 'slip' ? 0.75 : 1);
    const rx = -to.z, rz = to.x; // right
    this.vel.x = (to.x * df + rx * ds) * sp;
    this.vel.z = (to.z * df + rz * ds) * sp;
    this.dodgeLateral = Math.abs(ds) > 0.6;
    this.game.audio.play('dodge');
    this.game.fx.dust(this.pos, 4);
  }

  updateDodge(dt, inp, to) {
    if (this.dodgeLateral) {
      // curve around the opponent so a sidestep slips past instead of drifting away
      const n = this.dirTo(this.opponent);
      const r0 = Math.max(this.dodgeDist0, TUNE.minGap + 0.3);
      const k = 1 - Math.exp(-10 * dt);
      this.pos.x += ((this.opponent.pos.x - n.x * r0) - this.pos.x) * k;
      this.pos.z += ((this.opponent.pos.z - n.z * r0) - this.pos.z) * k;
    }
    if (this.t > 0.14) this.tryAct(inp, to);
    if (this.state === 'dodge' && this.t >= this.stateDur) {
      this.lastDodgeEnd = this.game.time;
      this.setState(this.blockHeld ? 'block' : 'idle', this.blockHeld ? 'block' : 'guard', 0.1);
    }
  }

  // ---------------------------------------------------------------- visuals
  updateVisual(dt, time, rdt = dt) {
    const a = this.anim.update(dt);
    const p = this.pose;
    p.set(a);
    this.springs.update(dt);
    const sp = this.springs.x;

    // locomotion layer
    const mobile = this.state === 'idle' || this.state === 'block';
    const speed = Math.hypot(this.localVel.f, this.localVel.s);
    const target = mobile ? Math.min(1, speed / TUNE.walk) : 0;
    this.locoAmt += (target - this.locoAmt) * (1 - Math.exp(-12 * dt));
    this.locoPhase += dt * (4 + speed * 2.6);
    const w = this.locoAmt;
    if (w > 0.01) {
      const ph = this.locoPhase, sn = Math.sin(ph), cs = Math.cos(ph);
      const f = speed > 0.05 ? this.localVel.f / speed : 0, s = speed > 0.05 ? this.localVel.s / speed : 0;
      p[JI.thL] += -sn * 0.42 * f * w; p[JI.thR] += sn * 0.42 * f * w;
      p[JI.knL] += Math.max(0, cs) * 0.55 * w; p[JI.knR] += Math.max(0, -cs) * 0.55 * w;
      p[JI.thL + 2] += sn * 0.28 * s * w; p[JI.thR + 2] += sn * 0.28 * s * w;
      p[JI.chest + 1] += sn * 0.06 * f * w;
      p[JI.spine] += 0.06 * f * w;
      p[JI.spine + 2] += -0.05 * s * w;
      p[1] += -Math.abs(cs) * 0.025 * w;
      p[JI.shL] += sn * 0.12 * f * w; p[JI.shR] -= sn * 0.12 * f * w;
      p[JI.head + 1] -= sn * 0.04 * f * w;
    }
    // lean into acceleration (smoothed), so starts and stops have weight
    if (dt > 0) {
      const af = (this.localVel.f - this.prevLV.f) / dt, as = (this.localVel.s - this.prevLV.s) / dt;
      this.prevLV.f = this.localVel.f; this.prevLV.s = this.localVel.s;
      const kk = 1 - Math.exp(-10 * dt);
      this.accel.f += (clampAbs(af, 40) - this.accel.f) * kk;
      this.accel.s += (clampAbs(as, 40) - this.accel.s) * kk;
      if (mobile) {
        p[JI.spine] += this.accel.f * 0.004;
        p[JI.spine + 2] -= this.accel.s * 0.003;
        p[JI.head] -= this.accel.f * 0.002;
      }
    }
    // breathing / bounce in stance
    if (mobile || this.state === 'parry') {
      const br = Math.sin(time * 2.1 + (this.isPlayer ? 0 : 1.3));
      const bo = Math.sin(time * 5.2 + (this.isPlayer ? 0 : 2));
      p[JI.chest] += br * 0.025;
      p[JI.knL] += (1 + bo) * 0.035 * (1 - w); p[JI.knR] += (1 + bo) * 0.035 * (1 - w);
      p[JI.shL] += bo * 0.025; p[JI.shR] -= bo * 0.025;
    }
    if (this.state === 'dazed') {
      const sw = Math.sin(time * 3.2);
      p[JI.spine + 2] += sw * 0.12; p[JI.head + 2] += Math.sin(time * 3.2 + 1) * 0.2;
      p[JI.chest + 1] += Math.cos(time * 2.1) * 0.15;
    }
    if (this.state === 'charge') {
      p[JI.shR] += Math.sin(time * 40) * 0.01 * this.glowTarget;
    }
    // overlapping action: the head and arms lag behind fast body turns and vertical moves
    if (dt > 0) {
      const yaw = this.facing + p[JI.hips + 1] + p[JI.spine + 1] + p[JI.chest + 1];
      let dyaw = yaw - (this.prevYaw ?? yaw); dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      this.prevYaw = yaw;
      const dy = p[1] - (this.prevRootY ?? p[1]); this.prevRootY = p[1];
      const ov = this.overlap ?? (this.overlap = { y: 0, vy: 0, x: 0, vx: 0 });
      const wantY = clampAbs(-dyaw / dt * 0.035, 0.5), wantX = clampAbs(dy / dt * 0.25, 0.35);
      ov.vy += ((wantY - ov.y) * 220 - ov.vy * 18) * dt; ov.y += ov.vy * dt;
      ov.vx += ((wantX - ov.x) * 160 - ov.vx * 14) * dt; ov.x += ov.vx * dt;
      p[JI.head + 1] += ov.y * 0.7; p[JI.neck + 1] += ov.y * 0.3;
      p[JI.elL + 2] += ov.y * 0.25; p[JI.elR + 2] += ov.y * 0.25;
      p[JI.head] += ov.x * 0.5;
    }
    // additive springs
    p[JI.chest] += sp[S.chestX] * 0.06;
    p[JI.chest + 1] += sp[S.chestY] * 0.05;
    p[JI.head] += sp[S.headX] * 0.06;
    p[JI.head + 2] += sp[S.headZ] * 0.06;
    p[2] += sp[S.rootZ] * 0.03;
    p[JI.spine + 2] += sp[S.spineZ] * 0.05;

    const r = this.rig;
    r.apply(p);
    r.root.position.set(this.pos.x, 0, this.pos.z);
    r.root.rotation.y = this.facing;
    // ground snap: keep the lowest foot on the floor while standing
    const air = (this.state === 'attack' && this.move.air && this.t < this.move.startup + this.move.active + 0.08)
      || (this.state === 'dodge' && this.dodgeClip === 'hop' && this.t < 0.36);
    const grounded = !air && (!['knockdown', 'ko', 'finished', 'getup'].includes(this.state) || (this.state === 'getup' && this.t > 0.3));
    if (grounded) {
      const low = r.lowestFootY();
      const want = 0.035;
      const corr = want - low;
      this.snapY = this.snapY === undefined ? corr : this.snapY + (corr - this.snapY) * Math.min(1, dt * 30);
      r.joints.hips.position.y += this.snapY;
    } else {
      this.snapY = (this.snapY ?? 0) * Math.exp(-dt * 10);
    }
    if (this.vis.shake > 0) {
      r.root.position.x += (Math.random() - 0.5) * this.vis.shake * 2;
      r.root.position.z += (Math.random() - 0.5) * this.vis.shake * 2;
    }
    r.updateDangles(Math.min(dt, 1 / 30));
    // glow
    const gk = 1 - Math.exp(-14 * dt);
    const pulse = this.glowTarget > 0 ? 0.75 + 0.25 * Math.sin(time * 30) : 1;
    r.glowAmt += (this.glowTarget * pulse * 0.6 - r.glowAmt) * (1 - Math.exp(-14 * rdt));
    r.updateMaterials(rdt);
  }
}

function clampAbs(v, m) { return v > m ? m : v < -m ? -m : v; }
