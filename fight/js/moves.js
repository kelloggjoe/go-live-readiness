// Move / frame data. All times in seconds.
// startup: time until the first hit becomes active; active: hit window; recovery: time after active.
// range: reach from the attacker's centre; arc: half-angle (rad) of the hit cone.
// dmg: health damage on hit; struct: structure (posture) damage on block (on hit it applies at 60%).
// chainAt: earliest time the next attack in a string can start (cancel point).
// knockdown/launch: puts the target on the floor. unblockable: must be avoided.
import { clip } from './anim.js';

const M = {};

function strike(id, o) {
  const s = o.startup, a = o.active, r = o.recovery;
  const total = s + a + r;
  const m = {
    id, name: o.name ?? id, startup: s, active: a, recovery: r, total,
    dmg: o.dmg, struct: o.struct, range: o.range ?? 1.6, arc: o.arc ?? 0.85,
    lunge: o.lunge ?? 0.45, track: o.track ?? 9, height: o.height ?? 'high',
    hitstun: o.hitstun ?? 0.36, blockstun: o.blockstun ?? (o.heavy ? 0.26 : 0.13), knockback: o.knockback ?? 1.6,
    knockdown: !!o.knockdown, unblockable: !!o.unblockable, hitstop: o.hitstop ?? 0.065,
    limb: o.limb ?? 'haL', heavy: !!o.heavy, light: !!o.light,
    chainAt: o.chainAt ?? s + a, cancelRecoveryAt: o.cancelRecoveryAt ?? s + a + r * 0.45,
    hits: o.hits ?? [{ t0: s, t1: s + a }], shake: o.shake ?? (o.heavy ? 0.45 : 0.22),
    sfx: o.sfx ?? (o.heavy ? 'heavy' : 'light'), react: o.react ?? (o.height === 'mid' ? 'hit_body' : 'hit_high'),
    whoosh: o.whoosh ?? (o.heavy ? 0.8 : 0.45), chargeable: !!o.chargeable, finisher: !!o.finisher,
    trail: o.trail ?? 1,
  };
  const keys = o.keys ?? [
    [0, o.wind],
    [s * 0.62, o.wind, 'outCubic'],
    [s, o.pose, 'snap'],
    [s + a + r * 0.3, o.pose, 'lin'],
    [total, o.recover ?? 'guard', 'inOut'],
  ];
  m.clip = clip(keys);
  m.fadeIn = o.fadeIn ?? Math.max(0.035, s * 0.55);
  M[id] = m;
  return m;
}

// ---------------- Player kit ----------------
strike('jab', { name: 'Jab', light: true, startup: 0.09, active: 0.06, recovery: 0.17, dmg: 5, struct: 6,
  range: 1.55, lunge: 0.4, wind: 'jab_w', pose: 'jab', limb: 'haL', hitstun: 0.34 });
strike('cross', { name: 'Cross', light: true, startup: 0.1, active: 0.06, recovery: 0.19, dmg: 6, struct: 7,
  range: 1.6, lunge: 0.45, wind: 'cross_w', pose: 'cross', limb: 'haR', hitstun: 0.34 });
strike('hook', { name: 'Hook', light: true, startup: 0.12, active: 0.07, recovery: 0.2, dmg: 7, struct: 9,
  range: 1.45, arc: 1.1, lunge: 0.4, wind: 'hook_w', pose: 'hook', limb: 'haL', hitstun: 0.38 });
strike('roundhouse', { name: 'Roundhouse', light: true, startup: 0.16, active: 0.08, recovery: 0.3, dmg: 11, struct: 14,
  range: 1.85, arc: 1.2, lunge: 0.5, wind: 'round_w', pose: 'round', limb: 'ftR', hitstun: 0.5,
  knockback: 4.2, hitstop: 0.09, shake: 0.4, sfx: 'heavy', whoosh: 0.75 });

strike('palm', { name: 'Iron Palm', heavy: true, chargeable: true, startup: 0.22, active: 0.08, recovery: 0.3,
  dmg: 11, struct: 22, range: 1.7, lunge: 0.7, wind: 'palm_w', pose: 'palm', limb: 'haR', height: 'mid',
  hitstun: 0.48, blockstun: 0.32, knockback: 4.8, hitstop: 0.1 });
strike('chargedpalm', { name: 'Charged Palm', heavy: true, startup: 0.12, active: 0.09, recovery: 0.4,
  dmg: 16, struct: 60, range: 1.85, lunge: 0.9, wind: 'charge', pose: 'charged_palm', limb: 'haR', height: 'mid',
  hitstun: 0.6, blockstun: 0.45, knockback: 7.5, knockdown: true, hitstop: 0.14, shake: 0.8, fadeIn: 0.03,
  guardCrush: true });
