// Plays one side the way a person would: only through the buttons and the hints on screen, with slow reactions and imperfect timing.
export class Bot {
  constructor(m, tm = 0, { err = .06, react = .22, press = 1, move = true, seed = 7, lob } = {}) { this.m = m; this.tm = tm; this.o = { err, react, press, move, lob }; let a = seed; this.r = () => { a = a * 16807 % 2147483647; return a / 2147483647; }; this.key = ''; this.off = { pass: 0, hit: 0, dive: 0 }; }
  g() { return (this.r() + this.r() + this.r() + this.r() - 2) * 1.73; } // about a unit bell curve
  tap(k) { this.off[k] = .07; }
  step(dt) {
    const m = this.m, I = m.input[this.tm], c = m.cue(this.tm), s = m.side(this.tm); for (const k in this.off) { this.off[k] -= dt; I[k] = this.off[k] > 0; } I.x = I.z = 0; if (!c) { this.key = ''; return; }
    const key = c.kind + (m.flight ? m.flight.t0 : 0) + c.p.id; if (key !== this.key) { this.key = key; this.t = 0; this.e = this.g() * this.o.err; this.done = this.r() > this.o.press; this.ax = this.r() * 2 - 1; this.az = this.r() * 2 - 1; this.tip = this.r() < .15; this.lob = this.r() < (this.o.lob ?? .35); this.wait = .5 + this.r() * .6; } this.t += dt; if (this.t < this.o.react) return;
    if (c.kind === 'dig' || c.kind === 'block') { const x = c.kind === 'block' ? s * .8 : c.x, d = Math.hypot(x - c.p.x, c.z - c.p.z); if (this.o.move && d > .35 && !(c.out)) { I.x = (x - c.p.x) / d; I.z = (c.z - c.p.z) / d; } } else { I.x = this.ax; I.z = this.az; }
    if (this.done) return; const go = k => { this.tap(k); this.done = true; };
    if (c.kind === 'serve') { if (this.t > this.wait) go('hit'); return; }
    if (c.kind === 'wait' || c.out || c.pressed) return; if (c.left <= (c.dive ? .22 + this.e : this.e)) go(c.kind === 'set' && this.lob ? 'dive' : c.kind === 'dig' || c.kind === 'set' ? 'pass' : c.kind === 'jump' && c.full ? 'dive' : c.kind === 'swing' && c.tip && this.tip ? 'dive' : 'hit');
  }
  // What a learner would do for the drills that need something particular. Called after step.
  drill(name, c) {
    const m = this.m, I = m.input[this.tm], s = m.side(this.tm), F = m.flight; if (name === 'Bouncing it' && (c?.kind === 'swing' || c?.kind === 'jump')) { I.x = c.kind === 'swing' ? s : 0; I.z = 0; }
    if (name === 'Swinging on two' && F?.team === this.tm) { if (F.touch === 2) { const t = m.t - F.t0; for (const k in this.off) { this.off[k] = 0; I[k] = false; } I.hit = t > .3 && t < .36; } }
    if (name === 'Dropping off' && F && F.team !== this.tm) { for (const k in this.off) { this.off[k] = 0; I[k] = false; } I.x = s; I.z = 0; }
  }
}
