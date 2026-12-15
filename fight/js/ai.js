// Opponent brain: spacing, strings with mixups, reactive defense, punishes, and anti-mash adaptation.
import { MOVES } from './moves.js';

export const DIFFICULTY = {
  novice: { escape: 6, name: 'Novice', react: 0.3, block: 0.25, parry: 0.06, dodge: 0.25, aggression: 0.55, cd: [1.5, 2.6], punish: 0.25, guard: 0.15, read: 0.04, hp: 120, mix: 0.2 },
  adept: { escape: 5, name: 'Adept', react: 0.2, block: 0.45, parry: 0.2, dodge: 0.45, aggression: 0.8, cd: [0.9, 1.8], punish: 0.55, guard: 0.3, read: 0.08, hp: 150, mix: 0.45 },
  master: { escape: 4, name: 'Master', react: 0.13, block: 0.55, parry: 0.38, dodge: 0.65, aggression: 1.0, cd: [0.45, 1.2], punish: 0.85, guard: 0.45, read: 0.12, hp: 180, mix: 0.75 },
  dummy: { escape: 99, name: 'Training Dummy', react: 9, block: 0, parry: 0, dodge: 0, aggression: 0, cd: [99, 99], punish: 0, guard: 0, read: 0, hp: 9999, mix: 0 },
};

// strings: list of steps. number = pause before the next move (delayed hit mixup)
const STRINGS = [
  { s: ['e_jab', 'e_cross'], w: 3, reach: 1.9 },
  { s: ['e_jab', 'e_cross', 'e_round'], w: 2, reach: 1.9 },
  { s: ['e_jab', 0.28, 'e_over'], w: 1.2, reach: 1.9, mix: true },
  { s: ['e_cross', 'e_hook', 'e_kick'], w: 1.6, reach: 1.9 },
  { s: ['e_palm'], w: 1.2, reach: 4.2 },
  { s: ['e_sweep'], w: 1, reach: 2.4, mix: true },
  { s: ['e_over'], w: 0.8, reach: 2.4, mix: true },
  { s: ['e_jab', 'e_jab', 0.22, 'e_sweep'], w: 1, reach: 1.9, mix: true },
  { s: ['e_round'], w: 1, reach: 2.4 },
  { s: ['e_jab', 'e_upper'], w: 1.6, reach: 1.9 },
  { s: ['e_lowkick', 'e_cross'], w: 1.3, reach: 2.2, mix: true },
  { s: ['e_sbk'], w: 0.8, reach: 2.5 },
  { s: ['e_jab', 'e_cross', 0.3, 'e_slam'], w: 0.9, reach: 1.9, mix: true },
  { s: ['e_elbow', 'e_knee'], w: 1.3, reach: 1.6 },
  { s: ['e_lunge', 'e_cross'], w: 1, reach: 3.6 },
  { s: ['e_jab', 'e_elbow', 'e_hook'], w: 1.1, reach: 1.9 },
  { s: ['e_grab'], w: 0.5, reach: 1.7, mix: true, grab: true },
  { s: ['e_jab', 0.2, 'e_grab'], w: 0.6, reach: 1.9, mix: true, grab: true },
  { s: ['e_jab', 'e_cross', 'e_hook', 'e_upper'], w: 0.9, reach: 1.9 },
  { s: ['e_lowkick', 'e_sbk'], w: 0.8, reach: 2.2 },
  { s: ['e_cross', 'e_backfist'], w: 1, reach: 1.9 },
  { s: ['e_round', 0.15, 'e_spinheel'], w: 0.7, reach: 2.4 },
  { s: ['e_lunge', 'e_elbow', 'e_spinheel'], w: 0.6, reach: 3.6 },
];

const R = (a, b) => a + Math.random() * (b - a);

export class AI {
  constructor(self, diffKey) {
    this.self = self;
    this.setDifficulty(diffKey);
    this.reset();
  }
  setDifficulty(k) { this.key = k; this.d = DIFFICULTY[k]; this.self.comboEscape = this.d.escape; }
  reset() {
    this.time = 0;
    this.cd = R(0.6, 1.2) * (this.d.cd[0] > 1 ? 1.5 : 1);
    this.plan = null;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = R(0.8, 2);
    this.seenAttack = 0;
    this.react = null;
    this.holdBlock = 0;
    this.pressAt = -1;
    this.pressNow = false;
    this.playerAttacks = [];
    this.guardT = 0;
    this.stepT = 0;
    this.stepDir = 0;
    this.blockedCount = 0;
    this.prevState = 'idle';
  }

