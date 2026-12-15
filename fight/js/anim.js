// Keyframe clips over flat pose arrays + a crossfading animator.
import { POSE_LEN } from './rig.js';
import { POSES } from './poses.js';

export const EASE = {
  lin: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  snap: (t) => 1 - Math.pow(1 - t, 4), // very fast start, soft landing: strikes
  back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

// keys: [[time, poseName|Float32Array, easeName?], ...]  (ease applies to the segment ENDING at that key)
export const MISSING = new Set();

export function clip(keys, { loop = false } = {}) {
  const k = keys.map(([t, p, e]) => {
    let pose = typeof p === 'string' ? POSES[p] : p;
    if (!pose) { console.warn('missing pose', p); MISSING.add(p); pose = POSES.guard; }
    return { t, p: pose, e: EASE[e ?? 'inOut'] };
  });
  return { keys: k, dur: k[k.length - 1].t, loop };
}

export function sampleClip(c, t, out) {
  const keys = c.keys;
  if (c.loop && c.dur > 0) t = t % c.dur;
  if (t <= keys[0].t) { out.set(keys[0].p); return out; }
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (t <= b.t) {
      const a = keys[i - 1];
      const span = b.t - a.t;
      const w = span > 0 ? b.e((t - a.t) / span) : 1;
      const pa = a.p, pb = b.p;
      for (let j = 0; j < POSE_LEN; j++) out[j] = pa[j] + (pb[j] - pa[j]) * w;
      return out;
    }
  }
  out.set(keys[keys.length - 1].p);
  return out;
}

const TAU = Math.PI * 2;
function wrapNear(a, ref) {
  while (a - ref > Math.PI) a -= TAU;
  while (a - ref < -Math.PI) a += TAU;
  return a;
}

export class Animator {
  // Transitions use inertial blending: at a switch we record the offset between the old pose and
  // the new clip, plus the old pose's velocity, then decay that offset with a critically damped
  // spring. The new clip plays at full rate immediately and no velocity pop is visible.
  constructor() {
    this.clip = null;
    this.t = 0;
    this.speed = 1;
    this.cur = new Float32Array(POSE_LEN);
    this.out = new Float32Array(POSE_LEN);
    this.prev = new Float32Array(POSE_LEN);
    this.vel = new Float32Array(POSE_LEN);
    this.x0 = new Float32Array(POSE_LEN);
    this.v0 = new Float32Array(POSE_LEN);
    this.fade = 0;
    this.fadeT = 0;
    this.name = '';
    this.started = false;
  }

  play(c, fade = 0.1, { name = '', t0 = 0, speed = 1 } = {}) {
    sampleClip(c, t0 + 1 / 120, this.prev);
    sampleClip(c, t0, this.cur);
    const had = this.started;
    for (let j = 0; j < POSE_LEN; j++) {
      // keep rotations continuous (spins) by wrapping to the nearest equivalent of the target
      const from = j >= 3 ? wrapNear(this.out[j], this.cur[j]) : this.out[j];
      this.x0[j] = had ? from - this.cur[j] : 0;
      const v = had ? this.vel[j] - (this.prev[j] - this.cur[j]) * 120 : 0;
      this.v0[j] = v > 25 ? 25 : v < -25 ? -25 : v;
    }
    this.clip = c;
    this.t = t0;
    this.fade = Math.max(0.025, fade);
    this.fadeT = 0;
    this.speed = speed;
    this.name = name;
  }

  update(dt) {
    if (!this.clip) return this.out;
    this.started = true;
    this.t += dt * this.speed;
    this.fadeT += dt;
    sampleClip(this.clip, this.t, this.cur);
    const o = this.out, c = this.cur;
    this.prev.set(o);
    const t = this.fadeT;
    // critically damped decay of the transition offset; ~98% settled by 'fade'
    const lam = 4 / this.fade;
    if (t >= this.fade * 1.6) o.set(c);
    else {
      const e = Math.exp(-lam * t);
      for (let j = 0; j < POSE_LEN; j++) {
        const x0 = this.x0[j], v0 = this.v0[j];
        o[j] = c[j] + (x0 + (v0 + lam * x0) * t) * e;
      }
    }
    if (dt > 1e-5) for (let j = 0; j < POSE_LEN; j++) this.vel[j] = (o[j] - this.prev[j]) / dt;
    return o;
  }
}

// Damped spring channels for additive hit reactions / secondary motion.
export class Springs {
  constructor(n, k = 220, damp = 0.42) {
    this.x = new Float32Array(n);
    this.v = new Float32Array(n);
    this.k = k;
    this.c = 2 * Math.sqrt(k) * damp;
  }
  kick(i, impulse) { this.v[i] += impulse; }
  update(dt) {
    for (let i = 0; i < this.x.length; i++) {
      const a = -this.k * this.x[i] - this.c * this.v[i];
      this.v[i] += a * dt;
      this.x[i] += this.v[i] * dt;
    }
  }
}
