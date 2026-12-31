// Keeps the last few seconds of play so a point can be shown again from another angle.
const N = 420, PF = ['x', 'z', 'vx', 'vz', 'face', 'state', 'T', 'h', 'hv', 'act', 'actT', 'actQ', 'role'], BF = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'trail', 'spin'], FF = ['kind', 'team', 'touch', 'tc', 'x', 'z', 'h', 'jumpAt', 'out', 'net'];
const slot = () => ({ dt: 0, players: Array.from({ length: 12 }, () => ({})), ball: {}, F: {}, who: -1, hit: -1, holder: -1, live: false });
export class Replay {
  constructor() { this.ring = Array.from({ length: N }, slot); this.n = 0; this.head = 0; this.on = false; }
  clear() { this.n = 0; this.on = false; }
  add(M, dt, ev = []) {
    const s = this.ring[this.head]; this.head = (this.head + 1) % N; this.n = Math.min(N, this.n + 1); s.dt = dt; s.t = M.t; s.ts = M.timeScale; s.stop = M.stop; s.phase = M.phase; s.meter = [...M.meter]; s.ev = ev.filter(e => e.type !== 'point' && e.type !== 'end' && e.type !== 'grade').map(e => ({ ...e, p: e.p ? e.p.id : -1 }));
    for (let i = 0; i < M.players.length; i++) { const a = M.players[i], b = s.players[i]; for (const f of PF) b[f] = a[f]; } for (const f of BF) s.ball[f] = M.ball[f];
    const F = M.flight; s.live = !!F; if (F) for (const f of FF) s.F[f] = F[f]; s.who = F?.who ? F.who.id : -1; s.hit = F?.hitter ? F.hitter.id : -1; s.holder = M.ball.holder ? M.ball.holder.id : -1; s.sv = M.sv ? { id: M.sv.p.id, tm: M.sv.tm, st: M.sv.st, tc: M.sv.tc } : null;
  }
  // Builds a stand-in match that the renderer can draw exactly like the real one.
  start(M, seconds) {
    // from a run-up before the ball lands to a beat after
    let f = this.n - 1; while (f > 0 && !this.at(f).ev.some(e => e.type === 'floor')) f--; if (f < 30) return false; let i = f, t = 0; while (i > 0 && t < seconds) t += this.at(--i).dt; this.end = f; t = 0; while (this.end < this.n - 1 && t < .42) t += this.at(++this.end).dt;
    this.i = i; this.acc = 0; this.on = true; this.side = M.wonBy ? -1 : 1; const e = this.at(f).ev.find(e => e.type === 'floor'); this.land = { x: e.x, z: e.z }; this.kind = (this.kind || 0) + 1; this.fresh = [];
    this.M = { players: M.players.map(p => ({ id: p.id, team: p.team, idx: p.idx, kind: p.kind, captain: p.captain })), ball: {}, flight: null, phase: 'play', phaseT: 0, meter: [0, 0], aim: [null, null], stop: 0, timeScale: 1, active: M.active, humans: [false, false], score: M.score, replay: this }; this.load(); return true;
  }
  at(i) { return this.ring[(this.head - this.n + i + N * 2) % N]; }
  load() {
    const s = this.at(this.i), R = this.M; R.t = s.t; R.timeScale = s.ts; R.stop = s.stop; R.phase = s.phase === 'point' ? 'replay' : s.phase; R.meter = s.meter; for (let i = 0; i < R.players.length; i++) Object.assign(R.players[i], s.players[i]); Object.assign(R.ball, s.ball); R.ball.holder = s.holder < 0 ? null : R.players[s.holder]; R.sv = s.sv ? { p: R.players[s.sv.id], tm: s.sv.tm, st: s.sv.st, tc: s.sv.tc } : null;
    R.flight = s.live ? { ...s.F, who: s.who < 0 ? null : R.players[s.who], hitter: s.hit < 0 ? null : R.players[s.hit], land: null } : null; for (const e of s.ev) this.fresh.push({ ...e, p: e.p < 0 ? null : R.players[e.p] });
  }
  // Events come back too, so the replay throws up the same sand
  drain() { const e = this.fresh; this.fresh = []; return e; }
  step(dt) { this.acc += dt; while (this.on && this.acc > this.at(this.i).dt) { this.acc -= this.at(this.i).dt; if (++this.i >= this.end) { this.on = false; this.n = 0; return; } this.load(); } }
}
