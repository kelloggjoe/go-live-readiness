// Move / frame data. All times in seconds.
// startup: time until the first hit becomes active; active: hit window; recovery: time after active.
// range: reach from the attacker's centre; arc: half-angle (rad) of the hit cone.
// dmg: health damage on hit; struct: structure (posture) damage on block (on hit it applies at 60%).
// chainAt: earliest time the next attack in a string can start (cancel point).
// knockdown/launch: puts the target on the floor. unblockable: must be avoided.
import { clip } from './anim.js';
import { POSES } from './poses.js';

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
    grab: !!o.grab, paired: !!o.paired,
    trail: o.trail ?? 1, downFront: !!o.downFront, air: !!o.air, counterOnly: !!o.counterOnly,
    guardCrush: !!o.guardCrush, focus: !!o.focus, otg: !!o.otg, wallBonus: o.wallBonus ?? 0,
  };
  // default timeline: coil -> snap to impact -> slight overshoot -> settle -> recover to guard
  let keys = o.keys;
  if (!keys) {
    const PS = POSES[o.pose], PW = POSES[o.wind] ?? POSES.guard;
    const over = PS ? PS.map((v, i) => v + (v - PW[i]) * (o.overshoot ?? 0.06)) : o.pose;
    keys = [
      [0, o.wind],
      [s * 0.62, o.wind, 'outCubic'],
      [s, o.pose, 'snap'],
      [s + a * 0.7, over, 'out'],
      [s + a + r * 0.32, o.pose, 'inOut'],
      [total, o.recover ?? 'guard', 'inOut'],
    ];
  }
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
  range: 1.45, arc: 1.1, lunge: 0.4, wind: 'hook_w', pose: 'hook', limb: 'haL', hitstun: 0.38, react: 'hit_left' });
strike('roundhouse', { name: 'Roundhouse', light: true, startup: 0.16, active: 0.08, recovery: 0.3, dmg: 11, struct: 14,
  range: 1.85, arc: 1.2, lunge: 0.5, wind: 'round_w', pose: 'round', limb: 'ftR', hitstun: 0.5, react: 'hit_right',
  knockback: 4.2, hitstop: 0.09, shake: 0.4, sfx: 'heavy', whoosh: 0.75 });

strike('palm', { name: 'Iron Palm', heavy: true, chargeable: true, startup: 0.22, active: 0.08, recovery: 0.3,
  dmg: 11, struct: 22, range: 1.7, lunge: 0.7, wind: 'palm_w', pose: 'palm', limb: 'haR', height: 'mid', react: 'stagger_back',
  hitstun: 0.48, blockstun: 0.32, knockback: 4.8, hitstop: 0.1 });
strike('chargedpalm', { name: 'Charged Palm', heavy: true, startup: 0.12, active: 0.09, recovery: 0.4,
  dmg: 16, struct: 60, range: 1.85, lunge: 0.9, wind: 'charge', pose: 'charged_palm', limb: 'haR', height: 'mid',
  hitstun: 0.6, blockstun: 0.45, knockback: 7.5, knockdown: true, hitstop: 0.14, shake: 0.8, fadeIn: 0.03,
  guardCrush: true });
strike('frontkick', { name: 'Push Kick', heavy: true, startup: 0.17, active: 0.08, recovery: 0.3, dmg: 9, struct: 18,
  range: 1.85, lunge: 0.45, wind: 'fkick_w', pose: 'fkick', limb: 'ftL', height: 'mid', hitstun: 0.5, react: 'stagger_back',
  blockstun: 0.3, knockback: 6.5, hitstop: 0.09 });
strike('backfist', { name: 'Spinning Backfist', heavy: true, startup: 0.24, active: 0.08, recovery: 0.3, dmg: 13, struct: 26,
  range: 1.75, arc: 1.2, lunge: 0.6, limb: 'haR', hitstun: 0.55, react: 'hit_spin', blockstun: 0.34, knockback: 4.0, hitstop: 0.11,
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
  range: 1.5, arc: 1.1, lunge: 0.5, wind: 'hook_w', pose: 'hook', limb: 'haL', hitstun: 0.4, chainAt: 0.3, react: 'hit_left' });
strike('e_round', { name: 'Roundhouse', heavy: true, startup: 0.3, active: 0.09, recovery: 0.38, dmg: 13, struct: 20,
  range: 1.9, arc: 1.2, lunge: 0.6, wind: 'round_w', pose: 'round', limb: 'ftR', hitstun: 0.5, knockback: 4.5, react: 'hit_spin', hitstop: 0.1 });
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