strike('frontkick', { name: 'Push Kick', heavy: true, startup: 0.17, active: 0.08, recovery: 0.3, dmg: 9, struct: 18,
  range: 1.85, lunge: 0.45, wind: 'fkick_w', pose: 'fkick', limb: 'ftL', height: 'mid', hitstun: 0.5,
  blockstun: 0.3, knockback: 6.5, hitstop: 0.09 });
strike('backfist', { name: 'Spinning Backfist', heavy: true, startup: 0.24, active: 0.08, recovery: 0.3, dmg: 13, struct: 26,
  range: 1.75, arc: 1.2, lunge: 0.6, limb: 'haR', hitstun: 0.55, blockstun: 0.34, knockback: 4.0, hitstop: 0.11,
  keys: [[0, 'spin_w'], [0.08, 'spin_w', 'outCubic'], [0.17, 'spin_mid', 'in'], [0.24, 'spin', 'snap'],
    [0.38, 'spin', 'lin'], [0.62, 'guard_spin', 'inOut']], fadeIn: 0.06 });
strike('doublepalm', { name: 'Twin Dragon Palm', heavy: true, startup: 0.2, active: 0.08, recovery: 0.36, dmg: 14, struct: 30,
  range: 1.7, lunge: 0.6, wind: 'dpalm_w', pose: 'dpalm', limb: 'haL', height: 'mid', hitstun: 0.6, blockstun: 0.36,
  knockback: 7, knockdown: true, hitstop: 0.13, shake: 0.7, trail: 2 });
strike('sweep', { name: 'Low Sweep', heavy: true, startup: 0.2, active: 0.1, recovery: 0.34, dmg: 8, struct: 16,
  range: 1.9, arc: 1.3, lunge: 0.35, wind: 'sweep_w', pose: 'sweep', limb: 'ftR', height: 'low',
  hitstun: 0.5, knockback: 1.2, knockdown: true, hitstop: 0.09, recover: 'getup_kneel' });
strike('finisher', { name: 'Takedown', heavy: true, finisher: true, startup: 0.28, active: 0.05, recovery: 0.4,
  dmg: 6, struct: 0, range: 2.6, arc: 3.2, lunge: 0, limb: 'elR', hitstop: 0.08,
  hits: [{ t0: 0.28, t1: 0.33, dmg: 6, limb: 'elR' }, { t0: 0.58, t1: 0.63, dmg: 6, limb: 'knR' }, { t0: 1.0, t1: 1.05, dmg: 20, limb: 'haL', final: true }],
  keys: [[0, 'fin_grab'], [0.16, 'fin_grab', 'outCubic'], [0.28, 'fin_elbow', 'snap'], [0.42, 'fin_elbow', 'lin'],
    [0.58, 'fin_knee', 'snap'], [0.72, 'fin_knee', 'lin'], [0.88, 'fin_wind', 'outCubic'], [1.0, 'fin_blast', 'snap'],
    [1.2, 'fin_blast', 'lin'], [1.45, 'guard', 'inOut']], fadeIn: 0.08 });
M.finisher.total = 1.45; M.finisher.recovery = 0.4;

// ---------------- Opponent kit (slower, more readable) ----------------
strike('e_jab', { name: 'Jab', light: true, startup: 0.17, active: 0.06, recovery: 0.24, dmg: 6, struct: 8,
  range: 1.6, lunge: 0.55, wind: 'jab_w', pose: 'jab', limb: 'haL', hitstun: 0.36, chainAt: 0.25 });
strike('e_cross', { name: 'Cross', light: true, startup: 0.19, active: 0.07, recovery: 0.26, dmg: 8, struct: 10,
  range: 1.65, lunge: 0.55, wind: 'cross_w', pose: 'cross', limb: 'haR', hitstun: 0.38, chainAt: 0.28 });
strike('e_hook', { name: 'Hook', light: true, startup: 0.2, active: 0.07, recovery: 0.26, dmg: 8, struct: 11,
  range: 1.5, arc: 1.1, lunge: 0.5, wind: 'hook_w', pose: 'hook', limb: 'haL', hitstun: 0.4, chainAt: 0.3 });
strike('e_round', { name: 'Roundhouse', heavy: true, startup: 0.3, active: 0.09, recovery: 0.38, dmg: 13, struct: 20,
  range: 1.9, arc: 1.2, lunge: 0.6, wind: 'round_w', pose: 'round', limb: 'ftR', hitstun: 0.5, knockback: 4.5, hitstop: 0.1 });