  input(dt) {
    const me = this.self, op = me.opponent, d = this.d;
    this.time += dt;
    const out = { fwd: 0, side: 0, light: false, heavy: false, heavyHeld: false, block: false, blockPressed: false, dodge: false, moveId: null };
    if (!me.alive || !op.alive || me.state === 'victory' || this.key === 'dummy') return out;
    const dist = me.dirTo(op).d;
    const free = me.state === 'idle' || me.state === 'block';

    // caught in a throw: maybe break it
    if (me.state === 'finished' && me.grabbedBy) {
      if (this.techFor !== me.grabbedBy.attackId) {
        this.techFor = me.grabbedBy.attackId;
        this.techAt = Math.random() < d.parry * 1.1 + 0.05 ? this.time + d.react * R(0.7, 1.15) : Infinity;
      }
      if (this.time >= this.techAt) out.light = true;
      return out;
    }

    // --- bookkeeping on player attacks
    if (op.state === 'attack' && op.attackId !== this.seenAttack) {
      this.seenAttack = op.attackId;
      this.playerAttacks.push(this.time);
      this.react = { at: this.time + d.react * R(0.8, 1.2), id: op.attackId, decided: false };
      // "reads": while guarding, the AI can respond without reaction delay — stronger vs mashing
      if (this.guardT > 0 || this.holdBlock > 0) this.react.at = this.time;
    }
    this.playerAttacks = this.playerAttacks.filter((t) => this.time - t < 2.5);
    const mash = Math.max(0, this.playerAttacks.length - 3);

    // count blocked hits -> push back with a counter
    if (me.state === 'blockstun' && this.prevState !== 'blockstun') this.blockedCount++;
    if (me.state === 'hitstun' && this.prevState !== 'hitstun') this.blockedCount = 0;
    this.prevState = me.state;

    // --- defense
    if (this.react && !this.react.decided && this.time >= this.react.at && op.state === 'attack' && op.attackId === this.react.id) {
      this.react.decided = true;
      const m = op.move;
      const tLeft = m.hits[0].t0 - op.t;
      const inReach = dist < m.range + me.radius + m.lunge + 0.2;
      if (inReach && tLeft > -0.01 && (free || me.state === 'blockstun' || me.canCancel('block'))) {
        const pParry = Math.min(0.9, d.parry + mash * d.read + (me.comboHits >= 2 ? 0.15 : 0));
        const pBlock = Math.min(0.95, d.block + mash * d.read * 0.8);
        const r = Math.random();
        if (m.unblockable || m.guardCrush) {
          if (Math.random() < d.dodge + 0.15) out.dodge = true, out.fwd = -1, out.side = Math.random() < 0.5 ? 1 : -1;
        } else if (r < pParry) {
          this.pressAt = this.time + Math.max(0, tLeft - R(0.02, 0.1));
          this.holdBlock = tLeft + 0.25;
        } else if (r < pParry + pBlock) {
          this.holdBlock = tLeft + R(0.25, 0.5);
          this.pressNow = true;
        } else if (r < pParry + pBlock + d.dodge * 0.4) {
          out.dodge = true; out.fwd = -1; out.side = Math.random() < 0.5 ? 0.8 : -0.8;
        }
      }
    }
    if (this.pressAt > 0 && this.time >= this.pressAt) {
      // release then press for a fresh parry window
      this.pressAt = -1;
      out.blockPressed = true;
      me.lastBlockPress = -9; // AI presses are always "clean"
    }
    if (this.pressNow) { this.pressNow = false; out.blockPressed = !me.blockHeld; }
    // under pressure: keep the guard up (and read the next attack instantly)
    if (me.state === 'blockstun') this.guardT = Math.max(this.guardT, 0.35);
    if (free && !this.plan && dist < 2.4 && mash > 0 && this.guardT <= 0 && Math.random() < (d.guard + mash * 0.12) * dt * 6) this.guardT = R(0.4, 0.9);
    if (this.holdBlock > 0) { this.holdBlock -= dt; out.block = true; }
    if (this.guardT > 0) { this.guardT -= dt; out.block = true; if (this.guardT <= 0 || dist > 3.2) this.guardT = 0; }

    // broke out of a combo: answer immediately
    if (me.brokeCombo && (free || me.state === 'blockstun')) {
      me.brokeCombo = false;
      if (Math.random() < 0.35 + d.aggression * 0.5) {
        this.holdBlock = 0; this.guardT = 0;
        this.plan = { steps: Math.random() < 0.5 ? ['e_kick'] : ['e_jab', 'e_cross'], i: 0, wait: 0 };
      } else this.holdBlock = R(0.3, 0.6);
    }
    // escape sustained pressure with a backstep
    if (this.blockedCount >= 3 && me.state === 'block' && op.state === 'attack' && op.t < op.move.startup * 0.6 && Math.random() < d.dodge * 0.5) {
      this.blockedCount = 0; out.dodge = true; out.fwd = -1; out.side = Math.random() < 0.5 ? 0.6 : -0.6;
    }
    // after blocking a few hits, shove back with something fast
    if (this.blockedCount >= 2 && me.state === 'block' && op.state !== 'attack' && Math.random() < d.aggression) {
      this.blockedCount = 0; this.holdBlock = 0; this.guardT = 0;
      this.plan = { steps: Math.random() < 0.5 ? ['e_kick'] : ['e_jab', 'e_cross'], i: 0, wait: 0 };
    }

    // --- punish windows
    const opVuln = op.state === 'stagger' || op.state === 'dazed'
      || (op.state === 'attack' && op.t > op.move.startup + op.move.active && !op.moveConnected && op.move.recovery > 0.25)
      || (op.state === 'getup' && op.t > op.stateDur - 0.1);
    if (!this.plan && free && opVuln && dist < 2.6 && this.holdBlock <= 0) {
      if (op.state === 'dazed') { out.moveId = 'finisher'; out.heavy = true; return this.move(out, dist); }
      if (Math.random() < d.punish * dt * 12) this.plan = { steps: Math.random() < 0.6 ? ['e_jab', 'e_cross', 'e_round'] : ['e_palm'], i: 0, wait: 0 };
    }

    // --- offense
    this.cd -= dt * (op.state === 'block' ? 1.4 : 1);
    if (!this.plan && free && this.cd <= 0 && this.holdBlock <= 0 && op.state !== 'knockdown' && op.state !== 'getup' && op.state !== 'ko') {
      this.plan = { steps: this.pickString(dist, op).s.slice(), i: 0, wait: 0 };
      this.guardT = 0;
    }
    if (this.plan) {
      const p = this.plan;
      if (me.state === 'stagger' || me.state === 'dazed' || me.state === 'knockdown' || ((me.state === 'hitstun' || me.state === 'blockstun') && p.i > 0)) {
        this.plan = null; this.cd = R(...d.cd) * 0.6;
      } else if (p.i >= p.steps.length) {
        if (me.state !== 'attack') { this.plan = null; this.cd = R(...d.cd); this.maybeGuard(dist); }
      } else {
        const step = p.steps[p.i];
        if (typeof step === 'number') {
          if (me.state !== 'attack' || me.canCancel('attack')) { p.wait += dt; if (p.wait >= step) { p.i++; p.wait = 0; } }
        } else {
          const m = MOVES[step];
          const reach = m.range + m.lunge + 0.2;
          if (me.state === 'attack' || dist <= reach) {
            if ((free || me.canCancel('attack')) && (me.state !== 'attack' || me.t >= me.move.chainAt)) {
              out.moveId = step; p.i++;
            }
          } else if (free) {
            out.fwd = 1; // approach
            if (this.time > (p.started ?? (p.started = this.time)) + 2.2) { this.plan = null; this.cd = 0.4; }
          }
        }
      }
      return out;
    }
    return this.move(out, dist);
  }

