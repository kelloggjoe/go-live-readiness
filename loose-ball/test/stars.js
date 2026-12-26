// Every level has three stars, each on solid grass that the ball can get to and score from.
import assert from 'node:assert/strict';
import { Sim, inOutline, PAD } from '../src/sim.js';
import { LEVELS, FOOTBALL, arcadeRound } from '../src/levels.js';

const HOP = 5, W = 33, Z0 = -52, Z1 = 50, key = (x, z) => (z - Z0) * 100 + x + W;
for (const [game, list] of [['soccer', LEVELS], ['football', FOOTBALL]]) list.forEach((l, i) => {
  assert.equal(l.stars?.length, 3, `${game} ${l.name}: three stars`);
  const solid = (x, z) => Math.abs(x) <= W && z >= Z0 && z <= Z1 && !(l.holes ?? []).some((h) => inOutline(h, x, z, 0.3));
  const reach = (from) => { // walk the grass a metre at a time, hopping gaps and riding trampolines
    const seen = new Set([key(...from)]), todo = [from];
    while (todo.length) {
      const [x, z] = todo.pop(), go = (nx, nz) => { if (solid(nx, nz) && !seen.has(key(nx, nz))) { seen.add(key(nx, nz)); todo.push([nx, nz]); } };
      const pad = (l.pads ?? []).some(([px, pz]) => Math.hypot(px - x, pz - z) < PAD.r + 0.6), far = pad ? 12 : HOP;
      for (let k = 0; k < 16; k++) for (let d = 1; d <= far; d++) go(Math.round(x + Math.sin(k * Math.PI / 8) * d), Math.round(z + Math.cos(k * Math.PI / 8) * d));
    }
    return seen;
  };
  const near = ([x, z]) => [Math.round(x), Math.round(z)], from = reach(near([l.ball.x, l.ball.z])), end = game === 'soccer' ? [0, -52] : [0, -45];
  for (const s of l.stars) {
    assert.ok(solid(...s) && Math.abs(s[0]) < 32, `${game} ${l.name}: star on grass`); assert.ok(from.has(key(...near(s))), `${game} ${l.name}: star at ${s} can be reached`);
    assert.ok(reach(near(s)).has(key(...end)), `${game} ${l.name}: can still score after the star at ${s}`);
    const t = new Sim({ ball: { x: s[0], z: s[1] + 2 }, defenders: [], stars: l.stars }, Math.random, game); for (let k = 0; k < 90; k++) t.step(1 / 120, { x: 0, z: -1 }); assert.equal(t.starCount, 1, 'rolling through picks it up');
  }
});
for (const game of ['soccer', 'football']) for (const n of [1, 2, 7, 30, 45]) {
  const l = arcadeRound(n, game); assert.equal(l.defenders.length, Math.min(30, n), 'one more defender a round'); assert.equal(l.stars, undefined);
  assert.ok(l.defenders.every((d) => Math.hypot(d.x - l.ball.x, d.z - l.ball.z) > 9), 'nobody starts on top of you');
}
console.log('Star and arcade checks passed');
