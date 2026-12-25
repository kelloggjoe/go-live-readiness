// Plays every level many times with two simple bots, to catch levels that are
// impossible or that need no dodging. Run with: npm test
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Sim, GOAL, holeAt } from '../src/sim.js';
import { LEVELS } from '../src/levels.js';

const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const straight = (s) => { const b = s.ball, l = Math.hypot(b.x, GOAL.z - 1 - b.z); return { x: -b.x / l, z: (GOAL.z - 1 - b.z) / l }; };

function dodger(s, m) { // steers round nearby defenders with ~0.2 s reactions
  if (s.time < (m.next || 0)) return finish(s, m);
  m.next = s.time + 0.2;
  const b = s.ball, gk = s.defenders.find((d) => d.role === 'keeper');
  const aim = gk ? (gk.x > 0 ? -2.3 : 2.3) : 0;
  let best = -1e9, out;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const gx = aim - b.x, gz = GOAL.z - 1 - b.z, gl = Math.hypot(gx, gz);
    let score = ((x * gx + z * gz) / gl) * 1.4;
    // Close to goal, stop shying away from the keeper and shoot for the open side.
    for (const d of s.defenders) for (const t of [0.25, 0.5]) {
      if (d === gk && b.z < -45) continue;
      const q = Math.hypot(b.x + x * 8 * t - d.x - d.vx * t, b.z + z * 8 * t - d.z - d.vz * t);
      score -= Math.max(0, 2.6 - q) * (d.state === 'windup' ? 1.6 : 0.8);
    }
    for (const d of s.defenders) if (d.role === 'ref' && d.cooldown <= 0) score -= Math.max(0, 7 - Math.hypot(b.x + x * 3 - d.x, b.z + z * 3 - d.z)) * 0.12;
    if (s.holes.length) {
      // Fine to head for a hole only if a hop would land beyond it.
      const vx = x * 7.5 + s.slope.x * 0.6, vz = z * 7.5 + s.slope.z * 0.6, hit = [0.12, 0.25, 0.4, 0.55, 0.7].find((t) => bad(s, b.x + vx * t, b.z + vz * t, 0.5));
      if (hit) score -= bad(s, b.x + vx * (hit + 0.62), b.z + vz * (hit + 0.62), 0.6) || s.spell?.kind === 'heavy' ? (0.9 - hit) * 9 : 0.5;
    }
    if (Math.abs(b.x + x * 4) > 34) score -= 1;
    if (score > best) { best = score; out = { x, z }; }
  }
  const danger = s.defenders.some((d) => (d.state === 'windup' || d.role === 'keeper') && Math.hypot(d.x - b.x, d.z - b.z) < 5);
  const hop = s.defenders.some((d) => d.state === 'slide' && Math.hypot(d.x - b.x, d.z - b.z) < 2.6);
  m.out = { ...out, boost: danger, hop };
  return finish(s, m, hop);
}

// Unopened holes count too, because the grass cracks before they give way.
const bad = (s, x, z, pad) => s.holes.some((h) => (h.open > 0 || h.warn > 0) && holeAt(h, x, z, pad) < 1);
function finish(s, m, hop = false) {
  const b = s.ball, flip = s.spell?.kind === 'reverse' && s.spell.t < s.spell.secs - 0.5 ? -1 : 1; // half a second to notice
  hop ||= bad(s, b.x + b.vx * 0.09, b.z + b.vz * 0.09, 0.1);
  return { ...m.out, x: m.out.x * flip, z: m.out.z * flip, hop };
}

const LIMIT = 45; // games per bot, seconds of play before giving up

function play(i) {
  const level = LEVELS[i], row = [];
  for (const p of [level.ball, ...level.defenders]) for (const h of level.holes ?? []) {
    if (!h.opens && holeAt(h, p.x, p.z, 0.4) < 1) { console.error(`${level.name}: something starts in the hole at ${h.x}, ${h.z}`); process.exitCode = 1; }
  }
  if (level.holes?.length > 16) throw new Error('at most 16 holes per level');
  for (const [bot, GAMES] of [[straight, 20], [dodger, 80]]) {
    let wins = 0, time = 0, kicks = 0, stalled = 0;
    for (let n = 0; n < GAMES; n++) {
      const s = new Sim({ ...level, ball: { x: level.ball.x + (n % 9) * 0.5 - 2, z: level.ball.z } }, rng(n + 1)), m = {};
      while (s.time < LIMIT && s.phase !== 'goal' && s.phase !== 'lost') s.step(1 / 120, { boost: false, hop: false, ...bot(s, m) });
      if (!Number.isFinite(s.ball.x + s.ball.y + s.ball.z)) throw new Error('ball left reality');
      if (s.phase === 'goal') { wins++; time += s.time; } else if (s.phase !== 'lost') stalled++;
      kicks += 3 - s.kicksLeft;
    }
    row.push({ win: wins / GAMES, text: `${Math.round((wins / GAMES) * 100)}% won, ${(time / (wins || 1)).toFixed(1)} s, ${(kicks / GAMES).toFixed(1)} kicks, ${stalled} stalled` });
  }
  console.log(`${String(i + 1).padStart(2)} ${level.name.padEnd(16)} straight ${Math.round(row[0].win * 100)}% | dodger ${row[1].text}`);
  if (row[1].win < 0.1) { console.error('    too hard: the dodging bot almost never wins'); process.exitCode = 1; }
}

// One process per level, so they run side by side. Pass a number to run one level.
if (process.argv[2]) play(process.argv[2] - 1);
else {
  const queue = [...LEVELS.keys()].reverse(); // slowest first
  const next = () => {
    if (!queue.length) return;
    spawn(process.execPath, [fileURLToPath(import.meta.url), queue.shift() + 1], { stdio: 'inherit' })
      .on('exit', (code) => { if (code) process.exitCode = 1; next(); });
  };
  for (let n = availableParallelism(); n > 0; n--) next();
}
