// All camera work lives here: play, big moments, replays, the walk-on and the menus.
import { T } from './kit.js';
import { HX } from './sim.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export class Camera {
  constructor(calm) { this.calm = calm; this.cam = new T.PerspectiveCamera(30, 1, .5, 260); this.look = new T.Vector3(); this.pos = new T.Vector3(0, 12, 26); this.P = new T.Vector3(); this.K = new T.Vector3(); this.shake = 0; this.punch = 0; this.shot = null; this.st = 0; this.snap = true; this.side = 0; }
  // side is which way the person playing attacks (1 or -1), or 0 for two players. On an upright phone they look over the net from behind their own team.
  get upright() { return this.cam.aspect < 1 && !!this.side; }
  size(aspect) { this.cam.aspect = aspect; this.base = this.cam.fov = aspect < 1 ? 62 : 2 * Math.atan(.245 * Math.max(1, Math.min(1.5, 1.72 / aspect))) * 57.2958; this.cam.updateProjectionMatrix(); }
  fov(f) { if (Math.abs(f - this.cam.fov) > .02) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
  menu(t) { const a = this.calm ? .3 : Math.sin(t * .12) * .5; this.fov(this.base < 40 ? 34 : 60); this.pos.set(Math.sin(a) * 25, 8.5, Math.cos(a) * 24); this.look.set(-4.5, 1.8, -1.5); this.cam.position.copy(this.pos); this.cam.lookAt(this.look); this.snap = true; }
  // Straight to the next shot, with nothing left over from the last one
  still() { this.snap = true; this.hold = this.hug = this.push = this.punch = this.kick = this.drop = this.shake = 0; }
  update(M, dt, t, shot = null) {
    this.held = M.stop > 0;
    if (shot !== this.shot) { if (shot === 'replay' || this.shot === 'replay') this.snap = true;  this.shot = shot; this.st = 0; } this.st += dt; const tall = this.cam.aspect < 1;
    if (shot === 'lineup') { const s = Math.sin(t * .25) * .4; this.fov(tall ? 50 : 32 * Math.max(1, 1.78 / this.cam.aspect)); if (tall) { this.pos.set(17, 2.4, s * .4); this.look.set(6, -1.9, 0); } else { this.pos.set(22.6, 2.7, .8 + s); this.look.set(6, 1.6, 4.35); } this.snap = true; return this.apply(dt); }
    if (shot === 'intro' && !this.calm && this.st < 2.75) { this.walkOn(M, this.st, tall); this.snap = true; return this.apply(dt); }
    if (shot === 'replay') return this.replay(M, dt, tall);
    if (shot === 'win') return this.win(M, dt, t, tall);
    this.play(M, dt, tall);
  }
  // From behind your own baseline, for upright phones. Up on the stick is over the net.
  long(M, P, K) { const b = M.ball, e = this.side; P.set(-e * 20.4, 11.6, clamp(b.z, -4, 4) * .12); K.set(-e * 3.4, -1.1 + clamp(b.y - 4, 0, 5) * .2, clamp(b.z, -4, 4) * .14); return 60; }
  // Sideline view, a little behind your own team. It leans with the ball and never turns, so the stick always means the same thing.
  play(M, dt, tall) {
    const b = M.ball, P = this.P, K = this.K, e = this.side; let k = 3.2, fov = this.base, cut = false; const live = M.phase === 'play' || M.phase === 'serve' || M.phase === 'ready', far = Math.max(HX, M.hx || HX), bx = clamp(b.x, -far, far), high = clamp(b.y - 5, 0, 5);
    K.set(bx * .3, 1.85 + high * .3, -.7 + b.z * .07); P.set(bx * .3 - e * 5.6, 10.1 + high * .1, 23.4 + high * .6);
    const near = HX - (M.hx || HX); P.y -= near * (near < 0 ? .9 : .45); P.z -= near * (near < 0 ? 3.2 : 1.5); // closer on a short court, further back on a big one
    if (this.upright) { fov = this.long(M, P, K); P.x += e * near * .9; }
    const F = M.flight, lp = M.players.find(p => p.state === 'leap'); this.push = (this.push || 0) + ((lp && !this.calm ? 1 : 0) - (this.push || 0)) * (1 - Math.exp(-dt * 7));
    if (this.push > .01) { const c = lp || this.lp; this.lp = c; if (c && this.upright) { const u = this.push * .5; P.lerp(this.v2.set(c.x - e * 13, 9.5, c.z * .3), u); k = 7; } else if (c) { const u = this.push * .72; K.lerp(this.v1.set(c.x * .8, 4.1, c.z * .6), u); P.lerp(this.v2.set(c.x * .5 - e * 3, 5.6, 18.5), u); k = 7; } }
    else if (live && F && F.kind === 'super') k = 5;
    // whoever won it gets a moment, close enough to see them enjoy it
    this.hold = Math.max(0, (this.hold || 0) - dt); const on = !this.hold && M.phase === 'point' && M.hero && M.phaseT > .45 && !this.calm && !this.upright; if (on && !this.hug) this.star = { x: M.hero.x, z: M.hero.z }; this.hug = clamp((this.hug || 0) + (on ? dt / .5 : -dt / .5), 0, 1);
    if (this.hug > 0) { const p = this.star, u = ease(this.hug); k = 3.2 + 2 * u; K.lerp(this.v1.set(p.x * .9, 2.2, p.z), .92 * u); P.lerp(this.v2.set(p.x * .85, 3.6, p.z + 10.5), .85 * u); }
    if (this.hold > 0 && this.hit?.k && !this.calm) { K.x += (this.hit.x - K.x) * this.hit.k; if (this.upright) P.y += 9 * this.hit.k; else P.x += (this.hit.x - P.x) * this.hit.k * .6; k = Math.max(k, 6); } // look where it landed
    this.go(P, K, dt, k, cut, fov);
  }
  v1 = new T.Vector3(); v2 = new T.Vector3();
  go(P, K, dt, k, cut, fov) { const e = cut || this.snap ? 1 : 1 - Math.exp(-dt * k); this.pos.lerp(P, e); this.look.lerp(K, this.snap ? 1 : Math.min(1, e * 1.15)); this.punch *= Math.exp(-dt * 8); this.fov((this.snap ? fov : this.cur + (fov - this.cur) * (1 - Math.exp(-dt * 4))) - this.punch); this.cur = this.cam.fov + this.punch; this.snap = false; this.apply(dt); }
  // Round the winners, kept to the right of the menu
  win(M, dt, t, tall) { const s = M.wonBy ? 1 : -1, L = M.players.filter(p => p.team === M.wonBy), x = L.reduce((a, p) => a + p.x, 0) / L.length, z = L.reduce((a, p) => a + p.z, 0) / L.length, w = this.calm ? 0 : Math.sin(t * .3) * .8; if (tall) { this.P.set(x + w, 5, z + 19); this.K.set(x, -3.4, z); } else { this.P.set(x - 4.4 + w, 3.4, z + 14.5); this.K.set(x - 4.1, 1.7, z); } void s; this.go(this.P, this.K, dt, 2.2, false, tall ? 52 : 33); }
  // A sweep over the net, then each captain.
  walkOn(M, s, tall) {
    this.fov(this.base); this.cur = this.base; if (s < 1.15) { const u = s / 1.15; this.pos.set(-13 + u * 5, 9 - u * 3.5, 15 - u * 2); this.look.set(-2 + u * 3, 1.6, -3); return; }
    const second = s > 1.95, p = M.players.find(q => q.captain && q.team === +second) || M.players.find(q => q.team === +second), u = (s - (second ? 1.95 : 1.15)) / .8, f = p.face, r = (tall ? 7.2 : 6) - u * .6, a = f + (second ? -1 : 1) * (1.02 + u * .14);
    this.pos.set(p.x + Math.cos(a) * r, 1.9, p.z + Math.sin(a) * r); this.look.set(p.x, 1.5, p.z);
  }
  replay(M, dt, tall) {
    // Placed for where the ball comes down, and always from above the heads, so you see the hit and the landing.
    const B = M.ball, b = { x: clamp(B.x, -HX - 2, HX + 2), y: Math.min(B.y, 6), z: clamp(B.z, -5.5, 5.5) }, R = M.replay, L = R.land, s = Math.sign(L.x) || 1, lx = clamp(L.x, -HX, HX), P = this.P, K = this.K; let k = 9;
    if (R.kind % 2) { P.set(lx * .55 + s * 1.5, 4.6, 14.5); const up = clamp(B.y - 3.6, 0, 5); P.z += up * .9; K.set(b.x * .8 + lx * .1, .9 + b.y * .42 + up * .3, b.z * .5 + L.z * .15); } // level with the landing, across the court
    else { P.set(s * (HX + 7.5), 5.4, clamp(L.z, -3, 3) * .4 + 5); K.set(b.x * .75 + lx * .1, .7 + b.y * .42, b.z * .65 + L.z * .1); } // from behind whoever got beaten
    this.go(P, K, dt, k, false, this.base + (tall ? 0 : 1));
  }
  kick = 0; drop = 0; // a thump through the ground: the view drops and springs back
  apply(dt) { if (!this.held) this.shake *= Math.exp(-dt * 9); for (let i = 0, h = Math.min(dt, .05) / 4; i < 4; i++) { this.kick += (-520 * this.drop - 22 * this.kick) * h; this.drop += this.kick * h; } const j = () => (Math.random() - .5) * this.shake, x = j(), y = j() + this.drop, L = this.v1.copy(this.look); this.cam.position.set(this.pos.x + x, Math.max(.6, this.pos.y + y), this.pos.z); L.x += x; L.y += y; this.cam.lookAt(L); if (this.shake > .02) this.cam.rotateZ(j() * .03); } // the whole picture moves, not just the angle
}
