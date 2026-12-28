// The rules of the game, with no rendering in it. Units are metres and seconds.
// main.js calls step() at a fixed rate and draws whatever state it finds here.

// margin: gap from the lines to the boards, which keep everything in play.
// apron: how far the grass carries on behind the boards.
import { stepEgg, lineUp, restHeight, axis, lying } from './egg.js';
import { length2, smooth, strideLength, ownStride, firstStep, feetOf } from './gait.js';

export const PITCH = { halfW: 34, halfL: 52.5, margin: 0.3, apron: 3.5 };
export const GOAL = { halfW: 3.66, height: 2.44, depth: 2, z: -52.5 };
export const BALL = { r: 0.14, roll: 7.5, burst: 10.5, hop: 4.3, gravity: 10 };
export const TD_LINE = -43.5; // football: cross this anywhere for a touchdown
export const MAX_KICKS = 3;
export const STAR_REACH = 0.85; // how close the ball must pass to pick a star up
// Burst tank: seconds-worth used and regained per second, and the nutmeg reward.
const SLIP = 0.35, CHECK = 0.7; // m/s a step that a body sheds the ball sideways, and the share of his speed he loses to it
// Between the legs. LEG: how thick a leg is. FIT: the share of the ball that needs room, so it may brush him a little.
// GUIDE: m/s the ball is eased toward the middle of a gap it fits. FOOLED: seconds he runs on before it sinks in.
const LEG = 0.05, FIT = 0.8, GUIDE = 1, FOOLED = 0.35, HEEL = -0.06, TOE = 0.16, LEFT = {}, RIGHT = {}, LEGS = [LEFT, RIGHT];
const BURST = { drain: 0.9, refill: 0.08, nutmeg: 0.7 };
const BODY = 0.25; // radius of a footballer the ball can bounce off
const PRESS_RANGE = 9; // how close the ball must be before a 'hold' player goes for it
export const REACH = 1.05;
const NET = 3.9; // how far the back of the net can be carried, which is nearly to the front row
const KEEPER_REACH = 1.2;
// Sprinters: once you are past one they can run this fast for a while. That beats
// your roll but not your burst. range is how close they must be to try it.
export const SPRINT = { speed: 8.7, secs: 2.2, rest: 5, range: 6 };
const WAKE = 0.8; // defenders stand still for this long after the whistle

// What a referee can do to you. stadium.js and main.js read the colours and names.
export const SPELLS = {
  reverse: { name: 'Wrong way', color: '#c65bff', secs: 3 },
  heavy: { name: 'Lead ball', color: '#ff9326', secs: 2.6 },
  ice: { name: 'Ice ball', color: '#45dcff', secs: 3.4 },
};
// Bosses: one at the end of every chapter of the season. Each does one thing nobody else does.
// size: how many times bigger than everyone else.
export const BOSSES = {
  wall: { size: 2.05, role: 'keeper' },          // fills the goal, but look at the gap between those legs
  stomp: { size: 2, role: 'chase' },             // every stamp opens a hole in front of you
  wizard: { size: 1.75, role: 'ref', range: 9 }, // knows all three spells and comes after you
  heavy: { size: 2.2, role: 'chase' },           // the pitch tips towards him wherever he goes
  tall: { size: 2, role: 'chase' },              // heads you out of the air
  lamp: { size: 1.8, role: 'hold' },             // one look from him and they all know where you are
};
const STOMP = { up: 0.62, down: 1.15, every: 2.4, range: 24 };
// Arcade power-ups. One pops up every so often and does not wait for ever. secs: how long it works.
export const POWERS = { turbo: { color: '#39d353', secs: 4.5 }, freeze: { color: '#45dcff', secs: 3.2 }, iron: { color: '#ff7a2f', secs: 4.5 }, shield: { color: '#175cff', secs: 0 }, life: { color: '#f52232', secs: 0 } };
const DROP = { first: 1.4, every: 4.2, stays: 8, reach: 0.95 };
// Goalkeepers. Each has a weakness: 'line' never leaves his line, 'rush' leaves the goal open behind him, 'dive' commits
// before you have shot. Without a kind, he does the ordinary thing and closes the angle.
const RUSH = { from: -34, out: -42, speed: 1.75 }, DIVE = { early: [0.6, 0.95], from: -40, load: 0.1, fly: 0.48, speed: 4.7, down: 1.25, reach: 1.15 };
// Sprinklers. They take turns, and the grass they reach is slick until it dries.
export const SPRINKLER = { r: 4.4, on: 2.4, every: 6.2, soak: 0.7, dry: 6.5 };
export const REF_RANGE = 7;
const REF_CAST = 1.1; // seconds to get out of range once a cast starts

// Holes are wobbly ellipses. Below 1 is inside. The shader in stadium.js uses
// the same formula, so what you see is exactly what you can fall down.
export function holeAt(h, x, z, pad = 0) {
  const u = (x - h.x) / (h.rx + pad), v = (z - h.z) / (h.rz + pad), a = Math.atan2(v, u), s = h.x * 1.7 + h.z;
  return length2(u, v) / (1 + 0.1 * Math.sin(3 * a + s) + 0.06 * Math.sin(7 * a + 2 * s));
}

// Is the point in this hole's outline, grown by pad? Checks the box first, as it is cheap.
export const inOutline = (h, x, z, pad = 0, open = 1) => Math.abs(x - h.x) < h.rx * 1.2 + pad * 1.2 && Math.abs(z - h.z) < h.rz * 1.2 + pad * 1.2 && holeAt(h, x, z, pad) < open;