// ---------------- Iteration 2: branch / counter / gap-closer kit ----------------
strike('lunge', { name: 'Stepping Straight', light: true, startup: 0.15, active: 0.06, recovery: 0.22, dmg: 7, struct: 9,
  range: 1.75, lunge: 1.7, track: 8, wind: 'lunge_w', pose: 'lunge', limb: 'haL', hitstun: 0.38 });
strike('elbow', { name: 'Rising Elbow', light: true, startup: 0.11, active: 0.06, recovery: 0.21, dmg: 8, struct: 12,
  range: 1.3, arc: 1.0, lunge: 0.6, wind: 'elbow_w', pose: 'elbow', limb: 'elR', hitstun: 0.4, react: 'hit_right' });
strike('knee', { name: 'Clinch Knee', light: true, startup: 0.12, active: 0.07, recovery: 0.24, dmg: 9, struct: 14,
  range: 1.25, lunge: 0.6, wind: 'knee_w', pose: 'knee', limb: 'knR', height: 'mid', hitstun: 0.42 });
strike('axe', { name: 'Axe Kick', heavy: true, startup: 0.27, active: 0.08, recovery: 0.36, dmg: 15, struct: 32,
  range: 1.7, lunge: 0.5, wind: 'axe_w', pose: 'axe', limb: 'ftL', hitstun: 0.6, knockback: 2.5, knockdown: true,
  downFront: true, hitstop: 0.13, shake: 0.7, trail: 2 });
strike('fknee', { name: 'Flying Knee', heavy: true, air: true, startup: 0.25, active: 0.09, recovery: 0.32, dmg: 12, struct: 26,
  range: 1.6, lunge: 2.4, track: 7, wind: 'fknee_w', pose: 'fknee', limb: 'knR', height: 'mid', hitstun: 0.5, recover: 'land',
  knockback: 5, react: 'stagger_back', hitstop: 0.11 });
strike('upper', { name: 'Uppercut', light: true, startup: 0.1, active: 0.07, recovery: 0.24, dmg: 9, struct: 14,
  range: 1.35, lunge: 0.55, wind: 'upper_w', pose: 'upper', limb: 'haR', hitstun: 0.48, react: 'stagger_back' });
strike('bhook', { name: 'Liver Hook', light: true, startup: 0.11, active: 0.07, recovery: 0.22, dmg: 8, struct: 13,
  range: 1.4, arc: 1.1, lunge: 0.5, wind: 'bhook_w', pose: 'bhook', limb: 'haL', height: 'mid', hitstun: 0.44, react: 'hit_body' });
strike('dash_elbow', { name: 'Slipping Elbow', light: true, startup: 0.13, active: 0.06, recovery: 0.24, dmg: 10, struct: 16,
  range: 1.4, lunge: 1.0, wind: 'slip', pose: 'dash_elbow', limb: 'elR', hitstun: 0.46, react: 'hit_spin' });
strike('riposte', { name: 'Riposte Palm', light: true, startup: 0.07, active: 0.06, recovery: 0.2, dmg: 8, struct: 14,
  range: 1.5, lunge: 0.45, wind: 'parry', pose: 'riposte', limb: 'haL', height: 'mid', hitstun: 0.44, react: 'hit_body' });

strike('e_upper', { name: 'Uppercut', light: true, startup: 0.21, active: 0.07, recovery: 0.28, dmg: 9, struct: 12,
  range: 1.4, lunge: 0.65, wind: 'upper_w', pose: 'upper', limb: 'haR', hitstun: 0.44, chainAt: 0.3, react: 'stagger_back' });
strike('e_elbow', { name: 'Elbow', light: true, startup: 0.19, active: 0.06, recovery: 0.26, dmg: 9, struct: 12,
  range: 1.35, lunge: 0.7, wind: 'elbow_w', pose: 'elbow', limb: 'elR', hitstun: 0.4, chainAt: 0.28, react: 'hit_right' });
strike('e_knee', { name: 'Knee', light: true, startup: 0.2, active: 0.07, recovery: 0.3, dmg: 10, struct: 14,
  range: 1.3, lunge: 0.7, wind: 'knee_w', pose: 'knee', limb: 'knR', height: 'mid', hitstun: 0.42, chainAt: 0.3 });
strike('e_lowkick', { name: 'Low Kick', light: true, startup: 0.24, active: 0.08, recovery: 0.3, dmg: 8, struct: 10,
  range: 1.75, arc: 1.1, lunge: 0.5, wind: 'lowkick_w', pose: 'lowkick', limb: 'ftR', height: 'low', hitstun: 0.44,
  chainAt: 0.34, react: 'hit_low' });
