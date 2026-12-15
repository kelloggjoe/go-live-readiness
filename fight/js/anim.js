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
  constructor() {
    this.clip = null;
    this.t = 0;
    this.speed = 1;
    this.from = new Float32Array(POSE_LEN);
    this.cur = new Float32Array(POSE_LEN);
    this.out = new Float32Array(POSE_LEN);
    this.fade = 0;
    this.fadeT = 0;
    this.name = '';
  }

  play(c, fade = 0.1, { name = '', t0 = 0, speed = 1 } = {}) {
    this.from.set(this.out);
    // keep rotations continuous (spins) by wrapping to the nearest equivalent of the target
    const ref = c.keys[0].p;
    for (let j = 3; j < POSE_LEN; j++) this.from[j] = wrapNear(this.from[j], ref[j]);
    this.clip = c;
    this.t = t0;
    this.fade = fade;
    this.fadeT = 0;
    this.speed = speed;
    this.name = name;
  }

  update(dt) {
    if (!this.clip) return this.out;
    this.t += dt * this.speed;
    this.fadeT += dt;
    sampleClip(this.clip, this.t, this.cur);
    const w = this.fade > 0 ? EASE.outCubic(Math.min(1, this.fadeT / this.fade)) : 1;
    const o = this.out, f = this.from, c = this.cur;
    if (w >= 1) o.set(c);
    else for (let j = 0; j < POSE_LEN; j++) o[j] = f[j] + (c[j] - f[j]) * w;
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
