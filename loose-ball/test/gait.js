// The run has to hold up physically: feet that do not slide, knees that bend one way, no jumps.
import assert from 'node:assert/strict';
import { strideLength, footAt, bodyAt, leg } from '../src/gait.js';

const THIGH = 0.45, SHIN = 0.46, N = 2000;
for (const v of [1, 2, 3.5, 5, 6, 7.5, 9]) {
  let last, air = 0, most = 0;
  for (let i = 0; i <= N; i++) {
    const a = footAt(i / N, v), b = footAt(i / N + 0.5, v), body = bodyAt(i / N, v), bend = leg(0, a.up - body.hip, a.f + a.foot, THIGH, SHIN);
    // The part of the foot on the ground must go backwards exactly as fast as the body goes forwards.
    if (a.down && last?.down) assert.ok(Math.abs(last.f - a.f - strideLength(v) / N) < 1e-9, `${v} m/s: planted foot slides`);
    if (a.down) { const heel = a.up - 0.078 * Math.cos(a.pitch) + 0.05 * Math.sin(a.pitch), toe = a.up - 0.078 * Math.cos(a.pitch) - 0.12 * Math.sin(a.pitch); assert.ok(Math.abs(Math.min(heel, toe)) < 0.004, `${v} m/s: planted foot off the ground`); }
    else assert.ok(a.up > 0.07, `${v} m/s: foot through the grass`);
    assert.ok(bend.k >= 0 && bend.k < 2.6, `${v} m/s: knee bent ${bend.k}`); most = Math.max(most, bend.k); if (!a.down && !b.down) air++;
    if (last) assert.ok(Math.hypot(a.f + a.foot - last.f - last.foot, a.up - last.up) < 0.012, `${v} m/s: foot jumps at ${i / N}`);
    last = { ...a };
  }
  if (v >= 5) { assert.ok(air / N > 0.2, `${v} m/s: a run leaves the ground`); assert.ok(most > 1.6, `${v} m/s: heels fold up behind`); } if (v <= 1) assert.equal(air, 0, 'a walk never leaves the ground');
}
for (const [x, y, z] of [[0.1, -0.7, 0.3], [-0.2, -0.6, -0.4], [0, -0.5, 0.1]]) { // the leg really does reach where it is told to
  const { h, s, k } = leg(x, y, z, THIGH, SHIN), r = THIGH + SHIN * Math.cos(k), py = -r * Math.cos(s), pz = -SHIN * Math.sin(k);
  assert.ok(Math.hypot(r * Math.sin(s) - x, py * Math.cos(h) - pz * Math.sin(h) - y, py * Math.sin(h) + pz * Math.cos(h) - z) < 1e-6, 'leg misses its target');
}
console.log('Running checks passed');