strike('e_lunge', { name: 'Lunging Jab', light: true, startup: 0.24, active: 0.07, recovery: 0.26, dmg: 7, struct: 9,
  range: 1.75, lunge: 2.0, track: 7, wind: 'lunge_w', pose: 'lunge', limb: 'haL', hitstun: 0.38, chainAt: 0.33 });
strike('e_sbk', { name: 'Spinning Back Kick', heavy: true, startup: 0.36, active: 0.09, recovery: 0.42, dmg: 14, struct: 26,
  range: 1.95, arc: 0.9, lunge: 0.6, limb: 'ftR', height: 'mid', hitstun: 0.55, knockback: 6.5, hitstop: 0.12, react: 'stagger_back',
  keys: [[0, 'sbk_w'], [0.14, 'sbk_w', 'outCubic'], [0.28, 'sbk_mid', 'in'], [0.36, 'sbk', 'snap'], [0.5, 'sbk', 'lin'],
    [0.87, 'guard_spin', 'inOut']], fadeIn: 0.08 });
strike('e_slam', { name: 'Double Hammer', heavy: true, unblockable: true, startup: 0.55, active: 0.09, recovery: 0.46,
  dmg: 18, struct: 30, range: 1.7, arc: 0.9, lunge: 1.0, track: 5, wind: 'slam_w', pose: 'slam', limb: 'haL',
  hitstun: 0.6, knockback: 2.5, knockdown: true, downFront: true, hitstop: 0.14, shake: 0.8, trail: 2 });

// ---------------- Iteration 3: throws, spinning enders, wide kicks ----------------
// Grab: a short-range reach. If it connects with a fighter who is not attacking or dodging,
// it turns into the paired 'throw_exec' (see fighter.js). Beats blocking; loses to strikes.
strike('grab', { name: 'Grab', grab: true, startup: 0.13, active: 0.08, recovery: 0.36, dmg: 0, struct: 0,
  range: 1.35, arc: 0.8, lunge: 0.8, wind: 'guard', pose: 'grab_reach', limb: 'haL', trail: 0, whoosh: 0.3, overshoot: 0.02 });
strike('e_grab', { name: 'Grab', grab: true, startup: 0.3, active: 0.09, recovery: 0.45, dmg: 0, struct: 0,
  range: 1.4, arc: 0.8, lunge: 1.1, track: 6, wind: 'guard', pose: 'grab_reach', limb: 'haL', trail: 0, whoosh: 0.3, overshoot: 0.02 });
strike('throw_exec', { name: 'Hip Throw', paired: true, finisher: true, startup: 0.5, active: 0.05, recovery: 0.45, dmg: 0, struct: 0,
  range: 2, arc: 3.2, lunge: 0, limb: 'haR', hitstop: 0.12,
  hits: [{ t0: 0.6, t1: 0.65, dmg: 14, limb: 'haR', final: true, toss: true }],
  keys: [[0, 'grab_hold'], [0.34, 'grab_hold', 'lin'], [0.5, 'throw_turn', 'inOut'], [0.62, 'throw_toss', 'snap'],
    [0.8, 'throw_toss', 'lin'], [1.1, 'guard', 'inOut']], fadeIn: 0.05 });
M.throw_exec.total = 1.1;
strike('spinheel', { name: 'Spinning Heel Kick', heavy: true, startup: 0.27, active: 0.09, recovery: 0.4, dmg: 16, struct: 34,
  range: 1.95, arc: 1.3, lunge: 0.7, limb: 'ftR', hitstun: 0.6, knockback: 4.5, knockdown: true, hitstop: 0.14, shake: 0.75,
  react: 'hit_spin', trail: 2,
  keys: [[0, 'spinheel_w'], [0.1, 'spinheel_w', 'outCubic'], [0.2, 'spinheel_mid', 'in'], [0.27, 'spinheel', 'snap'],
    [0.38, 'spinheel', 'lin'], [0.56, 'guard_spin', 'inOut'], [0.76, 'guard', 'inOut']], fadeIn: 0.06 });
strike('crescent', { name: 'Crescent Kick', heavy: true, startup: 0.2, active: 0.1, recovery: 0.32, dmg: 11, struct: 22,
  range: 1.85, arc: 1.7, lunge: 0.5, wind: 'crescent_w', pose: 'crescent', limb: 'ftL', hitstun: 0.5, knockback: 3,
  react: 'hit_right', hitstop: 0.1, overshoot: 0.1 });