export const PAD = { r: 1.3, power: 9 };       // trampolines: about 4 m up
export const MOWER = { r: 1.05, height: 1.1 };
export const TORCH = { range: 13, half: 0.42 }; // metres, and half the beam's angle

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Answers from steer() and avoid() go in here: x, z and where to look (NaN for nowhere). Handing back a
// new object for every player at every step would leave megabytes a second to clean up.
const GO = new Float64Array(3), NEAR = [], TURNS = [0.5, 1, 1.5, 2];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Sim {
  // game: 'soccer' or 'football'. The rules differ only in how the ball moves and
  // where you score.
  constructor(level, random = Math.random, game = 'soccer') {
    this.random = random;
    this.egg = game === 'football';
    this.phase = 'play'; // play | kicked | goal | lost
    this.time = 0;
    this.phaseTime = 0;
    this.kicksLeft = MAX_KICKS;
    this.boost = 1;
    this.bursting = false;
    this.winded = false;
    this.safe = 0;
    this.nutmegs = 0;
    this.stars = (level.stars ?? []).map(([x, z]) => ({ x, z, got: false }));
    this.events = [];
    this.ball = { x: level.ball.x, y: BALL.r, z: level.ball.z, vx: 0, vy: 0, vz: 0, grounded: true, netted: false, buried: false };
    // open runs 0 to 1. Holes with an 'opens' time crack first, then give way.
    this.holes = (level.holes ?? []).map((h) => ({ ...h, open: h.opens ? 0 : 1, warn: 0 }));
    this.spot = { x: level.ball.x, z: level.ball.z }; // where to come back after a fall
    this.falling = false;
    this.spell = null;
    this.pads = (level.pads ?? []).map(([x, z]) => ({ x, z, hit: 9 }));
    this.mowers = (level.mowers ?? []).map(([x0, z0, x1, z1, speed]) => ({ x0, z0, x1, z1, speed, len: length2(x1 - x0, z1 - z0), at: 0, dir: 1, size: 1, hunt: false, x: x0, z: z0, heading: Math.atan2(x1 - x0, z1 - z0) }));
    if (level.hunter) { const [x, z, speed, size] = level.hunter; this.mowers.push({ x0: x, z0: z, x1: x, z1: z - 1, speed, len: 1, at: 0, dir: 1, size, hunt: true, x, z, heading: 0 }); }
    this.sprinklers = (level.sprinklers ?? []).map(([x, z], i) => ({ x, z, at: (i * 2.3) % SPRINKLER.every, on: false, wet: 0 }));
    this.dark = !!level.dark;
    this.tilting = level.tilt ?? null; // { power, period }
    this.slope = { x: 0, z: 0 }; this.slopeTo = { x: 0, z: 0 }; this.slopeNext = 2; this.slopeLast = -1;
    this.press = level.press ?? 2;
    this.height = 0; // of the ball as it crossed the line
    this.lesson = !!level.lesson; // nothing you do costs a life
    this.drops = []; this.dropping = !!level.drops; this.dropNext = DROP.first; this.power = null; this.shield = false; this.taken = 0;
    if (this.egg) Object.assign(this.ball, { q: lying(), w: [0, 0, 0], air: 0 });
    // Everyone gets the same fields in the same order, whatever they do. Mixed shapes make every read
    // of a position several times slower, and leave garbage behind.
    this.defenders = level.defenders.map((d, i) => ({
      role: d.role, spell: d.spell ?? '', slide: !!d.slide, sprint: d.sprint ?? 0, speed: d.speed, windup: d.windup, x: d.x, z: d.z, y: 0, vy: 0, px: d.x, pz: d.z, gap: 0, turn: 0,
      vx: 0, vz: 0, homeX: d.x, homeZ: d.z, pressing: false,
      heading: Math.atan2(level.ball.x - d.x, level.ball.z - d.z),
      state: 'run', t: 0, alert: 0, walk: d.x + d.z, cooldown: 0, under: false, gate: 0, fooled: 0, stride: firstStep(i), own: ownStride(i), wide: 0, dash: 0, breath: 0, hook: false,
      reach: (d.role === 'keeper' ? KEEPER_REACH : REACH) * (d.boss ? 1 + (BOSSES[d.boss].size - 1) * 0.6 : 1),
      boss: d.boss ?? '', size: d.boss ? BOSSES[d.boss].size : 1, range: d.boss ? BOSSES[d.boss].range ?? REF_RANGE : REF_RANGE, dummy: !!d.dummy, gk: d.gk ?? '', dive: 0, early: d.gk === 'dive' ? this.nerve() : 0,
    }));
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  setPhase(p) { this.phase = p; this.phaseTime = 0; }

  // input: { x, z } wanted direction in world space (length 0..1), boost, hop
  step(dt, input) {
    this.phaseTime += dt;
    if (this.phase === 'play' || this.phase === 'kicked') this.time += dt;
    this.safe = Math.max(0, this.safe - dt);
    this.moveGround(dt);
    this.moveBall(dt, input);
    if (this.dropping) this.movePowers(dt);
    if (this.lesson) this.kicksLeft = MAX_KICKS;
    this.moveExtras(dt);
    this.pickPressers(dt);
    if (this.power?.kind !== 'freeze') for (const d of this.defenders) { const was = d.heading; this.moveDefender(d, dt); this.stepOn(d, was, dt); }
    this.separate();
    if (this.holes.length) for (const d of this.defenders) this.footing(d, dt);
    if (this.phase === 'play' || (this.phase === 'kicked' && this.phaseTime > 0.4)) for (const d of this.defenders) this.collide(d, dt);
  }

  // His run, kept here and not in the picture, so that the ball meets the feet you see.
  stepOn(d, was, dt) {
    const v = length2(d.vx, d.vz) / d.size, turning = Math.min(6, Math.abs(wrap(d.heading - was)) / dt), b = this.ball;
    d.stride += (v / (strideLength(v) * d.own) + Math.min(1.5, turning * 0.45) * (1 - smooth(0.8, 2.5, v))) * dt;
    const on = this.phase === 'play' && !d.hook && d.role !== 'ref' && length2(b.x - d.x, b.z - d.z) < 4 * d.size;
    d.wide += ((on ? (d.dash > 0 ? 0.4 : 1) : 0) - d.wide) * Math.min(1, 9 * dt); // flat out, there is no time to spread them
  }

  inHole(x, z, pad = 0) {
    for (const h of this.holes) if (h.open > 0 && inOutline(h, x, z, pad, h.open)) return true;
    return false;
  }

  moveGround(dt) {
    for (const h of this.holes) if (h.opens && h.open < 1) {
      if (!h.warn && this.time > h.opens - 1.8) this.emit('crack');
      h.warn = clamp((this.time - h.opens + 1.8) / 0.4, 0, 1);
      if (!h.open && this.time > h.opens) this.emit('collapse', { x: h.x, z: h.z });
      if (this.time > h.opens) h.open = Math.min(1, h.open + dt / 0.7);
    }
    if (this.tilting) {
      if (this.tilting.boss) { // downhill is wherever he is
        const d = this.defenders.find((q) => q.boss), x = d.x - this.ball.x, z = d.z - this.ball.z, l = length2(x, z) || 1, p = this.time > WAKE ? this.tilting.power : 0; this.slopeTo.x = (x / l) * p; this.slopeTo.z = (z / l) * p;
      } else if (this.time > this.slopeNext) {
        let i; do i = Math.floor(this.random() * 4); while (i === this.slopeLast);
        this.slopeLast = i; this.slopeNext = this.time + this.tilting.period;
        const [x, z, name] = [[-1, 0, 'left'], [1, 0, 'right'], [0, 1, 'back'], [0, -1, 'forward']][i];
        this.slopeTo = { x: x * this.tilting.power, z: z * this.tilting.power }; this.emit('tilt', { name });
      }
      const k = 1 - Math.exp(-2.2 * dt);
      this.slope.x += (this.slopeTo.x - this.slope.x) * k; this.slope.z += (this.slopeTo.z - this.slope.z) * k;
    }
    if (this.spell && (this.spell.t -= dt) <= 0) this.spell = null;
  }

  moveEgg(dt, input) {
    const b = this.ball, over = this.falling || (this.holes.length && this.inHole(b.x, b.z)), quick = length2(b.vx, b.vz);
    if (input && b.air < 0.13) { // rolling prefers to be side-on to where it is going
      const l = length2(input.x, input.z); lineUp(b, [-input.z / l, 0, input.x / l], 55, dt);
    } else if (this.bursting && quick > 1) { // a burst in the air tightens into a spiral
      const d = [b.vx / quick, 0, b.vz / quick], u = axis(b.q), f = Math.exp(-9 * dt), s = b.w[0] * u[0] + b.w[1] * u[1] + b.w[2] * u[2], to = Math.sign(s || 1) * Math.max(35, Math.abs(s));
      for (let i = 0; i < 3; i++) b.w[i] = b.w[i] * f + u[i] * to * (1 - f);
      lineUp(b, d, 260, dt);
    }
    const hit = stepEgg(b, dt, BALL.gravity, !over, input ? 12 : 4);
    if (hit >= 0 && !(b.air >= 1 && b.vy > 1)) b.air = 0; else b.air += dt;
    if (hit > 1.4) this.emit('bounce', { power: hit });
    if (b.air < 1) b.vy = Math.min(b.vy, 3.2); // keep freak bounces playable
  }

  // Mowers drive up and down their lane.
  // How long before the ball arrives a diving keeper goes. Too soon and he is on the floor when it gets there.
  nerve() { return DIVE.early[0] + (DIVE.early[1] - DIVE.early[0]) * this.random(); }
  // How slick the grass is here, from 0 to 1.
  wetAt(x, z) { let w = 0; for (const s of this.sprinklers) if (s.wet > w && length2(x - s.x, z - s.z) < SPRINKLER.r * (0.3 + 0.7 * Math.min(1, s.wet * 2))) w = s.wet; return Math.min(1, w * 1.6); }

  moveExtras(dt) {
    for (const s of this.sprinklers) {
      const on = (this.time + s.at) % SPRINKLER.every < SPRINKLER.on; if (on && !s.on) this.emit('spray', { x: s.x, z: s.z }); s.on = on;
      s.wet = clamp(s.wet + (on ? dt / SPRINKLER.soak : -dt / SPRINKLER.dry), 0, 1);
    }
    const b = this.ball, live = this.phase === 'play' && this.safe <= 0 && !this.falling;
    for (const m of this.mowers) {
      let want;
      if (m.hunt) { // drives at the ball, but it is heavy and turns wide
        want = Math.atan2(b.x + b.vx * 0.4 - m.x, b.z + b.vz * 0.4 - m.z); if (this.time > WAKE) { const v = live ? m.speed : 1.6; m.heading = wrap(m.heading + clamp(wrap(want - m.heading), -0.95 * dt, 0.95 * dt)); m.x = clamp(m.x + Math.sin(m.heading) * v * dt, 2 - PITCH.halfW, PITCH.halfW - 2); m.z = clamp(m.z + Math.cos(m.heading) * v * dt, GOAL.z + 6, PITCH.halfL - 2); } want = m.heading;
      } else {
        m.at += m.dir * m.speed * dt;
        if (m.at > m.len || m.at < 0) { m.at = clamp(m.at, 0, m.len); m.dir *= -1; }
        const f = m.at / m.len; m.x = m.x0 + (m.x1 - m.x0) * f; m.z = m.z0 + (m.z1 - m.z0) * f;
        want = Math.atan2((m.x1 - m.x0) * m.dir, (m.z1 - m.z0) * m.dir); m.heading = wrap(m.heading + clamp(wrap(want - m.heading), -6 * dt, 6 * dt));
      }
      if (live && this.phase === 'play' && length2(b.x - m.x, b.z - m.z) < MOWER.r * m.size + BALL.r && b.y < MOWER.height * m.size) this.kick({ heading: want, role: 'mower' });
      for (const d of this.defenders) if (d.role !== 'keeper' && d.state !== 'fallen' && !(d.state === 'getup' && d.t < 0) && length2(d.x - m.x, d.z - m.z) < MOWER.r * m.size + 0.1) {
        d.state = 'getup'; d.t = -1.6; d.under = false; d.vx = Math.sin(want) * 5; d.vz = Math.cos(want) * 5; this.emit('squash', { x: d.x, z: d.z });
      }
    }
  }

  // Arcade: something pops up ahead of you every few seconds, off to one side, and goes again if you leave it.
  movePowers(dt) {
    const b = this.ball, playing = this.phase === 'play' && !this.falling;
    if (this.power && playing && (this.power.t -= dt) <= 0) this.power = null;
    if (this.power?.kind === 'turbo') { this.boost = 1; this.winded = false; }
    for (const p of this.drops) {
      p.t += dt; if (p.got || !playing || p.t > DROP.stays || b.y > 1.7 || length2(b.x - p.x, b.z - p.z) > DROP.reach) continue;
      p.got = true; this.taken++; this.emit('power', { kind: p.kind, x: p.x, z: p.z });
      if (p.kind === 'life') this.kicksLeft = Math.min(MAX_KICKS, this.kicksLeft + 1); else if (p.kind === 'shield') this.shield = true; else this.power = { kind: p.kind, t: POWERS[p.kind].secs, secs: POWERS[p.kind].secs };
    }
    if (!playing || this.time < this.dropNext || b.z < -38) return; this.dropNext = this.time + DROP.every;
    const kinds = ['turbo', 'freeze', 'iron', ...(this.shield ? [] : ['shield']), ...(this.kicksLeft < MAX_KICKS ? ['life'] : [])], kind = kinds[Math.floor(this.random() * kinds.length)], side = this.random() < 0.5 ? -1 : 1;
    let x = b.x + side * (3 + this.random() * 6); if (Math.abs(x) > 30) x = b.x - side * 5; this.drops.push({ kind, x, z: Math.max(-47, b.z - 11 - this.random() * 5), t: 0, got: false }); this.emit('drop');
  }

  // In the dark they see what is in the beam, and hear what is close or bursting.
  look(d, dt) {
    const b = this.ball, x = b.x - d.x, z = b.z - d.z, l = length2(x, z) || 1e-6;
    const lit = l < TORCH.range * (d.boss === 'lamp' ? 1.7 : 1) && Math.abs(wrap(Math.atan2(x, z) - d.heading)) < TORCH.half, heard = l < (this.bursting ? 6 : 1.8);
    if (this.phase === 'play' && this.safe <= 0 && !this.falling && (lit || heard)) { if (d.alert <= 0) this.emit('spotted'); d.alert = 1.6; if (d.boss === 'lamp') for (const o of this.defenders) if (o.role !== 'keeper') o.alert = 1.6; }
    else d.alert = this.phase === 'play' ? Math.max(0, d.alert - dt) : 0;
  }

  // Nobody walks into a hole. A slide tackle can carry them over the edge, and
  // so can the ground opening up beneath them.
  footing(d, dt) {
    if (d.state === 'fallen') { d.vy -= BALL.gravity * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.z += d.vz * dt; return; }
    if (!this.inHole(d.x, d.z, 0.15)) return;
    if ((d.state === 'slide' && this.inHole(d.x, d.z)) || this.inHole(d.px, d.pz)) {
      d.state = 'fallen'; d.t = 0; d.y = 0; d.vy = 0; d.vx *= 0.4; d.vz *= 0.4; d.pressing = d.under = false; this.emit('dropped'); return;
    }
    if (d.state === 'slide') return;
    if (!this.inHole(d.x, d.pz, 0.15)) d.z = d.pz;
    else if (!this.inHole(d.px, d.z, 0.15)) d.x = d.px;
    else { d.x = d.px; d.z = d.pz; }
  }

  // Turns a wanted velocity aside if it leads into a hole, or stops at the edge.
  avoid(d, x, z) {
    GO[0] = x; GO[1] = z; const s = length2(x, z); if (s < 0.2) return;
    if (this.clear(d, x / s, z / s)) { d.turn = 0; return; }
    for (const a of TURNS) for (let k = 0; k < 2; k++) {
      const side = (d.turn || 1) * (k ? -1 : 1), c = Math.cos(a * side), n = Math.sin(a * side), p = x * c - z * n, q = x * n + z * c;
      if (this.clear(d, p / s, q / s)) { d.turn = side; GO[0] = p; GO[1] = q; return; }
    }
    GO[0] = GO[1] = 0;
  }

  // Is there grass a step or two that way?
  clear(d, x, z) { return !this.inHole(d.x + x * 0.9, d.z + z * 0.9, 0.35) && !this.inHole(d.x + x * 2, d.z + z * 2, 0.35); }

  // Chasers always go for the ball. Of the rest, only the nearest few do, and
  // the others keep their shape. level.press sets how many.
  pickPressers(dt) {
    NEAR.length = 0;
    for (const d of this.defenders) {
      if (this.dark && d.role !== 'keeper' && d.role !== 'ref') { this.look(d, dt); d.pressing = d.alert > 0 && d.state !== 'fallen'; continue; }
      d.pressing = d.role === 'chase';
      if (d.state === 'fallen') { d.pressing = false; continue; }
      if (d.dash > 0) { d.pressing = true; continue; }
      if (d.role !== 'hold') continue;
      d.gap = length2(this.ball.x - d.x, this.ball.z - d.z);
      if (d.sprint && d.breath <= 0 && d.gap < SPRINT.range && this.behind(d)) d.pressing = true;
      else if (d.gap < PRESS_RANGE) NEAR.push(d);
    }
    for (let n = Math.min(this.press, NEAR.length); n > 0; n--) { let i = 0; for (let j = 1; j < NEAR.length; j++) if (NEAR[j].gap < NEAR[i].gap) i = j; NEAR[i].pressing = true; NEAR[i] = NEAR[NEAR.length - 1]; NEAR.pop(); }
  }

  // Footballers cannot overlap each other.
  separate() {
    const all = this.defenders, min = BODY * 2 + 0.1;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const p = all[i], q = all[j], x = q.x - p.x, z = q.z - p.z;
      if (p.state === 'fallen' || q.state === 'fallen') continue;
      if (Math.abs(x) >= min || Math.abs(z) >= min) continue;
      const l = length2(x, z) || 1e-6, push = (min - l) / 2;
      if (push <= 0) continue;
      p.x -= (x / l) * push; p.z -= (z / l) * push; q.x += (x / l) * push; q.z += (z / l) * push;
    }
  }

  // The ball bounces off bodies. Along the ground there is only a pair of legs in the way.
  collide(d, dt) {
    if (d.state === 'fallen') return;
    const b = this.ball, x = b.x - d.x, z = b.z - d.z, l = length2(x, z) || 1e-6;
    if (this.power?.kind === 'iron' && this.phase === 'play') { // nothing stops an iron ball
      if (!d.boss && !(d.state === 'getup' && d.t < 0) && l < 0.62 && b.y < 1.8) { const v = length2(b.vx, b.vz) * 0.7; d.state = 'getup'; d.t = -1.6; d.under = false; d.vx = (-x / l) * v; d.vz = (-z / l) * v; this.emit('flat', { who: d }); }
      if (!d.boss) return;
    }
    if (l > 1.3 * d.size) { d.under = false; d.gate = 0; return; } // nowhere near
    const fx = Math.sin(d.heading), fz = Math.cos(d.heading), rx = b.vx - d.vx, rz = b.vz - d.vz, min = BODY * d.size + BALL.r, down = d.state === 'slide' || d.state === 'getup' || d.state === 'dive' || d.state === 'crouch';
    if (d.under && !down && b.y > 0.36 * d.size && l < min) { b.y = 0.36 * d.size; b.vy = Math.min(0, b.vy); } // no hopping up in there
    if (!down && b.y < 0.4 * Math.max(1, d.size * 0.8)) { this.weave(d, x, z, l, rx, rz, min, dt); return; }
    d.under = false; d.gate = 0;
    if (l >= min || b.y - BALL.r > (d.state === 'slide' ? 0.42 : d.state === 'getup' || (d.state === 'dive' && d.t > 0.3) ? 0.7 : 1.8 * d.size)) return;
    const nx = x / l, nz = z / l, vn = rx * nx + rz * nz;
    b.x = d.x + nx * min; b.z = d.z + nz * min;
    if (vn < 0) { b.vx -= 1.45 * vn * nx; b.vz -= 1.45 * vn * nz; if (vn < -2.5) this.emit('bump'); if (this.egg) b.w[1] += (this.random() - 0.5) * 14; }
    // A round ball against a shin does not stay there: it runs off to whichever side it is already nearer.
    if (this.phase === 'play' && !b.air) { const vt = rz * nx - rx * nz, way = Math.abs(vt) > 0.15 ? Math.sign(vt) : Math.sign(z * fx - x * fz) || 1; if (vt * way < 4) { b.vx -= nz * way * SLIP; b.vz += nx * way * SLIP; } const into = d.vx * nx + d.vz * nz; if (into > 0) { d.vx -= nx * into * CHECK; d.vz -= nz * into * CHECK; } } // and he checks his stride rather than dribble it along
  }

  // Along the ground the ball meets his two legs, where they are at this moment of his run, and nothing else.
  // He never stops for it. If there is room between them it rolls through, and if not it comes back off a shin.
  weave(d, x, z, l, rx, rz, min, dt) {
    const b = this.ball, play = this.phase === 'play', speed = length2(rx, rz) || 1e-6, r = BALL.r * FIT, thick = LEG * d.size; feetOf(d, LEFT, RIGHT);
    const gx = RIGHT.x - LEFT.x, gz = RIGHT.z - LEFT.z, px = -rz / speed, pz = rx / speed, half = Math.abs(gx * px + gz * pz) / 2;
    if (play && !d.under && speed > 2 && x * rx + z * rz < 0 && half - thick >= r) { // it fits: ease it into the gap
      const off = ((LEFT.x + RIGHT.x) / 2 - x) * px + ((LEFT.z + RIGHT.z) / 2 - z) * pz;
      if (Math.abs(off) < half) { const by = clamp(off, -GUIDE * dt, GUIDE * dt); b.x += px * by; b.z += pz * by; x += px * by; z += pz * by; }
    }
    for (const f of LEGS) {
      if (f.up - 0.07 * d.size > b.y + r) continue; // that foot is in the air, and the ball goes under it
      const t = clamp((x - f.x) * f.fx + (z - f.z) * f.fz, HEEL * d.size, TOE * d.size), ox = x - f.x - f.fx * t, oz = z - f.z - f.fz * t, o = length2(ox, oz) || 1e-6, m = thick + r; if (o >= m) continue;
      const nx = ox / o, nz = oz / o, vx = f.still ? 0 : d.vx, vz = f.still ? 0 : d.vz, vn = (b.vx - vx) * nx + (b.vz - vz) * nz;
      b.x += nx * (m - o); b.z += nz * (m - o); x = b.x - d.x; z = b.z - d.z;
      if (vn < 0) { b.vx -= 1.45 * vn * nx; b.vz -= 1.45 * vn * nz; if (vn < -2.5) this.emit('bump'); if (this.egg) b.w[1] += (this.random() - 0.5) * 14; }
      if (play && !b.air) { const vt = b.vz * nx - b.vx * nz, way = Math.abs(vt) > 0.15 ? Math.sign(vt) : Math.sign(oz * f.fx - ox * f.fz) || 1; if (vt * way < 4) { b.vx -= nz * way * SLIP; b.vz += nx * way * SLIP; } }
    }
    if (!play) { d.under = false; d.gate = 0; return; }
    // Through means it went over the line from one foot to the other, rolling, and came out again.
    const q = gx * gx + gz * gz || 1e-6, gate = Math.sign(gx * (z - LEFT.z) - gz * (x - LEFT.x)) || 1, at = (gx * (x - LEFT.x) + gz * (z - LEFT.z)) / q;
    if (d.gate && gate !== d.gate && at > 0 && at < 1 && (d.under || b.vx * rx + b.vz * rz > speed)) d.under = !d.under;
    d.gate = gate; if (d.under) { d.fooled = FOOLED; d.dash = 0; }
    if (d.under && length2(x, z) >= min) { d.under = false; d.cooldown = Math.max(d.cooldown, 0.85); this.nutmegs++; this.boost = Math.min(1, this.boost + BURST.nutmeg); this.winded = false; this.emit('nutmeg', { who: d }); }
  }

  moveBall(dt, input) {
    const b = this.ball, playing = this.phase === 'play' && !this.falling, curse = playing && this.spell?.kind, slope = this.slope, wet = this.sprinklers.length && b.grounded ? this.wetAt(b.x, b.z) : 0;
    if (curse === 'reverse') input = { ...input, x: -input.x, z: -input.z };
    if (curse === 'heavy') input = { ...input, boost: false, hop: false };
    const push = playing ? Math.min(1, length2(input.x, input.z)) : 0;

    // An emptied tank has to recover a little before it can be used again.
    if (this.boost <= 0) this.winded = true;
    if (this.winded && (this.boost > 0.25 || !input.boost)) this.winded = false;
    this.bursting = playing && input.boost && push > 0.1 && this.boost > 0 && !this.winded;
    this.boost = clamp(this.boost + (this.bursting ? -BURST.drain : BURST.refill) * dt, 0, 1);

    if (push > 0.05) {
      const len = length2(input.x, input.z);
      let top = (this.bursting ? BALL.burst : BALL.roll) * push * (curse === 'heavy' ? 0.6 : 1);
      if (this.egg && b.grounded) { const u = axis(b.q), along = Math.abs(u[0] * input.x + u[2] * input.z) / len; top *= 1.05 - 0.35 * along; } // slow end over end
      const dx = (input.x / len) * top + slope.x * 0.62 - b.vx, dz = (input.z / len) * top + slope.z * 0.62 - b.vz;
      const gap = length2(dx, dz), grip = (b.grounded ? (this.egg ? (this.bursting ? 24 : 14) : this.bursting ? 30 : 19) * (curse === 'ice' ? 0.2 : 1) * (1 - 0.8 * wet) : 6) * dt;
      const k = gap > grip ? grip / gap : 1;
      b.vx += dx * k; b.vz += dz * k;
    } else if (b.grounded) {
      const s = length2(b.vx, b.vz), k = s > 0 ? Math.max(0, s - (this.phase === 'goal' ? (b.netted ? 4 : 0) : curse === 'ice' ? 0.5 : this.tilting ? 1.2 : 3.5 * (1 - 0.75 * wet)) * dt) / s : 0;
      b.vx *= k; b.vz *= k;
      if (playing) { b.vx += slope.x * dt; b.vz += slope.z * dt; }
    }

    if (playing && input.hop && b.grounded) {
      b.vy = BALL.hop; b.grounded = false; this.emit('hop');
      if (this.egg) { b.air = 1; b.w[0] += b.vz * 0.8; b.w[2] -= b.vx * 0.8; } // flips forward off the turf
    }

    const px = b.x, pz = b.z;
    if (this.egg) this.moveEgg(dt, playing && push > 0.05 ? input : null);
    else { b.vy -= BALL.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
    const rest = this.egg ? restHeight(b.q) + 0.004 : BALL.r;
    if (this.falling || (b.y <= rest && this.holes.length && this.inHole(b.x, b.z))) {
      b.grounded = false;
      if (!this.falling && b.y < rest - 0.13) { this.falling = true; this.emit('fall'); }
      if (this.falling) {
        if (!this.inHole(b.x, b.z)) { b.x = px; b.z = pz; b.vx *= -0.3; b.vz *= -0.3; }
        if (b.y < -7) this.climbOut();
        return;
      }
    } else if (b.y <= rest && this.phase === 'play' && this.pads.some((p) => length2(b.x - p.x, b.z - p.z) < PAD.r && !(p.hit = 0))) {
      b.y = rest; b.vy = PAD.power; b.grounded = false; b.air = 1; this.emit('boing');
    } else if (this.egg) {
      b.grounded = b.air < 0.13; // it skips along, so allow for short hops
    } else if (b.y <= BALL.r) {
      b.y = BALL.r;
      if (b.vy < -2.2) { this.emit('bounce', { power: -b.vy }); b.vy *= -0.45; b.grounded = false; }
      else { b.vy = 0; b.grounded = true; }
    } else b.grounded = false;

    if (this.phase === 'kicked' && this.phaseTime > 0.5 && b.y < 0.5 && b.vy >= 0) {
      if (this.kicksLeft <= 0) { this.setPhase('lost'); this.emit('lost'); }
      else { this.setPhase('play'); this.safe = 1.2; }
    }

    if (this.phase === 'play' && b.grounded && !this.holes.some((h) => inOutline(h, b.x, b.z, 2.2))) { this.spot.x = b.x; this.spot.z = b.z; }
    if (this.phase === 'play') for (const s of this.stars) if (!s.got && b.y < 1.6 && length2(b.x - s.x, b.z - s.z) < STAR_REACH) { s.got = true; this.emit('star', { x: s.x, z: s.z }); }
    this.goalFrame(pz, dt);
    if (this.phase === 'goal' && !this.egg) return; // the net has it now
    const wx = PITCH.halfW + PITCH.margin - BALL.r, wz = PITCH.halfL + PITCH.margin - BALL.r;
    if (Math.abs(b.x) > wx) { b.x = Math.sign(b.x) * wx; this.wallHit(b.vx); b.vx *= -0.55; }
    if (Math.abs(b.z) > wz) { b.z = Math.sign(b.z) * wz; this.wallHit(b.vz); b.vz *= -0.55; }
  }

  // A fall costs a life, unless a kick that already cost one sent you down there.
  climbOut() {
    const b = this.ball;
    if (this.phase === 'play') this.kicksLeft--;
    this.falling = false; this.spell = null;
    if (this.kicksLeft <= 0) { b.vx = b.vy = b.vz = 0; b.y = BALL.r; b.x = this.spot.x; b.z = this.spot.z; this.setPhase('lost'); this.emit('lost'); return; }
    Object.assign(b, { x: this.spot.x, y: 1.4, z: this.spot.z, vx: 0, vy: 0, vz: 0, grounded: false });
    if (this.egg) Object.assign(b, { q: lying(), w: [0, 0, 0] });
    this.setPhase('play'); this.safe = 1.6; this.emit('respawn');
  }

  wallHit(v) { if (Math.abs(v) > 2) this.emit('wall', { power: Math.abs(v) }); }

  goalFrame(pz, dt) {
    if (this.egg) { if (this.phase === 'play' && this.ball.z < TD_LINE && !this.falling) { this.setPhase('goal'); this.emit('goal'); } return; }
    const b = this.ball, r = BALL.r, G = GOAL, back = G.z - G.depth;
    if (this.phase === 'goal') { // caught in the net
      // The net stretches with the ball, takes its speed out, then hands a little back.
      const w = G.halfW - r, side = Math.sign(b.x), wide = Math.abs(b.x) - w, deep = back + r - b.z;
      const give = (depth, v, most, stiff) => { // v is the speed into the net
        if (!b.netted) { b.netted = true; this.emit('net', { power: v }); }
        b.vx *= 1 - 3 * dt; b.vy *= 1 - 18 * dt; b.vz *= 1 - 3 * dt;
        if (depth >= most) v = Math.min(v, 0);
        return v > 0 ? v - (stiff * depth + 3 * v) * dt : Math.max(-0.9 - 2.6 * depth, v - 60 * depth * dt);
      };
      if (wide > 0) { b.vx = side * give(wide, side * b.vx, 1.3, 420); b.x = side * (w + Math.min(wide, 1.3)); }
      if (deep > 0) { b.vz = -give(deep, -b.vz, NET, 95); b.z = back + r - Math.min(deep, NET); }
      // The hit itself: well into the back of the net or, from a tight angle, as far as the side of it goes.
      if (!b.buried && (deep > 0.4 || (wide > 0 && side * b.vx <= 0 && b.vz > -10))) { b.buried = true; this.emit('buried'); }
      if (b.z > G.z - r) { b.z = G.z - r; b.vz = 0; }
      if (b.y > G.height - r) { b.y = G.height - r; b.vy = Math.min(0, b.vy); }
      return;
    }
    for (const side of [-1, 1]) { // posts
      const dx = b.x - side * G.halfW, dz = b.z - G.z, d = length2(dx, dz), min = r + 0.06;
      if (d < min && d > 0 && b.y < G.height) {
        const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
        b.x = side * G.halfW + nx * min; b.z = G.z + nz * min;
        if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vz -= 1.6 * vn * nz; if (vn < -2) this.emit('post'); }
      }
    }
    if (b.y > G.height || b.z > G.z || b.z < back - r || Math.abs(b.x) > G.halfW + r) return;
    if (Math.abs(b.x) < G.halfW && b.z > G.z - r && pz > G.z - r) return; // on the line, not over it
    if (Math.abs(b.x) < G.halfW && pz >= G.z - r) {
      if (this.phase === 'play') { this.height = b.y; this.power = null; this.shield = false; this.setPhase('goal'); this.emit('goal'); this.strike(); }
      return;
    }
    const outX = G.halfW + r - Math.abs(b.x), outZ = b.z - (back - r); // outside of the net
    if (outX < outZ) { b.x = Math.sign(b.x) * (G.halfW + r); b.vx *= -0.3; }
    else { b.z = back - r; b.vz *= -0.3; }
  }

  // Over the line: it flies on along the line it was rolling, hard enough to bury itself in the net.
  strike() {
    const b = this.ball, speed = clamp(length2(b.vx, b.vz) * 5.5, 50, 62), a = clamp(Math.atan2(b.vx, Math.max(0.01, -b.vz)), -1.1, 1.1);
    b.vx = Math.sin(a) * speed; b.vz = -Math.cos(a) * speed; b.vy = Math.max(b.vy, 16); b.grounded = false;
  }

  get starCount() { return this.stars.filter((s) => s.got).length; }

  // Is this player on your own side of the ball, so that a kick would help you?
  behind(d) { return d.role !== 'keeper' && d.z > this.ball.z + 0.2; }

  // From behind, or facing the wrong way, they cannot kick you backwards, so they hook a foot round the
  // front and drag you back instead. It is shorter and lower than a kick.
  kick(d) {
    if (this.power?.kind === 'iron') { this.emit('clang', { x: d.x, z: d.z }); return; }
    if (this.shield) { this.shield = false; this.safe = 1.1; this.emit('saved', { x: d.x, z: d.z }); return; }
    const b = this.ball, drag = d.role !== 'keeper' && (this.behind(d) || Math.cos(d.heading) < -0.2);
    this.kicksLeft--; this.spell = null;
    const side = (this.random() - 0.5) * 0.9 - clamp(b.x / PITCH.halfW, -1, 1) * 0.4;
    const dx = Math.sin(d.heading) * 0.35 + side, dz = 1.1, l = length2(dx, dz);
    const v = drag ? 9.5 : 12; b.vx = (dx / l) * v; b.vz = (dz / l) * v; b.vy = drag ? 4.6 : 7.2; d.dash = 0; d.hook = drag;
    b.y = Math.max(b.y, BALL.r + 0.05); b.grounded = false;
    if (this.egg) { b.air = 1; const s = 9 + this.random() * 9; b.w = [(b.vz / 12) * s, (this.random() - 0.5) * 6, (-b.vx / 12) * s]; }
    this.setPhase('kicked');
    this.emit('kicked', { x: b.x, y: b.y, z: b.z, by: d.role, drag });
  }

  moveDefender(d, dt) {
    if (d.state === 'fallen') return;
    const b = this.ball;
    d.px = d.x; d.pz = d.z;
    d.t += dt;
    d.cooldown = Math.max(0, d.cooldown - dt); d.breath = Math.max(0, d.breath - dt); d.dash = Math.max(0, d.dash - dt);
    d.fooled = Math.max(0, d.fooled - dt);
    let tx = 0, tz = 0, accel = 13, face = null; // wanted velocity, and where to look
    const dx = b.x - d.x, dz = b.z - d.z, dist = length2(dx, dz) || 1e-6;
    const live = this.phase === 'play' && this.safe <= 0 && !this.falling;

    if (this.phase === 'goal' || this.phase === 'lost') {
      d.state = this.phase === 'goal' ? 'gutted' : 'cheer';
      face = Math.atan2(dx, dz);
    } else if (d.role === 'ref') {
      // Referees amble around their patch and curse you if you stay in range.
      if (dist < 16) face = Math.atan2(dx, dz);
      if (d.state === 'cast') {
        if (!live || dist > d.range) { d.state = 'run'; d.cooldown = 0.6; }
        else if (d.t >= REF_CAST) {
          d.state = 'run'; d.cooldown = d.boss ? 2.6 : 4.5;
          this.spell = { kind: d.spell, t: SPELLS[d.spell].secs, secs: SPELLS[d.spell].secs }; this.emit('spell', { kind: d.spell }); if (d.boss) d.spell = { reverse: 'heavy', heavy: 'ice', ice: 'reverse' }[d.spell];
        }
      } else if (this.time > WAKE) {
        const gx = d.homeX + clamp(b.x - d.homeX, d.boss ? -16 : -5, d.boss ? 16 : 5) - d.x, gz = d.homeZ + clamp(b.z - d.homeZ, d.boss ? -16 : -3, d.boss ? 10 : 3) - d.z, l = length2(gx, gz) || 1, s = Math.min(d.speed, l);
        tx = (gx / l) * s; tz = (gz / l) * s;
        if (live && d.cooldown <= 0 && !this.spell && dist < d.range - 0.4) { d.state = 'cast'; d.t = 0; this.emit('cast'); }
      }
    } else if (d.dummy) { face = Math.atan2(dx, dz); // the lesson: stands there with his legs apart
    } else if (d.state === 'stomp') {
      face = Math.atan2(dx, dz);
      if (d.t >= STOMP.up && d.t - dt < STOMP.up) {
        const ahead = this.holes.filter((h) => h.open <= 0 && h.opens > this.time + 9).map((h) => [length2(h.x - b.x - b.vx * 0.7, h.z - b.z - Math.min(-3, b.vz) * 1.25), h]).filter(([q]) => q < 15).sort((p, q) => p[0] - q[0]).slice(0, 2); this.emit('stomp', { x: d.x, z: d.z }); for (const [, h] of ahead) h.opens = this.time + 1.15;
      }
      if (d.t > STOMP.down) { d.state = 'run'; d.cooldown = 0.2; d.breath = STOMP.every; }
    } else if (d.state === 'windup') {
      face = Math.atan2(dx, dz);
      tx = Math.sin(d.heading) * d.speed * 0.4; tz = Math.cos(d.heading) * d.speed * 0.4;
      if (d.hook) { // run alongside, a stride off the ball, ready to reach round it
        const top = d.dash > 0 ? d.sprint : d.speed, x = b.vx + (dx / dist) * (dist - 0.7) * 5, z = b.vz + (dz / dist) * (dist - 0.7) * 5, k = Math.min(1, top / (length2(x, z) || 1));
        tx = x * k; tz = z * k; accel = 6; // flat out, so a sharp swerve loses them
      }
      if (d.role === 'keeper') { tx = clamp(dx * 4, -d.speed, d.speed); tz = 0; }
      if (d.t >= d.windup) {
        d.state = 'swing'; d.t = 0; this.emit('swing');
        const front = (Math.sin(d.heading) * dx + Math.cos(d.heading) * dz) / dist;
        const low = b.y < (d.boss === 'tall' ? 4.2 : (d.role === 'keeper' ? 1.7 : 0.7) * d.size);
        if (live && dist < d.reach && low && !d.under && d.fooled <= 0 && (front > 0.1 || dist < 0.35)) this.kick(d); // through his legs already: he kicks at nothing
      }
    } else if (d.state === 'swing') {
      if (d.t > (d.role === 'keeper' ? 0.65 : 0.8)) { d.state = 'run'; d.cooldown = 0.35; }
    } else if (d.state === 'crouch') { // about to slide
      const t = 0.12 + dist / 9.5;
      face = Math.atan2(dx + b.vx * t, dz + b.vz * t);
      if (d.t > 0.34) {
        d.state = 'slide'; d.t = 0; this.emit('slide');
        d.vx = Math.sin(d.heading) * 9.5; d.vz = Math.cos(d.heading) * 9.5;
      }
    } else if (d.state === 'dive') { // one side of the goal, chosen before you did
      const s = d.dive; tz = 0; face = 0; accel = 60;
      if (d.t > DIVE.load && d.t < DIVE.fly) tx = s * DIVE.speed; else if (d.t >= DIVE.fly) accel = 32;
      if (live && d.t > DIVE.load && d.t < DIVE.fly + 0.02 && b.y < (d.t < DIVE.fly ? 1.5 : 0.55) && Math.abs(dz) < 0.55 && dx * s > -0.3 && dx * s < DIVE.reach) this.kick(d);
      if (d.t > DIVE.down) { d.early = this.nerve(); d.state = 'getup'; d.t = 0.2; d.cooldown = 0.5; }
    } else if (d.state === 'slide') {
      accel = 9;
      if (live && d.t < 0.6 && dist < 0.8 && b.y < 0.42) this.kick(d);
      if (d.t > 0.7) { d.state = 'getup'; d.t = 0; }
    } else if (d.state === 'getup') {
      if (d.t > 0.8) { d.state = 'run'; d.cooldown = 1.2; }
    } else if (d.fooled > 0) { tx = d.vx; tz = d.vz; face = d.heading; // still running at where you were
    } else if (this.dark && d.role !== 'keeper' && d.alert <= 0) { // on patrol, sweeping the torch about
      d.walk += dt;
      const gx = d.homeX + Math.sin(d.walk * 0.45) * 5 - d.x, gz = d.homeZ + Math.sin(d.walk * 0.31 + 1) * 3 - d.z, l = length2(gx, gz) || 1, s = Math.min(1.8, l);
      tx = (gx / l) * s; tz = (gz / l) * s; face = Math.sin(d.walk * 0.7) * 1.9;
    } else if (this.time > WAKE) {
      if (d.sprint && live && d.breath <= 0 && d.pressing && dist > 1.4 && dist < SPRINT.range && this.behind(d) && b.vz < -3 && !this.defenders.some((o) => o.dash > 0)) {
        d.dash = SPRINT.secs; d.breath = SPRINT.secs + SPRINT.rest; this.emit('sprint');
      }
      if (d.boss === 'stomp' && live && d.breath <= 0 && dist < STOMP.range && dist > 3.2) { d.state = 'stomp'; d.t = 0; this.emit('windup'); }
      this.steer(d, dist); tx = GO[0]; tz = GO[1]; if (GO[2] === GO[2]) face = GO[2];
      if (live && d.cooldown <= 0 && d.state === 'run') this.chooseTackle(d, dx, dz, dist);
    }

    if (this.tilting && d.state !== 'slide') { tx += this.slope.x * 0.22; tz += this.slope.z * 0.22; }
    if (this.sprinklers.length && d.state !== 'dive') { // boots lose their hold too, and a sharp turn takes somebody's feet away
      const wet = this.wetAt(d.x, d.z); accel *= 1 - 0.78 * wet;
      if (wet > 0.5 && d.state === 'run' && d.role !== 'keeper' && !d.boss && length2(d.vx, d.vz) > 4.5 && length2(tx - d.vx, tz - d.vz) > 6.5) { d.state = 'getup'; d.t = -0.7; d.pressing = false; this.emit('slip', { x: d.x, z: d.z }); }
    }
    if (this.holes.length && d.state !== 'slide') { this.avoid(d, tx, tz); tx = GO[0]; tz = GO[1]; }
    const ax = tx - d.vx, az = tz - d.vz, gap = length2(ax, az), k = gap > accel * dt ? (accel * dt) / gap : 1;
    d.vx += ax * k; d.vz += az * k;
    d.x = clamp(d.x + d.vx * dt, -PITCH.halfW, PITCH.halfW);
    d.z = clamp(d.z + d.vz * dt, GOAL.z + 0.5, PITCH.halfL);

    if (face === null && d.state === 'run' && length2(d.vx, d.vz) > 0.4) face = Math.atan2(d.vx, d.vz);
    if (face !== null) {
      const rate = (d.state === 'windup' ? 3 : this.dark && d.alert <= 0 && d.role !== 'keeper' ? 1.4 : 8) * dt;
      d.heading = wrap(d.heading + clamp(wrap(face - d.heading), -rate, rate));
    }
  }

  steer(d, dist) {
    const b = this.ball;
    let gx, gz, speed = d.dash > 0 ? d.sprint : d.speed, face = NaN;
    if (d.role === 'keeper') {
      // Stand on the line from the ball to the centre of the goal.
      const f = clamp((GOAL.z + 1 - (GOAL.z - 2.5)) / Math.max(1, b.z - (GOAL.z - 2.5)), 0, 1);
      gx = clamp(b.x * f, -3, 3); gz = GOAL.z + 0.9;
      if (d.gk === 'line') { gz = GOAL.z + 0.6; speed *= 1.3; }
      else if (d.gk === 'rush' && this.phase === 'play' && b.z < RUSH.from && b.z > d.z - 0.5) { gx = b.x * 0.8 + b.vx * 0.3; gz = Math.min(RUSH.out, b.z - 0.4); speed *= RUSH.speed; }
      face = Math.atan2(b.x - d.x, b.z - d.z);
    } else if (this.phase === 'kicked' || !d.pressing) {
      // Get back into formation, with the whole shape sliding toward the ball.
      gx = d.homeX * 0.8 + b.x * 0.35; gz = d.homeZ; speed *= 0.75;
      if (dist < 16) face = Math.atan2(b.x - d.x, b.z - d.z);
    } else {
      const lead = Math.min(1.5, this.interceptTime(d, speed));
      gx = b.x + b.vx * lead; gz = b.z + b.vz * lead;
    }
    let x = gx - d.x, z = gz - d.z;
    // He slows to arrive somewhere, but not to meet a ball that is coming at him: he runs onto it.
    const l = length2(x, z) || 1e-6, u = b.x - d.x, w = b.z - d.z, meets = d.role !== 'keeper' && d.pressing && this.phase === 'play' && u * u + w * w < 6 && u * (b.vx - d.vx) + w * (b.vz - d.vz) < -2 * length2(u, w) && u * d.vx + w * d.vz > 0, s = meets ? speed : Math.min(speed, l * 4);
    if (meets && l < 0.4) { x = u; z = w; }
    { const l = length2(x, z) || 1e-6; x = (x / l) * s; z = (z / l) * s; }
    if (d.role !== 'keeper') for (const o of this.defenders) { // do not bunch up
      const ox = d.x - o.x, oz = d.z - o.z;
      if (o === d || o.state === 'fallen' || Math.abs(ox) > 2 || Math.abs(oz) > 2) continue;
      const q = length2(ox, oz);
      if (q < 2 && q > 0) { x += (ox / q) * (2 - q) * 3; z += (oz / q) * (2 - q) * 3; }
    }
    GO[0] = x; GO[1] = z; GO[2] = face;
  }

  // Soonest time a runner at full speed could meet the ball on its current path.
  interceptTime(d, speed = d.speed) {
    const b = this.ball, x = b.x - d.x, z = b.z - d.z;
    const A = b.vx ** 2 + b.vz ** 2 - speed ** 2, B = 2 * (x * b.vx + z * b.vz), C = x * x + z * z;
    if (Math.abs(A) < 0.01) return B < 0 ? -C / B : 0.5;
    const D = B * B - 4 * A * C;
    if (D < 0) return 0.5; // cannot catch it, so just give chase
    const p = (-B - Math.sqrt(D)) / (2 * A), q = (-B + Math.sqrt(D)) / (2 * A);
    return p > 0 ? (q > 0 ? Math.min(p, q) : p) : q > 0 ? q : 0.5;
  }

  chooseTackle(d, dx, dz, dist) {
    if (this.behind(d) && dist < 1.5) { d.state = 'windup'; d.t = 0; d.hook = true; this.emit('windup'); return; }
    d.hook = false;
    if (d.gk === 'dive' && this.ball.z < DIVE.from && this.ball.vz < -3 && this.ball.y < 2) { // he goes where you are going now
      const q = this.ball, T = -dz / q.vz, off = dx + q.vx * T; if (T > 0 && T < d.early && Math.abs(off) > 0.55 && Math.abs(q.x + q.vx * T) < 4.4) { d.state = 'dive'; d.t = 0; d.dive = Math.sign(off); this.emit('dive', { x: d.x, z: d.z }); return; }
    }
    const b = this.ball, T = d.windup, own = d.role === 'keeper' ? 0 : 0.4 * T;
    const px = dx + b.vx * T - Math.sin(d.heading) * d.speed * own, pz = dz + b.vz * T - Math.cos(d.heading) * d.speed * own;
    const facing = (Math.sin(d.heading) * dx + Math.cos(d.heading) * dz) / dist;
    if (dist < 9 && facing > 0.3 && length2(px, pz) < d.reach * 0.85) {
      d.state = 'windup'; d.t = 0; this.emit('windup');
    } else if (d.slide && dist > 2.4 && dist < 5 && facing > 0.75) {
      d.state = 'crouch'; d.t = 0; this.emit('windup');
    }
  }
}
