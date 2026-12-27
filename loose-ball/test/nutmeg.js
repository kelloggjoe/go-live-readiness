// Checks that going between a defender's legs is fair and that the ball never sticks to anybody. Run with: node test/nutmeg.js
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';

const dice = (q) => () => ((q = (q * 16807) % 2147483647) / 2147483647);
// One defender at the middle, facing the ball, and one straight roll at him. aim: how far from his middle the line passes.
function roll({ aim = 0, angle = 0, turn = 0, speed = 0, burst = false, windup = 0, side = 0, input }) {
  const s = new Sim({ ball: { x: 0, z: 3 }, defenders: [{ role: 'chase', x: 0, z: 0, speed, windup: 0.42 }] }, dice(7)), d = s.defenders[0], b = s.ball, x = Math.sin(angle), z = -Math.cos(angle), v = burst ? 10.5 : 7.5;
  s.time = 5; d.cooldown = windup ? 0 : 99; b.x = -x * 3 + z * -aim; b.z = -z * 3 + x * aim; b.vx = x * v; b.vz = z * v; d.heading = Math.atan2(b.x, b.z) + turn; d.vx = side;
  if (windup) { d.state = 'windup'; d.t = 0.42 - windup; }
  let touching = 0, longest = 0, spread = false; const all = [];
  for (let i = 0; i < 200; i++) { const was = d.heading; s.step(1 / 120, input?.(s, d) ?? { x, z, boost: burst, hop: false }); if (turn) d.heading = was; if (d.open && Math.hypot(b.x - d.x, b.z - d.z) > 0.39) spread = true; touching = Math.hypot(b.x - d.x, b.z - d.z) < 0.4 ? touching + 1 / 120 : 0; longest = Math.max(longest, touching); all.push(...s.events.map((e) => e.type)); s.events.length = 0; }
  return { through: all.filter((e) => e === 'nutmeg').length, kicked: all.includes('kicked'), longest, spread, s, d };
}
for (const burst of [false, true]) for (const angle of [-2, -0.7, 0, 0.9, 3]) {
  for (const aim of [-0.14, -0.07, 0, 0.07, 0.14]) { const r = roll({ aim, angle, burst }); assert.equal(r.through, 1, `straight at him, ${aim} off his middle, goes through`); assert.ok(r.spread, 'his feet part before you get there'); assert.ok(r.longest < 0.25, 'and you are out again at once'); }
  for (const aim of [-0.34, -0.2, 0.2, 0.34]) { const r = roll({ aim, angle, burst }); assert.equal(r.through, 0, `${aim} off his middle hits a leg`); assert.ok(r.longest < 0.25, `but does not stick (${r.longest.toFixed(2)} s)`); }
}
assert.equal(roll({ turn: 1.2 }).through, 0, 'not when he is side on'); assert.equal(roll({ turn: Math.PI }).through, 1, 'from behind it works too');
for (const windup of [0.16, 0.25, 0.4]) { const r = roll({ windup, burst: true }); if (r.through) assert.ok(!r.kicked, 'once you are through, his kick is off'); }
{ const r = roll({ speed: 6 }); assert.equal(r.through, 1); assert.ok(Math.hypot(r.d.x, r.d.z) < 3.5, 'he is rooted for a moment, and does not carry the ball off'); }
// Leaning on somebody who runs at you, from every side: the longest you ever stay against him.
let worst = 0; for (let k = 0; k < 400; k++) {
  const R = dice(k * 91 + 5), s = new Sim({ ball: { x: 0, z: 0 }, defenders: [{ role: 'chase', x: 0, z: 0, speed: 6, windup: 0.42 }] }, R), d = s.defenders[0], b = s.ball, a = R() * 6.28, i = R() * 6.28; s.time = 5; d.cooldown = 99; d.x = Math.sin(a) * 1.5; d.z = Math.cos(a) * 1.5; d.heading = a + Math.PI; d.vx = -Math.sin(a) * 6; d.vz = -Math.cos(a) * 6;
  let run = 0; for (let t = 0; t < 360; t++) { s.step(1 / 120, { x: Math.sin(i), z: Math.cos(i), boost: false, hop: false }); run = Math.hypot(b.x - d.x, b.z - d.z) < 0.41 ? run + 1 / 120 : 0; worst = Math.max(worst, run); }
}
assert.ok(worst < 0.6, `the ball stayed against somebody for ${worst.toFixed(2)} s`);
console.log(`Nutmeg checks passed (longest contact ${worst.toFixed(2)} s)`);
