// Plays every level many times with two simple bots, to catch levels that are
// impossible or that need no dodging. Run with: npm test
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Sim, GOAL } from '../src/sim.js';
import { LEVELS } from '../src/levels.js';

const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const straight = (s) => { const b = s.ball, l = Math.hypot(b.x, GOAL.z - 1 - b.z); return { x: -b.x / l, z: (GOAL.z - 1 - b.z) / l }; };

function dodger(s, m) { // steers round nearby defenders with ~0.2 s reactions
  if (s.time < (m.next || 0)) return { ...m.out, hop: false };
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
    if (Math.abs(b.x + x * 4) > 34) score -= 1;
    if (score > best) { best = score; out = { x, z }; }
  }
  const danger = s.defenders.some((d) => (d.state === 'windup' || d.role === 'keeper') && Math.hypot(d.x - b.x, d.z - b.z) < 5);
  const hop = s.defenders.some((d) => d.state === 'slide' && Math.hypot(d.x - b.x, d.z - b.z) < 2.6);
  m.out = { ...out, boost: danger, hop };
  return m.out;
}

const GAMES = 100, LIMIT = 45; // games per bot, seconds of play before giving up

function play(i) {
  const level = LEVELS[i], row = [];
  for (const bot of [straight, dodger]) {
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
  console.log(`${i + 1} ${level.name}\n    straight: ${row[0].text}\n    dodger:   ${row[1].text}`);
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
