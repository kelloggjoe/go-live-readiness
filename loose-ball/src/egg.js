// Rigid-body physics for an American football: a prolate spheroid with its own
// spin and inertia, touching the ground at whatever point is lowest. Rolling on
// its side is smooth. End over end, the centre has to rise and fall, so it hops.
// The long axis is the body's own y axis. Mass is 1.
export const EGG = { a: 0.19, b: 0.115 }; // half length, half width, in metres
const { a, b } = EGG, A2 = a * a, B2 = b * b;
const LONG = 1 / (0.4 * B2), WIDE = 1 / (0.2 * (A2 + B2)); // inverse inertia about each axis
const BOUNCE = 0.5, GRIP = 0.9;

export const axis = ([x, y, z, w]) => [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
export const restHeight = (q) => { const c = axis(q)[1]; return Math.sqrt(A2 * c * c + B2 * (1 - c * c)); };
export const lying = () => [0, 0, -Math.SQRT1_2, Math.SQRT1_2]; // on its side, across the pitch

const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const turnBy = (u, t) => { const k = dot(t, u); return t.map((v, i) => (v - k * u[i]) * WIDE + k * u[i] * LONG); };

function push(s, u, r, j) { // impulse j at offset r from the centre
  s.vx += j[0]; s.vy += j[1]; s.vz += j[2];
  const dw = turnBy(u, cross(r, j)); for (let i = 0; i < 3; i++) s.w[i] += dw[i];
}

// Advances s = { x, y, z, vx, vy, vz, q, w } by dt. Returns how hard it landed,
// 0 for resting contact, or -1 if it never touched the ground.
export function stepEgg(s, dt, gravity, ground, drive) {
  const n = 5, h = dt / n; let hit = -1;
  for (let k = 0; k < n; k++) {
    s.vy -= gravity * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
    const [x, y, z, w] = s.q, [p, q, r] = s.w, e = h / 2;
    const t = [x + e * (w * p + q * z - r * y), y + e * (w * q + r * x - p * z), z + e * (w * r + p * y - q * x), w - e * (p * x + q * y + r * z)];
    const l = Math.hypot(...t); s.q = t.map((v) => v / l);
    if (!ground) continue;
    const u = axis(s.q), c = u[1], H = Math.sqrt(A2 * c * c + B2 * (1 - c * c));
    if (s.y > H) continue;
    s.y = H;
    const rr = [-(A2 - B2) * c * u[0] / H, -((A2 - B2) * c * c + B2) / H, -(A2 - B2) * c * u[2] / H];
    const slip = () => { const f = cross(s.w, rr); return [s.vx + f[0], s.vy + f[1], s.vz + f[2]]; };
    const give = (d) => 1 + dot(cross(turnBy(u, cross(rr, d)), rr), d); // how easily that point moves
    const vn = slip()[1]; let jn = 0;
    if (vn < 0) { jn = (-(1 + (vn < -0.9 ? BOUNCE : 0)) * vn) / give([0, 1, 0]); push(s, u, rr, [0, jn, 0]); }
    hit = Math.max(hit, vn < -0.9 ? -vn : 0);
    const v = slip(), vt = Math.hypot(v[0], v[2]);
    if (vt > 1e-4) { const d = [v[0] / vt, 0, v[2] / vt], j = Math.min(vt / give(d), GRIP * jn + drive * h); push(s, u, rr, d.map((m) => -m * j)); }
  }
  const fade = Math.exp(-0.5 * dt); for (let i = 0; i < 3; i++) s.w[i] *= fade;
  if (hit >= 0) s.w[1] *= Math.exp(-2 * dt); // scrubbing against the turf
  return hit;
}

// A gentle nudge that lines the long axis up with d (a unit vector, either way round).
export function lineUp(s, d, strength, dt) {
  const u = axis(s.q), side = dot(u, d) < 0 ? -1 : 1, t = cross(u, d.map((v) => v * side));
  for (let i = 0; i < 3; i++) s.w[i] += t[i] * strength * dt;
}
