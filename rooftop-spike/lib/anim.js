// Player animation. Every frame builds a target pose from what the engine says a player is doing, then eases the skeleton toward it.
// Joint signs: +z swings a limb forward (an arm: 0 hangs, 1.57 points ahead, 3.14 straight up), a knee bends with -z, an elbow with +z.
const sin = Math.sin, cos = Math.cos, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(sin(a), cos(a)), mix = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// channels: y lift, tz/tx whole-body tilt, ty extra turn, spine and head (z nod, y turn, x lean), then shoulders, elbows, hips, knees for each side, eyelids, squash, and how far each arm stretches
const CH = ['y', 'tz', 'tx', 'ty', 'sz', 'sy', 'sx', 'hz', 'hy', 'hx', 'a0', 'a0x', 'e0', 'a1', 'a1x', 'e1', 'l0', 'l0x', 'k0', 'l1', 'l1x', 'k1', 'lid', 'sq', 'r0', 'r1'], N = CH.length, I = Object.fromEntries(CH.map((c, i) => [c, i]));
const ARMS = ['a0', 'a0x', 'e0', 'a1', 'a1x', 'e1', 'r0', 'r1'].map(c => I[c]);
// How springy each joint is. 1 settles without overshoot, lower swings past and comes back: loose arms and head, firm hips and legs.
const ZETA = CH.map(c => /^(a|e)[01]/.test(c) ? .74 : c === 'hz' || c === 'hx' ? .65 : c === 'sz' || c === 'sy' || c === 'sx' ? .78 : c === 'sq' ? .45 : /^(lid|hy|y|r0|r1)$/.test(c) ? 1 : .88);
// Moves x toward to like a damped spring, exactly, so it's stable at any frame rate.
function spring(X, V, i, to, w, z, dt) {
  const d = X[i] - to, v = V[i]; if (z >= 1) { const q = (v + w * d) * dt, e = Math.exp(-w * dt); X[i] = to + (d + q) * e; V[i] = (v - w * q) * e; return; }
  const e = Math.exp(-z * w * dt), wd = w * Math.sqrt(1 - z * z), c = cos(wd * dt), s = sin(wd * dt), B = (v + z * w * d) / wd; X[i] = to + e * (d * c + B * s); V[i] = e * (v * c - (z * v + w * d) * w / wd * s);
}
const P = {}, zero = () => { for (const c of CH) P[c] = 0; }, set = o => { for (const k in o) P[k] = o[k]; };
// Limbs spread outward first and swing second, so 'outward' still means outward with the arms overhead.
export function setup(a, i) { for (const m of [...a.arms, ...a.legs]) m.up.rotation.order = 'ZYX'; a.cur = new Float32Array(N); a.vel = new Float32Array(N); a.id = i; a.run = i; a.real = 0; a.px = a.pz = undefined; a.face = null; a.turn = 0; a.was = ''; a.t0 = 0; a.v = 0; a.acc = 0; a.look = 0; a.sh = a.arms.map(m => { const v = m.up.position; return [v.x, 1.2, v.z]; }); }
// Points arm i at a spot in the world, stretching a little if it has to. bend keeps the elbow soft. u blends it in.
function reach(a, p, i, x, y, z, bend, u, far = 1.5, pull = .2) {
  const c = cos(p.face), s = sin(p.face), k = a.k * .97, wx = x - p.x, wz = z - p.z, lean = P.tz + P.sz, top = a.sh[i][1] * k; // the shoulder moves with the lean
  const dx = wx * c + wz * s + sin(lean) * top * .9, dy = y - (p.h || 0) - P.y - top * cos(lean), dz = -wx * s + wz * c - a.sh[i][2] * k, d = Math.hypot(dx, dy, dz) || 1, n = i ? 'a1' : 'a0';
  let an = Math.atan2(dx, -dy); if (an < -1.3) an += PI * 2; P[n] = mix(P[n], an - lean - bend * .5, u); P[n + 'x'] = mix(P[n + 'x'], Math.asin(clamp(dz / d, -.95, .95)), u); P[i ? 'e1' : 'e0'] = mix(P[i ? 'e1' : 'e0'], bend, u); P[i ? 'r1' : 'r0'] = mix(P[i ? 'r1' : 'r0'], clamp((d - pull) / (.6 * k) / Math.max(.5, cos(bend * .5)), 1, far) - 1, u);
}

