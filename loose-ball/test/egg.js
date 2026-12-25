// Does the football behave like one? Run by npm test.
import assert from 'node:assert/strict';
import { EGG, axis, lying, stepEgg, restHeight } from '../src/egg.js';
import { Sim, TD_LINE } from '../src/sim.js';

const make = (o) => ({ x: 0, y: EGG.b, z: 0, vx: 0, vy: 0, vz: 0, q: lying(), w: [0, 0, 0], ...o });
const energy = (s) => { const u = axis(s.q), k = s.w.reduce((t, v, i) => t + v * u[i], 0), w2 = s.w.reduce((t, v) => t + v * v, 0), L = 0.4 * EGG.b ** 2, W = 0.2 * (EGG.a ** 2 + EGG.b ** 2); return 10 * s.y + 0.5 * (s.vx ** 2 + s.vy ** 2 + s.vz ** 2) + 0.5 * (L * k * k + W * (w2 - k * k)); };
const run = (s, secs, on = () => {}) => { for (let t = 0; t < secs; t += 1 / 120) { stepEgg(s, 1 / 120, 10, true, 0); on(s); } return s; };

// Rolling side-on (axis across the pitch) is smooth. End over end is not.
const wobble = (o) => { let lo = 9, hi = 0; run(make(o), 1.2, (s) => { lo = Math.min(lo, s.y); hi = Math.max(hi, s.y); }); return hi - lo; };
const smooth = wobble({ vz: -5, w: [-5 / EGG.b, 0, 0] }), rough = wobble({ q: [Math.SQRT1_2, 0, 0, Math.SQRT1_2], vz: -5 });
assert.ok(smooth < 0.01, `side-on roll wobbles by ${smooth}`); assert.ok(rough > 0.04, `end over end only moves ${rough}`);

// Dropped on its tip it ends up lying down, and it never gains energy.
const s = make({ y: 1.5, q: [0.1, 0, 0.05, 0.99], vz: -3 }), start = energy(s); let worst = 0;
run(s, 12, () => { worst = Math.max(worst, energy(s) - start); });
assert.ok(worst < start * 0.02, `gained energy: ${worst}`); assert.ok(Math.abs(axis(s.q)[1]) < 0.15, 'settles on its side'); assert.ok(Math.abs(s.y - restHeight(s.q)) < 0.01);

// Small differences in how it lands send it different ways.
const land = (tilt) => { const e = make({ y: 2, q: [Math.sin(tilt / 2), 0, 0, Math.cos(tilt / 2)], vx: 4 }); run(e, 2); return e.z; };
const spread = [-0.7, 0.1, 0.9].map(land); assert.ok(Math.max(...spread) - Math.min(...spread) > 0.4, `bounces are all alike: ${spread}`);

// And in the game: steerable, scores on the line, stays in bounds.
const drive = (input, secs, x = 0, z = 0) => { const g = new Sim({ ball: { x, z }, defenders: [] }, () => 0.4, 'football'); for (let t = 0; t < secs && g.phase === 'play'; t += 1 / 120) { g.step(1 / 120, { boost: false, hop: false, ...input }); assert.ok(Math.abs(g.ball.x) < 34.2 && Math.abs(g.ball.z) < 52.7 && Number.isFinite(g.ball.y) && g.ball.y < 3); } return g; };
assert.ok(drive({ x: 0, z: -1 }, 2).ball.z < -11, 'rolls forward'); assert.ok(drive({ x: 1, z: 0 }, 2).ball.x > 9, 'and sideways');
const td = drive({ x: 0, z: -1 }, 9, 25, -30); assert.equal(td.phase, 'goal'); assert.ok(td.ball.z < TD_LINE);
for (let a = 0; a < 6.3; a += 0.4) drive({ x: Math.sin(a), z: Math.abs(Math.cos(a)), boost: true, hop: true }, 8, 20, 30);
console.log(`Football checks passed (side-on wobble ${(smooth * 100).toFixed(1)} cm, end over end ${(rough * 100).toFixed(1)} cm)`);