strike('p_lowkick', { name: 'Low Kick', light: true, startup: 0.12, active: 0.07, recovery: 0.24, dmg: 6, struct: 8,
  range: 1.7, arc: 1.1, lunge: 0.3, wind: 'lowkick_w', pose: 'lowkick', limb: 'ftR', height: 'low', hitstun: 0.4, react: 'hit_low' });

strike('e_backfist', { name: 'Spinning Backfist', heavy: true, startup: 0.32, active: 0.08, recovery: 0.36, dmg: 12, struct: 24,
  range: 1.8, arc: 1.1, lunge: 0.7, limb: 'haL', hitstun: 0.5, knockback: 3.5, react: 'hit_spin', hitstop: 0.1,
  keys: [[0, 'spin_w'], [0.16, 'spin_w', 'outCubic'], [0.26, 'spin_mid', 'in'], [0.32, 'spin', 'snap'], [0.44, 'spin', 'lin'],
    [0.62, 'guard_spin', 'inOut'], [0.76, 'guard', 'inOut']], fadeIn: 0.08 });
strike('e_spinheel', { name: 'Spinning Heel Kick', heavy: true, startup: 0.38, active: 0.09, recovery: 0.46, dmg: 15, struct: 28,
  range: 1.95, arc: 1.2, lunge: 0.7, limb: 'ftR', hitstun: 0.6, knockback: 4.5, knockdown: true, hitstop: 0.13, shake: 0.7,
  react: 'hit_spin', trail: 2,
  keys: [[0, 'spinheel_w'], [0.16, 'spinheel_w', 'outCubic'], [0.3, 'spinheel_mid', 'in'], [0.38, 'spinheel', 'snap'],
    [0.5, 'spinheel', 'lin'], [0.7, 'guard_spin', 'inOut'], [0.93, 'guard', 'inOut']], fadeIn: 0.08 });

// ---------------- Iteration 4: chain punches, side kick, shoulder charge, aerials, ground and focus strikes ----------------
// Multi-hit moves list every hit; follow-up hits are marked sub (they don't add to combo-breaker or named-combo counts).
strike('flurry', { name: 'Chain Punches', light: true, startup: 0.08, active: 0.3, recovery: 0.2, dmg: 3, struct: 5,
  range: 1.5, lunge: 0.7, limb: 'haL', hitstun: 0.3, hitstop: 0.04, shake: 0.12, whoosh: 0.35, chainAt: 0.42,
  hits: [{ t0: 0.08, t1: 0.11, limb: 'haL' }, { t0: 0.16, t1: 0.19, limb: 'haR', sub: true },
    { t0: 0.24, t1: 0.27, limb: 'haL', sub: true }, { t0: 0.33, t1: 0.37, dmg: 5, limb: 'haR', sub: true, react: 'hit_gut', last: true }],
  keys: [[0, 'flurry_w'], [0.08, 'flurry_a', 'snap'], [0.12, 'flurry_w', 'lin'], [0.16, 'flurry_b', 'snap'], [0.2, 'flurry_w', 'lin'],
    [0.24, 'flurry_a', 'snap'], [0.28, 'flurry_w', 'lin'], [0.33, 'flurry_b', 'snap'], [0.42, 'flurry_b', 'lin'], [0.58, 'guard', 'inOut']],
  fadeIn: 0.04 });
strike('sidekick', { name: 'Side Kick', heavy: true, startup: 0.21, active: 0.08, recovery: 0.34, dmg: 13, struct: 26,
  range: 1.95, lunge: 0.6, wind: 'sidekick_w', pose: 'sidekick', limb: 'ftR', height: 'mid', hitstun: 0.55, react: 'stagger_back',
  knockback: 8.5, hitstop: 0.12, shake: 0.6, wallBonus: 1 });
strike('shoulder', { name: 'Shoulder Charge', heavy: true, startup: 0.19, active: 0.1, recovery: 0.34, dmg: 10, struct: 30,
  range: 1.4, arc: 1.0, lunge: 2.3, track: 8, wind: 'shoulder_w', pose: 'shoulder', limb: 'elL', height: 'mid', hitstun: 0.55,
  react: 'stagger_back', knockback: 7.5, guardCrush: true, hitstop: 0.11, shake: 0.55, trail: 0, wallBonus: 1 });
