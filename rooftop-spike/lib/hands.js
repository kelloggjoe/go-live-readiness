// Your own arms, for playing in first person. They hang off the camera and go where the real ones would: a platform to dig, hands up to set or block, a swing to hit.
import { T, LOOK, add, pill, solid } from './kit.js';
import { limb } from './models.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, u) => a + (b - a) * u, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
function arm(tm, k, s) { // the hand is at the middle and points away from you, with the forearm running back toward the elbow
  const g = new T.Group(), { F, D } = limb(tm, k), kit = LOOK[tm].ui, A = [Math.PI / 2, 0, 0];
  add(g, 's', F, 0, 0, .2, .068, .062, .13); add(g, 's', F, 0, -.004, .4, .08, .076, .2); add(g, 's', F, 0, -.006, .62, .088, .084, .2); add(g, 'c', kit, 0, 0, .135, .071, .055, .066, A);
  add(g, 's', D, 0, 0, .02, .082, .043, .095); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .042; add(g, pill(.0235, .07), D, x, .004, -.088 - (i === 1 || i === 2 ? .018 : 0), 1, 1, 1, [Math.PI / 2, 0, -x * 1.5]); } add(g, pill(.025, .055), D, -s * .088, -.006, .01, 1, 1, 1, [Math.PI / 2, 0, s * .75]);
  solid(g); g.traverse(o => { o.castShadow = false; o.frustumCulled = false; }); return g;
}
export class Hands {
  constructor(scene) { this.s = scene; this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.bench = {}; this.v = new T.Vector3(); this.e = new T.Vector3(); this.b = new T.Vector3(); this.now = [0, 1].map(() => new Float32Array(7)); this.bob = 0; }
  wear(tm, k) { const id = tm + '-' + k; if (id === this.id) return; this.id = id; this.g.clear(); this.pair = this.bench[id] ||= [-1, 1].map(s => arm(tm, k, s)); this.g.add(...this.pair); this.fresh = true; }
  hide() { this.g.visible = false; this.fresh = true; }
  // Everything's in the camera's own space: x right, y up, -z ahead. Each arm is a hand, an elbow and a roll.
  pose(M, p, cam, dt, tm, k, ball) {
    this.wear(tm, k); this.g.visible = true; this.g.position.copy(cam.position); this.g.quaternion.copy(cam.quaternion); cam.updateMatrixWorld();
    const F = M.flight, b = M.ball, st = p.state, me = F && F.who === p && M.phase === 'play', left = me ? F.tc - M.t : 9, B = this.b.copy(ball).applyMatrix4(cam.matrixWorldInverse), d = B.length() || 1, act = p.actT < .55 ? p.act : '', serve = M.sv && M.sv.p === p && M.phase === 'serve', v = Math.hypot(p.vx, p.vz), narrow = Math.min(1, cam.aspect / 1.2);
    this.bob += v * dt * 1.15; const sw = Math.sin(this.bob * 2.2) * Math.min(1, v / 5), at = r => { const q = Math.min(r, Math.max(.2, d - .2)) / d; return [B.x * q, B.y * q, B.z * q]; };
    // low and ready, moving with the run
    let P = [-1, 1].map(s => [s * .3 * narrow, -.5 + sw * s * .05, -.52 + sw * s * .13, s * .44, -.8, .05, s * .5]), rate = 14; const put = (i, ...a) => { P[i] = a; };
    if (M.sv && M.sv.p === p && (serve && b.holder === p || M.phase === 'ready')) { const u = .62; put(0, B.x * u - .13, B.y * u - .06, B.z * u, -.44, -.7, .05, -1.3); put(1, B.x * u + .13, B.y * u - .06, B.z * u, .44, -.7, .05, 1.3); }
    else if (act === 'dig') { const u = ease(p.actT / .16) * (1 - ease((p.actT - .16) / .3)); for (const [i, s] of [[0, -1], [1, 1]]) put(i, s * .055, -.42 + .24 * u, -.72, s * .2, -.72 + .1 * u, -.02, s * -.5); rate = 26; }
    else if (me && F.touch === 1 && left < .6 || st === 'dive') { const u = st === 'dive' ? 1 : ease((.6 - left) / .28), [x, y] = at(.8), w = ease((.3 - left) / .22) * (me ? 1 : 0); for (const [i, s] of [[0, -1], [1, 1]]) put(i, mix(P[i][0], s * .055 + clamp(x, -.35, .35) * w, u), mix(-.5, mix(-.4, clamp(y - .07, -.5, .1), w * .7), u), mix(-.5, -.74, u), s * .2, mix(-.8, -.68, u), -.02, mix(P[i][6], s * -.5, u)); rate = 20; }
    else if (me && F.touch === 2 && left < .6 && st === 'run' || act === 'set' || act === 'dump' || act === 'lob') { const go = act ? 1 - ease((p.actT - .1) / .3) : ease((.6 - left) / .25), out = act ? ease(p.actT / .1) * .14 : 0, [x, y, z] = act ? [0, .2, -.5] : at(.62); for (const [i, s] of [[0, -1], [1, 1]]) put(i, mix(P[i][0], clamp(x, -.22, .22) + s * .17, go), mix(P[i][1], clamp(y, -.1, .36) - .03 + out, go), mix(P[i][2], Math.min(z, -.36) - out * .6, go), s * .42, mix(-.8, -.42, go), .02, s * mix(.5, 1.05, go)); rate = 22; }
    else if (st === 'block') { const s0 = p.hv < 0 ? ease((.4 - p.h) / .4) : 0, side = (p.palm || 0) * (p.team ? -1 : 1); for (const [i, s] of [[0, -1], [1, 1]]) put(i, s * .15 + side * .12, mix(.3, -.2, s0), -.6 - (p.press || 0) * .12, s * .3, -.42, -.04, s * .2); for (const a of P) a.up = 1; rate = 24; }
    else if (['spike', 'super', 'tip'].includes(act) && (p.h > 0 || p.actT < .3)) { const u = act === 'tip' ? ease(p.actT / .25) * .4 : 1 - Math.exp(-p.actT * 15); put(1, mix(this.hx ?? .1, -.16, u), mix(this.hy ?? .3, -.5, u), -.66, mix(.3, .36, u), mix(-.1, -.72, u), .02, .1); put(0, -.3, -.6, -.4, -.4, -.85, .05, -.5); rate = act === 'tip' ? 30 : 60; }
    else if ((st === 'jump' || st === 'leap') && (me || serve)) { const l = serve ? M.sv.tc - M.t : left, w = ease((.1 - l) / .08), [x, y, z] = at(.68), c = ease((.45 - l) / .2); this.hx = clamp(x, -.3, .3); this.hy = clamp(y, -.15, .42); put(0, clamp(x - .14, -.42, .1), mix(.16, -.5, w), -.62, -.36, mix(-.4, -.8, w), .02, -.4); put(1, mix(mix(.4, .5, c), this.hx, w), mix(mix(.1, .3, c), this.hy, w), mix(mix(-.45, -.3, c), Math.min(z, -.5), w), mix(.5, .28, w), mix(-.2, -.12, w), .06, .1); rate = w > 0 ? 60 : 18; }
    else if (serve) put(0, -.16, .1 - ease(M.sv.t / .5) * .2, -.6, -.34, -.5, .04, Math.PI);
    else if (me && F.touch === 3 && F.hitter && st === 'run') { const u = ease((.45 - ((F.jumpAt ?? F.tc - .42) - M.t)) / .3); for (const a of P) { a[1] -= .25 * u; a[2] += .3 * u; } }
    else if (M.phase === 'point' && M.wonBy === p.team && M.phaseT > .3) { const h = Math.abs(Math.sin(M.t * 7)) * .06; for (const [i, s] of [[0, -1], [1, 1]]) put(i, s * .34 * narrow, .02 + h, -.62, s * .42, -.5, 0, s * .2); rate = 9; }
    const e = this.fresh ? 1 : 1 - Math.exp(-dt * rate); this.fresh = false;
    this.pair.forEach((g, i) => { const c = this.now[i], a = P[i]; for (let j = 0; j < 7; j++) c[j] += (j === 6 ? Math.atan2(Math.sin(a[6] - c[6]), Math.cos(a[6] - c[6])) : a[j] - c[j]) * e; g.position.set(c[0], c[1], c[2]); g.up.set(0, 1, 0); this.v.set(c[3], c[4], c[5]).sub(g.position).normalize(); g.quaternion.setFromUnitVectors(this.e.set(0, 0, 1), this.v); g.rotateZ(c[6]); });
  }
}