  pickString(dist, op) {
    const d = this.d;
    const turtle = op.state === 'block';
    let tot = 0;
    const c = STRINGS.map((s) => {
      let w = s.w;
      if (s.mix) w *= 0.4 + d.mix + (turtle ? 0.8 : 0);
      if (s.grab && turtle) w *= 2.5;
      if (dist > 2.6 && s.reach > 3) w *= 4;
      tot += w; return w;
    });
    let r = Math.random() * tot;
    for (let i = 0; i < STRINGS.length; i++) { r -= c[i]; if (r <= 0) return STRINGS[i]; }
    return STRINGS[0];
  }

  maybeGuard(dist) {
    if (Math.random() < this.d.guard && dist < 3) this.guardT = R(0.4, 1.0);
  }

  move(out, dist) {
    const me = this.self, op = me.opponent, d = this.d;
    if (d.aggression === 0) return out;
    this.strafeT -= 1 / 120;
    if (this.strafeT <= 0) { this.strafe = -this.strafe; this.strafeT = R(0.9, 2.4); if (Math.random() < 0.3) this.strafe = 0; }
    // spacing: hover just outside the player's jab range, drift in as the cooldown expires
    const ideal = this.cd < 0.5 ? 1.8 : 2.5;
    if (dist > ideal + 0.35) out.fwd = 1;
    else if (dist < ideal - 0.5) out.fwd = -0.8;
    out.side = this.strafe * 0.7;
    // occasional feint step-in
    this.stepT -= 1 / 120;
    if (this.stepT <= 0) { this.stepT = R(1.2, 3); if (Math.random() < 0.4 * d.aggression) this.stepDir = 0.25; }
    if (this.stepDir > 0) { this.stepDir -= 1 / 120; out.fwd = 1; out.side = 0; }
    // guard up when the player is close and we're not committed
    if (dist < 2.0 && this.guardT <= 0 && Math.random() < d.guard * 0.01) this.guardT = R(0.3, 0.8);
    if (out.block) { out.fwd *= 0.5; }
    if (op.state === 'knockdown' && me.state === 'idle' && !this.tauntDone && op.t > 0.25) {
      this.tauntDone = true;
      if (Math.random() < 0.4 * d.aggression) me.emote(Math.random() < 0.5 ? 'taunt' : 'taunt2');
    }
    if (op.state !== 'knockdown') this.tauntDone = false;
    if (op.state === 'knockdown' || op.state === 'ko') { out.fwd = dist > 2.6 ? 0.6 : -0.3; }
    return out;
  }
}