strike('hammer', { name: 'Hammer Fist', heavy: true, startup: 0.23, active: 0.08, recovery: 0.36, dmg: 15, struct: 30,
  range: 1.6, lunge: 0.5, wind: 'hammer_w', pose: 'hammer', limb: 'haR', hitstun: 0.6, knockback: 2.5, knockdown: true,
  downFront: true, hitstop: 0.13, shake: 0.7, trail: 2 });
strike('double_kick', { name: 'Switch Double Kick', startup: 0.14, active: 0.29, recovery: 0.29, dmg: 6, struct: 10,
  range: 1.8, arc: 1.2, lunge: 0.4, limb: 'ftR', height: 'low', hitstun: 0.42, react: 'hit_low', sfx: 'heavy', whoosh: 0.6, chainAt: 0.5,
  hits: [{ t0: 0.14, t1: 0.2, limb: 'ftR' }, { t0: 0.36, t1: 0.43, dmg: 9, limb: 'ftL', sub: true, height: 'high', react: 'hit_right' }],
  keys: [[0, 'lowkick_w'], [0.08, 'lowkick_w', 'outCubic'], [0.14, 'dkick_a', 'snap'], [0.22, 'dkick_a', 'lin'], [0.36, 'dkick_b', 'snap'],
    [0.46, 'dkick_b', 'lin'], [0.72, 'guard', 'inOut']], fadeIn: 0.05 });
strike('tornado', { name: 'Tornado Kick', heavy: true, air: true, startup: 0.3, active: 0.09, recovery: 0.4, dmg: 17, struct: 34,
  range: 1.95, arc: 1.3, lunge: 1.0, track: 8, limb: 'ftR', hitstun: 0.6, knockback: 5, knockdown: true, hitstop: 0.15, shake: 0.8,
  react: 'hit_spin', trail: 2,
  keys: [[0, 'tornado_w'], [0.12, 'tornado_w', 'outCubic'], [0.22, 'tornado_mid', 'in'], [0.3, 'tornado', 'snap'],
    [0.42, 'tornado', 'lin'], [0.58, 'guard_spin', 'inOut'], [0.79, 'guard', 'inOut']], fadeIn: 0.06 });
// ground attack: the only thing that hits a fighter who is down (once per knockdown)
strike('stomp', { name: 'Ground Stomp', heavy: true, otg: true, startup: 0.2, active: 0.08, recovery: 0.32, dmg: 10, struct: 0,
  range: 1.7, arc: 1.3, lunge: 0.7, wind: 'stomp_w', pose: 'stomp', limb: 'ftR', height: 'low', hitstop: 0.12, shake: 0.6, trail: 0 });
// focus strikes: spend a focus bar; fast, cannot be blocked or parried (dodge or avoid them)
strike('f_throat', { name: 'Throat Strike', focus: true, unblockable: true, startup: 0.1, active: 0.07, recovery: 0.3, dmg: 8, struct: 55,
  range: 1.75, lunge: 1.1, track: 12, limb: 'haR', hitstun: 0.6, react: 'stagger_back', knockback: 3, hitstop: 0.16, shake: 0.6,
  keys: [[0, 'f_ready'], [0.06, 'f_ready', 'outCubic'], [0.1, 'f_throat', 'snap'], [0.2, 'f_throat', 'lin'], [0.47, 'guard', 'inOut']],
  fadeIn: 0.03, trail: 2 });
strike('f_legs', { name: 'Knee Breaker', focus: true, unblockable: true, startup: 0.12, active: 0.08, recovery: 0.32, dmg: 10, struct: 25,
  range: 1.75, lunge: 0.9, track: 12, limb: 'ftL', height: 'low', hitstun: 0.6, knockdown: true, downFront: true, knockback: 2,
  hitstop: 0.16, shake: 0.7,
  keys: [[0, 'f_ready'], [0.07, 'f_ready', 'outCubic'], [0.12, 'f_legs', 'snap'], [0.24, 'f_legs', 'lin'], [0.52, 'guard', 'inOut']],
  fadeIn: 0.03, trail: 2 });

strike('e_sidekick', { name: 'Side Kick', heavy: true, startup: 0.3, active: 0.08, recovery: 0.4, dmg: 12, struct: 24,
  range: 1.95, lunge: 0.7, wind: 'sidekick_w', pose: 'sidekick', limb: 'ftR', height: 'mid', hitstun: 0.55, react: 'stagger_back',
  knockback: 8, hitstop: 0.12, shake: 0.6, wallBonus: 1 });
