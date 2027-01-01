// Hitting lines: a warm-up, and a contest to see how high you can bounce it. Ten sets, nobody blocking. The steeper and harder it goes into the sand, the higher it comes back up, and how steep it can go depends on how high you meet it and how close to the net.
import { HIGH, NET, BR, JUMP_H, REACH } from './sim.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, u) => a + (b - a) * u, G = 20;
export const BALLS = 10, FEET = 3; // the court's drawn a little big, so about three feet to a unit
const SPIN = 30, BOUNCE = .88, SHORT = .42; // topspin pulls a hit down half as hard again as gravity. SHORT is as near the net as there's room for the ball
export const feet = h => Math.round(h * FEET);
export class Lines {
  constructor(M, me, kind) {
    this.M = M; this.me = me; M.bounce = this; M.autopass = false; /* no swing, no bounce */ M.passive = 1 - me; const L = M.mates(me); this.p = L.find(p => p.kind === kind) || L[0]; this.setter = L.find(p => p !== this.p && p.role === 'net') || L.find(p => p !== this.p); this.queue = L.filter(p => p !== this.p && p !== this.setter);
    this.marks = []; this.best = 0; this.h = 0; this.top = 0; this.wait = .9; this.t = 0; this.live = false; M.phase = 'rest'; M.sv = null; M.ball.holder = null; M.active[me] = this.p.id; for (const p of M.players) { const [x, z] = this.spot(p); Object.assign(p, { x, z, vx: 0, vz: 0 }); } this.hands();
  }
  // Where everyone stands: a setter at the net, the rest of the line behind you, and the other side out of the way, chasing balls
  spot(p) { const s = this.M.side(this.me), q = this.queue.indexOf(p); if (p === this.p) return [s * 5.6, 2.3]; if (p === this.setter) return [s * 1.1, -.6]; if (q >= 0) return [s * (8 + q * 1.7), 3.1 + q * .3]; return [[-s * 10.2, -2.6], [-s * 10.4, 2], [-s * 7.6, -6.3], [-s * 4.4, -6.5]][p.idx % 4]; }
  stand(p, h) { if (p === this.p && this.up && this.live) return this.M.run(p, 0, 0, 1, h); const [x, z] = this.spot(p); this.M.seek(p, x, z, .8, h); }
  hands() { const M = this.M, c = this.setter; Object.assign(M.ball, { x: c.x, y: 2.1, z: c.z + .3, vx: 0, vy: 0, vz: 0, g: 0, dead: true, trail: 0, spin: 0 }); }
  // No two sets are the same: some are tight to the net, some are off it, and some hang longer. They're all close enough that a good jump can put it right under the net
  toss() {
    const M = this.M, s = M.side(this.me), p = this.p; this.hands(); this.t = 0; this.live = true; this.done = false; this.up = false; this.h = this.top = 0; this.rise = 0; M.meter = [0, 0]; M.score = [0, 0]; M.over = false; M.hero = null; M.phase = 'play'; M.lastTeam = this.me; M.last = this.setter; M.touches = 2; M.crossings = 0; M.ball.dead = false; M.flush();
    this.setter.act = 'set'; this.setter.actT = 0; this.setter.actQ = 2; M.send(s * lerp(.12, .32, M.r()), REACH + JUMP_H * HIGH * p.st.jump * .97, 2.3 + (M.r() - .5) * .9, lerp(1.15, 1.5, M.r())); M.emit('set', { p: this.setter, q: 1, h: p, lane: 1, lob: false, x: M.ball.x, y: M.ball.y, z: M.ball.z }); M.plan('set', { q: 2, hitter: p, lane: 1, set: 2 }); M.flight.high = true; M.flight.net = 0;
  }
  // The shortest this ball can land and still get over the tape, from where the hand met it. Higher, or closer to the net, and that's a foot or so; lower or further off and it's a long way back
  edge(z, v) { const M = this.M, s = -M.side(this.me); if (M.ball.x * s > -.02) return SHORT; /* already level with the tape */ for (let x = SHORT; x < 8.4; x += .02) { this.shoot(s * x, z, v); const n = M.overNet(); if (n && n.y >= NET + BR * .78) return x; } return 8.4; }
  shoot(x, z, v) { const b = this.M.ball; this.M.send(x, BR, z, Math.hypot(x - b.x, b.y - BR, z - b.z) / v, SPIN); }
  // It goes from the hand to where they aimed: short or deep, line or cross, and anywhere between. e is how far off the beat they were, early below nought.
  swing(p, q, e = 0) {
    const M = this.M, b = M.ball, s = -M.side(this.me), A = M.flight.hand || { x: 0, z: 0 }, off = Math.min(1, Math.abs(e) / .13), v = 30.5 * (.8 + .2 * p.st.power) * (1.03 - .45 * off), z = lerp(b.z, Math.sign(A.z) * (M.hz - .3), Math.min(1, Math.abs(A.z)));
    M.note(p); M.mark(p, 'spike', q, e); const edge = this.edge(z, v), aim = A.x < 0 ? lerp(4.6, edge, Math.min(1, -A.x * 1.15)) : lerp(4.6, M.hx - .6, Math.min(1, A.x));
    const x = Math.max(SHORT, aim * (1 + (e < 0 ? Math.max(0, -e - .04) * 30 : -Math.max(0, e - .035) * 7))); this.shoot(s * x, z, v); this.x = x; this.edgeAt = edge; // early, the hand's still under it and it floats long. Late, it's pulled down toward the tape
    const perfect = q === 2 && p.h > .8 * HIGH * JUMP_H * p.st.jump; b.spin = 1; b.trail = perfect ? 3 : q ? 2 : 1; M.stop = perfect ? .085 : q ? .05 : .025; M.emit('spike', { p, q, short: x < 3.9, perfect, v, x: b.x, y: b.y, z: b.z }); M.plan('spike', { by: p, pow: perfect ? 1.25 : .6 + .3 * (q > 0), q, pts: 1 });
  }
  // The ball has met the sand going down at v. It comes back up with most of that, so straight down goes straight up, and a flat one skips away low
  rebound(v) { if (this.up || !this.live || this.M.ball.x * this.M.side(this.me) > 0) return 0; this.up = true; const up = v * BOUNCE; this.h = up * up / (2 * G); this.rise = up / G; this.end = this.t + this.rise; return up; }
  mark(h) { this.live = false; this.done = true; this.marks.push(h); this.fresh = h > this.best + .01 && this.marks.length > 1; this.best = Math.max(this.best, h); return h; }
  events(list) { for (const e of list) if (e.type === 'point' && this.live && e.team !== this.me) { this.mark(0); this.wait = 1.3; return 'miss'; } return null; }
  // Returns 'peak' as it stops climbing, and true once all ten are gone.
  step(dt) {
    const M = this.M; M.active[this.me] = this.p.id; this.t += dt * (M.stop > 0 ? 0 : M.timeScale);
    { const F = M.flight, b = M.ball, s = M.side(this.me); if (this.live && F?.kind === 'set' && b.vy < 0 && b.y < NET + BR && b.x * s < BR + .1) { b.vx = s * 1.6; b.x = s * Math.max(.04, b.x * s); } } // nobody swung, so a tight one rolls off the net on their own side
    if (this.live && this.up) { this.top = Math.max(this.top, Math.min(this.h, M.ball.y - BR)); if (this.t >= this.end || M.ball.vy <= 0) { this.top = this.h; this.mark(this.h); this.wait = .7 + Math.min(1, this.h / 14); return 'peak'; } return false; }
    if (this.live) { if (this.t > 7) { this.mark(0); this.wait = .6; return 'miss'; } return false; }
    if (M.took(this.me, 'hit') | M.took(this.me, 'pass')) this.wait = Math.min(this.wait, .15); this.wait -= dt; const [x, z] = this.spot(this.p); if (this.wait <= 0 && (this.wait < -2 || this.marks.length >= BALLS || Math.hypot(this.p.x - x, this.p.z - z) < .9)) { if (this.marks.length >= BALLS) return true; this.toss(); } return false;
  }
}
