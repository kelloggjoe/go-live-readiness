// Practice: one move at a time, moving on when it's done.
export const DRILLS = [
  { name: 'Passing', need: 3, say: k => `Press ${k('pass')} as the ring closes on the spot. Green is perfect`, feed: 'in', hit: e => e.type === 'dig' && e.q > 0 },
  { name: 'Quick set', need: 2, say: k => `Pass it, then ${k('pass', 'Quick')} to set it fast. Point at a wing to choose who hits it`, feed: 'in', hit: e => e.type === 'set' && !e.lob && e.q > 0 },
  { name: 'Lob set', need: 1, say: k => `Pass it, then ${k('dive', 'Lob')} to float it. They jump higher and hit through the block`, feed: 'in', hit: e => e.type === 'set' && e.lob && e.q > 0 },
  { name: 'Back row', need: 1, say: () => `Pass it, then point away from the net as you set. The one at the back takes it`, feed: 'in', hit: e => e.type === 'set' && !e.lane && e.q > 0 },
  { name: 'Hitting', need: 2, say: k => `${k('hit', 'Jump')} to jump, ${k('hit')} again when the ring reaches the ball. Aim with the stick`, feed: 'up', hit: e => e.type === 'spike' && e.q > 0 },
  { name: 'Tipping', need: 1, say: k => `Jump with ${k('hit', 'Jump')}, then ${k('dive', 'Tip')} up there to drop it over the block`, feed: 'up', hit: e => e.type === 'tip' },
  { name: 'Serving', need: 2, say: k => `${k('hit', 'Serve')} to throw it up, ${k('hit')} again as the ring closes. The closer you are, the harder it goes`, feed: 'serve', hit: e => e.type === 'serve' && e.q > 0 },
  { name: 'Blocking', need: 1, say: k => `Pick a side, line up with the hitter and press ${k('hit', 'Block')} when the ring closes`, feed: 'foe', hit: e => e.type === 'stuff' || e.type === 'touch' },
  { name: 'Diving', need: 1, say: k => `This one's too far to run to. Press ${k('pass')} a little early and you'll dive for it`, feed: 'wide', hit: e => e.type === 'dig' && e.dove },
  { name: 'Skyline Spike', need: 1, say: k => `The meter's full. Press ${k('dive', 'Skyline')} instead of jumping, then ${k('hit')} when the ring closes`, feed: 'up', full: true, hit: e => e.type === 'super' && e.q > 0 },
];
export class Practice {
  constructor(M, me) { this.M = M; this.me = me; this.i = 0; this.done = 0; this.wait = 0; this.n = 0; this.t = 0; M.passive = 1 - me; this.set(); }
  get drill() { return DRILLS[this.i]; }
  set() {
    const M = this.M, D = this.drill, me = this.me, z = [-2, 2.2, .4, -3][this.n++ % 4]; this.t = 0; M.meter = [0, 0]; if (D.full) M.meter[me] = 1; M.passive = D.feed === 'foe' ? null : 1 - me; M.ball.dead = false; M.over = false; M.score = [0, 0];
    if (D.feed === 'in') M.feed(me, 5.4, z, 1.7); if (D.feed === 'wide') { M.feed(me, 5, z > 0 ? 4.4 : -4.4, .7); const p = M.flight.who; M.flight.wide = true; if (p) { p.z = Math.sign(z) * -1.8; p.x = M.side(me) * 7.4; for (const q of M.mates(me)) if (q !== p && q.role !== 'net') { q.z = Math.sign(z) * -3.4; q.x = M.side(me) * (q.lane ? 5 : 8); } } }; if (D.feed === 'up') M.toss(me, M.mates(me).findIndex(p => p.role !== 'net' && p.lane === (z > 0 ? 1 : -1)), 2); if (D.feed === 'foe') M.toss(1 - me, M.mates(1 - me).findIndex(p => p.role !== 'net' && p.lane === (z > 0 ? 1 : -1)), 0); if (D.feed === 'serve') { M.serving = me; M.setServe(); }
  }
  events(list) { if (this.wait > 0) return null; for (const e of list) { if (e.p && e.p.team !== this.me) continue; if (this.drill.hit(e)) { this.done++; if (this.done >= this.drill.need) { this.wait = 1.7; return 'done'; } return 'one'; } } return null; }
  // Returns true once every drill is finished.
  step(dt) {
    const M = this.M; this.t += dt; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { if (++this.i >= DRILLS.length) return true; this.done = 0; this.set(); } return false; }
    if (M.phase === 'rest' || this.t > 14 && M.phase !== 'serve' && M.phase !== 'ready') this.set(); return false;
  }
}
