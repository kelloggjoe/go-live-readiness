// Plays every level many times with two simple bots, to catch levels that are
// impossible or that need no dodging. Run with: npm test
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Sim, GOAL, TORCH, inOutline } from '../src/sim.js';
import { LEVELS as SOCCER, JOINING, FOOTBALL, arcadeRound } from '../src/levels.js';

// Where the bot should head while the ball is still above a given z: the first
// matching [z, ...[x, z]] wins, and it picks the nearest of the points listed.
const ROUTES = {
  'Long jump': [[-6, [-15, -4], [0, -4], [15, -4]], [-28, [-10, -26], [10, -26]]],
  'Bounce house': [[-1, [0, 1]]],
  'Last light': [[0, [-12, 3], [12, 3]]],
  'Island hopping': [[8.5, [-6, 11], [6, 11]], [-10.5, [-15, -8], [0, -8], [15, -8]], [-29.5, [-7, -27], [7, -27]]],
  'Leap of faith': [[-3, [-19, 0], [19, 0]]],
  'Moon landing': [[12, [-13, 14.5], [13, 14.5]], [-23, [-15, -20.5], [0, -20.5], [15, -20.5]]],
  Zigzag: [[1, [17, 0]], [-14, [-16, -15]], [-29, [17, -30]]],
  Tightrope: [[-20, [0, -20]]],
  'Ridge run': [[-18, [0, -18]]],
};
const target = (s, name, aim) => {
  const b = s.ball, leg = ROUTES[name]?.find(([z]) => b.z > z);
  if (!leg || b.y > 0.6) return s.egg ? [b.x * 0.9, b.z - 20] : [aim, GOAL.z - 1];
  return leg.slice(1).sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.z) - Math.hypot(q[0] - b.x, q[1] - b.z))[0];
};

const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const straight = (s) => { const b = s.ball, l = Math.hypot(b.x, GOAL.z - 1 - b.z); return { x: -b.x / l, z: (GOAL.z - 1 - b.z) / l }; };

function dodger(s, m, name) { // steers round nearby defenders with ~0.2 s reactions
  if (s.time < (m.next || 0)) return finish(s, m);
  m.next = s.time + 0.2;
  const b = s.ball, gk = s.defenders.find((d) => d.role === 'keeper');
  const aim = gk ? (gk.x > 0 ? -2.3 : 2.3) : 0;
  const to = target(s, name, aim);
  let best = -1e9, out;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const gx = to[0] - b.x, gz = to[1] - b.z, gl = Math.hypot(gx, gz);
    let score = ((x * gx + z * gz) / gl) * 1.4;
    // Close to goal, stop shying away from the keeper and shoot for the open side.
    for (const d of s.defenders) for (const t of [0.25, 0.5]) {
      if (d === gk && b.z < -45) continue;
      const q = Math.hypot(b.x + x * 8 * t - d.x - d.vx * t, b.z + z * 8 * t - d.z - d.vz * t);
      score -= Math.max(0, 2.6 - q) * (d.state === 'windup' ? 1.6 : 0.8);
    }
    for (const d of s.defenders) if (d.role === 'ref' && d.cooldown <= 0) score -= Math.max(0, 7 - Math.hypot(b.x + x * 3 - d.x, b.z + z * 3 - d.z)) * 0.12;
    for (const o of s.mowers) for (const t of [0.2, 0.45, 0.7]) {
      const q = Math.hypot(b.x + x * 7.5 * t - o.x - Math.sin(o.heading) * o.speed * t, b.z + z * 7.5 * t - o.z - Math.cos(o.heading) * o.speed * t);
      score -= Math.max(0, 2.6 - q) * 1.5;
    }
    if (s.dark) for (const d of s.defenders) if (d.role !== 'keeper' && d.state !== 'fallen') {
      const px = b.x + x * 3 - d.x, pz = b.z + z * 3 - d.z, l = Math.hypot(px, pz), off = Math.abs(Math.atan2(Math.sin(Math.atan2(px, pz) - d.heading), Math.cos(Math.atan2(px, pz) - d.heading)));
      if (l < TORCH.range + 1 && off < TORCH.half + 0.15) score -= 0.9;
    }
    if (s.holes.length && (b.y < 0.6 || !s.pads.length)) { // on a trampoline flight, ignore what is below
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
const bad = (s, x, z, pad) => s.holes.some((h) => (h.open > 0 || h.warn > 0) && inOutline(h, x, z, pad));
function finish(s, m, hop = false) {
  const b = s.ball, flip = s.spell?.kind === 'reverse' && s.spell.t < s.spell.secs - 0.5 ? -1 : 1; // half a second to notice
  hop ||= b.y < 0.3 && bad(s, b.x + b.vx * 0.09, b.z + b.vz * 0.09, 0.1);
  return { ...m.out, x: m.out.x * flip, z: m.out.z * flip, hop };
}

// football: node test/balance.js football [level]
// arcade rounds 1 to 16: node test/balance.js [football] arcade [round]
const args = process.argv.slice(2), has = (w) => args.includes(w) && args.splice(args.indexOf(w), 1).length > 0;
const game = has('football') ? 'football' : 'soccer', arcade = has('arcade'), LEVELS = arcade ? Array.from({ length: 16 }, (_, i) => arcadeRound(i + 1, game)) : game === 'football' ? FOOTBALL : SOCCER, only = args[0];
const LIMIT = 45; // games per bot, seconds of play before giving up

function play(i) {
  const level = { ...LEVELS[i], route: arcade ? '' : (game === 'football' ? JOINING.filter((l) => !l.added) : SOCCER)[i].name }, row = [];
  for (const p of [level.ball, ...level.defenders]) for (const h of level.holes ?? []) {
    if (!h.opens && inOutline(h, p.x, p.z, 0.4)) { console.error(`${level.name}: something starts in the hole at ${h.x}, ${h.z}`); process.exitCode = 1; }
  }
  if (level.holes?.length > 16) throw new Error('at most 16 holes per level');
  for (const [bot, GAMES] of [[straight, 20], [dodger, 60]]) {
    let wins = 0, time = 0, kicks = 0, stalled = 0;
    for (let n = 0; n < GAMES; n++) {
      const s = new Sim({ ...level, ball: { x: level.ball.x + (n % 9) * 0.5 - 2, z: level.ball.z } }, rng(n + 1), game), m = {};
      while (s.time < LIMIT && s.phase !== 'goal' && s.phase !== 'lost') s.step(1 / 120, { boost: false, hop: false, ...bot(s, m, level.route) });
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
if (only) play(only - 1);
else {
  const queue = [...LEVELS.keys()].reverse(); // slowest first
  const next = () => {
    if (!queue.length) return;
    spawn(process.execPath, [fileURLToPath(import.meta.url), ...(game === 'football' ? [game] : []), ...(arcade ? ['arcade'] : []), queue.shift() + 1], { stdio: 'inherit' })
      .on('exit', (code) => { if (code) process.exitCode = 1; next(); });
  };
  for (let n = availableParallelism(); n > 0; n--) next();
}
