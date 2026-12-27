// Checks that going between a defender's legs is fair, that he never stops for it, and that the ball never sticks to anybody. Run with: node test/nutmeg.js
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { feetOf } from '../src/gait.js';

const dice = (q) => () => ((q = (q * 16807) % 2147483647) / 2147483647), L = {}, R = {};
// One defender at the middle, facing the ball, and one straight roll at him. aim: how far from his middle the line passes.
// step: where in his stride he is. Also measured: how far a leg ever got into the ball, and his slowest speed on the way through.
function roll({ aim = 0, angle = 0, turn = 0, speed = 0, burst = false, windup = 0, step = 0, from = 3, narrow = false }) {
  const s = new Sim({ ball: { x: 0, z: 3 }, defenders: [{ role: 'chase', x: 0, z: 0, speed, windup: 0.42 }] }, dice(7)), d = s.defenders[0], b = s.ball, x = Math.sin(angle), z = -Math.cos(angle), v = burst ? 10.5 : 7.5;
  s.time = 5; d.cooldown = windup ? 0 : 99; b.x = -x * from + z * -aim; b.z = -z * from + x * aim; b.vx = x * v; b.vz = z * v; d.heading = Math.atan2(b.x, b.z) + turn; d.stride = step; d.vx = Math.sin(d.heading) * speed; d.vz = Math.cos(d.heading) * speed;
  if (windup) { d.state = 'windup'; d.t = 0.42 - windup; }
  let touching = 0, longest = 0, deepest = 0, slowest = 99; const all = [];
  for (let i = 0; i < 200; i++) {
    const was = d.heading; s.step(1 / 120, { x, z, boost: burst, hop: false }); if (turn) d.heading = was; if (narrow) d.wide = 0; const l = Math.hypot(b.x - d.x, b.z - d.z);
    if (l < 1 && !all.includes('nutmeg')) slowest = Math.min(slowest, Math.hypot(d.vx, d.vz)); feetOf(d, L, R);
    if (l < 1 && b.y < 0.3 && s.phase === 'play') for (const f of [L, R]) if (f.up - 0.07 < b.y + 0.112) { const t = Math.max(-0.06, Math.min(0.16, (b.x - d.x - f.x) * f.fx + (b.z - d.z - f.z) * f.fz)); deepest = Math.max(deepest, 0.19 - Math.hypot(b.x - d.x - f.x - f.fx * t, b.z - d.z - f.z - f.fz * t)); }
    touching = l < 0.4 ? touching + 1 / 120 : 0; longest = Math.max(longest, touching); all.push(...s.events.map((e) => e.type)); s.events.length = 0;
  }
  return { through: all.filter((e) => e === 'nutmeg').length, kicked: all.includes('kicked'), longest, deepest, slowest, s, d };
}
const STEPS = [0, 0.13, 0.27, 0.41, 0.55, 0.68, 0.82, 0.95];
for (const burst of [false, true]) for (const angle of [-2, -0.7, 0, 0.9, 3]) {
  for (const aim of [-0.12, -0.06, 0, 0.06, 0.12]) { const r = roll({ aim, angle, burst }); assert.equal(r.through, 1, `straight at him, ${aim} off his middle, goes through`); assert.ok(r.longest < 0.2, 'and you are out again at once'); }
  for (const aim of [-0.24, 0.24]) { const r = roll({ aim, angle, burst }); assert.equal(r.through, 0, `${aim} off his middle hits a leg`); assert.ok(r.longest < 0.25, `but does not stick (${r.longest.toFixed(2)} s)`); }
}
// Running at you, whatever his feet are doing: through the middle, and he keeps running.
let made = 0, worstIn = 0; for (const step of STEPS) for (const aim of [-0.1, 0, 0.1]) for (const speed of [4, 5.5, 7]) { const r = roll({ step, aim, speed, from: 6 }); made += r.through; worstIn = Math.max(worstIn, r.deepest); assert.ok(r.slowest > speed * 0.8, `he does not stop for it (${r.slowest.toFixed(1)} of ${speed} m/s)`); }
assert.ok(made >= 68, `a running defender: ${made} of 72 through`); assert.ok(worstIn < 0.075, `no leg goes through the ball (${worstIn.toFixed(3)} m)`);
assert.equal(roll({ narrow: true, speed: 5.5, from: 6 }).through + roll({ narrow: true, speed: 5.5, from: 6, step: 0.3 }).through < 2, true, 'legs close together leave no room');
assert.equal(roll({ turn: 1.4 }).through, 0, 'not when he is side on'); assert.equal(roll({ turn: Math.PI }).through, 1, 'from behind it works too');
for (const windup of [0.16, 0.25, 0.4]) { const r = roll({ windup, burst: true }); if (r.through) assert.ok(!r.kicked, 'once you are through, he kicks at nothing'); }
// Leaning on somebody who runs at you, from every side: the longest you ever stay against him.
let worst = 0; for (let k = 0; k < 400; k++) {
  const R = dice(k * 91 + 5), s = new Sim({ ball: { x: 0, z: 0 }, defenders: [{ role: 'chase', x: 0, z: 0, speed: 6, windup: 0.42 }] }, R), d = s.defenders[0], b = s.ball, a = R() * 6.28, i = R() * 6.28; s.time = 5; d.cooldown = 99; d.x = Math.sin(a) * 1.5; d.z = Math.cos(a) * 1.5; d.heading = a + Math.PI; d.vx = -Math.sin(a) * 6; d.vz = -Math.cos(a) * 6;
  let run = 0; for (let t = 0; t < 360; t++) { s.step(1 / 120, { x: Math.sin(i), z: Math.cos(i), boost: false, hop: false }); run = Math.hypot(b.x - d.x, b.z - d.z) < 0.41 ? run + 1 / 120 : 0; worst = Math.max(worst, run); }
}
console.log(`running: ${made} of 72 through, legs ${worstIn.toFixed(3)} m into the ball, longest contact ${worst.toFixed(2)} s`);
assert.ok(worst < 0.6, `the ball stayed against somebody for ${worst.toFixed(2)} s`);
console.log('Nutmeg checks passed');
