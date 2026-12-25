// The rules of the game, with no rendering in it. Units are metres and seconds.
// main.js calls step() at a fixed rate and draws whatever state it finds here.

export const PITCH = { halfW: 34, halfL: 52.5, margin: 3.5 };
export const GOAL = { halfW: 3.66, height: 2.44, depth: 2, z: -52.5 };
export const BALL = { r: 0.14, roll: 7.5, burst: 10.5, hop: 4.3, gravity: 10 };
export const MAX_KICKS = 3;
// Burst tank: seconds-worth used and regained per second, and the nutmeg reward.
const BURST = { drain: 0.9, refill: 0.08, nutmeg: 0.35 };
const BODY = 0.25; // radius of a footballer the ball can bounce off
const PRESS_RANGE = 9; // how close the ball must be before a 'hold' player goes for it
export const REACH = 1.05;
const KEEPER_REACH = 1.2;
const WAKE = 0.8; // defenders stand still for this long after the whistle

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Sim {
  constructor(level, random = Math.random) {
    this.random = random;
    this.phase = 'play'; // play | kicked | goal | lost
    this.time = 0;
    this.phaseTime = 0;
    this.kicksLeft = MAX_KICKS;
    this.boost = 1;
    this.bursting = false;
    this.winded = false;
    this.safe = 0;
    this.nutmegs = 0;
    this.events = [];
    this.ball = { x: level.ball.x, y: BALL.r, z: level.ball.z, vx: 0, vy: 0, vz: 0, grounded: true };
    this.press = level.press ?? 2;
    this.defenders = level.defenders.map((d) => ({
      ...d, vx: 0, vz: 0, homeX: d.x, homeZ: d.z, pressing: false,
      heading: Math.atan2(level.ball.x - d.x, level.ball.z - d.z),
      state: 'run', t: 0, cooldown: 0, under: false,
      reach: d.role === 'keeper' ? KEEPER_REACH : REACH,
    }));
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  setPhase(p) { this.phase = p; this.phaseTime = 0; }

  // input: { x, z } wanted direction in world space (length 0..1), boost, hop
  step(dt, input) {
    this.phaseTime += dt;
    if (this.phase === 'play' || this.phase === 'kicked') this.time += dt;
    this.safe = Math.max(0, this.safe - dt);
    this.moveBall(dt, input);
    this.pickPressers();
    for (const d of this.defenders) this.moveDefender(d, dt);
    this.separate();
    if (this.phase === 'play' || (this.phase === 'kicked' && this.phaseTime > 0.4)) for (const d of this.defenders) this.collide(d);
  }

  // Chasers always go for the ball. Of the rest, only the nearest few do, and
  // the others keep their shape. level.press sets how many.
  pickPressers() {
    const b = this.ball, near = [];
    for (const d of this.defenders) {
      d.pressing = d.role === 'chase';
      if (d.role !== 'hold') continue;
      d.gap = Math.hypot(b.x - d.x, b.z - d.z);
      if (d.gap < PRESS_RANGE) near.push(d);
    }
    near.sort((p, q) => p.gap - q.gap).slice(0, this.press).forEach((d) => { d.pressing = true; });
  }

  // Footballers cannot overlap each other.
  separate() {
    const all = this.defenders, min = BODY * 2 + 0.1;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const p = all[i], q = all[j], x = q.x - p.x, z = q.z - p.z;
      if (Math.abs(x) >= min || Math.abs(z) >= min) continue;
      const l = Math.hypot(x, z) || 1e-6, push = (min - l) / 2;
      if (push <= 0) continue;
      p.x -= (x / l) * push; p.z -= (z / l) * push; q.x += (x / l) * push; q.z += (z / l) * push;
    }
  }

  // The ball bounces off bodies. The one way through is a nutmeg: along the
  // ground, straight between the feet, while the player is standing.
  collide(d) {
    const b = this.ball, x = b.x - d.x, z = b.z - d.z, l = Math.hypot(x, z) || 1e-6;
    if (this.phase === 'play' && d.under) {
      if (l < 0.95 && b.y < 0.6) return;
      d.under = false;
      if (l >= 0.95) { this.nutmegs++; this.boost = Math.min(1, this.boost + BURST.nutmeg); this.emit('nutmeg'); return; }
    }
    d.under = false;
    const min = BODY + BALL.r, down = d.state === 'slide' || d.state === 'getup';
    if (l >= min || b.y - BALL.r > (d.state === 'slide' ? 0.42 : d.state === 'getup' ? 0.7 : 1.8)) return;
    const rx = b.vx - d.vx, rz = b.vz - d.vz, speed = Math.hypot(rx, rz) || 1e-6;
    const fx = Math.sin(d.heading), fz = Math.cos(d.heading);
    if (!down && this.phase === 'play' && b.y < 0.35 && Math.abs(x * fz - z * fx) < 0.13 && Math.abs(rx * fx + rz * fz) / speed > 0.85) { d.under = true; return; }
    const nx = x / l, nz = z / l, vn = rx * nx + rz * nz;
    b.x = d.x + nx * min; b.z = d.z + nz * min;
    if (vn < 0) { b.vx -= 1.45 * vn * nx; b.vz -= 1.45 * vn * nz; if (vn < -2.5) this.emit('bump'); }
  }

  moveBall(dt, input) {
    const b = this.ball, playing = this.phase === 'play';
    const push = playing ? Math.min(1, Math.hypot(input.x, input.z)) : 0;

    // An emptied tank has to recover a little before it can be used again.
    if (this.boost <= 0) this.winded = true;
    if (this.winded && (this.boost > 0.25 || !input.boost)) this.winded = false;
    this.bursting = playing && input.boost && push > 0.1 && this.boost > 0 && !this.winded;
    this.boost = clamp(this.boost + (this.bursting ? -BURST.drain : BURST.refill) * dt, 0, 1);

    if (push > 0.05) {
      const top = (this.bursting ? BALL.burst : BALL.roll) * push, len = Math.hypot(input.x, input.z);
      const dx = (input.x / len) * top - b.vx, dz = (input.z / len) * top - b.vz;
      const gap = Math.hypot(dx, dz), grip = (b.grounded ? (this.bursting ? 30 : 19) : 6) * dt;
      const k = gap > grip ? grip / gap : 1;
      b.vx += dx * k; b.vz += dz * k;
    } else if (b.grounded) {
      const s = Math.hypot(b.vx, b.vz), k = s > 0 ? Math.max(0, s - (this.phase === 'goal' ? 12 : 3.5) * dt) / s : 0;
      b.vx *= k; b.vz *= k;
    }

    if (playing && input.hop && b.grounded) { b.vy = BALL.hop; b.grounded = false; this.emit('hop'); }

    const pz = b.z;
    b.vy -= BALL.gravity * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y <= BALL.r) {
      b.y = BALL.r;
      if (b.vy < -2.2) { this.emit('bounce', { power: -b.vy }); b.vy *= -0.45; b.grounded = false; }
      else { b.vy = 0; b.grounded = true; }
    } else b.grounded = false;

    if (this.phase === 'kicked' && this.phaseTime > 0.5 && b.y < 0.5 && b.vy >= 0) {
      if (this.kicksLeft <= 0) { this.setPhase('lost'); this.emit('lost'); }
      else { this.setPhase('play'); this.safe = 1.2; }
    }

    this.goalFrame(pz);
    const wx = PITCH.halfW + PITCH.margin - BALL.r, wz = PITCH.halfL + PITCH.margin - BALL.r;
    if (Math.abs(b.x) > wx) { b.x = Math.sign(b.x) * wx; this.wallHit(b.vx); b.vx *= -0.55; }
    if (Math.abs(b.z) > wz) { b.z = Math.sign(b.z) * wz; this.wallHit(b.vz); b.vz *= -0.55; }
  }

  wallHit(v) { if (Math.abs(v) > 2) this.emit('wall', { power: Math.abs(v) }); }

  goalFrame(pz) {
    const b = this.ball, r = BALL.r, G = GOAL, back = G.z - G.depth;
    if (this.phase === 'goal') { // caught in the net
      const w = G.halfW - r;
      if (Math.abs(b.x) > w) { b.x = Math.sign(b.x) * w; b.vx *= -0.2; }
      if (b.z < back + r) { b.z = back + r; b.vz *= -0.15; }
      if (b.z > G.z - r) { b.z = G.z - r; b.vz = 0; }
      if (b.y > G.height - r) { b.y = G.height - r; b.vy = Math.min(0, b.vy); }
      return;
    }
    for (const side of [-1, 1]) { // posts
      const dx = b.x - side * G.halfW, dz = b.z - G.z, d = Math.hypot(dx, dz), min = r + 0.06;
      if (d < min && d > 0 && b.y < G.height) {
        const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
        b.x = side * G.halfW + nx * min; b.z = G.z + nz * min;
        if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vz -= 1.6 * vn * nz; if (vn < -2) this.emit('post'); }
      }
    }
    if (b.y > G.height || b.z > G.z || b.z < back - r || Math.abs(b.x) > G.halfW + r) return;
    if (Math.abs(b.x) < G.halfW && b.z > G.z - r && pz > G.z - r) return; // on the line, not over it
    if (Math.abs(b.x) < G.halfW && pz >= G.z - r) {
      if (this.phase === 'play') { this.setPhase('goal'); this.emit('goal'); }
      return;
    }
    const outX = G.halfW + r - Math.abs(b.x), outZ = b.z - (back - r); // outside of the net
    if (outX < outZ) { b.x = Math.sign(b.x) * (G.halfW + r); b.vx *= -0.3; }
    else { b.z = back - r; b.vz *= -0.3; }
  }

  kick(d) {
    const b = this.ball;
    this.kicksLeft--;
    const side = (this.random() - 0.5) * 0.9 - clamp(b.x / PITCH.halfW, -1, 1) * 0.4;
    const dx = Math.sin(d.heading) * 0.35 + side, dz = 1.1, l = Math.hypot(dx, dz);
    b.vx = (dx / l) * 12; b.vz = (dz / l) * 12; b.vy = 7.2;
    b.y = Math.max(b.y, BALL.r + 0.05); b.grounded = false;
    this.setPhase('kicked');
    this.emit('kicked', { x: b.x, y: b.y, z: b.z, keeper: d.role === 'keeper' });
  }

  moveDefender(d, dt) {
    const b = this.ball;
    d.t += dt;
    d.cooldown = Math.max(0, d.cooldown - dt);
    let tx = 0, tz = 0, accel = 13, face = null; // wanted velocity, and where to look
    const dx = b.x - d.x, dz = b.z - d.z, dist = Math.hypot(dx, dz) || 1e-6;
    const live = this.phase === 'play' && this.safe <= 0;

    if (this.phase === 'goal' || this.phase === 'lost') {
      d.state = this.phase === 'goal' ? 'gutted' : 'cheer';
      face = Math.atan2(dx, dz);
    } else if (d.state === 'windup') {
      face = Math.atan2(dx, dz);
      tx = Math.sin(d.heading) * d.speed * 0.4; tz = Math.cos(d.heading) * d.speed * 0.4;
      if (d.role === 'keeper') { tx = clamp(dx * 4, -d.speed, d.speed); tz = 0; }
      if (d.t >= d.windup) {
        d.state = 'swing'; d.t = 0; this.emit('swing');
        const front = (Math.sin(d.heading) * dx + Math.cos(d.heading) * dz) / dist;
        const low = b.y < (d.role === 'keeper' ? 1.7 : 0.7);
        if (live && dist < d.reach && low && (front > 0.1 || dist < 0.35)) this.kick(d);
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
    } else if (d.state === 'slide') {
      accel = 9;
      if (live && d.t < 0.6 && dist < 0.8 && b.y < 0.42) this.kick(d);
      if (d.t > 0.7) { d.state = 'getup'; d.t = 0; }
    } else if (d.state === 'getup') {
      if (d.t > 0.8) { d.state = 'run'; d.cooldown = 1.2; }
    } else if (this.time > WAKE) {
      const go = this.steer(d, dist); tx = go.x; tz = go.z; face = go.face;
      if (live && d.cooldown <= 0) this.chooseTackle(d, dx, dz, dist);
    }

    const ax = tx - d.vx, az = tz - d.vz, gap = Math.hypot(ax, az), k = gap > accel * dt ? (accel * dt) / gap : 1;
    d.vx += ax * k; d.vz += az * k;
    d.x = clamp(d.x + d.vx * dt, -PITCH.halfW - 3, PITCH.halfW + 3);
    d.z = clamp(d.z + d.vz * dt, GOAL.z + 0.5, PITCH.halfL + 3);

    if (face === null && d.state === 'run' && Math.hypot(d.vx, d.vz) > 0.4) face = Math.atan2(d.vx, d.vz);
    if (face !== null) {
      const rate = (d.state === 'windup' ? 3 : 8) * dt;
      d.heading = wrap(d.heading + clamp(wrap(face - d.heading), -rate, rate));
    }
  }

  steer(d, dist) {
    const b = this.ball;
    let gx, gz, speed = d.speed, face = null;
    if (d.role === 'keeper') {
      // Stand on the line from the ball to the centre of the goal.
      const f = clamp((GOAL.z + 1 - (GOAL.z - 2.5)) / Math.max(1, b.z - (GOAL.z - 2.5)), 0, 1);
      gx = clamp(b.x * f, -3, 3); gz = GOAL.z + 0.9;
      face = Math.atan2(b.x - d.x, b.z - d.z);
    } else if (this.phase === 'kicked' || !d.pressing) {
      // Get back into formation, with the whole shape sliding toward the ball.
      gx = d.homeX * 0.8 + b.x * 0.35; gz = d.homeZ; speed *= 0.75;
      if (dist < 16) face = Math.atan2(b.x - d.x, b.z - d.z);
    } else {
      const lead = Math.min(1.5, this.interceptTime(d));
      gx = b.x + b.vx * lead; gz = b.z + b.vz * lead;
    }
    let x = gx - d.x, z = gz - d.z;
    const l = Math.hypot(x, z) || 1e-6, s = Math.min(speed, l * 4);
    x = (x / l) * s; z = (z / l) * s;
    if (d.role !== 'keeper') for (const o of this.defenders) { // do not bunch up
      const ox = d.x - o.x, oz = d.z - o.z;
      if (o === d || Math.abs(ox) > 2 || Math.abs(oz) > 2) continue;
      const q = Math.hypot(ox, oz);
      if (q < 2 && q > 0) { x += (ox / q) * (2 - q) * 3; z += (oz / q) * (2 - q) * 3; }
    }
    return { x, z, face };
  }

  // Soonest time a runner at full speed could meet the ball on its current path.
  interceptTime(d) {
    const b = this.ball, x = b.x - d.x, z = b.z - d.z;
    const A = b.vx ** 2 + b.vz ** 2 - d.speed ** 2, B = 2 * (x * b.vx + z * b.vz), C = x * x + z * z;
    if (Math.abs(A) < 0.01) return B < 0 ? -C / B : 0.5;
    const D = B * B - 4 * A * C;
    if (D < 0) return 0.5; // cannot catch it, so just give chase
    const roots = [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)].filter((t) => t > 0);
    return roots.length ? Math.min(...roots) : 0.5;
  }

  chooseTackle(d, dx, dz, dist) {
    const b = this.ball, T = d.windup, own = d.role === 'keeper' ? 0 : 0.4 * T;
    const px = dx + b.vx * T - Math.sin(d.heading) * d.speed * own, pz = dz + b.vz * T - Math.cos(d.heading) * d.speed * own;
    const facing = (Math.sin(d.heading) * dx + Math.cos(d.heading) * dz) / dist;
    if (dist < 9 && facing > 0.3 && Math.hypot(px, pz) < d.reach * 0.85) {
      d.state = 'windup'; d.t = 0; this.emit('windup');
    } else if (d.slide && dist > 2.4 && dist < 5 && facing > 0.75) {
      d.state = 'crouch'; d.t = 0; this.emit('windup');
    }
  }
}