strike('e_shoulder', { name: 'Shoulder Charge', heavy: true, startup: 0.3, active: 0.1, recovery: 0.4, dmg: 11, struct: 32,
  range: 1.45, arc: 1.0, lunge: 3.0, track: 6, wind: 'shoulder_w', pose: 'shoulder', limb: 'elL', height: 'mid', hitstun: 0.55,
  react: 'stagger_back', knockback: 7.5, guardCrush: true, hitstop: 0.11, shake: 0.55, trail: 0, wallBonus: 1 });
strike('e_hammer', { name: 'Hammer Fist', heavy: true, startup: 0.32, active: 0.08, recovery: 0.4, dmg: 14, struct: 28,
  range: 1.6, lunge: 0.6, wind: 'hammer_w', pose: 'hammer', limb: 'haR', hitstun: 0.6, knockback: 2.5, knockdown: true,
  downFront: true, hitstop: 0.13, shake: 0.7, trail: 2 });
strike('e_flurry', { name: 'Chain Punches', light: true, startup: 0.14, active: 0.3, recovery: 0.24, dmg: 3, struct: 6,
  range: 1.5, lunge: 0.8, limb: 'haL', hitstun: 0.3, hitstop: 0.04, shake: 0.12, whoosh: 0.35, chainAt: 0.48,
  hits: [{ t0: 0.14, t1: 0.17, limb: 'haL' }, { t0: 0.22, t1: 0.25, limb: 'haR', sub: true },
    { t0: 0.3, t1: 0.33, limb: 'haL', sub: true }, { t0: 0.39, t1: 0.43, dmg: 5, limb: 'haR', sub: true, react: 'hit_gut', last: true }],
  keys: [[0, 'flurry_w'], [0.14, 'flurry_a', 'snap'], [0.18, 'flurry_w', 'lin'], [0.22, 'flurry_b', 'snap'], [0.26, 'flurry_w', 'lin'],
    [0.3, 'flurry_a', 'snap'], [0.34, 'flurry_w', 'lin'], [0.39, 'flurry_b', 'snap'], [0.48, 'flurry_b', 'lin'], [0.68, 'guard', 'inOut']],
  fadeIn: 0.06 });

// body blows fold the target over
for (const id of ['knee', 'e_knee', 'bhook']) M[id].react = 'hit_gut';
// the hammer fist and sweep unblockables are avoidable by height: duck the hammer, hop the sweep
M.e_over.height = 'high'; M.e_slam.height = 'high';

export const MOVES = M;

// Player combo tree. Each node is the move just performed (or 'root').
// light/heavy: next move; pause: next move if the light comes after a deliberate beat.
export const TREE = {
  root: { light: 'jab', heavy: 'palm', fwdLight: 'lunge', fwdHeavy: 'fknee', fwdHeavyNear: 'shoulder', backHeavy: 'sweep',
    backLight: 'p_lowkick', sideHeavy: 'crescent', blockLight: 'grab', ground: 'stomp' },
  jab: { light: 'cross', heavy: 'frontkick', pause: 'elbow' },
  cross: { light: 'hook', heavy: 'backfist', pause: 'flurry' },
  hook: { light: 'roundhouse', heavy: 'doublepalm', pause: 'knee' },
  elbow: { light: 'knee', heavy: 'axe' },
  knee: { light: 'upper', heavy: 'axe' },
  upper: { light: 'hook', heavy: 'hammer' },
  flurry: { light: 'upper', heavy: 'sidekick' },
  shoulder: { light: 'lunge', heavy: 'fknee' },
  double_kick: { light: 'cross', heavy: 'sidekick' },
  bhook: { light: 'upper', heavy: 'palm' },
  dash_elbow: { light: 'knee', heavy: 'backfist' },
  riposte: { light: 'upper', heavy: 'doublepalm' },
  lunge: { light: 'cross', heavy: 'backfist' },
  fknee: { light: 'elbow', heavy: 'axe' },
  roundhouse: { heavy: 'spinheel' },
  backfist: { light: 'hook', heavy: 'spinheel' },
  p_lowkick: { light: 'cross', heavy: 'spinheel', pause: 'double_kick' },
  crescent: { light: 'cross', heavy: 'tornado' },
  frontkick: { light: 'lunge', heavy: 'crescent', pause: 'sidekick' },
};

