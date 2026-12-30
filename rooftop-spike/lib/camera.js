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
  update(M, dt, t, shot = null) {
    if (shot !== this.shot) { if (shot === 'replay' || this.shot === 'replay') this.snap = true;  this.shot = shot; this.st = 0; } this.st += dt; const tall = this.cam.aspect < 1;
    if (shot === 'lineup') { const s = Math.sin(t * .25) * .4; this.fov(tall ? 50 : 32); if (tall) { this.pos.set(17, 2.4, s * .4); this.look.set(6, -1.9, 0); } else { this.pos.set(20.5, 2.6, 1.2 + s); this.look.set(6, 1.75, 4.15); } this.snap = true; return this.apply(dt); }
    if (shot === 'intro' && !this.calm && this.st < 2.75) { this.walkOn(M, this.st, tall); this.snap = true; return this.apply(dt); }
    if (shot === 'replay') return this.replay(M, dt, tall);
    this.play(M, dt, tall);
  }
  // From behind your own baseline, for upright phones. Up on the stick is over the net.
  long(M, P, K) { const b = M.ball, e = this.side; P.set(-e * 18.6, 10.6, clamp(b.z, -4, 4) * .22); K.set(-e * 3.6, -.9 + clamp(b.y - 4, 0, 5) * .2, clamp(b.z, -4, 4) * .3); return 58; }
  // Sideline view, a little behind your own team. It leans with the ball and never turns, so the stick always means the same thing.
  play(M, dt, tall) {
    const b = M.ball, P = this.P, K = this.K, e = this.side; let k = 3.2, fov = this.base, cut = false; const live = M.phase === 'play' || M.phase === 'serve' || M.phase === 'ready', bx = clamp(b.x, -HX, HX), high = clamp(b.y - 5, 0, 5);
    K.set(bx * .3, 1.85 + high * .3, -.7 + b.z * .07); P.set(bx * .3 - e * 5.6, 10.1 + high * .1, 23.4 + high * .6);
    if (this.upright) fov = this.long(M, P, K);
    const F = M.flight, lp = M.players.find(p => p.state === 'leap'); this.push = (this.push || 0) + ((lp && !this.calm ? 1 : 0) - (this.push || 0)) * (1 - Math.exp(-dt * 7));
    if (this.push > .01) { const c = lp || this.lp; this.lp = c; if (c) { const u = this.push * .72; K.lerp(this.v1.set(c.x * .8, 3, c.z * .6), u); P.lerp(this.v2.set(c.x * .5 - e * 3, 6, 15), u); k = 7; } }
    else if (live && F && F.kind === 'super') k = 5;
    if (M.phase === 'point' && M.hero && M.phaseT < 1.55 && M.phaseT > .6 && !this.calm) { const p = M.hero; k = 2.6; K.lerp(this.v1.set(p.x, 1.7, p.z), .55); P.lerp(this.v2.set(p.x - (e || (p.x < 0 ? 1 : -1)) * 2, 5.5, p.z + 14), .4); }
    this.go(P, K, dt, k, cut, fov);
  }
  v1 = new T.Vector3(); v2 = new T.Vector3();
  go(P, K, dt, k, cut, fov) { const e = cut || this.snap ? 1 : 1 - Math.exp(-dt * k); this.pos.lerp(P, e); this.look.lerp(K, this.snap ? 1 : Math.min(1, e * 1.15)); this.punch *= Math.exp(-dt * 8); this.fov((this.snap ? fov : this.cur + (fov - this.cur) * (1 - Math.exp(-dt * 4))) - this.punch); this.cur = this.cam.fov + this.punch; this.snap = false; this.apply(dt); }
  // A sweep over the net, then each captain.
  walkOn(M, s, tall) {
    this.fov(this.base); this.cur = this.base; if (s < 1.15) { const u = s / 1.15; this.pos.set(-13 + u * 5, 9 - u * 3.5, 15 - u * 2); this.look.set(-2 + u * 3, 1.6, -3); return; }
    const second = s > 1.95, p = M.players[second ? 3 : 0], u = (s - (second ? 1.95 : 1.15)) / .8, f = p.face, r = (tall ? 7.2 : 6.4) - u * .6, a = f + (second ? -1 : 1) * (.85 + u * .14);
    this.pos.set(p.x + Math.cos(a) * r, 1.5, p.z + Math.sin(a) * r); this.look.set(p.x, 1.6, p.z);
  }
  replay(M, dt, tall) {
    const B = M.ball, b = { x: clamp(B.x, -HX, HX), y: Math.min(B.y, 6), z: clamp(B.z, -5, 5) }, R = M.replay, s = R.side, P = this.P, K = this.K, kind = R.kind % 3; let k = 7;
    if (kind === 1) { P.set(-s * 6.5 + b.x * .25, 2.6, 9.6); K.set(b.x * .6, 1.9 + b.y * .22, b.z * .5); } // low at the net post
    else if (kind === 2) { P.set(s * 15.5, 3.1, 3.4 + b.z * .2); K.set(b.x * .5, 1.3 + b.y * .35, b.z * .6); } // from behind whoever got beaten
    else { P.set(b.x * .3 - s * 8, 7.5, 13); K.set(b.x * .55, 1 + b.y * .35, b.z * .6); }
    this.go(P, K, dt, k, false, this.base + (tall ? 0 : 6));
  }
  apply(dt) { this.shake *= Math.exp(-dt * 8); const j = () => (Math.random() - .5) * this.shake; this.cam.position.set(this.pos.x + j(), Math.max(.6, this.pos.y + j()), this.pos.z); this.cam.lookAt(this.look); }
}
