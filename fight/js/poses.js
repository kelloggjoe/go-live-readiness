// Pose library. Conventions (all joints use Euler order YXZ: z, then x, then y):
//  spine/chest/neck/head: +x lean forward, +y turn toward the fighter's left (+X), +z bend to the right.
//  arms/thighs: -x raise forward, +y aim toward the left (+X), z abducts (left: +z out, right: -z out).
//  elbows: -x bends. knees: +x bends. feet: pitch to stay flat.
// The fighter faces +Z; left side is +X. Orthodox stance: left (L) is the lead side.
import { JI, POSE_LEN } from './rig.js';
import { extendPoses } from './poses_ext.js';
import { extendPoses3 } from './poses_ext3.js';
import { extendPoses4 } from './poses_ext4.js';

const DEF = {
  root: [0, 0, 0],
};

export function makePose(o) {
  const p = new Float32Array(POSE_LEN);
  const r = o.root ?? DEF.root;
  p[0] = r[0]; p[1] = r[1]; p[2] = r[2];
  for (const k in o) {
    if (k === 'root') continue;
    const i = JI[k];
    if (i === undefined) throw new Error('bad joint ' + k);
    p[i] = o[k][0]; p[i + 1] = o[k][1]; p[i + 2] = o[k][2];
  }
  return p;
}

const GUARD = {
  root: [0, -0.07, 0],
  hips: [0, -0.5, 0],
  spine: [0.07, 0.1, 0],
  chest: [0.05, 0.12, 0],
  neck: [0, 0.1, 0],
  head: [-0.02, 0.16, 0],
  shL: [-1.05, -0.2, 0.18], elL: [-1.75, 0, 0], haL: [0.2, 0, 0],
  shR: [-0.75, 0.3, -0.2], elR: [-2.2, 0, 0], haR: [0.2, 0, 0],
  thL: [-0.42, 0.25, 0.06], knL: [0.52, 0, 0], ftL: [-0.08, -0.25, 0],
  thR: [0.32, 0.05, -0.08], knR: [0.36, 0, 0], ftR: [-0.4, 0.4, 0],
};

const def = {};
const P = (base, over) => {
  const o = {};
  for (const k in base) o[k] = base[k].slice();
  for (const k in over) o[k] = over[k].slice();
  return o;
};

