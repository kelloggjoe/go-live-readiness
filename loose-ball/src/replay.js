// Goal replays. The last few seconds of every match are kept on a tape, 60 pictures a second: where the
// ball, the players and the mowers were, and what each player was doing. To show them again the tape is
// laid over the match for one picture at a time. The rules stand still meanwhile and get everything back after.
const FRAMES = 180, BALL = 7, ONE = 11, STATES = ['run', 'windup', 'swing', 'crouch', 'slide', 'getup', 'fallen', 'gutted', 'cheer', 'cast', 'stomp', 'dive'];
export const FROM = -0.9, TO = 0.42; // seconds before and after the ball crosses the line

// Full pace at first, then nearly standing still as the ball goes in.
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const pace = (at) => 0.72 - 0.58 * ease(-0.42, -0.06, at) + 0.3 * ease(0.08, 0.2, at);

export function createTape() {
  let tape = new Float64Array(0), size = 0, n = 0, goal = -1, kept = null;
  const frame = (sim, to, k) => {
    const b = sim.ball; to[k++] = b.x; to[k++] = b.y; to[k++] = b.z; to[k++] = b.vx; to[k++] = b.vy; to[k++] = b.vz; to[k++] = b.netted ? 1 : 0;
    for (const d of sim.defenders) { to[k++] = d.x; to[k++] = d.y; to[k++] = d.z; to[k++] = d.heading; to[k++] = d.vx; to[k++] = d.vz; to[k++] = d.stride; to[k++] = d.wide; to[k++] = d.t; to[k++] = d.dash; to[k++] = STATES.indexOf(d.state) + (d.hook ? 100 : 0) + (d.fooled > 0 ? 200 : 0); }
    for (const m of sim.mowers) { to[k++] = m.x; to[k++] = m.z; to[k++] = m.heading; }
  };
  // Sets the match to a point between pictures i and j.
  const lay = (sim, from, i, j, f) => {
    const mix = () => { const v = from[i] + (from[j] - from[i]) * f; i++; j++; return v; }, turn = () => { const a = from[j] - from[i], v = from[i] + Math.atan2(Math.sin(a), Math.cos(a)) * f; i++; j++; return v; }, b = sim.ball;
    b.x = mix(); b.y = mix(); b.z = mix(); b.vx = mix(); b.vy = mix(); b.vz = mix(); b.netted = from[i] > 0; i++; j++;
    for (const d of sim.defenders) { d.x = mix(); d.y = mix(); d.z = mix(); d.heading = turn(); d.vx = mix(); d.vz = mix(); d.stride = mix(); d.wide = mix(); const s = from[i + 2], same = s === from[j + 2]; d.t = same ? from[i] + (from[j] - from[i]) * f : from[i]; d.dash = from[i + 1]; d.hook = s % 200 >= 100; d.fooled = s >= 200 ? 0.1 : 0; d.state = STATES[s % 100]; i += 3; j += 3; }
    for (const m of sim.mowers) { m.x = mix(); m.z = mix(); m.heading = turn(); }
  };
  return {
    clear() { n = 0; goal = -1; kept = null; },
    keep(sim) {
      if (goal >= 0 && n > goal + (TO + 0.05) * 60) return; const need = BALL + sim.defenders.length * ONE + sim.mowers.length * 3;
      if (need !== size || !n) { size = need; n = 0; if (tape.length < size * FRAMES) tape = new Float64Array(size * FRAMES); }
      if (goal < 0 && sim.phase === 'goal') goal = n; frame(sim, tape, (n % FRAMES) * size); n++;
    },
    get ready() { return goal >= 0 && n - 1 >= goal + TO * 60 && goal + FROM * 60 >= Math.max(0, n - FRAMES); },
    show(sim, at) {
      if (!kept) { kept = new Float64Array(size); frame(sim, kept, 0); }
      const q = Math.min(n - 1.001, Math.max(Math.max(0, n - FRAMES), goal + at * 60)), i = Math.floor(q); lay(sim, tape, (i % FRAMES) * size, ((i + 1) % FRAMES) * size, q - i);
    },
    restore(sim) { if (kept) lay(sim, kept, 0, 0, 0); kept = null; },
  };
}
