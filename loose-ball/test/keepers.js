// Checks the kinds of goalkeeper and the sprinklers. Run with: node test/keepers.js
import assert from 'node:assert/strict';
import { Sim, SPRINKLER, GOAL } from '../src/sim.js';
import { LEVELS, arcadeRound } from '../src/levels.js';

const dice = (q) => () => ((q = (q * 16807) % 2147483647) / 2147483647), UP = { x: 0, z: -1, boost: false, hop: false };
// One keeper, one ball rolling at him from z = -34.
function shot(gk, { x = 0, vx = 0, secs = 1.6, input } = {}) {
  const s = new Sim({ ball: { x, z: -34 }, defenders: [{ role: 'keeper', x: 0, z: -51.6, speed: 3, windup: 0.4, gk }] }, dice(5)), k = s.defenders[0], b = s.ball; s.time = 5; b.vz = -7.5; b.vx = vx; let out = -99, dive = 0;
  for (let i = 0; i < secs * 120 && s.phase === 'play'; i++) { s.step(1 / 120, input?.(s, k) ?? UP); out = Math.max(out, k.z); if (k.state === 'dive') dive = k.dive; s.events.length = 0; }
  return { s, k, out, dive };
}
assert.ok(shot('rush').out > shot('').out + 2.5, 'one comes out to meet you'); assert.ok(shot('line').out < GOAL.z + 1.2, 'one never leaves his line');
const swerve = (way) => (s) => ({ ...UP, x: s.ball.z < -43 ? way * 0.4 : 0 });
for (const way of [-1, 1]) assert.equal(shot('dive', { secs: 2.6, input: swerve(way) }).dive, way, 'one dives the way you are going');
assert.equal(shot('dive', { secs: 2.6, input: (s, k) => (k.state === 'dive' || k.state === 'getup' ? { ...UP, x: -0.4 } : swerve(1)(s)) }).s.phase, 'goal', 'and turning back beats him');
const kinds = (l) => l.defenders.find((d) => d.role === 'keeper')?.gk, all = LEVELS.map(kinds); for (const k of ['line', 'rush', 'dive']) assert.ok(all.filter((q) => q === k).length > 12, `plenty of ${k} in the season`);
assert.ok(LEVELS.slice(0, 3).every((l) => !kinds(l)), 'none in the first three matches'); assert.equal(new Set([4, 5, 6, 7].map((n) => kinds(arcadeRound(n, 'soccer')))).size, 4, 'arcade takes them in turn');

// Sprinklers
const wet = () => { const s = new Sim({ ball: { x: 0, z: 0 }, defenders: [], sprinklers: [[0, 0]] }, dice(3)); s.time = 5; return s; };
{ const s = wet(); let on = 0, most = 0, dry = 1; for (let i = 0; i < 120 * 20; i++) { s.step(1 / 120, { x: 0, z: 0, boost: false, hop: false }); s.ball.x = s.ball.z = s.ball.vx = s.ball.vz = 0; if (s.sprinklers[0].on) on++; most = Math.max(most, s.sprinklers[0].wet); if (i > 600) dry = Math.min(dry, s.sprinklers[0].wet); } assert.ok(on > 600 && on < 1200, 'they come and go'); assert.ok(most > 0.99 && dry < 0.6, 'the grass soaks and dries'); assert.equal(s.wetAt(SPRINKLER.r + 0.1, 0), 0, 'only where the water reaches'); }
const swing = (w) => { const s = wet(), b = s.ball; s.sprinklers[0].wet = w; b.x = -3; b.z = 2; b.vz = -7; for (let i = 0; i < 36; i++) { s.sprinklers[0].wet = w; s.step(1 / 120, { x: 1, z: 0, boost: false, hop: false }); } return b.vx; };
assert.ok(swing(1) < swing(0) * 0.6, 'the ball turns slowly on it');
const boots = (w) => { const s = new Sim({ ball: { x: 0, z: 3 }, defenders: [{ role: 'chase', x: 0, z: 0, speed: 6, windup: 0.4 }], sprinklers: [[0, 0]] }, dice(4)), d = s.defenders[0]; s.time = 5; d.vz = -6; d.cooldown = 99; let slipped = false; for (let i = 0; i < 60; i++) { s.sprinklers[0].wet = w; s.step(1 / 120, { x: 0, z: 0, boost: false, hop: false }); if (s.events.some((e) => e.type === 'slip')) slipped = true; s.events.length = 0; } return slipped; };
assert.ok(boots(1) && !boots(0), 'and defenders who turn too sharply go down');
console.log('Goalkeeper and sprinkler checks passed');