def.guard = GUARD;
def.guard_spin = P(GUARD, { hips: [0, -0.5 - Math.PI * 2, 0] });
def.neutral = {
  root: [0, 0, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  shL: [0, 0, 0.12], elL: [-0.25, 0, 0], shR: [0, 0, -0.12], elR: [-0.25, 0, 0],
  thL: [0, 0, 0.03], knL: [0.04, 0, 0], ftL: [0, 0, 0], thR: [0, 0, -0.03], knR: [0.04, 0, 0], ftR: [0, 0, 0],
};

// ---------- Strikes ----------
def.jab_w = P(GUARD, { hips: [0, -0.56, 0], shL: [-0.95, -0.2, 0.2], elL: [-1.95, 0, 0] });
def.jab = P(GUARD, {
  root: [0, -0.08, 0.08],
  hips: [0, -0.72, 0], spine: [0.1, -0.05, 0], chest: [0.05, -0.12, 0],
  neck: [0, 0.3, 0], head: [0, 0.42, 0],
  shL: [-1.52, 0.72, 0.0], elL: [-0.08, 0, 0], haL: [0, 0, 0],
  shR: [-0.75, 0.35, -0.2], elR: [-2.25, 0, 0],
});
def.cross_w = P(GUARD, { hips: [0, -0.68, 0], chest: [0.05, 0.0, 0], shR: [-0.8, 0.25, -0.15], elR: [-2.15, 0, 0] });
def.cross = P(GUARD, {
  root: [0, -0.1, 0.12],
  hips: [0, 0.22, 0], spine: [0.12, 0.15, 0], chest: [0.06, 0.18, 0],
  neck: [0, -0.2, 0], head: [0, -0.3, 0],
  shR: [-1.52, -0.42, 0.0], elR: [-0.06, 0, 0], haR: [0, 0, 0],
  shL: [-0.85, -0.05, 0.25], elL: [-2.2, 0, 0],
  thR: [0.22, -0.25, -0.05], knR: [0.2, 0, 0], ftR: [-0.15, 0.5, 0],
  thL: [-0.5, 0.0, 0.08], knL: [0.6, 0, 0],
});
def.hook_w = P(GUARD, {
  hips: [0, -0.85, 0], chest: [0.05, -0.05, 0],
  shL: [-0.2, 0.25, 1.1], elL: [-1.5, 0, 0],
});
def.hook = P(GUARD, {
  root: [0, -0.12, 0.08],
  hips: [0, 0.28, 0], spine: [0.1, 0.2, -0.08], chest: [0.05, 0.25, -0.1],
  neck: [0, -0.25, 0], head: [0, -0.35, 0],
  shL: [0.05, -0.55, 1.45], elL: [-1.65, 0, 0], haL: [0, 0, 0],
  shR: [-0.8, 0.3, -0.25], elR: [-2.25, 0, 0],
  thL: [-0.45, 0.4, 0.05], knL: [0.55, 0, 0], ftL: [-0.08, 0.2, 0],
});
def.round_w = P(GUARD, {
  root: [0, -0.04, 0],
  hips: [0, 0.35, -0.15], spine: [0.0, 0.05, 0.1], chest: [0, -0.25, 0.1],
  neck: [0, -0.1, 0], head: [0, -0.05, 0],
  thR: [-1.0, -0.6, -0.4], knR: [1.9, 0, 0], ftR: [0.6, 0, 0],
  thL: [-0.1, -0.2, 0.08], knL: [0.25, 0, 0], ftL: [-0.15, 0.1, 0],
});
def.round = P(GUARD, {
  root: [0, 0.02, -0.05],
  hips: [0, 1.25, -0.42], spine: [0.0, -0.1, 0.25], chest: [-0.05, -0.55, 0.15],
  neck: [0, -0.3, 0], head: [0, -0.3, 0],
  shL: [-0.9, -0.1, 0.3], elL: [-2.0, 0, 0],
  shR: [0.35, 0.3, -0.6], elR: [-0.9, 0, 0],
  thR: [-1.45, -1.25, -0.1], knR: [0.12, 0, 0], ftR: [0.7, 0, 0],
  thL: [0.05, 0.0, 0.15], knL: [0.25, 0, 0], ftL: [-0.3, 0, 0],
});
def.palm_w = P(GUARD, {
  root: [0, -0.12, -0.08],
  hips: [0, -0.85, 0], spine: [0.0, -0.1, 0], chest: [0.0, -0.1, 0],
  neck: [0, 0.4, 0], head: [0, 0.5, 0],
  shL: [-1.35, 0.7, 0.0], elL: [-0.35, 0, 0], haL: [-0.4, 0, 0],
  shR: [0.35, 0.1, -0.35], elR: [-1.95, 0, 0], haR: [-0.6, 0, 0],
});
def.palm = P(GUARD, {
  root: [0, -0.2, 0.2],
  hips: [0, 0.45, 0], spine: [0.15, 0.1, 0], chest: [0.05, 0.15, 0],
  neck: [0, -0.3, 0], head: [-0.05, -0.35, 0],
  shR: [-1.5, -0.38, 0.0], elR: [-0.05, 0, 0], haR: [-1.2, 0, 0],
  shL: [0.25, -0.2, 0.35], elL: [-1.7, 0, 0],
  thL: [-0.95, 0.15, 0.1], knL: [1.05, 0, 0], ftL: [-0.1, 0, 0],
  thR: [0.55, -0.2, -0.1], knR: [0.1, 0, 0], ftR: [-0.45, 0.5, 0],
});
def.charge = P(def.palm_w, {
  root: [0, -0.22, -0.14],
  spine: [-0.05, -0.15, 0], chest: [-0.05, -0.2, 0],
  shL: [-1.2, 0.9, 0.1], elL: [-0.25, 0, 0],
  shR: [0.55, 0.2, -0.4], elR: [-2.05, 0, 0],
  thL: [-0.7, 0.3, 0.1], knL: [0.95, 0, 0], thR: [0.5, 0.05, -0.1], knR: [0.7, 0, 0],
});
def.charged_palm = P(def.palm, {
  root: [0, -0.26, 0.28],
  shL: [-1.45, -0.3, 0.1], elL: [-0.1, 0, 0], haL: [-1.2, 0, 0],
  shR: [-1.5, -0.3, -0.05], elR: [-0.05, 0, 0],
});
def.fkick_w = P(GUARD, {
  root: [0, -0.02, -0.04],
  spine: [-0.05, 0, 0], chest: [-0.1, 0, 0],
  thL: [-1.55, 0.35, 0.05], knL: [2.0, 0, 0], ftL: [0.3, 0, 0],
  thR: [0.05, 0.05, -0.05], knR: [0.2, 0, 0], ftR: [-0.1, 0.4, 0],
});
def.fkick = P(GUARD, {
  root: [0, 0.0, -0.1],
  spine: [-0.22, 0, 0], chest: [-0.15, 0, 0], head: [0.25, 0.16, 0],
  thL: [-1.6, 0.4, 0.0], knL: [0.08, 0, 0], ftL: [0.7, 0, 0],
  thR: [0.1, 0.05, -0.05], knR: [0.18, 0, 0], ftR: [-0.15, 0.4, 0],
  shL: [-0.6, -0.2, 0.4], elL: [-1.6, 0, 0], shR: [-0.5, 0.3, -0.4], elR: [-1.9, 0, 0],
});
// Spinning backfist: a clockwise turn with the rear (right) hand whipping out.
def.spin_w = P(GUARD, { hips: [0, -1.05, 0], chest: [0.05, -0.15, 0], neck: [0, 0.4, 0], head: [0, 0.5, 0] });
def.spin_mid = P(GUARD, {
  root: [0, -0.1, 0.05],
  hips: [0, -3.0, 0], spine: [0.05, -0.2, 0], chest: [0.05, -0.1, 0],
  neck: [0, -0.5, 0], head: [0, -0.6, 0],
  shR: [-0.6, -0.3, -0.5], elR: [-1.6, 0, 0], shL: [-0.7, 0, 0.4], elL: [-2.0, 0, 0],
  thR: [-0.3, -0.4, -0.2], knR: [0.9, 0, 0],
});
def.spin = P(GUARD, {
  root: [0, -0.06, 0.1],
  hips: [0, -4.35, 0], spine: [0.05, -0.08, 0.05], chest: [0.0, -0.05, 0.05],
  neck: [0, -0.9, 0], head: [0, -0.95, 0],
  shR: [-1.45, -0.15, -1.3], elR: [-0.15, 0, 0], haR: [0, 0, 0],
  shL: [-0.7, 0.2, 0.3], elL: [-2.1, 0, 0],
  thL: [-0.3, 0.1, 0.15], knL: [0.4, 0, 0], thR: [0.3, 0, -0.15], knR: [0.35, 0, 0],
});
def.dpalm_w = P(GUARD, {
  root: [0, -0.14, -0.06],
  hips: [0, -0.15, 0], spine: [-0.05, 0, 0], chest: [-0.05, 0, 0], neck: [0, 0.05, 0], head: [0, 0.1, 0],
  shL: [0.4, 0, 0.25], elL: [-1.9, 0, 0], haL: [-0.6, 0, 0],
  shR: [0.4, 0, -0.25], elR: [-1.9, 0, 0], haR: [-0.6, 0, 0],
});
def.dpalm = P(GUARD, {
  root: [0, -0.24, 0.24],
  hips: [0, -0.1, 0], spine: [0.15, 0.0, 0], chest: [0.08, 0.0, 0], neck: [0, 0.05, 0], head: [0, 0.05, 0],
  shL: [-1.5, -0.12, 0.0], elL: [-0.05, 0, 0], haL: [-1.2, 0, 0],
  shR: [-1.5, 0.12, 0.0], elR: [-0.05, 0, 0], haR: [-1.2, 0, 0],
  thL: [-1.0, 0.3, 0.1], knL: [1.1, 0, 0], ftL: [-0.1, -0.2, 0],
  thR: [0.55, 0.0, -0.08], knR: [0.15, 0, 0], ftR: [-0.5, 0.3, 0],
});
def.sweep_w = P(GUARD, {
  root: [0, -0.5, 0],
  hips: [0.15, -0.3, 0], spine: [0.5, 0, 0], chest: [0.25, -0.1, 0], neck: [-0.3, 0, 0], head: [-0.3, 0.2, 0],
  shL: [-0.7, 0.1, 0.3], elL: [-0.3, 0, 0], shR: [-0.7, -0.1, -0.3], elR: [-0.3, 0, 0],
  thL: [-1.5, 0.2, 0.35], knL: [2.3, 0, 0], ftL: [-0.8, 0, 0],
  thR: [-0.4, -0.3, -0.6], knR: [1.6, 0, 0], ftR: [-0.5, 0, 0],
});
def.sweep = P(GUARD, {
  root: [0, -0.56, 0],
  hips: [0.2, 1.1, 0], spine: [0.5, 0, 0], chest: [0.25, -0.7, 0], neck: [-0.2, -0.2, 0], head: [-0.3, -0.3, 0],
  shL: [-0.75, -0.3, 0.3], elL: [-0.3, 0, 0], shR: [-0.75, 0.2, -0.3], elR: [-0.3, 0, 0],
  thL: [-1.5, 0.0, 0.35], knL: [2.35, 0, 0], ftL: [-0.8, 0, 0],
  thR: [-1.0, -1.3, -0.1], knR: [0.08, 0, 0], ftR: [0.5, 0, 0],
});
def.over_w = P(GUARD, {
  root: [0, 0.0, -0.1],
  hips: [0, -0.2, 0], spine: [-0.2, 0, 0], chest: [-0.2, 0, 0], head: [0.2, 0.1, 0],
  shL: [-2.95, 0.0, 0.2], elL: [-0.7, 0, 0], shR: [-2.95, 0.0, -0.2], elR: [-0.7, 0, 0],
  thL: [-0.55, 0.2, 0.06], knL: [0.6, 0, 0],
});
def.over = P(GUARD, {
  root: [0, -0.28, 0.24],
  hips: [0, -0.15, 0], spine: [0.45, 0, 0], chest: [0.3, 0, 0], neck: [-0.3, 0, 0], head: [-0.3, 0.1, 0],
  shL: [-1.15, -0.25, 0.0], elL: [-0.15, 0, 0], shR: [-1.15, 0.25, 0.0], elR: [-0.15, 0, 0],
  thL: [-1.05, 0.2, 0.1], knL: [1.15, 0, 0], ftL: [-0.1, 0, 0],
  thR: [0.55, 0.0, -0.08], knR: [0.25, 0, 0], ftR: [-0.5, 0.3, 0],
});
// Finisher sequence
def.fin_grab = P(GUARD, {
  root: [0, -0.1, 0.1], hips: [0, -0.3, 0],
  shL: [-1.5, 0.2, 0.0], elL: [-0.35, 0, 0], haL: [-0.8, 0, 0],
  shR: [-0.5, 0.2, -0.3], elR: [-2.3, 0, 0],
});
def.fin_elbow = P(GUARD, {
  root: [0, -0.15, 0.12], hips: [0, 0.45, 0], spine: [0.1, 0.2, 0], chest: [0.05, 0.2, 0],
  neck: [0, -0.35, 0], head: [0, -0.35, 0],
  shR: [-1.45, -1.0, -0.4], elR: [-2.6, 0, 0],
  shL: [-1.3, 0.3, 0.1], elL: [-0.9, 0, 0],
});
def.fin_knee = P(GUARD, {
  root: [0, 0.02, 0.05], hips: [0, 0.1, 0], spine: [0.2, 0, 0], chest: [0.2, 0, 0], head: [0, -0.1, 0],
  shL: [-1.1, -0.3, 0.0], elL: [-1.0, 0, 0], shR: [-1.1, 0.3, 0.0], elR: [-1.0, 0, 0],
  thR: [-1.6, 0.1, -0.05], knR: [2.1, 0, 0], ftR: [0.5, 0, 0],
  thL: [0.05, 0.0, 0.08], knL: [0.2, 0, 0], ftL: [-0.2, 0, 0],
});
def.fin_wind = P(def.dpalm_w, { root: [0, -0.2, -0.1] });
def.fin_blast = P(def.dpalm, { root: [0, -0.3, 0.3] });

// ---------- Defense ----------
def.block = P(GUARD, {
  root: [0, -0.12, -0.02],
  hips: [0, -0.32, 0], spine: [0.16, 0.05, 0], chest: [0.1, 0.08, 0],
  neck: [0.1, 0.05, 0], head: [0.15, 0.14, 0],
  shL: [-1.4, -0.15, 0.25], elL: [-2.35, 0, 0], haL: [0, 0, 0],
  shR: [-1.35, 0.25, -0.25], elR: [-2.35, 0, 0], haR: [0, 0, 0],
});
def.blockstun = P(def.block, { root: [0, -0.16, -0.08], spine: [0.0, 0.05, 0], chest: [-0.12, 0.1, 0] });
def.parry = P(GUARD, {
  root: [0, -0.1, 0.04],
  hips: [0, -0.62, 0], spine: [0.08, 0.0, 0], chest: [0.05, -0.05, 0], neck: [0, 0.2, 0], head: [0, 0.35, 0],
  shL: [-1.45, 1.1, 0.1], elL: [-1.35, 0, 0], haL: [0.5, 0, 0],
  shR: [-0.9, 0.3, -0.2], elR: [-2.2, 0, 0],
});

// ---------- Reactions ----------
def.hit_high = P(GUARD, {
  root: [0, -0.1, -0.1],
  spine: [-0.15, 0.25, 0], chest: [-0.2, 0.25, 0.12], neck: [-0.35, 0, 0], head: [-0.3, 0.3, 0.15],
  shL: [-0.6, 0, 0.45], elL: [-1.2, 0, 0], shR: [-0.5, 0, -0.55], elR: [-1.0, 0, 0],
});
def.hit_body = P(GUARD, {
  root: [0, -0.16, -0.12],
  spine: [0.45, 0, 0], chest: [0.3, 0, 0], neck: [-0.2, 0, 0], head: [-0.25, 0.1, 0],
  shL: [-0.55, -0.3, 0.1], elL: [-1.9, 0, 0], shR: [-0.55, 0.3, -0.1], elR: [-1.9, 0, 0],
  thL: [-0.25, 0.25, 0.06], knL: [0.6, 0, 0],
});
def.stagger = P(GUARD, {
  root: [0, -0.06, -0.15],
  hips: [-0.1, -0.3, 0], spine: [-0.28, 0, 0], chest: [-0.22, 0.2, 0], neck: [-0.2, 0, 0], head: [-0.35, 0, 0],
  shL: [-1.0, 0, 1.35], elL: [-0.5, 0, 0], shR: [-1.0, 0, -1.35], elR: [-0.5, 0, 0],
  thL: [-0.65, 0.25, 0.1], knL: [0.9, 0, 0], ftL: [0.2, 0, 0],
  thR: [0.2, 0.05, -0.08], knR: [0.4, 0, 0],
});
def.dazed = P(GUARD, {
  root: [0, -0.16, 0],
  hips: [0.05, -0.2, 0], spine: [0.35, 0, 0], chest: [0.25, 0, 0.1], neck: [0.2, 0, 0], head: [0.4, 0.1, 0.2],
  shL: [0.08, 0, 0.18], elL: [-0.35, 0, 0], shR: [0.08, 0, -0.18], elR: [-0.4, 0, 0],
  thL: [-0.3, 0.1, 0.1], knL: [0.6, 0, 0], ftL: [-0.2, 0, 0], thR: [0.1, 0, -0.1], knR: [0.5, 0, 0],
});
def.fall = P(GUARD, {
  root: [0, -0.3, -0.35],
  hips: [-0.8, 0, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], head: [0.3, 0, 0],
  shL: [-1.7, 0, 0.8], elL: [-0.5, 0, 0], shR: [-1.7, 0, -0.8], elR: [-0.5, 0, 0],
  thL: [-0.9, 0.1, 0.1], knL: [0.9, 0, 0], ftL: [0, 0, 0], thR: [-0.6, 0, -0.1], knR: [0.5, 0, 0], ftR: [0, 0, 0],
});
def.down = {
  root: [0, -0.79, -0.55],
  hips: [-1.52, 0, 0], spine: [0.05, 0, 0], chest: [0.0, 0, 0], neck: [0.1, 0, 0], head: [0.2, 0.3, 0],
  shL: [-0.3, 0, 0.9], elL: [-0.5, 0, 0], shR: [-0.2, 0, -1.0], elR: [-0.3, 0, 0],
  thL: [-0.35, 0, 0.15], knL: [0.7, 0, 0], ftL: [0.3, 0, 0],
  thR: [-0.1, 0, -0.12], knR: [0.2, 0, 0], ftR: [0.6, 0, 0],
};
def.ko = P(def.down, { head: [0.0, 0.7, 0], shL: [-0.2, 0, 1.3], shR: [0.1, 0, -1.25], thL: [-0.2, 0, 0.2], knL: [0.3, 0, 0] });
def.getup_sit = P(def.down, {
  root: [0, -0.7, -0.35], hips: [-0.5, 0, 0], spine: [0.4, 0, 0], chest: [0.2, 0, 0], head: [0.1, 0, 0],
  shL: [0.6, 0, 0.3], elL: [-0.2, 0, 0], shR: [0.6, 0, -0.3], elR: [-0.2, 0, 0],
  thL: [-1.3, 0, 0.15], knL: [2.2, 0, 0], ftL: [-0.8, 0, 0], thR: [-0.6, 0, -0.1], knR: [0.6, 0, 0],
});
def.getup_kneel = P(GUARD, {
  root: [0, -0.42, 0],
  hips: [0, -0.35, 0], spine: [0.3, 0.05, 0], chest: [0.1, 0.1, 0], head: [-0.2, 0.15, 0],
  thL: [-1.45, 0.25, 0.1], knL: [1.5, 0, 0], ftL: [-0.05, -0.2, 0],
  thR: [-0.15, 0.05, -0.1], knR: [2.2, 0, 0], ftR: [-0.6, 0.3, 0],
});

// ---------- Movement ----------
def.dodge_back = P(GUARD, {
  root: [0, -0.12, -0.08],
  hips: [-0.05, -0.4, 0], spine: [-0.15, 0.05, 0], chest: [-0.2, 0.1, 0], head: [0.25, 0.15, 0],
  shL: [-1.2, -0.1, 0.25], elL: [-2.2, 0, 0], shR: [-1.0, 0.25, -0.2], elR: [-2.3, 0, 0],
  thL: [-0.65, 0.25, 0.08], knL: [0.45, 0, 0], ftL: [0.35, 0, 0],
  thR: [0.15, 0.05, -0.08], knR: [0.9, 0, 0], ftR: [-0.4, 0.4, 0],
});
def.dodge_left = P(GUARD, {
  root: [0.12, -0.2, 0],
  hips: [0, -0.4, -0.08], spine: [0.15, 0.1, -0.25], chest: [0.1, 0.12, -0.25], head: [0, 0.15, 0.3],
  shL: [-1.2, -0.1, 0.3], elL: [-2.2, 0, 0], shR: [-1.1, 0.3, -0.3], elR: [-2.3, 0, 0],
  thL: [-0.35, 0.25, 0.4], knL: [0.85, 0, 0], thR: [0.2, 0.05, 0.1], knR: [0.4, 0, 0],
});
def.dodge_right = P(GUARD, {
  root: [-0.12, -0.2, 0],
  hips: [0, -0.6, 0.08], spine: [0.15, 0.1, 0.25], chest: [0.1, 0.12, 0.25], head: [0, 0.15, -0.3],
  shL: [-1.2, -0.1, 0.3], elL: [-2.2, 0, 0], shR: [-1.1, 0.3, -0.3], elR: [-2.3, 0, 0],
  thL: [-0.35, 0.25, -0.05], knL: [0.4, 0, 0], thR: [0.2, 0.05, -0.4], knR: [0.85, 0, 0],
});
def.slip = P(GUARD, {
  root: [0, -0.36, 0.12],
  hips: [0.1, -0.3, 0], spine: [0.5, 0.25, 0.15], chest: [0.3, 0.1, 0.1], neck: [-0.3, 0, 0], head: [-0.4, 0.1, 0],
  shL: [-1.1, -0.2, 0.25], elL: [-2.2, 0, 0], shR: [-1.0, 0.3, -0.2], elR: [-2.3, 0, 0],
  thL: [-0.9, 0.25, 0.08], knL: [1.3, 0, 0], ftL: [-0.3, 0, 0],
  thR: [0.15, 0.05, -0.08], knR: [1.1, 0, 0], ftR: [-0.5, 0.4, 0],
});
def.victory = P(def.neutral, {
  root: [0, -0.02, 0],
  spine: [0.05, 0, 0], chest: [0.06, 0, 0], head: [0.12, 0, 0],
  shL: [-0.95, -0.55, 0.15], elL: [-1.45, 0, 0], haL: [0, 0, 0],
  shR: [-0.95, 0.55, -0.15], elR: [-1.45, 0, 0], haR: [0, 0, 0],
  thL: [0, 0, 0.06], thR: [0, 0, -0.06],
});

extendPoses(def, P, GUARD);
extendPoses3(def, P, GUARD);
extendPoses4(def, P, GUARD);

export const POSES = {};
for (const k in def) POSES[k] = makePose(def[k]);
export const POSE_NAMES = Object.keys(def);