// Named combos: landing these sequences (clean hits, in order) earns a callout and bonus posture damage.
export const COMBOS = [
  { name: 'Whirlwind', seq: ['jab', 'cross', 'hook', 'roundhouse', 'spinheel'], bonus: 20 },
  { name: 'Four Winds', seq: ['jab', 'cross', 'hook', 'roundhouse'], bonus: 10 },
  { name: 'Tiger Rush', seq: ['jab', 'cross', 'hook', 'doublepalm'], bonus: 12 },
  { name: 'Dragon Fang', seq: ['elbow', 'knee', 'axe'], bonus: 14 },
  { name: 'Rising Storm', seq: ['elbow', 'knee', 'upper', 'hook'], bonus: 14 },
  { name: 'Crane Step', seq: ['lunge', 'cross', 'backfist'], bonus: 10 },
  { name: 'Mountain Breaker', seq: ['fknee', 'elbow', 'axe'], bonus: 16 },
  { name: 'Turning Tide', seq: ['riposte', 'upper', 'doublepalm'], bonus: 14 },
  { name: 'Shadow Step', seq: ['dash_elbow', 'knee', 'axe'], bonus: 14 },
  { name: 'Low Tide', seq: ['p_lowkick', 'cross', 'hook', 'roundhouse'], bonus: 12 },
  { name: 'Moon Arc', seq: ['frontkick', 'crescent'], bonus: 8 },
  { name: 'Iron Gate', seq: ['jab', 'cross', 'flurry', 'sidekick'], bonus: 16 },
  { name: 'Hundred Fists', seq: ['jab', 'cross', 'flurry'], bonus: 10 },
  { name: 'Falling Star', seq: ['elbow', 'knee', 'upper', 'hammer'], bonus: 16 },
  { name: 'Twin Serpents', seq: ['p_lowkick', 'double_kick', 'sidekick'], bonus: 14 },
  { name: 'Typhoon', seq: ['frontkick', 'crescent', 'tornado'], bonus: 18 },
  { name: 'Bull Rush', seq: ['shoulder', 'lunge', 'cross'], bonus: 10 },
  { name: 'Open Palm', seq: ['riposte', 'upper', 'hammer'], bonus: 16 },
];
export const DODGE_COUNTER = { dodge_back: 'upper', dodge_left: 'bhook', dodge_right: 'bhook', slip: 'dash_elbow', duck: 'upper', hop: 'hammer' };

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
  victory2: clip([[0, 'guard'], [0.45, 'neutral', 'inOut'], [0.9, 'victory2', 'back'], [2.0, 'victory2']]),
  // reactions
  hit_left: clip([[0, 'hit_left'], [0.12, 'hit_left', 'lin'], [0.42, 'guard', 'inOut']]),
  hit_right: clip([[0, 'hit_right'], [0.12, 'hit_right', 'lin'], [0.42, 'guard', 'inOut']]),
  hit_spin: clip([[0, 'hit_spin'], [0.2, 'hit_spin', 'lin'], [0.55, 'guard', 'inOut']]),
  hit_low: clip([[0, 'hit_low'], [0.16, 'hit_low', 'lin'], [0.46, 'guard', 'inOut']]),
  stagger_back: clip([[0, 'stagger_back'], [0.22, 'stagger_back', 'lin'], [0.55, 'guard', 'inOut']]),
  block_heavy: clip([[0, 'block_heavy'], [0.08, 'block_heavy', 'snap'], [0.32, 'block', 'inOut']]),
  parry_in: clip([[0, 'parry_in'], [0.1, 'parry_in', 'lin'], [0.3, 'guard', 'inOut']]),
  knockdown_front: clip([[0, 'crumple'], [0.32, 'down_front', 'in'], [0.4, 'down_front', 'lin']]),
  getup_front: clip([[0, 'down_front'], [0.2, 'getup_front', 'inOut'], [0.38, 'getup_kneel', 'inOut'], [0.58, 'guard', 'inOut']]),
  grabbed: clip([[0, 'grabbed'], [0.48, 'grabbed', 'lin'], [0.6, 'thrown', 'inOut'], [0.7, 'thrown', 'lin']]),
  throw_break: clip([[0, 'block_heavy'], [0.1, 'block_heavy', 'snap'], [0.4, 'guard', 'inOut']]),
  guard_hurt: clip([[0, 'hurt_idle']]),
  victory3: clip([[0, 'guard'], [0.45, 'neutral', 'inOut'], [0.95, 'victory3', 'inOut'], [2.0, 'victory3']]),
  taunt2: clip([[0, 'guard'], [0.3, 'knuckle_a', 'inOut'], [0.5, 'knuckle_b', 'snap'], [0.75, 'knuckle_a', 'inOut'],
    [0.9, 'knuckle_b', 'snap'], [1.35, 'guard', 'inOut']]),
  fidget_low: clip([[0, 'guard'], [0.4, 'guard_low', 'inOut'], [1.4, 'guard_low', 'lin'], [1.8, 'guard', 'inOut']]),
  ko_crumple: clip([[0, 'dazed'], [0.25, 'crumple', 'inOut'], [0.6, 'down_front', 'in'], [0.7, 'down_front', 'lin']]),
  // flavour
  intro: clip([[0, 'neutral'], [0.35, 'salute', 'inOut'], [0.7, 'bow', 'inOut'], [1.05, 'bow', 'lin'],
    [1.35, 'salute', 'inOut'], [1.75, 'guard', 'back']]),
  fidget_shift: clip([[0, 'guard'], [0.5, 'idle_shift', 'inOut'], [1.1, 'idle_shift', 'lin'], [1.6, 'guard', 'inOut']]),
  fidget_reset: clip([[0, 'guard'], [0.25, 'idle_reset', 'out'], [0.55, 'idle_reset', 'lin'], [0.9, 'guard', 'back']]),
  fidget_roll: clip([[0, 'guard'], [0.3, 'idle_roll', 'inOut'], [0.6, 'guard', 'inOut'], [0.9, 'idle_roll', 'inOut'], [1.25, 'guard', 'inOut']]),
  fidget_neck: clip([[0, 'guard'], [0.35, 'neck_l', 'inOut'], [0.65, 'neck_l', 'lin'], [1.0, 'neck_r', 'inOut'], [1.3, 'neck_r', 'lin'], [1.7, 'guard', 'inOut']]),
  // iteration 4
  duck: clip([[0, 'duck'], [0.3, 'duck', 'lin'], [0.42, 'guard', 'inOut']]),
  hop: clip([[0, 'hop'], [0.32, 'hop', 'lin'], [0.44, 'guard', 'inOut']]),
  hit_gut: clip([[0, 'hit_gut'], [0.18, 'hit_gut', 'lin'], [0.5, 'guard', 'inOut']]),
  wall_hit: clip([[0, 'wall_hit'], [0.28, 'wall_hit', 'lin'], [0.65, 'guard', 'inOut']]),
  down_hit: clip([[0, 'down_hit'], [0.12, 'down_hit', 'lin'], [0.32, 'down', 'inOut']]),
  kipup: clip([[0, 'down'], [0.14, 'kipup_a', 'inOut'], [0.3, 'kipup_b', 'out'], [0.48, 'guard', 'back']]),
  fidget_wrist: clip([[0, 'guard'], [0.3, 'wrist_a', 'inOut'], [0.45, 'wrist_b', 'inOut'], [0.6, 'wrist_a', 'inOut'],
    [0.75, 'wrist_b', 'inOut'], [0.9, 'wrist_a', 'inOut'], [1.3, 'guard', 'inOut']]),
  fidget_bounce: clip([[0, 'guard'], [0.2, 'bounce_a', 'inOut'], [0.4, 'bounce_b', 'inOut'], [0.6, 'bounce_a', 'inOut'],
    [0.8, 'bounce_b', 'inOut'], [1.0, 'bounce_a', 'inOut'], [1.2, 'bounce_b', 'inOut'], [1.45, 'guard', 'inOut']]),
  fidget_breathe: clip([[0, 'guard'], [0.6, 'breathe', 'inOut'], [1.2, 'breathe', 'lin'], [1.8, 'guard', 'inOut']]),
  intro_crane: clip([[0, 'neutral'], [0.45, 'ready_crane', 'inOut'], [1.15, 'ready_crane', 'lin'], [1.75, 'guard', 'back']]),
  victory4: clip([[0, 'guard'], [0.45, 'neutral', 'inOut'], [1.0, 'victory4', 'inOut'], [2.0, 'victory4']]),
  focus_burst: clip([[0, 'f_ready'], [0.2, 'f_ready', 'lin'], [0.4, 'guard', 'inOut']]),
  taunt: clip([[0, 'guard'], [0.3, 'beckon_a', 'inOut'], [0.5, 'beckon_b', 'inOut'], [0.7, 'beckon_a', 'inOut'],
    [0.9, 'beckon_b', 'inOut'], [1.1, 'beckon_a', 'inOut'], [1.55, 'guard', 'inOut']]),
};
export const FIDGETS = ['fidget_shift', 'fidget_reset', 'fidget_roll', 'fidget_neck', 'fidget_low', 'fidget_wrist', 'fidget_bounce'];
