// Fires the ball at a standing player and checks what it does. Run by npm test.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';

function fire({ offset = 0, height = 0.14, facing = 0 }) {
  const s = new Sim({ ball: { x: offset, z: 3 }, defenders: [{ role: 'hold', x: 0, z: 0, speed: 0, windup: 9 }] });
  Object.assign(s.ball, { y: height, vy: height > 0.2 ? 1.5 : 0, vz: -8 });
  s.defenders[0].heading = facing;
  s.defenders[0].state = 'swing'; s.defenders[0].t = -9; // hold still, no tackling
  for (let i = 0; i < 90; i++) s.step(1 / 120, { x: 0, z: 0, boost: false, hop: false });
  return { through: s.ball.z < -0.5 && Math.abs(s.ball.x) < 0.3, nutmegs: s.nutmegs };
}

for (const height of [0.5, 0.8, 1.1]) for (const offset of [-0.2, -0.05, 0, 0.05, 0.2]) {
  assert.equal(fire({ height, offset }).through, false, `jumped through at height ${height}, offset ${offset}`);
}
assert.equal(fire({ offset: 0.22 }).through, false, 'rolled through a leg');
assert.equal(fire({ facing: Math.PI / 2 }).through, false, 'rolled through a player side-on');
assert.deepEqual(fire({}), { through: true, nutmegs: 1 }, 'a straight nutmeg should still work');

// Holes, curses and slopes.
const hush = { x: 0, z: 0, boost: false, hop: false }, empty = { ball: { x: 0, z: 0 }, defenders: [] };
const run = (s, secs, input = hush) => { for (let t = 0; t < secs; t += 1 / 120) s.step(1 / 120, input); return s; };
const pit = [{ x: 0, z: -5, rx: 20, rz: 1.7 }], north = { ...hush, z: -1 };

let s = run(new Sim({ ...empty, holes: pit }), 2, north);
assert.equal(s.kicksLeft, 2, 'a fall costs one life'); assert.ok(s.ball.z > -5, 'and puts you back on the near side');

s = new Sim({ ...empty, holes: pit });
for (let i = 0; i < 240; i++) s.step(1 / 120, { ...north, hop: s.ball.z < -2.9 && s.ball.z > -3.3 });
assert.equal(s.kicksLeft, 3); assert.ok(s.ball.z < -8, 'a hop at speed clears the gap');

s = new Sim({ ...empty, holes: pit, defenders: [{ role: 'chase', x: 0, z: -9, speed: 6, windup: 0.4 }] }); run(s, 6);
assert.ok(s.defenders[0].state !== 'fallen' && s.defenders[0].z < -6, 'runners stop at the edge');

s = new Sim({ ...empty, holes: [{ x: 0, z: -9, rx: 4, rz: 4, opens: 1.9 }], defenders: [{ role: 'keeper', x: 0, z: -9, speed: 0, windup: 9 }] }); run(s, 3.5);
assert.equal(s.defenders[0].state, 'fallen', 'a collapse takes whoever is standing on it');

const ref = (kind) => new Sim({ ...empty, defenders: [{ role: 'ref', spell: kind, x: 0, z: -5, speed: 0, windup: 1 }] });
assert.equal(run(ref('ice'), 2.3).spell?.kind, 'ice', 'staying close gets you cursed');
assert.equal(run(ref('ice'), 2.3, { ...hush, z: 1 }).spell, null, 'leaving in time does not');
s = ref('reverse'); run(s, 2.3); const z0 = s.ball.z; run(s, 0.5, { ...hush, z: 1 }); assert.ok(s.ball.z < z0 - 1, 'reverse flips steering');

s = new Sim({ ...empty, tilt: { power: 5, period: 9 } }, () => 0.3); run(s, 5);
assert.ok(s.ball.x > 3, 'the ball rolls downhill by itself');
console.log('Rule checks passed');
