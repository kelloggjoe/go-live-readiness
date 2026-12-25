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
console.log('Collision checks passed');
