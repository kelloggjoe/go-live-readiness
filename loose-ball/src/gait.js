// How a player runs. Pure maths, no three.js, so test/gait.js can check it in Node.
//
// A foot on the ground stays exactly where it landed while the body travels over it.
// Then it pushes off the toes, folds up behind, drives through and reaches for the
// next step. Everything changes with speed: a walk, a jog and a sprint are different.

const SPEED = [0, 1.5, 3.5, 6, 9]; // m/s. Every row below has one value per speed.
const ROW = {
  length: [0.9, 1.45, 2.3, 3.2, 4.1], //  metres covered by a full stride, two steps
  duty: [0.7, 0.62, 0.42, 0.31, 0.25], // share of the stride each foot is on the ground
  ahead: [0.3, 0.42, 0.37, 0.35, 0.33], // where the foot lands, in front of the hips
  hip: [0.955, 0.955, 0.925, 0.915, 0.915], bob: [0, 0.014, 0.03, 0.034, 0.03], // height of the hip joints, and how much it bounces
  heel: [-0.05, -0.3, -0.12, -0.02, 0.06], toe: [0.3, 0.75, 0.85, 0.95, 1.0], // pitch of the foot landing and leaving, toes down
  width: [0.11, 0.085, 0.06, 0.045, 0.035], // feet land closer to a single line the faster you go
  lean: [0.1, 0.06, 0.11, 0.17, 0.23], twist: [0, 0.07, 0.1, 0.13, 0.15], arm: [0, 0.32, 0.55, 0.82, 1.0], elbow: [0.5, 0.45, 1.35, 1.6, 1.65],
};
// The ankle in the air, at five moments between toe-off and landing: metres in front of the hips, then height.
const AIR = [0.15, 0.36, 0.56, 0.76, 0.91];
const FWD = [[-0.3, -0.42, -0.66, -0.76, -0.82], [-0.12, -0.2, -0.3, -0.36, -0.34], [0.06, 0.12, 0.08, 0.1, 0.13], [0.24, 0.4, 0.38, 0.45, 0.52], [0.3, 0.47, 0.44, 0.47, 0.5]];
const UP = [[0.12, 0.2, 0.33, 0.46, 0.52], [0.13, 0.19, 0.43, 0.59, 0.67], [0.12, 0.13, 0.35, 0.47, 0.54], [0.1, 0.12, 0.21, 0.31, 0.38], [0.09, 0.12, 0.13, 0.16, 0.2]];
const FLEX = [0.5, 0.5, 0.25, 0.05, -0.1, -0.05, 0]; // ankle, relative to the shin
const TIMES = [0, ...AIR, 1], V = new Float64Array(7), A = {}, B = {}; // scratch, so that nothing is made anew every frame
const SOLE = 0.078, BALL = 0.12, HEEL = -0.05; // ankle height, and the ball of the foot and heel from it

// The same as Math.hypot, but quick: that one guards against enormous numbers and makes garbage at every call.
export const length2 = (x, y) => Math.sqrt(x * x + y * y), length3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const row = (r, v) => { let i = 0; while (i < 3 && v > SPEED[i + 1]) i++; return r[i] + (r[i + 1] - r[i]) * clamp((v - SPEED[i]) / (SPEED[i + 1] - SPEED[i]), 0, 1); };
export const strideLength = (v) => row(ROW.length, v);

