// Fires the ball at a standing player and checks what it does. Run by npm test.
import assert from 'node:assert/strict';
import { Sim, SPRINT } from '../src/sim.js';
import { FOOTBALL } from '../src/levels.js';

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

s = new Sim({ ...empty, pads: [[0, -3]], defenders: [{ role: 'hold', x: 0, z: -8, speed: 0, windup: 9 }] }); let top = 0;
for (let i = 0; i < 230; i++) { s.step(1 / 120, north); top = Math.max(top, s.ball.y); }
assert.ok(top > 3.5 && s.ball.z < -10, 'a trampoline clears a standing player');
assert.ok(run(new Sim({ ...empty, holes: [{ x: 0, z: -10, rx: 60, rz: 4 }], pads: [[0, -3]] }), 2.6, north).ball.z < -15, 'and a gap too wide to hop');

s = new Sim({ ...empty, mowers: [[-9, 0, 9, 0, 9]], defenders: [{ role: 'hold', x: -5, z: 0, speed: 0, windup: 9 }] }); run(s, 0.6);
assert.equal(s.defenders[0].state, 'getup', 'mowers flatten defenders'); run(s, 0.6); assert.equal(s.kicksLeft, 2, 'and you');

// Being chased. The runner starts behind the ball with both already moving.
const green = { soccer: SPRINT.speed, football: FOOTBALL.flatMap((l) => l.defenders).find((d) => d.sprint).sprint };
const chase = (game, sprint, input) => {
  const t = new Sim({ ball: { x: 0, z: 30 }, defenders: [{ role: 'chase', x: 0, z: 33, speed: 6.3, windup: 0.42, sprint }] }, Math.random, game), d = t.defenders[0];
  t.time = 1; t.ball.vz = -7.5; d.vz = -6.3; d.heading = Math.PI;
  for (let i = 0; i < 600 && t.phase === 'play'; i++) t.step(1 / 120, input(t, d));
  return t;
};
for (const game of ['soccer', 'football']) {
  assert.equal(chase(game, 0, () => north).kicksLeft, 3, `${game}: you outrun an ordinary defender`);
  const hit = chase(game, green[game], () => north), e = hit.events.find((q) => q.type === 'kicked');
  assert.equal(hit.kicksLeft, 2, `${game}: a sprinter catches you`); assert.ok(e.drag && hit.ball.vz > 0, 'and drags you back');
  assert.equal(chase(game, green[game], (t, d) => ({ ...north, boost: d.dash > 0 })).kicksLeft, 3, `${game}: a burst gets away`);
  assert.equal(chase(game, green[game], (t, d) => ({ ...north, hop: d.state === 'windup' && d.t > 0.22 })).kicksLeft, 3, `${game}: so does a hop`);
}
s = run(new Sim({ ball: { x: 0, z: 0 }, defenders: [{ role: 'chase', x: 0, z: -6, speed: 6, windup: 0.4 }] }), 2.5);
assert.equal(s.events.find((q) => q.type === 'kicked')?.drag, false, 'from the front it is still a kick');

const torch = (heading) => { const t = new Sim({ ...empty, dark: true, defenders: [{ role: 'hold', x: 0, z: -8, speed: 6, windup: 0.4 }] }); t.defenders[0].heading = heading; t.step(1 / 120, hush); return t.defenders[0].alert > 0; };
assert.ok(torch(0), 'seen in the beam'); assert.ok(!torch(Math.PI), 'not seen from behind');

// Nothing gets out of bounds: burst and hop at every edge, then try to score.
for (let i = 0; i < 48; i++) {
  const a = (i / 48) * Math.PI * 2, input = { x: Math.sin(a), z: Math.cos(a), boost: true, hop: true };
  for (const x of [-30, 0, 30]) for (const z of [-45, 0, 45]) {
    s = new Sim({ ball: { x, z }, defenders: [] });
    for (let t = 0; t < 6 && s.phase === 'play'; t += 1 / 120) {
      s.step(1 / 120, input);
      if (s.phase === 'play') assert.ok(Math.abs(s.ball.x) < 34.2 && Math.abs(s.ball.z) < 52.7, `out of bounds at ${s.ball.x.toFixed(1)}, ${s.ball.z.toFixed(1)}`);
    }
  }
}
s = run(new Sim({ ball: { x: 0, z: -45 }, defenders: [] }), 3, north);
assert.equal(s.phase, 'goal', 'the goal is still open'); assert.ok(s.ball.z < -53, 'and the ball ends up in the net');
// It strikes the net along the line it was rolling, stretches it, and stays in the goal.
for (const [x, vx, vz] of [[0, 0, -8], [-2, 5, -7], [2.5, 6, -5], [0, 0, -1], [3, -7, -2]]) {
  s = new Sim({ ball: { x, z: -52.2 }, defenders: [] }); s.ball.vx = vx; s.ball.vz = vz; let deep = 0, wide = 0, lean = null, hit = null;
  for (let t = 0; t < 2.5; t += 1 / 120) { s.step(1 / 120, s.phase === 'play' ? { x: vx / 9, z: vz / 9 } : hush); if (s.phase !== 'goal') continue; lean ??= s.ball.vx; hit ??= s.events.find((e) => e.type === 'net') && s.phaseTime; deep = Math.max(deep, -54.5 + 0.11 - s.ball.z); wide = Math.max(wide, Math.abs(s.ball.x) - 3.55); }
  assert.ok(hit < 0.2, `rockets into the net, took ${hit}`); assert.equal(s.phase, 'goal'); assert.equal(Math.sign(Math.round(lean)), Math.sign(vx), 'keeps its angle'); assert.ok(Math.max(deep, wide) > 0.3, `net only gave ${Math.max(deep, wide).toFixed(2)}`);
  assert.ok(deep < 4 && wide < 1.4 && s.ball.z < -52.5 && s.ball.z > -54.8 && Math.abs(s.ball.x) < 3.7, `ends in the goal: ${s.ball.x}, ${s.ball.z}`);
}
console.log('Rule checks passed');