export function pose(a, p, M, dt, t, calm) {
  const ask = Math.hypot(p.vx, p.vz), b = M.ball, st = p.state, id = p.id, F = M.flight, me = !!F && F.who === p, left = me ? F.tc - M.t : 9, serving = M.sv && M.sv.p === p && (M.phase === 'serve' || M.phase === 'ready');
  if (a.was !== st) { a.t0 = 0; a.T0 = Math.max(p.T, .01); a.was = st; } a.t0 += dt;
  if (a.face === null) a.face = p.face; const df = wrap(p.face - a.face); a.face = p.face; if (dt > 0) { a.turn += (clamp(df / dt, -9, 9) - a.turn) * (1 - Math.exp(-dt * 9)); a.acc += (clamp((ask - a.v) / dt, -40, 40) - a.acc) * (1 - Math.exp(-dt * 8)); a.v = ask; }
  // Legs go by the ground they actually cover, so nobody runs on the spot
  if (dt > 0) { const X = a.px ?? p.x, Z = a.pz ?? p.z, r = Math.hypot(p.x - X, p.z - Z) / dt; a.px = p.x; a.pz = p.z; if (r < 16) a.real += (r - a.real) * (1 - Math.exp(-dt * 20)); }
  const toss = serving && M.phase === 'serve' && M.sv.st === 'toss', v = toss ? Math.max(ask, 3.6) : st === 'run' ? Math.min(ask, a.real * 1.15 + .15) : ask;
  const fwd = p.vx * cos(p.face) + p.vz * sin(p.face), side = p.vz * cos(p.face) - p.vx * sin(p.face), gait = Math.min(1, v / 4.6), fast = clamp((v - 6) / 3, 0, 1), shuffle = gait * clamp(Math.abs(side) / (v + .01) * 1.3 - .35, 0, 1);
  a.run += (Math.abs(fwd) * (2.5 - fast * .3) + Math.abs(side) * 2.6) * (v / (ask + .01)) * dt; const f = a.run, S = sin(f), C = cos(f), play = M.phase === 'play' || M.phase === 'serve';
  zero(); let k = 16;
  const idle = 1 - gait, br = sin(t * 2.2 + id * 1.7), shift = sin(t * .7 + id * 2.3), A = (.86 + fast * .4) * gait * (1 - shuffle), sg = fwd < -.5 ? -1 : 1;
  set({ l0: S * A * sg + idle * .1, l1: -S * A * sg - idle * .06, k0: -(.14 + Math.max(0, C) * (1.3 + fast * .6)) * gait * (1 - shuffle * .6) - idle * .14, k1: -(.14 + Math.max(0, -C) * (1.3 + fast * .6)) * gait * (1 - shuffle * .6) - idle * .1,
    l0x: -.06 - idle * .1 - Math.max(0, S) * shuffle * .62, l1x: .06 + idle * .1 + Math.max(0, S) * shuffle * .62,
    a0: -S * (.95 + fast * .4) * gait * sg * (1 - shuffle) + idle * .08 * br, a1: S * (.95 + fast * .4) * gait * sg * (1 - shuffle) - idle * .08 * br, a0x: -.18 - idle * .1 - gait * .22, a1x: .18 + idle * .1 + gait * .22, e0: .3 + gait * (.65 + fast * .4), e1: .3 + gait * (.65 + fast * .4),
    y: Math.abs(C) * (.08 + fast * .07) * gait, tz: -Math.min(.4, Math.max(0, fwd) * .028 + fast * .14) - clamp(a.acc * .007, -.2, .18), tx: clamp(a.turn * .05 * gait, -.3, .3) + shift * .035 * idle + shuffle * Math.sign(side) * -.09,
    sy: S * .3 * gait * (1 - shuffle), sx: C * .08 * gait, sz: br * .025 * idle + .03, hz: Math.min(.2, v * .02), sq: br * .012 * idle - Math.abs(S) * .05 * gait });
  // eyes on the ball
  const rel = wrap(Math.atan2(b.z - p.z, b.x - p.x) - p.face), far = Math.hypot(b.x - p.x, b.z - p.z); a.look += (clamp(rel, -1.15, 1.15) * Math.min(1, far * 1.2) - a.look) * (1 - Math.exp(-dt * 8)); P.hy = -a.look - P.sy; P.hz += clamp(Math.atan2(b.y - 1.6, Math.max(1.2, far)) * .7, -.3, .7);
  const bl = (t * .31 + id * .37) % 1; if (bl < .035) P.lid = 1;

  // ---- ready: low and loose, weight forward, hands in front. At the net the hands stay high.
  if (play && st === 'run' && !serving) {
    const up = p.role === 'net' && F && F.team !== p.team, c = (1 - gait * .75) * (M.phase === 'serve' && M.sv.tm === p.team ? .4 : 1), bob = sin(t * 6.5 + id * 2) * .022 * c;
    set({ y: P.y - .09 * c + bob, tz: P.tz - .13 * c, l0: P.l0 + .4 * c, l1: P.l1 + .4 * c, k0: P.k0 - .72 * c, k1: P.k1 - .72 * c, l0x: P.l0x - .17 * c, l1x: P.l1x + .17 * c, a0: mix(P.a0, up ? 1.75 : .8, c), a1: mix(P.a1, up ? 1.75 : .8, c), a0x: mix(P.a0x, up ? -.25 : -.3, c), a1x: mix(P.a1x, up ? .25 : .3, c), e0: mix(P.e0, up ? 1.25 : .55, c), e1: mix(P.e1, up ? 1.25 : .55, c) });
  }
  if (serving && st === 'run') { if (b.holder === p) { const w = M.phase === 'serve' ? 1 : .8; reach(a, p, 0, b.x, b.y - .1, b.z, .5, w, 1.2); reach(a, p, 1, b.x, b.y + .1, b.z, .7, w, 1.2); P.hz -= .1; } else { const H = p.team ? 0 : 1, m = H ? 1 : -1; set({ ['a' + (1 - H)]: 2.7, ['e' + (1 - H)]: .1, ['a' + H]: -.6, ['a' + H + 'x']: .3 * m, ['e' + H]: .5, tz: -.12 }); k = 24; } }

  // ---- first touch: arms locked into a platform, meeting the ball low in front
  const act = p.actT < .55 ? p.act : '', hx = F ? F.x : 0, hz = F ? F.z : 0;
  if (me && st === 'run' && F.touch === 1 && left < .55) { const u = smooth((.55 - left) / .3) * smooth((M.t - (F.t0 ?? 0)) / .14), g = 1 - gait * .45; set({ y: P.y - .17 * u * g, tz: mix(P.tz, -.12, u), sz: mix(P.sz, -.1, u), hz: mix(P.hz, 0, u * .5), l0: P.l0 + .45 * u * g, l1: P.l1 + .3 * u * g, k0: P.k0 - .75 * u * g, k1: P.k1 - .7 * u * g, l0x: P.l0x - .2 * u, l1x: P.l1x + .2 * u }); for (const i of [0, 1]) reach(a, p, i, hx, F.h - .26, hz, .04, u, 1.4, .1); k = mix(16, 34, u); const dip = smooth((.2 - left) / .16); set({ y: P.y - .1 * dip, k0: P.k0 - .4 * dip, k1: P.k1 - .4 * dip, l0: P.l0 + .2 * dip, l1: P.l1 + .2 * dip, tz: P.tz - .08 * dip }); /* they sink into it right before it arrives */ if (F.press != null && left > 0) { set({ y: P.y - .07, k0: P.k0 - .3, k1: P.k1 - .3, l0: P.l0 + .15, l1: P.l1 + .15, sq: -.05 }); k = 52; } }
  if (act === 'dig') { const u = clamp(p.actT / .34, 0, 1), q = 1 - smooth(u), e = p.actQ ? 1 : .6; set({ y: P.y - .1 * q + .05 * sin(u * PI), tz: mix(P.tz, -.12, q), l0: P.l0 + .25 * q, l1: P.l1 + .2 * q, k0: P.k0 - .4 * q, k1: P.k1 - .4 * q, a0: mix(P.a0, 1.35 + .45 * sin(u * PI) * e, q), a1: mix(P.a1, 1.35 + .45 * sin(u * PI) * e, q), a0x: mix(P.a0x, .42, q), a1x: mix(P.a1x, -.42, q), e0: P.e0 * (1 - q), e1: P.e1 * (1 - q) }); k = 34; if (p.actQ === 0 && u > .1) P.tz += .22 * sin(u * PI); }
  // ---- second touch: under it, hands over the forehead, then push through
  if (me && st === 'run' && F.touch === 2 && left < .6) { const u = smooth((.6 - left) / .32), w = smooth((.12 - left) / .1); set({ y: P.y - .1 * u * (1 - w), l0: P.l0 + .3 * u * (1 - w), l1: P.l1 + .2 * u, k0: P.k0 - .5 * u * (1 - w), k1: P.k1 - .45 * u * (1 - w), sz: mix(P.sz, .1, u), hz: mix(P.hz, .55, u), hy: P.hy * (1 - u) }); for (const i of [0, 1]) reach(a, p, i, hx, F.h - .1, hz + (i ? .2 : -.2) * cos(p.face), 1.1 - w * .75, u, 1.5, .3); k = mix(16, 32, u); if (F.press != null && left > 0) { set({ y: P.y - .08, k0: P.k0 - .35, k1: P.k1 - .35, sq: -.05 }); k = 50; } }
  if (act === 'set' || act === 'dump') { const u = clamp(p.actT / .4, 0, 1), q = 1 - smooth((u - .35) / .65); set({ y: P.y + .05 * q, a0: mix(P.a0, 2.75, q), a1: mix(P.a1, act === 'dump' ? 2.2 : 2.75, q), a0x: mix(P.a0x, -.16, q), a1x: mix(P.a1x, .16, q), e0: mix(P.e0, .12, q), e1: mix(P.e1, .12, q), r0: .5 * q, r1: .5 * q, hz: mix(P.hz, .4, q), k0: mix(P.k0, -.1, q), k1: mix(P.k1, -.1, q), sz: mix(P.sz, .06, q) }); k = 36; }
  // ---- the run-up: a long last stride with both arms thrown back
  if ((me || F?.fakes?.some(f => f.p === p && !f.done)) && F.touch === 3 && F.hitter && st === 'run') { const u = smooth((.3 - ((F.jumpAt ?? F.tc - .42) - M.t)) / .22); set({ a0: mix(P.a0, -1.25, u), a1: mix(P.a1, -1.25, u), a0x: mix(P.a0x, -.25, u), a1x: mix(P.a1x, .25, u), e0: mix(P.e0, .15, u), e1: mix(P.e1, .15, u), tz: mix(P.tz, -.38, u), y: P.y - .1 * u, k0: P.k0 - .35 * u, k1: P.k1 - .35 * u, l0: P.l0 + .25 * u, l1: P.l1 + .25 * u, sq: P.sq - .06 * u }); k = mix(16, 24, u); }

  // ---- off the ground
  if (st === 'jump' || st === 'leap' || (st === 'land' && ['spike', 'super', 'tip'].includes(act))) {
    // Each side swings with the arm nearer the camera, so the hit is never hidden behind a head. H is that arm, O the other, m which way is outward.
    const H = p.team ? 0 : 1, O = 1 - H, m = H ? 1 : -1, h = 'a' + H, o = 'a' + O, hx_ = h + 'x', ox_ = o + 'x', eh = 'e' + H, eo = 'e' + O;
    const lt = serving && M.sv.st === 'toss' ? M.sv.tc - M.t : me ? left : 9, hit = ['spike', 'super', 'tip'].includes(act), sup = st === 'leap' || act === 'super', cx = serving ? b.x : hx, called = serving ? M.sv.press != null : me && F.press != null;
    const u = smooth(a.t0 / .2), load = smooth((a.t0 - .06) / .16), cock = called ? 1 : 0; // pressing the button pulls the arm back that bit further
    set({ y: 0, tz: .1, sz: (.34 + .14 * cock) * load, sy: -(.6 + .15 * cock) * m * load, sx: 0, tx: 0, l0: -.25 * load + .2 * (1 - u), l1: -.45 * load, k0: -.95 * load - .3, k1: -1.35 * load - .2, l0x: -.12, l1x: .12, [o]: mix(1.7, 2.5, load), [h]: mix(1.7, 3.5 + .25 * cock, load), [ox_]: -.2 * m, [hx_]: .32 * load * m, [eo]: .15, [eh]: 1.7 * load, hz: .3, hy: .35 * load * m, sq: .05 + .04 * cock, ['r' + O]: .1 }); k = called ? 44 : 26;
    if (sup && !hit) { const sp = smooth(a.t0 / .36); set({ ty: -PI * 2 * sp, l0: .5 * (1 - sp) - .2, k0: -1.7 + .6 * sp, k1: -1.8 + .3 * sp, [ox_]: (-1 * (1 - sp) - .2) * m, [hx_]: (1 * (1 - sp) + .3) * m, sz: .45 * sp }); k = 28; }
    if (!hit && lt < .09) { const w = smooth((.09 - lt) / .07); set({ y: .1 * w, sz: mix(P.sz, -.06, w), sy: mix(P.sy, .35 * m, w), sx: mix(P.sx, -.16 * m, w), [o]: mix(P[o], 1.1, w), hz: mix(P.hz, .12, w) }); reach(a, p, H, cx, b.y, serving ? b.z : hz, .04, w, 2.3, .3); k = 66; }
    if (hit) { const tip = act === 'tip', T = tip ? .4 : .3, w = clamp(p.actT / T, 0, 1), d = smooth(w * 1.15), snap = 1 - Math.exp(-p.actT * 26);
      if (tip) set({ sz: 0, sy: .15 * m, [h]: mix(2.75, 2.2, d), [hx_]: .1 * m, [eh]: .15, ['r' + H]: .8 * (1 - d), [o]: .9, [ox_]: -.4 * m, [eo]: .7, l0: -.1, l1: -.25, k0: -.7, k1: -.9 });
      else set({ y: .1 * (1 - snap), tz: -.1 - .12 * snap, sz: -.42 * snap, sx: -.12 * m * (1 - snap), sy: .55 * m * snap, [h]: mix(2.75, .55, d), [hx_]: mix(.05, -.35, d) * m, [eh]: .06 + .4 * d, ['r' + H]: 1.1 * (1 - d), [o]: mix(1, -.35, snap), [ox_]: -.45 * m, [eo]: .9, l0: .55 * snap - .1, l1: .35 * snap - .2, k0: -.75, k1: -.65, hz: .05, hy: 0 }); k = 46; if (p.actT < .05 && !tip) k = 70; }
    if (st === 'land') { P.y -= .1; P.l0 += .4; P.l1 += .4; P.k0 = -1; P.k1 = -1; }
  }
  if (st === 'block') { const u = smooth(a.t0 / .12), dn = p.hv < 0 ? smooth((.45 - p.h) / .4) : 0, s = p.team ? -1 : 1, bz = clamp(b.z, p.z - .75, p.z + .75), near = Math.abs(b.x) < 4 ? 1 : .4; set({ y: 0, tz: -.07, sz: .06 - .18 * u, l0: -.12, l1: .12, k0: -.35, k1: -.5, l0x: -.1, l1x: .1, hz: .3, hy: P.hy * .4, a0: 2.95, a1: 2.95, e0: .04, e1: .04, r0: .62 * u * (1 - dn), r1: .62 * u * (1 - dn) }); const lx = clamp((bz - p.z) * s * near, -.7, .7) * .45; const pm = (p.palm || 0) * s * .5, pr = (p.press || 0) * .35; P.a0x = -.13 + lx + pm; P.a1x = .13 + lx + pm; P.a0 -= pr; P.a1 -= pr; if (act === 'stuff') { const q = 1 - smooth(p.actT / .3); P.a0 -= .55 * q; P.a1 -= .55 * q; P.sz -= .2 * q; } P.a0 = mix(P.a0, 2.2, dn); P.a1 = mix(P.a1, 2.2, dn); P.e0 = P.e1 = .6 * dn; k = mix(22, 44, smooth(a.t0 / .1)); }
  if (st === 'land') { const q = 1 - clamp(a.t0 / a.T0, 0, 1); if (!['spike', 'super', 'tip'].includes(act)) set({ y: -.14 * q, tz: -.15 * q, l0: .55 * q + .1, l1: .5 * q, k0: -1.05 * q - .1, k1: -1 * q - .1, a0: .5, a1: .5, a0x: -.55, a1x: .55, e0: .5, e1: .5 }); P.sq = -.13 * q; k = 34; }

  if (act === 'flinch' && st === 'run' && p.actT < .55) { const q = Math.min(1, p.actT / .05) * (1 - smooth((p.actT - .22) / .33)), n = p.actQ > 2 ? 1 : .75, back = Math.cos(Math.atan2(b.z - p.z, b.x - p.x) - p.face) < 0 ? -1 : 1; set({ y: P.y - .12 * q * n, tz: mix(P.tz, .3 * back, q * n), a0: mix(P.a0, 2.05, q * n), a1: mix(P.a1, 2.05, q * n), a0x: mix(P.a0x, .35, q), a1x: mix(P.a1x, -.35, q), e0: mix(P.e0, 1.5, q), e1: mix(P.e1, 1.5, q), k0: P.k0 - .5 * q, k1: P.k1 - .5 * q, l0: P.l0 + .3 * q, l1: P.l1 + .1 * q, hz: mix(P.hz, -.2, q), lid: .6 * q }); k = 40; } // sand in the face
  // ---- off their feet
  if (st === 'dive') { const u = smooth(a.t0 / .11), arc = sin(clamp(a.t0 / .3, 0, 1) * PI); set({ tz: -1.38 * u, y: .2 * u + .34 * arc, sz: .22, l0: -.2 - .2 * arc, l1: .12, k0: -.55, k1: -.25, l0x: -.12, l1x: .12, a0: 2.85, a1: 2.85, a0x: .1, a1x: -.1, e0: .05, e1: .05, r0: .3 * u, r1: .3 * u, hz: .6, hy: 0, lid: 0 }); k = a.t0 < .14 ? 70 : 40; if (me && b.y < 2.2 && left < .3) { const w = Math.min(1, .35 + u), late = left < .05; for (const i of [0, 1]) reach(a, p, i, late ? b.x : hx, late ? b.y - .15 : F.h - .2, late ? b.z : hz, .04, w, 1.5, .1); } if (act === 'pancake') { P.a0 += .25; P.a1 += .25; } }
  if (st === 'recover') { const u = clamp(a.t0 / a.T0, 0, 1), up = smooth((u - .3) / .7), h = sin(up * PI); set({ tz: -1.38 * (1 - up) - .2 * h, y: .2 * (1 - up) - .1 * h, sz: .25 * (1 - up), l0: -.2 + 1.25 * h, k0: -.5 - 1.3 * h, l1: .12 - .3 * h, k1: -.3 - 1 * h, a0: mix(2.85, .6, up), a1: mix(2.85, .6, up), a0x: -.25, a1x: .25, e0: .2 + .5 * h, e1: .2 + .5 * h, hz: .5 * (1 - up), hy: 0, lid: .3 * (1 - up) }); k = 26; }
  if (st === 'blown') { const u = smooth(a.t0 / .16), w = Math.max(0, 1 - a.t0 / .6), up = smooth((a.t0 - (a.T0 - .32)) / .32); set({ tz: 1.35 * u * (1 - up), y: .42 * sin(clamp(a.t0 / .5, 0, 1) * PI) + .12 * (1 - up), sz: -.1, a0: 1.7 + sin(t * 24) * w, a1: 1.7 - sin(t * 24) * w, a0x: -1 * (1 - up) - .2, a1x: 1 * (1 - up) + .2, e0: .2, e1: .2, l0: 1.1 * (1 - up * .6) + sin(t * 20) * .4 * w, l1: .8 * (1 - up) - sin(t * 20) * .4 * w, k0: -.5 - .6 * sin(up * PI), k1: -.6 - .6 * sin(up * PI), hz: .2, hx: sin(t * 7) * .3 * u * (1 - up), hy: 0, lid: .5 * u }); k = 26; }
  mood(a, p, M, t, id); if (P.mood) { k = 14; P.mood = 0; }

  // ---- ease the skeleton to the pose
  const c = a.cur, vel = a.vel, W = k * 1.5;
  if (st !== 'leap' && Math.abs(c[I.ty]) > .01) { c[I.ty] = wrap(c[I.ty]); if (P.ty === 0 && Math.abs(c[I.ty]) < .3) c[I.ty] *= .5; } if (Math.abs(c[I.tz]) > 3.2) c[I.tz] = wrap(c[I.tz]);
  if (p.actT < .012 && ['spike', 'super', 'tip', 'dig'].includes(p.act)) for (const j of ARMS) { c[j] = P[CH[j]]; vel[j] = 0; } // the hand is already on the ball on the very first frame
  if (dt > 0) for (let i = 0; i < N; i++) { const to = P[CH[i]]; if (i === I.ty && st === 'leap') { c[i] = to; vel[i] = 0; continue; } spring(c, vel, i, to, i === I.y ? Math.max(W, 36) : i === I.sq ? Math.max(W, 26) : W, ZETA[i], dt); }
  if (c[I.lid] < 0) c[I.lid] = 0; for (const j of [I.k0, I.k1]) if (c[j] > .06) c[j] = .06; for (const j of [I.e0, I.e1]) if (c[j] < 0) c[j] = 0; // knees and elbows don't bend backward
  const r = (j, x, y, z) => j.rotation.set(x, y, z), sq = c[I.sq];
  a.root.position.set(p.x, 0, p.z); a.root.rotation.y = -p.face + c[I.ty];
  a.tilt.position.y = c[I.y] + (p.h || 0); r(a.tilt, c[I.tx], 0, c[I.tz]);
  r(a.spine, c[I.sx], c[I.sy], c[I.sz]); r(a.head, c[I.hx], c[I.hy], c[I.hz]); a.lids.scale.y = Math.max(.02, c[I.lid]);
  a.arms.forEach((m, i) => { const n = i ? I.a1 : I.a0; r(m.up, c[n + 1] * -1, 0, c[n]); m.lo.rotation.z = c[n + 2]; m.up.scale.y = 1 + Math.max(0, c[i ? I.r1 : I.r0]); });
  a.legs.forEach((m, i) => { const n = i ? I.l1 : I.l0; r(m.up, c[n + 1] * -1, 0, c[n]); m.lo.rotation.z = c[n + 2]; });
  if (a.tail) { const w = sin(t * (3 + gait * 5) + id), l = clamp(-a.turn * .09, -.7, .7), fall = clamp((p.hv || 0) * -.06, -.5, .5); r(a.tail[0], 0, w * (.18 + .1 * gait) + l, -gait * .25 - fall); r(a.tail[1], 0, sin(t * (3 + gait * 5) + id - .9) * .3 + l, gait * .2 - fall * .8); }
  a.g.scale.set(a.k * (1 - sq * .5), a.k * (1 + sq), a.k * (1 - sq * .5)); a.air = c[I.y] + (p.h || 0);
}
// After a point, and the other side feeling it
function mood(a, p, M, t, id) {
  if (M.phase === 'lineup') return stand(p, M, t, id);
  const end = M.phase === 'end' || M.over; if (!end && M.phase !== 'point' || p.state !== 'run' || M.phase === 'point' && !M.over && M.phaseT < .55) return;
  const win = p.team === M.wonBy, star = M.hero === p, s = t * 7 + id, h = Math.abs(sin(s)); P.mood = 1;
  if (!win) { const w = sin(t * 1.6 + id) * .06; if (!end && M.phaseT > 1.25) { P.mood = 0; return; } if (id % 3 === 1) set({ sz: -.22, hz: -.4, a0: 2.5, a1: 2.5, a0x: .35, a1x: -.35, e0: 1.9, e1: 1.9, hy: w * 4, lid: .5 }); else if (id % 3 === 2 && end) set({ y: -.24, sz: -.35, l0: 1.1, k0: -1.7, l1: .2, k1: -1.7, a0: .9, a1: .5, hz: -.35, hy: 0, lid: .7 }); else set({ sz: -.28 + w, hz: -.45, a0: .1, a1: .1, e0: .1, e1: .1, hy: sin(t * 2.4) * .4, lid: .55 }); return; }
  if (star) { set({ y: h * .28, a0: 2.8, a1: .7, a0x: -.35, a1x: .7, e0: .1 + h * .3, e1: 1.9, hz: .3, l0: .3 * h, l1: -.2, k0: -.2 - h * .9, k1: -.2 - h * .5, hy: 0, sy: .2, sq: h < .15 ? -.1 : .04 }); return; }
  const kind = id % 4;
  if (kind === 0) set({ y: h * .5, a0: 2.7, a1: 2.7, a0x: -.4, a1x: .4, e0: .15, e1: .15, l0: .5 * h, k0: -1.1 * h, l1: .2 * h, k1: -.9 * h, hz: .3, hy: 0, sq: h < .15 ? -.12 : .05 });
  if (kind === 1) set({ y: h * .16, a0: 1.5 + sin(s) * .3, a1: 1.5 - sin(s) * .3, a0x: -1.2, a1x: 1.2, e0: .4, e1: .4, l1: .5 * h, k1: -1 * h, hy: 0, tx: sin(s) * .12 });
  if (kind === 2) set({ sx: sin(s) * .3, tx: -sin(s) * .16, y: h * .16, a0: 1.7 + sin(s) * 1.2, a1: 1.7 - sin(s) * 1.2, a0x: -.5, a1x: .5, e0: .5, e1: .5, l0: Math.max(0, sin(s)) * .8, k0: -Math.max(0, sin(s)) * 1.2, l1: Math.max(0, -sin(s)) * .8, k1: -Math.max(0, -sin(s)) * 1.2, hx: -sin(s) * .3, hy: 0 });
  if (kind === 3) set({ tz: .18, y: -.02 + h * .06, a0: 1.3 + h * .9, a1: 1.3 + h * .9, a0x: -.8, a1x: .8, e0: 1.8 - h, e1: 1.8 - h, sz: h * .2, hz: .35, l0: .3, k0: -.55, l1: -.15, k1: -.4, hy: 0 });
}
// the squad on the setup screen, everyone in character
function stand(p, M, t, id) {
  if (p.team !== M.show || Math.abs(p.vx) + Math.abs(p.vz) > .6) return; P.mood = 1; const s = sin(t * 2 + id), h = Math.abs(sin(t * 3.2 + id));
  if (p.kind === 0) set({ a0: .35, a0x: -.75, e0: 1.9, a1: .35, a1x: .75, e1: 1.9, tz: .06, sz: .06, hz: .12 + s * .03, hy: s * .2, l0x: -.22, l1x: .22, lid: .3 });
  else if (p.kind === 1) set({ y: h * .07, a0: .9 + s * .2, a1: .9 - s * .2, e0: 1.5, e1: 1.5, l0: h * .35, k0: -h * .8, hy: s * .15 });
  else if (p.kind === 2) set({ a1: 2.5 + s * .2, a1x: .35, e1: .3, a0: .1, a0x: -.4, e0: .6, sx: .06, hz: .1, hy: 0 });
  else if (p.kind === 4) set({ y: h * .12, sq: h < .15 ? -.08 : .03, a0: 1.1, a1: 1.1, a0x: .35, a1x: -.35, e0: .25, e1: .25, sz: -.12, hz: .2, l0: .35, l1: .35, k0: -.6, k1: -.6, hy: s * .12 }); /* down low with the arms out, ready to pass */
  else if (p.kind === 5) set({ a0: 2.95, a0x: -.12, e0: .12, a1: .1, a1x: .5, e1: 1.3, hz: .16, hy: s * .16, tx: .05, lid: .15 }); /* showing how high it reaches */
  else set({ a0: .9, a1: .9, a0x: .3, a1x: -.3, e0: 1.75, e1: 1.75, sq: s * .015, tz: .08, l0x: -.25, l1x: .25, lid: .4, hy: s * .1 });
}
// The referee, a vending machine on a crate by the net post. Points at whoever won the point.
export function judge(a, M, dt, t, x, y, z) {
  zero(); const s = Math.abs(sin(t * 5)), pt = M.phase === 'point' || M.phase === 'end', blow = M.phase === 'serve' && M.sv.st === 'hold'; set({ a0: .15 + sin(t * 1.3) * .06, a1: .15 - sin(t * 1.3) * .06, a0x: -.25, a1x: .25, e0: .3, e1: .3, sz: sin(t * 1.7) * .02, sq: sin(t * 3) * .01 });
  if (blow) set({ a1: 2.3, a1x: -.1, e1: .9, hz: .1 }); if (pt) { const w = M.wonBy; set(w ? { a0: 1.57, a0x: -1.45, e0: .05, r0: .25 } : { a1: 1.57, a1x: 1.45, e1: .05, r1: .25 }); if (!w) P.a1 += s * .15; else P.a0 += s * .15; }
  const look = clamp(Math.atan2(M.ball.x - x, 4), -.9, .9); P.hy = look; P.hz = clamp((M.ball.y - 2) * .05, -.1, .3); const c = a.cur, v = a.vel; if (dt > 0) for (let i = 0; i < N; i++) spring(c, v, i, P[CH[i]], 16, ZETA[i], dt);
  a.root.position.set(x, y, z); a.root.rotation.y = -PI / 2; a.tilt.position.y = c[I.y]; a.spine.rotation.set(c[I.sx], c[I.sy], c[I.sz]); a.head.rotation.set(0, c[I.hy], c[I.hz]); a.lids.scale.y = (t * .23) % 1 < .03 ? 1 : .02;
  a.arms.forEach((m, i) => { const n = i ? I.a1 : I.a0; m.up.rotation.set(-c[n + 1], 0, c[n]); m.lo.rotation.z = c[n + 2]; m.up.scale.y = 1 + Math.max(0, c[i ? I.r1 : I.r0]); }); a.g.scale.set(a.k * (1 - c[I.sq] * .5), a.k * (1 + c[I.sq]), a.k * (1 - c[I.sq] * .5));
}