// A smooth curve through points at uneven times, with known slopes at both ends.
function curve(T, V, u, s0, s1) {
  const n = T.length; let i = 0; while (i < n - 2 && u > T[i + 1]) i++;
  const h = T[i + 1] - T[i], x = (u - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * V[i] + (x3 - 2 * x2 + x) * h * (i === 0 ? s0 : (V[i + 1] - V[i - 1]) / (T[i + 1] - T[i - 1])) + (3 * x2 - 2 * x3) * V[i + 1] + (x3 - x2) * h * (i === n - 2 ? s1 : (V[i + 2] - V[i]) / (T[i + 2] - T[i]));
}

// A foot rolling from heel to toe. s runs 0 to 1 while it is down.
function roll(o, s, land, leave, ahead, gone) {
  const q = land * (1 - smooth(0, 0.22, s)) + leave * smooth(0.42, 1, s) ** 1.3, p = q > 0 ? BALL : HEEL;
  o.pitch = q; o.f = ahead - gone * s; o.foot = p + SOLE * Math.sin(q) - p * Math.cos(q); o.up = SOLE * Math.cos(q) + p * Math.sin(q); return o;
}

// Where one ankle is. f is metres along the direction of travel, foot is metres along
// the way the foot points, up is height. pitch is toes down, and only counts by `grip`:
// in the air the foot hangs off the shin at `flex` instead.
export function footAt(phase, v, forward = 1, out = {}) {
  phase -= Math.floor(phase); const duty = row(ROW.duty, v), L = row(ROW.length, v), ahead = row(ROW.ahead, v), gone = duty * L, back = forward < 0;
  const land = back ? 0.35 : row(ROW.heel, v), leave = back ? 0.1 : row(ROW.toe, v) * (0.4 + 0.6 * forward);
  if (phase < duty) { roll(out, phase / duty, land, leave, ahead, gone); out.grip = 1; out.flex = 0; out.down = true; return out; }
  const u = (phase - duty) / (1 - duty), a = roll(A, 1, land, leave, ahead, gone), b = roll(B, 0, land, leave, ahead, gone), tuck = back ? 0.45 : 0.45 + 0.55 * forward, rush = -L * (1 - duty);
  V[0] = a.f; for (let i = 0; i < 5; i++) V[i + 1] = row(FWD[i], v); V[6] = b.f; out.f = curve(TIMES, V, u, rush * 0.7, rush * 0.6);
  V[0] = a.up; for (let i = 0; i < 5; i++) V[i + 1] = SOLE + (row(UP[i], v) - SOLE) * tuck; V[6] = b.up; out.up = curve(TIMES, V, u, 1.6 * tuck, -0.5);
  out.foot = a.foot * (1 - smooth(0, 0.3, u)) + b.foot * smooth(0.7, 1, u);
  out.pitch = u < 0.5 ? a.pitch : b.pitch; out.flex = curve(TIMES, FLEX, u, 0, 0); out.grip = 1 - smooth(0, 0.22, u) + smooth(0.78, 1, u); out.down = false;
  return out;
}

// Everything above the feet, at the same moment. Left foot lands at phase 0, right at 0.5.
export function bodyAt(phase, v, out = {}) {
  const w = Math.PI * 2 * phase, mid = Math.PI * 2 * row(ROW.duty, v) * 0.5; // mid: the body is right over the left foot
  const walk = 1 - smooth(1.6, 2.8, v); // walkers rise over the planted leg, runners sink onto it
  out.hip = row(ROW.hip, v) - row(ROW.bob, v) * Math.cos(2 * (w - mid)) * (1 - 2 * walk);
  out.lean = row(ROW.lean, v) + 0.02 * Math.cos(2 * (w - mid)); out.width = row(ROW.width, v);
  const t = row(ROW.twist, v), arm = row(ROW.arm, v), s = Math.cos(w + 0.35); // the arms lead the feet a little
  out.pelvis = -t * Math.cos(w + 0.2) * 0.8; out.chest = t * 1.25 * s; // shoulders turn against the hips
  out.drop = 0.05 * Math.min(1, v / 3) * Math.cos(w - mid); out.sway = (0.012 + 0.016 * walk) * Math.min(1, v) * Math.cos(w - mid); // free side of the hips dips
  const e = row(ROW.elbow, v), swing = (q) => q * arm * (q > 0 ? 1 : 0.85); // further back than forward
  out.la = swing(s) + 0.08; out.ra = swing(-s) + 0.08; // + is back
  out.le = -e + arm * 0.38 * s - 0.1; out.re = -e - arm * 0.38 * s - 0.1; // elbows open behind, close in front
  out.front = s; return out;
}

// Bends a leg so the ankle reaches (x, y, z) from the hip joint. Returns hip swing (forward is
// negative), how far the leg angles out, and knee bend. Knees only bend the way knees bend.
export function leg(x, y, z, thigh, shin, out = {}) {
  const r = clamp(length3(x, y, z), Math.abs(thigh - shin) + 0.05, (thigh + shin) * 0.997), full = length3(x, y, z) || 1; x *= r / full; y *= r / full; z *= r / full;
  const k = Math.PI - Math.acos(clamp((thigh * thigh + shin * shin - r * r) / (2 * thigh * shin), -1, 1)), a = thigh + shin * Math.cos(k), s = Math.asin(clamp(x / a, -1, 1));
  let h = Math.atan2(z, y) - Math.atan2(-shin * Math.sin(k), -a * Math.cos(s)); h = Math.atan2(Math.sin(h), Math.cos(h));
  out.h = h; out.s = s; out.k = k; return out;
}