strike('e_palm', { name: 'Rushing Palm', heavy: true, startup: 0.36, active: 0.09, recovery: 0.4, dmg: 12, struct: 30,
  range: 1.75, lunge: 2.4, track: 6, wind: 'palm_w', pose: 'palm', limb: 'haR', height: 'mid', hitstun: 0.5,
  blockstun: 0.36, knockback: 5, hitstop: 0.11 });
strike('e_over', { name: 'Hammer Fist', heavy: true, unblockable: true, startup: 0.52, active: 0.09, recovery: 0.45,
  dmg: 17, struct: 30, range: 1.75, arc: 0.9, lunge: 0.9, track: 5, wind: 'over_w', pose: 'over', limb: 'haL', height: 'high',
  hitstun: 0.6, knockback: 3, knockdown: true, hitstop: 0.14, shake: 0.75, trail: 2 });
strike('e_sweep', { name: 'Low Sweep', heavy: true, unblockable: true, startup: 0.44, active: 0.1, recovery: 0.4,
  dmg: 10, struct: 20, range: 1.95, arc: 1.3, lunge: 0.6, track: 6, wind: 'sweep_w', pose: 'sweep', limb: 'ftR',
  height: 'low', hitstun: 0.5, knockdown: true, hitstop: 0.1, recover: 'getup_kneel' });
strike('e_kick', { name: 'Push Kick', heavy: true, startup: 0.28, active: 0.08, recovery: 0.36, dmg: 10, struct: 24,
  range: 1.9, lunge: 0.5, wind: 'fkick_w', pose: 'fkick', limb: 'ftL', height: 'mid', hitstun: 0.5, blockstun: 0.34,
  knockback: 6.5, hitstop: 0.1 });

export const MOVES = M;
export const LIGHT_STRING = ['jab', 'cross', 'hook', 'roundhouse'];
export const HEAVY_ENDERS = { 0: 'palm', 1: 'frontkick', 2: 'backfist', 3: 'doublepalm' };

// Non-attack clips
export const CLIPS = {
  guard: clip([[0, 'guard']]),
  block: clip([[0, 'block']]),
  blockstun: clip([[0, 'blockstun'], [0.06, 'blockstun', 'snap'], [0.22, 'block', 'inOut']]),
  parry: clip([[0, 'parry'], [0.1, 'parry', 'lin'], [0.3, 'guard', 'inOut']]),
  hit_high: clip([[0, 'hit_high'], [0.12, 'hit_high', 'lin'], [0.36, 'guard', 'inOut']]),
  hit_body: clip([[0, 'hit_body'], [0.14, 'hit_body', 'lin'], [0.4, 'guard', 'inOut']]),
  stagger: clip([[0, 'stagger'], [0.35, 'stagger', 'lin'], [0.6, 'guard', 'inOut']]),
  dazed: clip([[0, 'stagger'], [0.25, 'dazed', 'inOut'], [2.0, 'dazed']]),
  knockdown: clip([[0, 'fall'], [0.3, 'down', 'in'], [0.38, 'down', 'lin']]),
  getup: clip([[0, 'down'], [0.18, 'getup_sit', 'inOut'], [0.36, 'getup_kneel', 'inOut'], [0.55, 'guard', 'inOut']]),
  techroll: clip([[0, 'down'], [0.12, 'getup_sit', 'out'], [0.26, 'dodge_back', 'inOut'], [0.4, 'guard', 'inOut']]),
  ko: clip([[0, 'fall'], [0.35, 'ko', 'in'], [0.45, 'ko', 'lin']]),
  dodge_back: clip([[0, 'dodge_back'], [0.2, 'dodge_back', 'lin'], [0.34, 'guard', 'inOut']]),
  dodge_left: clip([[0, 'dodge_left'], [0.2, 'dodge_left', 'lin'], [0.34, 'guard', 'inOut']]),
  dodge_right: clip([[0, 'dodge_right'], [0.2, 'dodge_right', 'lin'], [0.34, 'guard', 'inOut']]),
  slip: clip([[0, 'slip'], [0.2, 'slip', 'lin'], [0.34, 'guard', 'inOut']]),
  charge: clip([[0, 'charge']]),
  finished: clip([[0, 'hit_high'], [0.28, 'hit_high'], [0.33, 'hit_body', 'snap'], [0.58, 'hit_body'],
    [0.63, 'dazed', 'snap'], [1.0, 'dazed'], [1.05, 'fall', 'snap'], [1.3, 'down', 'in'], [1.4, 'down']]),
  victory: clip([[0, 'guard'], [0.5, 'neutral', 'inOut'], [1.0, 'victory', 'inOut'], [2.0, 'victory']]),
};
