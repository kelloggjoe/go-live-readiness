// Rooftop Spike: the match engine. Volleyball on a rooftop, two, three, four or six a side. No DOM and no rendering, so it runs in Node for tests.
// Court: x runs end to end with the net at 0, z runs across, y is up. Team 0 plays from -x and attacks +x.
//
// How a rally works: every time the ball is struck the whole flight is known, so `flight` says who should play it next, where, and
// exactly when (`tc`). Being in the right place is enough to keep the ball alive. Pressing on the beat is what makes a touch good.

export const HX = 9, HZ = 5, NET = 2.75, NET_LOW = 1.6, BR = .34, RAIL_X = HX + 5, RAIL_Z = HZ + 3.6;
const G = 20;                                   // gravity for a passed ball. Struck balls carry topspin and fall faster.
export const DIG_H = .95, SET_H = 2.5, REACH = 2.82; // height the ball is met at: forearms, fingertips, and a swinging hand before the jump is added
export const JUMP_T = .42, JUMP_H = 1.38, BLOCK_T = .33, BLOCK_H = 1.15, BLOCK_REACH = 2.62;
export const BACK_X = 3.4, WING = 3.2, HIGH = 1.2; // and how much higher they get off a lob
                      // where the back-row attacker hits from
const HANG = .24, SAVE = .15, LAG = .9; // with auto pass off, real seconds a ball nobody has pressed for waits, when a press stops being any good, and how strictly late is judged
export const LATE = .085, EARLY = .24;           // you can still press this long after the beat, and a press this far ahead of it counts
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, lerp = (a, b, u) => a + (b - a) * u, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);

// speed: running. power: how hard they hit. jump: how high. touch: how forgiving their timing is. block: how wide they are at the net.
const S = (speed, power, jump, touch, block) => ({ speed, power, jump, touch, block });
export const TEAMS = [
  { name: 'Alley Raccoons', short: 'RAC', names: ['Duchess', 'Zip', 'Marlowe', 'Dumpling', 'Pip', 'Stilts'], stats: [S(7.3, 1, 1.02, .95, 1), S(8.4, .82, .98, 1.05, .85), S(7.6, .84, .98, 1.25, .92), S(6.9, .95, .97, .88, 1.25), S(8.6, .74, .96, 1.32, .78), S(7.3, .93, 1.1, .92, 1.15)] },
  { name: 'Ledge Pigeons', short: 'PIG', names: ['Big Coo', 'Dart', 'Professor', 'Girder', 'Crumb', 'Steeple'], stats: [S(7.1, 1, 1.05, .95, 1.05), S(8.3, .82, 1.03, 1, .85), S(7.5, .82, 1, 1.25, .92), S(6.8, .97, .97, .88, 1.25), S(8.5, .74, 1, 1.32, .78), S(7.1, .92, 1.12, .92, 1.15)] },
  { name: 'Boiler Rats', short: 'RAT', names: ['Gasket', 'Rivet', 'Soot', 'Clank', 'Cinder', 'Flue'], stats: [S(7.7, .95, .99, .9, .95), S(8.7, .8, .97, .98, .8), S(8, .82, .97, 1.1, .9), S(7.2, .95, .95, .85, 1.15), S(8.9, .72, .95, 1.18, .74), S(7.4, .88, 1.06, .88, 1.06)] },
  { name: 'Laundry Cats', short: 'CAT', names: ['Velvet', 'Socks', 'Lint', 'Bleach', 'Button', 'Tights'], stats: [S(7.8, .9, 1.1, 1.05, .9), S(8.6, .78, 1.08, 1.05, .8), S(7.8, .84, 1.05, 1.25, .88), S(7.2, .94, 1.04, .95, 1.1), S(8.8, .7, 1.05, 1.32, .74), S(7.5, .85, 1.15, 1, 1.02)] },
  { name: 'Tank Frogs', short: 'FRG', names: ['Bigmouth', 'Skip', 'Moss', 'Puddle', 'Tad', 'Reed'], stats: [S(7, 1, 1.18, .92, 1), S(7.9, .85, 1.16, 1, .85), S(7.2, .86, 1.12, 1.2, .95), S(6.6, 1, 1.1, .88, 1.3), S(8.1, .76, 1.12, 1.27, .8), S(6.9, .93, 1.22, .92, 1.18)] },
  { name: 'Harbor Gulls', short: 'GUL', names: ['Commodore', 'Chip', 'Salty', 'Anchor', 'Dinghy', 'Mast'], stats: [S(7.2, 1.08, 1.05, .95, 1), S(8.1, .92, 1.03, .98, .85), S(7.4, .94, 1.02, 1.15, .92), S(6.9, 1.08, .98, .88, 1.2), S(8.3, .8, 1, 1.24, .78), S(7.1, 1, 1.1, .94, 1.14)] },
  { name: 'Midnight Owls', short: 'OWL', names: ['Midnight', 'Tick', 'Tock', 'Gong', 'Wink', 'Vesper'], stats: [S(7.6, 1.05, 1.1, 1.1, 1.05), S(8.5, .88, 1.08, 1.1, .9), S(7.8, .9, 1.06, 1.3, 1), S(7.2, 1.04, 1.02, 1, 1.28), S(8.7, .78, 1.04, 1.36, .84), S(7.5, .98, 1.16, 1.04, 1.18)] },
];

// err is how far off the beat they press, late how long they take to see where a ball is going, miss how often they don't time it at all,
// read how often they go to the right hitter at the net, aim how well they find the empty part of the court, tip how often they drop it short, block how often they go up,
// guess how often the one at the net picks a side before the set is up. Right gets them there early, wrong leaves them stranded.
export const LEVELS = {
  easy:   { err: .19, late: .42, miss: .50, read: .30, aim: .12, tip: .06, block: .28, speed: .72, power: .62, super: .15, guess: .1 },
  normal: { err: .125, late: .27, miss: .21, read: .54, aim: .40, tip: .12, block: .56, speed: .89, power: .86, super: .5, guess: .3 },
  hard:   { err: .096, late: .205, miss: .15, read: .68, aim: .62, tip: .16, block: .72, speed: .96, power: .95, super: .7, guess: .5 },
  expert: { err: .074, late: .16, miss: .11, read: .8, aim: .85, tip: .20, block: .86, speed: 1.03, power: 1, super: .9, guess: .65 },
  legend: { err: .06, late: .132, miss: .075, read: .88, aim: .95, tip: .22, block: .94, speed: 1.07, power: 1.03, super: 1, guess: .8 }, // for people who already beat Expert
};
// How close to the beat counts, for a player with an average touch. Easy opponents come with a wider beat for you too.
const UNDER = .7; // this close to where the ball's coming down is close enough to play it
const SERVE = 1.35; // how fast serves go: this many times quicker, and dropping that much harder so they still come down in
export const LUNGE = .46, FULL = 4.7; // the earliest a press can start a dive, and the longest one there is
export const BEAT = { perfect: .05, good: .13 };
// How many a side, and what changes with it. hx, hz: half the length and width of the court, shorter for two or three and bigger all round for six. legs: how fast everyone runs. arms: how much further a person's side reaches for a first touch, and foe how sharp the computer is, so every size is about as hard as the next. serve: how fast a perfect one goes, with fewer to receive it. beat: how much wider the beat is for a person.
export const SIZES = { 2: { hx: 7.6, big: 9, legs: 1.12, serve: .84, beat: 1.05, arms: .2, foe: .8 }, 3: { hx: 8.3, legs: 1.06, serve: .9, arms: 0 }, 4: { hx: HX, legs: 1, arms: 0 }, 6: { hx: 10.4, hz: 5.8, legs: .95, beat: 1.14, arms: -.12, foe: 1 } };
// Who's on the sand, by their place in the squad: whoever plays at the net, then the captain, the setter and the quick one. Six brings on the last two.
export const lineup = (size, net, you = null) => size > 3 ? Array.from({ length: size }, (_, i) => i) : [...new Set([net, you ?? net, 0, 2, 1, 3])].slice(0, size).sort();
export const blankInput = () => ({ x: 0, z: 0, pass: false, hit: false, dive: false });

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Match {
  // teams: two places in TEAMS. nets: which one plays at the net, where they block and set. size: how many a side. autopass: whether a ball nobody pressed for still gets played, badly. humans: which sides a person plays.
  constructor({ teams = [0, 1], nets = [3, 3], level = 'normal', levels = null, humans = [true, false], points = 11, seed = Math.random() * 1e9 | 0, wide = 1, practice = false, size = 4, sizes = [size, size], autopass = true, big = false, one = null } = {}) {
    this.r = rng(seed); this.teams = teams; this.humans = humans; this.points = points; this.wide = wide; this.practice = practice; this.sizes = sizes; const even = sizes[0] === sizes[1]; size = this.size = Math.max(...sizes); this.big = !even || big && size === 2; /* uneven teams play on the fours court */ this.hx = this.big ? SIZES[2].big : SIZES[size].hx; this.k = this.hx / HX; this.hz = even && SIZES[size].hz || HZ; this.w = this.hz / HZ; /* how much longer and wider than the fours court */ this.autopass = autopass;
    const sharp = (l, n) => (humans[0] !== humans[1] && SIZES[n].foe || 1) * (n === 6 ? (even ? lerp(.74, 1, clamp((l.read - .4) / .4, 0, 1)) : 1.08) : 1); /* six who all get to everything are a lot for someone new */ this.lv = (levels || [level, level]).map(l => typeof l === 'string' ? LEVELS[l] : l).map((l, tm) => { const f = sharp(l, sizes[tm]); return f === 1 ? l : { ...l, aim: Math.min(.97, l.aim * f), read: Math.min(.97, l.read * f), block: Math.min(.97, l.block * f), late: l.late / f, err: l.err / f, miss: l.miss / f, power: l.power + Math.max(0, f - 1) * 3 }; });
    this.input = [blankInput(), blankInput()]; this.was = [blankInput(), blankInput()]; this.idle = [0, 0];
    this.duel = humans[0] && humans[1]; this.t = 0; this.mem = [[], []]; this.sets = [[], []]; this.score = [0, 0]; this.meter = [0, 0]; this.events = []; this.timeScale = 1; this.stop = 0; this.again = [0, 0]; this.phase = 'ready'; this.phaseT = 0;
    this.stats = [0, 1].map(() => ({ kills: 0, blocks: 0, aces: 0, digs: 0, perfect: 0, supers: 0 })); this.longest = 0; this.crossings = 0; this.streak = [0, 0];
    this.players = []; for (let tm = 0; tm < 2; tm++) lineup(sizes[tm], nets[tm], humans[tm] ? one : null).forEach((k, i) => { const Q = TEAMS[teams[tm]]; this.players.push({ id: tm * sizes[0] + i, team: tm, idx: i, kind: k, captain: k === 0, name: Q.names[k], st: { ...Q.stats[k], speed: Q.stats[k].speed * SIZES[sizes[tm]].legs * (this.big && sizes[tm] === 2 ? 1.06 : 1) }, x: 0, z: 0, vx: 0, vz: 0, face: tm ? Math.PI : 0, state: 'run', T: 0, h: 0, hv: 0, pg: 20, act: '', actT: 9, actQ: 0, role: 'back', cool: 0 }); });
    this.ball = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, g: G, holder: null, trail: 0, spin: 0 };
    this.flight = null; this.active = [0, sizes[0]]; const H = humans[0] ? 0 : 1; this.one = one === null ? -1 : this.players.find(p => p.team === H && p.kind === one).id; if (one !== null) this.active[H] = this.one; this.nets = nets; this.serving = this.r() < .5 ? 0 : 1; if (humans[0] !== humans[1]) this.serving = humans[0] ? 0 : 1; this.server = [0, 0]; this.aim = [null, null]; this.pick = [null, null]; this.twos = [0, 0]; /* how much each side has been swinging on two */
    this.roles(); this.place(); this.setServe();
  }
  side(tm) { return tm ? 1 : -1; }               // which half they stand in
  mates(tm) { return this.players.slice(tm * this.sizes[0], tm * this.sizes[0] + this.sizes[tm]); }
  emit(type, o = {}) { o.type = type; this.events.push(o); }
  drain() { const e = this.events; this.events = []; return e; }
  gauss() { return (this.r() + this.r() + this.r() + this.r() - 2) * .87; }
  // Whether what this player does comes from a person. With one: a place in the squad, a person plays only that one and the computer runs the rest of their side.
  hu(p) { return this.humans[p.team] && (this.one < 0 || p.id === this.one); }
  hot(F) { return this.humans[F.team] && (this.one < 0 || F.who?.id === this.one); }
  isHuman(p) { return this.humans[p.team] && this.active[p.team] === p.id; }
  get heat() { return clamp((this.crossings - 2) / (this.duel ? 4 : 7), 0, 1); } // a long rally gets faster

  tired(tm) { return this.duel ? clamp((this.crossings - 5) / 6, 0, 1) : this.size === 6 && !this.big ? clamp((this.crossings - 4) / 7, 0, 1) * 1.7 : 0; } // two people who never miss, or six who cover everything: legs go in the end

  // ---------- where people stand
  // One at the net, two wings (lane -1 is up the screen, 1 is down) and one at the back in the middle (lane 0), who's whoever has the surest hands.
  // Threes have no one in the middle, and twos have one player behind the net who covers the lot. Sixes put the big hitters up front on the wings, with three more behind them.
  roles() {
    for (const tm of [0, 1]) {
      const L = this.mates(tm), srv = this.sizes[tm] === 2 && this.phase === 'ready' && this.serving === tm ? L[this.server[tm] % 2] : null, n = srv ? L.find(p => p !== srv) : L.find(p => p.kind === this.nets[tm]), rest = L.filter(p => p !== n); // in twos, whoever isn't serving goes to the net
      n.role = 'net'; n.lane = 0; for (const p of rest) { p.role = 'back'; p.front = p.deep = false; } n.front = n.deep = false; const put = (a, b) => { a.lane = -1; if (b) b.lane = 1; };
      if (this.sizes[tm] === 2) { rest[0].lane = 0; continue; } if (this.sizes[tm] === 3) { put(...rest); continue; } const d = rest.slice().sort((a, c) => c.st.touch - a.st.touch)[0]; d.lane = 0; const w = rest.filter(p => p !== d); if (this.sizes[tm] === 4) { put(...w); continue; }
      const f = w.slice().sort((a, c) => c.st.power * c.st.jump - a.st.power * a.st.jump).slice(0, 2); f.sort((a, c) => a.idx - c.idx); for (const p of f) p.front = true; put(...f); const b = w.filter(p => !f.includes(p)); put(...b); for (const p of [d, ...b]) p.deep = true;
    }
  }
  home(p) { const s = this.side(p.team), k = this.k, w = this.w; if (p.role === 'net') return [s * 1.0, 0]; if (this.sizes[p.team] === 2) return [s * (this.big ? 5.9 : 5.2), 0]; if (p.front) return [s * 3, p.lane * 3.4 * w]; return p.lane ? [s * (p.deep ? 6.4 : 5.6) * k, p.lane * 3 * w] : [s * 7.4 * k, 0]; }
  // Waiting for a serve. In twos both of them drop back and split the court
  receive(p) { const s = this.side(p.team), k = this.k, w = this.w; if (this.sizes[p.team] === 2) return [s * (this.big ? 5.9 : 5.2), (p.role === 'net' ? -1 : 1) * 2.3]; if (p.role === 'net') return this.home(p); if (p.front) return [s * 3.4 * k, p.lane * 3.7 * w]; return p.lane ? [s * (p.deep ? 6 : 5.7) * k, p.lane * (p.deep ? 2.9 * w : this.sizes[p.team] === 3 ? 2.3 : 3)] : [s * 7.3 * k, 0]; }
  place() { for (const p of this.players) { const [x, z] = this.home(p); Object.assign(p, { x, z, vx: 0, vz: 0 }); } }
  setServe() {
    const tm = this.serving, s = this.side(tm), p = this.mates(tm)[this.server[tm] % this.sizes[tm]]; this.phase = 'ready'; if (this.sizes.includes(2)) this.roles(); this.phaseT = .4; this.sv = { p, tm, st: 'walk', t: 0, press: null, z: this.nextZ ?? (this.r() - .5) * 3 }; this.flight = null; this.lastHit = null; this.crossings = 0; this.touches = 0; this.last = null; this.lastTeam = tm;
    for (const q of this.players) { q.cover = null; q.plan = null; } if (this.one < 0) this.active[tm] = p.id; if (this.humans[1 - tm] && this.one < 0) this.active[1 - tm] = this.mates(1 - tm).filter(q => q.role === 'back').sort((a, c) => Math.abs(a.lane) - Math.abs(c.lane) || c.st.touch - a.st.touch)[0].id;
    Object.assign(this.ball, { holder: p, vx: 0, vy: 0, vz: 0, g: G, trail: 0, spin: 0, dead: false }); void s;
  }

  // ---------- flight
  at(t) { const b = this.ball; return { x: b.x + b.vx * t, y: b.y + b.vy * t - .5 * b.g * t * t, z: b.z + b.vz * t }; }
  // Seconds until the ball comes down to height h, or -1
  falls(h) { const b = this.ball, d = b.vy * b.vy + 2 * b.g * (b.y - h); return d < 0 ? -1 : (b.vy + Math.sqrt(d)) / b.g; }
  // Strikes the ball so it reaches (x, y, z) after T seconds
  send(x, y, z, T, g = G) { const b = this.ball; b.g = g; b.vx = (x - b.x) / T; b.vz = (z - b.z) / T; b.vy = (y - b.y + .5 * g * T * T) / T; b.holder = null; }
  // How high the ball is as it passes over the net
  overNet() { const b = this.ball; if (b.vx * b.x >= 0) return null; const t = -b.x / b.vx; return { t, y: this.at(t).y, z: b.z + b.vz * t }; }
  // Called after every strike: works out who plays the ball next, and when.
  plan(kind, o = {}) {
    const b = this.ball, net = this.overNet(), hits = net && net.y < NET + BR * .55 && net.y > NET_LOW - BR && this.falls(BR) > net.t, under = net && !hits && net.y <= NET_LOW - BR && this.falls(BR) > net.t; // under the net is a fault, unless someone plays it first
    const ours = o.hitter && net && !hits && !under && this.falls(REACH + JUMP_H * (o.high ? HIGH : 1) * o.hitter.st.jump * .97) < net.t; // a set belongs to whoever it's for, even if it would carry over once they miss it
    const floor = this.falls(BR), L = this.at(floor), tm = ours ? o.hitter.team : hits || under ? (b.x < 0 ? 0 : 1) : (L.x < 0 ? 0 : 1), F = this.flight = { kind, team: tm, t0: this.t, net: hits ? this.t + Math.max(.001, net.t - (BR + .04) / Math.abs(b.vx)) : 0, // the moment its skin meets the mesh
      press: null, done: false, pow: 0, q: 1, byHuman: false, ...o };
    if (tm !== this.lastTeam && !hits) { this.touches = 0; this.crossings++; }
    this.aim = [null, null]; F.touch = this.touches + 1; F.cross = this.crossings; F.land = { x: L.x, z: L.z, t: this.t + floor }; F.out = this.lastTeam !== F.team && (Math.abs(L.x) > this.hx + BR * .5 || Math.abs(L.z) > this.hz + BR * .5); /* off your own hands it's yours to chase, wherever it's going */
    for (const p of this.players) p.plan = null; if (under) F.fault = true; const reach = hits && o.hitter && net.t > this.falls(REACH + JUMP_H * o.hitter.st.jump * .97) + .03; // a set that would drift into the net, but can be hit first
    if (hits && !reach || F.touch > 3) { if (!hits) { F.who = null; F.tc = 1e9; F.x = L.x; F.z = L.z; return F; } F.who = null; F.tc = 1e9; F.x = 0; F.z = net.z; return F; }
    F.h = F.touch === 1 ? DIG_H : F.touch === 2 ? SET_H : REACH + JUMP_H * .97; if (F.touch === 3 && F.hitter) F.h = REACH + JUMP_H * (F.high ? HIGH : 1) * F.hitter.st.jump * .97;
    let c = this.falls(F.h); if (F.touch === 1 && kind !== 'spike' && kind !== 'serve' && kind !== 'super' && kind !== 'stuff') { F.h = 1.15; c = this.falls(F.h); } if (c < 0) { F.h = Math.max(BR + .1, Math.min(F.h, b.y + b.vy * b.vy / (2 * b.g) - .05)); c = Math.max(.02, this.falls(F.h)); }
    const C = this.at(c), sp = hyp(b.vx, b.vz) || 1, back = F.touch === 1 ? 1 : .3; F.tc = this.t + c; F.x = C.x; F.z = C.z;
    // where to stand: a step behind the ball, so the arms meet it in front
    F.sx = F.touch === 1 ? C.x + b.vx / sp * back : C.x + (tm ? 1 : -1) * back; F.sz = F.touch === 1 ? C.z + b.vz / sp * back : C.z;
    F.who = F.hitter && F.touch === 3 ? F.hitter : this.chase(tm, F); F.run = F.who ? hyp(F.who.x - F.sx, F.who.z - F.sz) : 0; this.assign(F); return F;
  }
  // Whoever can get there soonest. Nobody touches it twice running, and the one at the net gets first call on a second touch.
  chase(tm, F) { let best = null, bt = 1e9; for (const p of this.mates(tm)) { if (p === this.last && !F.fresh) continue; let c = Math.max(0, dist(p, F) - .5) / p.st.speed; if (p.state === 'down') c += p.T + .3; if (p.state === 'recover' || p.state === 'dive') c += p.T; if (p.h > 0) c += .15 + this.air(p); if (F.touch === 2 && p.role === 'net') c -= .45; if (c < bt) { bt = c; best = p; } } return best; }
  air(p) { return p.h > 0 ? (p.hv + Math.sqrt(Math.max(0, p.hv * p.hv + 2 * p.pg * p.h))) / p.pg : 0; } // seconds until they're back on the sand
  assign(F) {
    const tm = F.team; if (F.by && ['spike', 'super', 'tip', 'serve', 'stuff', 'free'].includes(F.kind)) this.lastHit = F; if (F.who && this.one < 0) this.active[tm] = F.who.id; this.idle[tm] = 0; F.auto = this.hot(F) ? F.kind === 'spike' && this.duel ? .32 : F.kind === 'spike' && this.sizes[tm] === 6 ? .2 : F.kind === 'spike' && this.sizes[tm] === 2 && this.mates(tm).some(p => p.off) ? .3 : .1 : /* a free swing at two people leaves less time to read it */ this.lv[tm].late * (F.kind === 'spike' ? F.pipe ? 1.75 : 1.35 : F.kind === 'serve' ? this.sizes[tm] < 4 ? .6 : F.q === 2 ? 1.4 : 1 : F.kind === 'tip' && F.by ? lerp(2.5, .5, this.habit(F.by.team).soft) : .6) + (F.kind === 'serve' && F.q === 2 && (this.sizes[tm] > 3 || this.hot(F)) ? .15 : 0); if (F.by && F.land && ['spike', 'super', 'tip', 'free'].includes(F.kind)) { const L = this.mem[F.by.team]; L.push({ soft: F.kind === 'tip', x: Math.abs(F.land.x), z: F.land.z }); if (L.length > 6) L.shift(); }
    const lv = this.lv[tm]; if (!this.hot(F)) { F.ai = { err: this.gauss() * lv.err * 1.4, miss: this.r() < (F.serve ? Math.min(lv.miss, .27) : lv.miss) * (F.touch === 1 ? 1 : .6), tip: this.r() < lv.tip, dump: F.touch === 2 && this.r() < lv.tip * .5, lob: this.r() < (F.q === 0 ? .75 : .34), jump: this.gauss() * lv.err * .7, sup: !this.humans[tm] && this.r() < lv.super, dive: this.r() < lv.read * .85, leave: F.out && Math.max(Math.abs(F.land.x) - this.hx, Math.abs(F.land.z) - this.hz) > .35 + this.gauss() * (1.1 - lv.read) }; }
    // the other side gets ready: someone at the net, two behind
    const o = 1 - tm; if (this.humans[o] && this.one < 0) this.active[o] = this.mates(o).find(q => q.role === 'net').id; for (const p of this.mates(o)) { p.plan = null; if (F.touch === 1) { p.off = false; p.back = 0; } }
    // The one at the net can only be in one place. Some pick a side before the set, going by where the last few went.
    const n = this.mates(o).find(q => q.role === 'net'), l = this.lv[o]; if (F.touch === 2) { const m = this.sets[tm]; this.twos[tm] *= .8; n.guess = null; if (F.who && this.r() < l.guess) n.guess = m.length && this.r() < .8 ? m[this.r() * m.length | 0] : (this.r() * 3 | 0) - 1; }
    if (F.touch === 3 && F.hitter) { const g = n.guess ?? null, right = g === F.lane, sure = F.lob ? 1 - (1 - l.read) * .4 : l.read * .85, read = right || this.r() < sure, late = g === null ? 1 : right ? .3 : 1.7, fk = !read && F.fakes?.length ? F.fakes[this.r() * F.fakes.length | 0] : null; n.guess = null; n.plan = { go: this.r() < l.block, at: F.tc - BLOCK_T + .06 - (fk && !F.lob ? .1 : 0) + this.gauss() * l.err * .9, z: read ? F.z + (this.habit(tm).z - F.z) * .13 * this.habit(tm).c : fk ? fk.z : -F.z * .4, fool: !!fk, wait: this.t + l.late * .8 * late };
      if (this.sizes[o] === 6) { const sg = Math.sign(F.z) || 1, w = Math.abs(F.z) > 1.3 && this.mates(o).find(q => q.front && q.lane === sg); const v = this.humans[o] && this.one < 0 ? LEVELS.easy : l; if (w) w.plan = { go: this.r() < v.block * .55, at: F.tc - BLOCK_T + .06 + this.gauss() * v.err * 1.2, z: clamp(F.z + sg * .75, -this.hz + .4, this.hz - .4), wait: this.t + l.late * .6 }; if (w && w.plan.go && !n.plan.fool && n.plan.z * sg > .4) n.plan.z -= sg * .38; } } // sixes have someone to double up the block
  }
  // What a side has been doing with the ball lately: how often it goes short, and whether it keeps going to the same place
  habit(tm) { const L = this.mem[tm], n = L.length; if (n < 2) return { soft: .15, c: 0, x: 5.6, z: 0 }; const H = L.filter(o => !o.soft), k = H.length || 1, x = H.reduce((a, o) => a + o.x, 0) / k, z = H.reduce((a, o) => a + o.z, 0) / k, v = H.reduce((a, o) => a + hyp(o.x - x, o.z - z), 0) / k; return { soft: L.filter(o => o.soft).length / n, c: H.length < 3 ? 0 : clamp(1.25 - v / 2.6, 0, 1), x, z }; }
  // Practice: a ball tossed in from the far side, or put straight up for a hitter
  feed(tm, x, z, T = 1.5) { const s = this.side(tm), b = this.ball; Object.assign(b, { x: -s * 4.5, y: 1.6, z: z * .3, dead: false, trail: 0, spin: 0, holder: null }); this.phase = 'play'; this.sv = null; this.lastTeam = 1 - tm; this.last = null; this.touches = 0; this.crossings = 0; this.send(s * x, BR, z, T); this.lift(); this.flush(); this.plan('free', { pow: .1 }); }
  toss(tm, i, q = 1) { const s = this.side(tm), b = this.ball, h = this.mates(tm)[i]; Object.assign(b, { x: s * 2.6, y: 1.8, z: -h.lane * .5, dead: false, trail: 0, spin: 0, holder: null }); this.phase = 'play'; this.sv = null; this.lastTeam = tm; this.last = this.mates(tm).find(p => p !== h && p.role === 'net') || null; this.touches = 2; this.crossings = 0; this.flush(); this.send(h.lane ? s * 1.2 : s * BACK_X, REACH + JUMP_H * h.st.jump * .97, h.lane * 2.8, 1.25); this.plan('set', { q, hitter: h, lane: h.lane, set: q, lob: true }); }
  // ---------- touches
  // How far up they'll be when the ball gets there, against how high they can get
  lift01(p, o) { const t = Math.max(0, o.tc - this.t); return (p.h + p.hv * t - .5 * p.pg * t * t) / (p.top || 1); }
  grade(p, e, o = {}) { const g = this.beat(p, e, o); return g === 2 && this.hu(p) && o.hitter === p && p.state === 'jump' && this.lift01(p, o) < .6 ? 1 : g; } // nobody hits a perfect one with their feet near the sand
  beat(p, e, o = {}) { const tm = p.team, hum = this.hu(p), w = (o.touch === 2 ? Math.max(1.05, p.st.touch) : p.st.touch) * this.wide * (hum ? SIZES[this.sizes[tm]].beat || 1 : .8) * (1 - .35 * this.heat) * (1 - .3 * (o.fum || 0)) * (hum ? this.frantic(tm) : 1) * (o.two && o.touch === 3 ? [.4, .8, 1][o.q] : 1) /* a bad pass is a hard ball to swing at */ * (hum && o.set > .2 ? 1.2 : 1) * (o.touch === 3 && o.lob ? 1.15 : 1) * (o.touch === 2 && o.btn === 'pass' ? .88 : 1) * (this.duel && o.touch === 1 && o.pow >= .5 ? .45 : 1) * ((o.serve || o.kind === 'super') && o.q === 2 ? hum ? .9 : .5 : 1), a = Math.abs(e); // the beat tightens as a rally drags on
    if ((o.dove || o.want) && hum && a > BEAT.perfect * w && e < 0) return 1; // a dive has to start early, so an early press is no mistake
    return a <= BEAT.perfect * w ? 2 : a <= BEAT.good * w ? 1 : 0; }
  // A press from a person, answered the moment it's made. Much too soon doesn't count, though each one makes the beat a little tighter.
  tap(o, p, left) { if (left > EARLY) { if (left < .8) { if (o.hope && dist(p, o) > this.arms(o, true) + .3) return false; /* it may still turn into a dive */ o.hope = false; o.fum = Math.min(3, (o.fum || 0) + 1); this.emit('soon', { p }); } return false; } o.press = -left; if (o.touch === 1 && (this.short(p, o) || this.air(p) > Math.max(0, left) + .04)) o.far = true; else this.emit('grade', { p, q: this.grade(p, o.press, o), e: o.press, serve: o === this.sv }); return true; }
  // How close they have to be to get their arms to a first touch, and whether running can't get them there
  arms(F, hum) { return 1.7 - Math.min(this.duel ? .95 : .85, F.pow * (this.duel ? .95 : hum && !this.humans[1 - F.team] ? .6 : .72)) - .4 * this.tired(F.team) + (hum && !this.duel ? SIZES[this.sizes[F.team]].arms + .1 : 0); }
  short(p, F) { if (p.state === 'dive') return dist(p, F) > (this.sizes[p.team] === 6 ? this.flung(F, this.hu(p)) : F.pow >= .5 ? 1.65 : 1.95) + Math.max(0, F.tc - this.t) * (this.hu(p) ? 14 : 11); return p.state === 'run' && F.tc < 1e8 && dist(p, F) > this.arms(F, this.hu(p)) + .1 + (this.isHuman(p) ? this.legs(p, F, F.tc - this.t) : Math.max(0, F.tc - this.t) * p.st.speed * .85); }
  // Held for a blink when a person hasn't pressed yet, so a slightly late press still has time to land
  wait(tm) { if (this.humans[tm]) this.timeScale = Math.min(this.timeScale, .6); }
  mark(p, act, q, e) { p.act = act; p.actT = 0; p.actQ = q; if (q === 2) { this.stats[p.team].perfect++; } if (e !== undefined && !this.hu(p)) this.emit('grade', { p, q, e }); }
  gain(tm, v) { const m = this.meter[tm]; this.meter[tm] = Math.min(1, m + v * .75); if (m < 1 && this.meter[tm] >= 1) this.emit('full', { team: tm }); }
  note(p) { this.last = p; this.lastTeam = p.team; this.touches = this.touches + 1; }

  dig(p, q, e) {
    const b = this.ball, F = this.flight, s = this.side(p.team), pow = F.pow, dove = p.state === 'dive' || p.state === 'recover', hard = pow >= .5, hum = this.hu(p), far = clamp(((F.run || 0) - 1.4) / 2.6, 0, 1); this.note(p); this.mark(p, dove ? 'pancake' : 'dig', q, e);
    let r = [1.3, .8, .25][q] + pow * [2.3, 1.0, .1][q], T = [1.18, 1.1, 1.02][q] + (dove ? .12 : 0), x = s * 1.7, z = clamp(b.z * .2, -1.5, 1.5);
    if (pow >= 1.8 && q < 2) { p.state = 'blown'; p.T = 1.1; const v = hyp(b.vx, b.vz) || 1; p.vx = b.vx / v * 9; p.vz = b.vz / v * 9; r = 7; T = .95; x = s * 8; this.emit('blown', { p }); }
    else if (hard && this.r() < (dove ? this.duel ? .4 : hum && this.sizes[p.team] === 6 ? .5 : .12 : 0) + (q < 2 ? .45 * this.tired(p.team) : 0) + (q === 0 ? (this.hu(p) && !this.humans[1 - p.team] ? .24 : this.duel ? .5 : .42) + pow * .5 : q === 1 && pow > (this.duel ? .6 : .9) ? this.duel ? .62 : hum ? .32 : .42 : 0) + (q < 2 ? (this.duel ? .5 : .4) * this.heat + (F.serve && F.q === 2 ? .36 + far * 1.1 : far * (F.serve ? .3 : .2)) * (hum ? .5 : 1) : 0)) { const big = F.serve && F.q === 2; r = big ? 4 : 3.2; T = big ? .82 : 1.3; x = s * (big ? 9 : 5.5); if (q === 2) { r = .9; T = 1.15; x = s * 2.7; } } // shanked. A perfect one only drifts
    else if (hum && F.aim) { x = F.aim.x; z = F.aim.z; }
    const a = this.r() * 6.283, k = Math.sqrt(this.r()) * r; x += Math.cos(a) * k; z += Math.sin(a) * k; if (q > 0) x = s * Math.max(.8, x * s); z = clamp(z, -RAIL_Z + .8, RAIL_Z - .8); x = clamp(x, -RAIL_X + 1, RAIL_X - 1);
    this.send(x, SET_H, z, T); b.spin = 0; b.trail = 0; if (hard) { this.stats[p.team].digs++; this.gain(p.team, [.02, .045, .09][q]); } else if (q === 2) this.gain(p.team, .03);
    this.emit('dig', { off: this.mates(p.team).some(o => o.off), p, q, hard, dove, x: b.x, y: b.y, z: b.z }); this.plan('dig', { q });
  }
  // The three who could hit next. Each has a lane: -1 up the screen, 1 down it, 0 the back row. If a wing has to set, the one at the net takes their lane.
  // With fewer on the sand the same person has more than one way to go: in twos the only hitter can be sent anywhere, and in threes either wing can cut into the middle.
  hitters(tm, setter) {
    const L = this.mates(tm).filter(p => p !== setter && p.state !== 'blown'); if (this.sizes[tm] === 2) return L.length ? [-1, 0, 1].map(lane => ({ p: L[0], lane })) : [];
    const O = L.map(p => { const n = p.role === 'net' && setter; return { p, lane: n ? setter.lane : p.lane, deep: n ? setter.deep : p.deep }; }); if (this.sizes[tm] === 3 && O.length) { const s = this.side(tm); O.push({ p: O.slice().sort((a, b) => hyp(a.p.x - s * 4.5, a.p.z) - hyp(b.p.x - s * 4.5, b.p.z))[0].p, lane: 0 }); } return O.sort((a, b) => a.lane - b.lane);
  }
  // Who the stick points at: up or down for a wing, away from the net for the back row, and in sixes a diagonal for the two behind the wings. Left alone, it's whoever has more room.
  choose(tm, L) { const I = this.input[tm], b = I.x * this.side(tm), up = Math.abs(I.z), back = b > .3 && up > .3 && L.find(o => o.deep && o.lane === Math.sign(I.z)); if (back) return back; const want = Math.max(b, up) > .3 ? (b > up ? 0 : up > .3 ? Math.sign(I.z) : null) : null; return want !== null && (L.find(o => o.lane === want && (!want || !o.deep)) || L.find(o => o.lane === want)) || this.open(tm, L); }
  open(tm, L) { const n = this.mates(1 - tm).find(o => o.role === 'net'); let best = L[0], bv = -9; for (const o of L) { const v = o.p.st.power * 2 + Math.abs(n.z - o.lane * 2.9) * .3 + (o.lane && !o.deep ? .35 : 0) - (o.p.state !== 'run' ? 2 : 0); if (v > bv) { bv = v; best = o; } } return best; }
  // A quick set is flat and gets there before the block can move. A lob hangs, so everyone sees it, but the hitter gets a full run at it.
  set(p, q, e, lob) {
    const F = this.flight, tm = p.team, s = this.side(tm), b = this.ball, prev = F.q, L = this.hitters(tm, p); let o;
    if (!L.length) return this.lob(p, 0); if (this.hu(p)) o = this.choose(tm, L); else { const n = this.mates(1 - tm).find(o => o.role === 'net'), you = this.humans[tm] && L.find(o => o.p.id === this.one && o.p.state === 'run'), fit = L.filter(o => o.p.state === 'run'), A = fit.length ? fit : L; o = you && this.r() < (this.call ? .95 : .5) ? { ...you, lane: Math.abs(you.p.z) < 1.3 ? 0 : Math.sign(you.p.z), deep: false } : this.r() < this.lv[tm].aim ? A.slice().sort((a, c) => Math.abs(c.lane * 2.9 - n.z) - Math.abs(a.lane * 2.9 - n.z) + (this.r() - .5) * 2.5)[0] : A[this.r() * A.length | 0]; }
    const h = o.p, lane = o.lane, back = !lane || o.deep, at = o => o.lane * (o.deep ? 2.5 : WING) * this.w; this.note(p); this.mark(p, 'set', q, e);
    const off = (lob ? [.85, .3, 0] : [1.15, .4, 0])[q], x = s * ((back ? BACK_X : 1.15) + this.r() * off * 1.2), z = clamp(at(o) + this.gauss() * off, .6 - this.hz, this.hz - .6), y = REACH + JUMP_H * (lob ? HIGH : 1) * h.st.jump * .97;
    const need = Math.max(0, hyp(h.x - x - s * 1.2, h.z - z) - .3) / (h.st.speed * 1.12) + (h.state !== 'run' ? h.T : 0) + .34, T = Math.max((lob ? [1.36, 1.32, 1.28] : prev === 0 ? [1.1, .98, .9] : [.98, .82, .74])[q], Math.min(1.45, need));
    this.send(x, y, z, T); b.spin = 0; b.trail = lob ? 0 : q === 2 ? 2 : 1; if (q === 2) this.gain(tm, .035); this.emit('set', { p, q, h, lane, lob: !!lob, x: b.x, y: b.y, z: b.z }); this.sets[tm].push(lane); if (this.sets[tm].length > 5) this.sets[tm].shift();
    const fakes = L.filter(a => a.p !== h && a.p.state === 'run' && !L.some(c => c.p === a.p && c.lane && !a.lane)).map(a => ({ p: a.p, lane: a.lane, x: s * (a.lane && !a.deep ? 1.15 : BACK_X), z: at(a), at: this.t + .34 })); this.plan('set', { q, hitter: h, lane, back, lob: !!lob, high: !!lob, set: q + (prev === 2 ? .5 : 0), fakes, wide: Math.abs(h.x - x) - 1.3 });
  }
  // Where the stick points on the far side. Forward is deep, back is short.
  // Aim glides toward wherever the stick points and stays put when it's let go, so a tap moves it a little and a hold takes it to the line. o is the ball being hit, or the serve.
  steer(tm, o, rate) {
    const S = this.stick(tm), H = o.hand ||= { x: 0, z: 0, t: 0, was: S }; H.t += this.dt; if (H.was) { if ((H.t < .3 || o.back) && S.x * H.was.x >= 0 && S.z * H.was.z >= 0 && Math.abs(S.x - H.was.x) + Math.abs(S.z - H.was.z) < .3) return; H.was = null; } // still holding from the set
    if (!S.x && !S.z) return; const k = rate * this.dt, go = (a, b) => { const j = a * b < 0 ? k * 3 : k; return a + clamp(b - a, -j, j); }; /* changing their mind is quicker than fine tuning */ H.x = go(H.x, S.x); H.z = go(H.z, S.z);
  }
  // The stick as a square, so the corners can be reached. x is toward the far line
  stick(tm) { const I = this.input[tm], m = Math.max(Math.abs(I.x), Math.abs(I.z)), r = Math.min(1, hyp(I.x, I.z)) / (m || 1); return { x: -I.x * this.side(tm) * r, z: I.z * r }; }
  target(tm, kind) {
    const s = -this.side(tm), { x: d, z } = (kind === 'serve' ? this.sv.hand : this.flight?.touch === 3 && this.flight.hand) || this.stick(tm); if (kind === 'tip') { const S = this.stick(tm), now = S.x || S.z ? .75 : 0, D = lerp(d, S.x, now), Z = lerp(z, S.z, now); return { x: s * (D < 0 ? lerp(2.2, 1.3, -D) : lerp(2.2, 5.2, D)), z: Z * (this.hz - .4) }; } /* a tip is all wrist: it goes where the stick is right now */
    if (kind === 'serve') { const c = 1 - .12 * Math.abs(d * z); return { x: s * (6.3 + d * 2.2 * c) * this.k, z: z * (this.hz - .6) * c }; } /* the very corner is out of reach from back there */ return { x: s * (d < 0 ? lerp(6.2 * this.k, 3.3, -d) : lerp(6.2 * this.k, this.hx - .25, d)), z: z * (this.hz - .25) };
  }
  // The emptiest spot, seen as well as this level sees it
  gap(tm, kind) {
    const s = -this.side(tm), foes = this.mates(1 - tm), lv = this.lv[tm]; let best = null, bv = -9; const X = kind === 'tip' ? [2, 3] : kind === 'serve' ? [5.5 * this.k, 7.8 * this.k] : [3.8, 6 * this.k, 8 * this.k]; if (kind === 'spike' && this.mates(1 - tm).some(o => o.off)) X.unshift(2.8);
    for (const x of X) for (const z of [-4, -2, 0, 2, 4].map(z => z * this.w)) { const o = { x: s * x, z }; let v = Math.min(...foes.map(p => dist(p, o) + (p.h > 0 ? 1.5 : 0))) * lv.aim + this.r() * (1.3 - lv.aim) * 4 - (Math.abs(z) > 3.5 * this.w ? .3 : 0); if (v > bv) { bv = v; best = o; } } return best;
  }
  attack(p, q, e, tip) {
    if (this.bounce && !tip) return this.bounce.swing(p, q, e);
    const b = this.ball, F = this.flight, tm = p.team, s = -this.side(tm), hum = this.hu(p), top = clamp(p.h / (F.two ? p.top : JUMP_H * p.st.jump), 0, 1), lv = this.lv[tm], sup = p.state === 'leap', open = !!this.mates(1 - tm).find(o => o.role === 'net')?.off, wide = open && this.sizes[1 - tm] === 2 ? (this.empty ||= [0, 0]) : null; if (this.empty) this.empty[tm] = clamp(this.empty[tm] + (open ? .25 : -.35), 0, 1); /* leave the net open every time and they'll hit it harder still */ this.note(p); if (open && !hum && !sup && this.r() < lv.read * (this.sizes[1 - tm] === 2 ? .6 : .45)) tip = true; // nobody up at the net: drop it short, or swing free
    if (!hum && lv.power < 1 && q === 2 && this.r() > lv.power) q = 1; const A = hum ? this.target(tm, tip ? 'tip' : 'spike') : this.gap(tm, tip ? 'tip' : 'spike'); let { x, z } = A;
    // How much say they have in where it goes. Dead on time puts it right where they're pointing, as steep as they like. The further off the beat, the more it drags back to a plain ball down the middle.
    const say = !hum || sup ? 1 : q === 2 ? 1 : q === 1 ? lerp(.85, .55, clamp((Math.abs(e || 0) - BEAT.perfect) / (BEAT.good - BEAT.perfect), 0, 1)) : .3; if (hum && !tip && !sup) { const mid = s * 6.2 * this.k; if (q && Math.abs(x) < 6.2 * this.k) x = mid + (x - mid) * (6.2 * this.k - 1.8) / (6.2 * this.k - 3.3); x = lerp(mid, x, say); z *= say; }
    if (tip) { this.mark(p, 'tip', q, e); const o = [.9, .4, .1][q]; x += this.gauss() * o; z = clamp(z + this.gauss() * o, -this.hz + .3, this.hz - .3); this.send(x, BR, z, q === 2 ? Math.max(.52 + Math.abs(x) * .015, hyp(x - b.x, z - b.z) / 13) : Math.max(.64 + Math.abs(x) * .03, hyp(x - b.x, z - b.z) / 9) /* only a clean one goes quick and flat */); this.lift(); b.trail = 0; b.spin = 0; this.emit('tip', { p, q, x: b.x, y: b.y, z: b.z }); this.plan('tip', { by: p, pow: .1, q }); return; }
    const good = [0, .55, 1][q], sc = clamp(.5 * good + .35 * top + .1 * Math.min(2, F.set || 0) / 2 + .05, 0, 1), perfect = q === 2 && top > .8, edge = Math.max(Math.abs(x) / (this.hx - .25), Math.abs(z) / (this.hz - .25)) ** 4, off = [1.25, hum ? .3 + (1 - say) : .5, .05][q] * (1 + .7 * edge) + (q === 2 ? .16 * edge : 0) + (1 - top) * .5; /* the closer to the line you aim, the more it wanders */ this.mark(p, sup ? 'super' : 'spike', q, e);
    x += this.gauss() * off; z += this.gauss() * off + (q === 0 && e ? Math.sign(e) * .4 : 0); let v = (15.5 + 10 * sc + (perfect ? 2.5 : 0)) * (.8 + .2 * p.st.power) * (1 + .24 * this.heat) * (hum ? 1 : lerp(.93, 1, lv.power)) * (F.lob ? 1.14 : F.back ? 1.1 : 1) * (this.duel ? 1.08 : 1) * (hum && !sup ? lerp(.78, 1, clamp(p.h / (p.top || 1) / .9, 0, 1)) : 1) * (open ? this.sizes[1 - tm] === 2 ? 1.4 + .3 * (wide && !hum ? wide[tm] : 0) : 1.1 : 1); if (sup) v = q === 2 ? 30 : 25;
    let g = sup ? 14 : 26; if (hum && q === 2 && !sup) g += 34 * clamp((5 - Math.abs(x)) / 2.5, 0, 1); /* a short one is snapped down with a lot of topspin */ if (hum && q === 2 && !sup) for (let i = 0; i < 20 && Math.abs(x) < 5; i++) { this.send(x, BR, z, hyp(x - b.x, z - b.z) / v * 1.22, g); const n = this.overNet(); if (!n || n.y >= NET + BR + .08) break; x += s * .15; } // as short as it can go and still be hit hard: any steeper and it would have to be floated over the tape
    const D = hyp(x - b.x, z - b.z); let T = D / v; this.send(x, BR, z, T, g); let n = this.overNet(), i = 0; const want = NET + BR + (sup ? .3 : .08), wild = hum && !sup && q === 0 && (F.two || this.frantic(tm) < .5), dumped = !sup && q === 0 && (top < .7 && this.r() < .55 || wild && this.r() < .3); /* mistiming a swing on two, or hammering at it, is a gamble */ while (!dumped && n && n.y < want && i++ < 30) { T *= 1.05; this.send(x, BR, z, T, g); n = this.overNet(); } // brought up just enough to clear the tape
    b.spin = 1; b.trail = sup ? 4 : perfect ? 3 : q ? 2 : 1; const pow = sup ? (q === 2 ? 2.2 : 1.8) : perfect ? 1.25 : (.55 + sc * .5) * (wild ? .6 : 1); if (perfect) this.gain(tm, .07); this.stop = sup ? .2 : perfect ? .085 : q ? .05 : .025; if (sup) this.stats[tm].supers++;
    this.emit(sup ? 'super' : 'spike', { p, q, short: Math.abs(x) < 3.9, two: !!F.two, perfect, v: D / T, x: b.x, y: b.y, z: b.z }); this.plan(sup ? 'super' : 'spike', { by: p, pow: pow + (F.lob && perfect ? .12 : 0), q, wipe: A.z * say / (this.hz - .25), heavy: !!F.lob && perfect, pipe: !!F.back || !!F.two && this.r() > this.twos[tm], pts: sup && q === 2 ? 2 : 1 });
  }
  lift() { let n = this.overNet(), i = 0; const b = this.ball; while (n && n.y < NET + BR + .18 && i++ < 40) { b.vy += .4; const T = this.falls(BR), L = this.at(T); void L; n = this.overNet(); } }
  // Sent over with no attack behind it
  lob(p, q, e) { const s = -this.side(p.team), b = this.ball, A = this.hu(p) ? this.target(p.team, 'spike') : this.gap(p.team, 'spike'); this.note(p); this.mark(p, b.y > 1.7 ? 'set' : 'dig', q, e); const x = A.x + this.gauss() * [1, .5, .2][q], z = clamp(A.z + this.gauss() * .7, -this.hz + .4, this.hz - .4); this.send(x, BR, z, 1.25 + Math.abs(b.x) * .035); this.lift(); b.trail = 0; b.spin = 0; this.emit('lob', { p, q, x: b.x, y: b.y, z: b.z }); this.plan('free', { by: p, pow: .05, q }); void s; }
  dump(p, q, e) { const b = this.ball, A = this.hu(p) ? this.target(p.team, 'tip') : this.gap(p.team, 'tip'); this.note(p); this.mark(p, 'dump', q, e); const o = [1, .5, .1][q]; this.send(A.x + this.gauss() * o, BR, clamp(A.z + this.gauss() * o, -this.hz + .3, this.hz - .3), [.98, .8, .68][q]); this.lift(); b.trail = q === 2 ? 1 : 0; b.spin = 0; this.emit('dump', { p, q, x: b.x, y: b.y, z: b.z }); this.plan('tip', { by: p, pow: .15, q }); }
  jump(p, H, T, state) { p.state = state; p.pg = 2 * H / (T * T); p.hv = p.pg * T; p.h = .001; p.peak = this.t + T; p.top = H; p.T = T * 2; if (state === 'block') { p.press = 0; p.palm = 0; p.held = this.hu(p) ? this.stick(p.team).z : 0; if (!this.hu(p) && this.r() < this.lv[p.team].read * (.35 + .75 * this.lines(1 - p.team))) p.palm = -Math.sign(p.z) * .8; p.vx *= .3; p.vz = this.hu(p) ? clamp(p.vz * .65, -3.2, 3.2) : p.vz * .12; /* a player's run carries on through the air. The computer picks its spot and plants */ const F = this.flight; p.set = !!F && p.early !== undefined && Math.abs(p.early - F.z) < 1.3; } this.emit(state === 'block' ? 'blockjump' : 'jump', { p }); }

  // ---------- one step
  step(dt) {
    if (this.stop > 0) { this.stop -= dt; this.edges(true); return; } // the world holds its breath on a big hit
    const h = dt * this.timeScale; this.dt = dt; this.t += h; this.edges(false); this.timeScale = this.hurry ? 2.6 : 1; if (!this.hurry && !this.practice && !this.over && (this.phase === 'ready' || this.phase === 'point' && this.phaseT < .9)) for (const tm of [0, 1]) if (this.humans[tm] && (this.took(tm, 'pass') | this.took(tm, 'hit') | this.took(tm, 'dive'))) this.hurry = true; // any button gets on with it
    if (this.phase === 'ready') this.ready(h); else if (this.phase === 'serve') this.serveStep(h); else if (this.phase === 'play') this.rally(h); else if (this.phase === 'point') this.after(h); else if (this.phase === 'rest') this.formation(h, null);
    for (const p of this.players) this.body(p, h); this.apart(); this.moveBall(h);
  }
  // Presses are noted the moment they go down, even while time is stopped
  edges() { for (const tm of [0, 1]) { const I = this.input[tm], W = this.was[tm]; this.hits ||= [{}, {}]; for (const k of ['pass', 'hit', 'dive']) { if (I[k] && !W[k]) { this.hits[tm][k] = true; const L = (this.taps ||= [[], []])[tm]; L.push(this.t); if (L.length > 8) L.shift(); } W[k] = I[k]; } } }
  // Nobody needs more than three presses in a second and a half. Past that it's hammering, and the timing gets a lot tighter
  frantic(tm) { const n = this.taps?.[tm].filter(t => t > this.t - 1.45).length || 0; return n > 4 ? .08 : n > 3 ? .5 : 1; }
  took(tm, k) { const v = this.hits?.[tm][k]; if (v) this.hits[tm][k] = false; return !!v; }
  flush() { this.hits = [{}, {}]; }

  ready(h) {
    this.phaseT -= h; const V = this.sv, p = V.p, s = this.side(V.tm), gx = s * (this.hx + 1.7), here = Math.abs(p.x - gx) + Math.abs(p.z - V.z) < .25; if (this.posing) { for (const q of this.players) this.run(q, 0, 0, 1, h); this.hold(p); return; } this.formation(h, p); this.seek(p, gx, V.z, 1.2, h); this.hold(p);
    if (this.phaseT <= 0 && here) { this.phase = 'serve'; V.st = 'hold'; V.t = 0; V.wait = .35 + this.r() * .4; this.flush(); this.hurry = false; this.emit('whistle'); }
  }
  hold(p) { const b = this.ball; b.x = p.x + Math.cos(p.face) * .5; b.z = p.z + Math.sin(p.face) * .5; b.y = 1.0; b.vx = p.vx; b.vz = p.vz; b.vy = 0; }
  // Hold the ball and aim, press once to throw it up, press again as it drops onto your hand
  serveStep(h) {
    const V = this.sv, p = V.p, tm = V.tm, s = this.side(tm), hum = this.hu(p), b = this.ball; V.t += h; this.formation(h, p); p.wantFace = tm ? Math.PI : 0;
    if (V.st === 'hold') {
      p.vx *= .8; p.vz *= .8; this.hold(p); if (hum) this.steer(tm, V, 1.9); const A = hum ? this.target(tm, 'serve') : null; this.aim[tm] = A; const tossed = hum ? this.took(tm, 'hit') || V.t > 7 : V.t > V.wait, soft = hum ? this.took(tm, 'pass') | this.took(tm, 'dive') : false;
      if (soft) { this.launchServe(p, 1, 0, true); return; }
      if (tossed) { V.st = 'toss'; V.t = 0; V.tc = this.t + .86; b.holder = null; b.g = G; const y = REACH + 1.35, T = .86, x = p.x - s * 2.3; // where the run-up will take them, plus an arm's length
        b.vx = (x - b.x) / T; b.vz = (p.z - b.z) / T; b.vy = (y - b.y + .5 * G * T * T) / T; V.press = null; V.err = this.gauss() * this.lv[tm].err * 1.3; V.auto = hum && V.t > 7; this.flush(); p.act = 'toss'; p.actT = 0; this.emit('toss', { p }); }
      return;
    }
    if (hum) { this.steer(tm, V, 1.9); this.aim[tm] = this.target(tm, 'serve'); } const left = V.tc - this.t; if (p.state === 'run') { p.vx = -s * 2.4; p.vz = 0; if (left < .36) this.jump(p, 1.35, .36, 'jump'); } else p.vx = -s * 1.8;
    if (hum && V.press === null && (this.took(tm, 'hit') || this.took(tm, 'pass') || this.took(tm, 'dive'))) this.tap(V, p, left); if (!hum && V.press === null && left <= V.err) V.press = V.err;
    if (left <= 0 && V.press !== null) this.launchServe(p, this.grade(p, V.press, V), V.press, false); else if (left < 0 && left >= -LATE) this.wait(tm); else if (left < -LATE) this.launchServe(p, 0, .2, false);
  }
  launchServe(p, q, e, soft) {
    const tm = p.team, b = this.ball, A = this.hu(p) ? this.target(tm, 'serve') : this.gap(tm, 'serve'); this.touches = 0; this.last = null; this.lastTeam = tm; this.phase = 'play'; this.phaseT = 0; this.aim[tm] = null; const off = soft ? .5 : [1.5, .55, .1][q]; let x = A.x + this.gauss() * off, z = A.z + this.gauss() * off;
    if (soft) { b.y = 1.3; this.mark(p, 'dig', 0); this.send(x, BR, z, 1.45); this.lift(); b.trail = 0; this.emit('serve', { p, q: 0, soft: true, x: b.x, y: b.y, z: b.z }); this.plan('free', { by: p, pow: .15, serve: true }); }
    else { this.mark(p, 'spike', q, e); const miss = this.r() < [.3, .03, 0][q] * (this.practice ? 0 : 1), s = this.side(tm), low = miss && this.r() < .5; if (miss) { x = -s * (low ? 2.6 : this.hx + .9 + this.r()); } const sg = (q === 2 ? 25 : 18) * SERVE ** 2, w = p.st.touch * this.wide, near = 1 - clamp(Math.abs(e) / (BEAT.good * w), 0, 1), v = (q === 2 ? (21 + 4 * near) * (SIZES[this.sizes[1 - p.team]].serve || 1) : q ? 14 + 5.5 * near : 12) * (.85 + .15 * p.st.power) * SERVE, D = hyp(x - b.x, z - b.z); let T = D / v, i = 0; this.send(x, BR, z, T, sg); let n = this.overNet(); while (!low && n && n.y < NET + BR + .12 && i++ < 40) { T *= 1.03; this.send(x, BR, z, T, sg); n = this.overNet(); } b.trail = q === 2 ? 3 : q ? 2 : 1; b.spin = 1; if (q === 2) { this.stop = .06; this.gain(tm, .06); } this.emit('serve', { p, q, v: D / T, x: b.x, y: b.y, z: b.z }); this.plan('serve', { by: p, pow: q === 2 ? 1.05 + .2 * near : [.35, .65][q], q, serve: true }); }
  }

  rally(h) {
    const F = this.flight, b = this.ball; if (!F) return; const tm = F.team, hum = this.hot(F), left = F.tc - this.t, p = F.who;
    // off the tape, or into the net
    if (F.net && this.t >= F.net) { this.netHit(); return; }
    const X = this.missed; if (X) { if (this.t - X.t > .22) this.missed = null; else if (this.took(X.tm, 'pass') | this.took(X.tm, 'hit') | this.took(X.tm, 'dive')) { this.missed = null; this.emit('grade', { p: X.p, q: 0, e: .2 }); } }
    if (F.hitter && F.touch === 3 && b.x * this.side(tm) < -BR && !['spike', 'tip', 'super'].includes(F.kind)) { this.plan('free', { pow: .15, by: this.last, q: 0 }); return; } // nobody hit it and it carried over
    const o = 1 - tm; if (this.humans[o]) { const q = this.players[this.active[o]]; if (q.state !== 'run') { this.took(o, 'pass'); this.took(o, 'dive'); if (this.took(o, 'hit') && (q.h <= 0 || q.hv < 0 && this.air(q) < .16)) this.again[o] = this.t + .6; } } // pressed while they're still landing or getting up: they go as soon as they can. A second tap at the top of a jump isn't meant for what comes next
    if (hum && F.touch === 1 && !F.serve && !F.passed && F.press === null && b.x * this.side(tm) < 0 && this.hits?.[tm].hit) { const q = this.one < 0 ? this.mates(tm).find(q => q.role === 'net') : p; if (q.state === 'run' && (this.one < 0 || Math.abs(q.x) < 3)) { this.took(tm, 'hit'); this.goUp(q); } } // the ball's been hit but it's still on their side: that's a late block, not a pass
    this.think(F, h); this.blockers(h);
    if (F.who) { if (F.touch === 3 && F.hitter) this.attackStep(F, p, left, hum, h); else this.touchStep(F, p, left, hum, h); }
    if (this.flight === F && b.y <= BR + .02 && b.vy < 0) { if (hum && !this.autopass && F.touch < 3 && (F.got || F.drop) && F.press === null && this.t - (F.sand ??= this.t) < .08) { b.y = BR + .03; b.vx = b.vy = b.vz = 0; return; } /* right at their hands: one last blink to scoop it */ if (F.got) this.emit('drop', { p: F.got }); this.landed(F); }
  }
  // first and second touches
  touchStep(F, p, left, hum, h) {
    if (this.passive === F.team) return; if (F.drop && !this.scrape(F)) { if (F.hung < HANG * this.slack) this.hang(F); return; }
    if (F.hung && F.press === null) left = -F.hung * LAG; // while it hangs, late is counted in real time, the same as with auto pass on
    const tm = F.team, b = this.ball; if (F.touch > 3) return;
    if (hum && F.touch === 2) { const L = this.hitters(tm, p), o = left < .9 && L.length && this.choose(tm, L); this.aim[tm] = o ? { x: o.p.x, z: o.p.z, p: o.p } : null; }
    if (hum && F.touch === 2 && F.press === null && !F.hung) { if (!F.two && left > EARLY && this.took(tm, 'hit')) F.two = true; if (F.two) { const r = this.swing(F, p); if (r === 'up') return; if (r === 'no') { F.two = false; this.hits[tm].hit = left <= EARLY; } } }
    if (hum) { if (F.press === null) { const a = this.took(tm, 'pass'), c = this.took(tm, 'hit'), d = this.took(tm, 'dive'); if (F.touch !== 2 && (a || c || d) && left > EARLY && left < .8 && dist(p, F) > this.arms(F, true) + .3 + this.legs(p, F, left) * .75) F.want = true; else if (F.touch !== 2 && (a || c || d) && left > EARLY) F.hope = true; /* still running at it: go the moment it's clear the legs won't make it */ if ((F.want || F.hope) && this.reach(F, left)) F.btn = 'pass'; else if (F.want && left <= EARLY) { this.tap(F, p, left); F.btn = 'pass'; } else if (F.hope && left <= EARLY && !a && !c && !d) { F.hope = false; this.tap(F, p, EARLY + .001); } /* the legs made it: the press still counts */ else if ((a || c || d) && !(F.want && left > EARLY) && (F.touch !== 2 && this.reach(F, left) || this.tap(Object.assign(F, { btn: F.touch !== 2 || a ? 'pass' : d ? 'lob' : 'hit' }), p, left))) F.btn = F.touch !== 2 || a ? 'pass' : d ? 'lob' : 'hit'; /* the button is known before it's graded, so what they're shown is what they get */ if (F.press === null && !F.want && !F.hope) F.btn = undefined; }
      else if (F.touch !== 2 && !F.dove && !F.got) this.reach(F, left); /* pressed on the run, and the legs aren't going to make it after all */ p = F.who; }
    else if (F.ai && F.press === null && !F.ai.miss && left <= F.ai.err) { F.press = F.ai.err; F.btn = F.ai.dump && Math.abs(p.x) < 3 ? 'hit' : F.ai.lob ? 'lob' : 'pass'; }
    if ((F.touch === 2 || !hum && F.ai.dive) && p.state === 'run' && left < .3 && left > 0 && dist(p, F) > 1.25 + left * p.st.speed * .9 && dist(p, F) < 4) this.lunge(p, F);
    if (this.t < F.tc) return; if (F.touch === 1 && F.out && (hum ? F.press === null : F.ai.leave)) return; let who = F.got || null; if (!who) for (const q of this.mates(tm)) if (q !== this.last || F.fresh) { if (q.state === 'down' || q.state === 'blown' || q.h > .3) continue; const r = q.state === 'dive' || q.state === 'recover' && q.T > .25 ? this.flung(F, hum) + (hum && F.press !== null && !F.far && this.grade(q, F.press, F) ? this.duel ? .15 : this.sizes[tm] === 6 ? .3 : .6 : 0) : F.touch === 1 ? this.arms(F, hum) + (hum && F.press !== null && !F.far && this.grade(q, F.press, F) ? this.duel ? .2 : .45 : 0) : 1.5; /* if they were told it was good, it's good */ if (hyp(q.x - b.x, q.z - b.z) < r && b.y < (F.touch === 2 ? 2.75 : 1.5)) { who = q; if (q === p) break; } }
    if (!who) { if (hum && F.touch === 1 && !F.told && this.t > F.tc + .03) { F.told = true; this.emit('far', { p }); } return; } if (hum && !this.autopass && F.press === null) { F.got = who; this.hang(F); if (F.hung >= SAVE * this.slack) { F.drop = who; F.got = null; this.emit('drop', { p: who }); } return; } if (F.press === null && this.t < F.tc + LATE && b.y > BR + .12) { F.got = who; return; } if (hum && F.press === null) this.missed = { tm, t: this.t, p: who };
    if (F.dove && this.t < F.flung + .11 && b.y > BR + .1 && b.vy < 0) { F.got = who; return; } // a late dive: the ball drops the last bit onto the hands
    const q = F.press === null || F.scraped || F.sand ? 0 : this.grade(who, F.press, F), e = F.press === null ? .3 : F.press, low = who.state === 'dive' || who.state === 'recover' || b.y < 1.2;
    if (F.touch === 1) this.dig(who, q, F.press === null ? undefined : e); else if (F.touch === 2) { if (F.btn === 'hit' && Math.abs(who.x) < 4.5 && !low) this.dump(who, q, e); else if (low && F.touch === 2) this.save(who, q); else this.set(who, q, F.press === null ? undefined : e, F.btn !== 'pass'); } else this.lob(who, q);
  }
  // With auto pass off nobody plays a ball for you. It hangs for a moment, so a late press is still a late press: a good touch, then a bad one, then nothing.
  // How much longer than usual it hangs for a learner
  get slack() { return this.wide > 1.25 ? 1.6 : 1; }
  hang(F) { F.hung = (F.hung || 0) + this.dt; F.slow ??= clamp(Math.max(0, this.falls(BR + .04)) / (HANG * this.slack + .03), .1, .6); if (F.touch === 3) this.timeScale = Math.min(this.timeScale, F.slow); } // a pass runs at full speed, so there it has until the ball lands
  scrape(F) { const tm = F.team, b = this.ball, k = this.took(tm, 'pass') ? 'pass' : this.took(tm, 'dive') ? 'lob' : this.took(tm, 'hit') ? 'hit' : ''; if (!k || b.y < BR + .02 || F.drop.state === 'blown' || hyp(F.drop.x - b.x, F.drop.z - b.z) > 1.9) return false; F.press = Math.max(.14, this.t - F.tc); F.btn = F.touch === 2 ? k : 'pass'; F.got = F.drop; F.drop = null; F.scraped = true; this.emit('grade', { p: F.got, q: 0, e: F.press }); return true; }
  // second touch off the floor: up and playable, but no quick attack
  save(p, q) { const s = this.side(p.team), L = this.hitters(p.team, p).filter(o => o.lane || o.p.role === 'net').sort((a, b) => dist(a.p, p) - dist(b.p, p)), h = L[0]?.p; if (!h) return this.lob(p, 0); this.note(p); this.mark(p, 'pancake', q); const b = this.ball, x = s * (2.2 + this.r() * 1.4), z = clamp(h.z, -3, 3); this.send(x, REACH + JUMP_H * h.st.jump * .9, z, 1.4); b.trail = 0; this.emit('dig', { off: this.mates(p.team).some(o => o.off), p, q, hard: false, dove: true, x: b.x, y: b.y, z: b.z }); this.plan('set', { q: 0, hitter: h, lane: Math.sign(z), lob: true, set: 0 }); }
  // Hit pressed early on the second touch: go up and take a swing at the pass instead of setting it. It waits for the ball to come down to where a hand can get on top of it.
  swing(F, p) {
    const tm = F.team, s = this.side(tm), b = this.ball, top = REACH + JUMP_H * p.st.jump; if (p.state !== 'run') return 'no';
    for (let T = JUMP_T; T > .2; T -= .04) {
      const B = this.at(T), up = b.vy - b.g * T; if (up > 1.5 || B.y > top) return T === JUMP_T ? 'wait' : 'no'; if (B.y < NET + .3) continue; if (Math.abs(B.x) > 5 || B.x * s < .35) return 'no';
      const dx = B.x + s * .55 - p.x, dz = B.z - p.z; if (hyp(dx, dz) > 9.5 * T + .5) return F.tc - this.t > .3 ? 'wait' : 'no';
      this.jump(p, Math.max(.35, B.y - REACH), T, 'jump'); const k = Math.min(1, 9.5 / (hyp(dx, dz) / T || 1)); p.vx = dx / T * k; p.vz = dz / T * k; F.touch = 3; F.hitter = p; F.lob = F.high = false; F.lane = 0; F.jumpAt = F.jumped = this.t; F.je = 0; F.t0 = this.t; F.tc = this.t + T; F.x = B.x; F.z = B.z; this.meet(F, p); this.aim[tm] = null; F.hand = { x: 0, z: 0, t: 0, was: null }; /* whatever they're holding now is where they want to hit it */
      // It's early, so the block is only there if they saw it coming. Do it a lot and they will.
      const o = 1 - tm, n = this.mates(o).find(q => q.role === 'net'), l = this.lv[o]; n.plan = { go: this.r() < Math.min(.9, l.read * (.1 + .85 * this.twos[tm])), at: F.tc - BLOCK_T + .06 + this.gauss() * l.err * .9, z: F.z, wait: this.t }; this.twos[tm] = Math.min(1, this.twos[tm] + .28); return 'up';
    }
    return 'no';
  }
  // third touch: run up, jump, swing
  attackStep(F, p, left, hum, h) {
    const tm = F.team, s = this.side(tm), b = this.ball; if (hum && F.press === null && (this.one < 0 || p.state !== 'run')) this.steer(tm, F, this.bounce ? this.one < 0 ? 2.6 : 6 : 3.4); F.jumpAt = F.jumpAt ?? F.tc - JUMP_T;
    if (p.state === 'run') {
      const until = F.jumpAt - this.t; let go = false; if (hum) { this.aim[tm] = this.target(tm, 'spike'); if (this.t - F.t0 < .18) this.took(tm, 'dive'); if (this.meter[tm] >= 1 && until > -.1 && this.took(tm, 'dive')) return this.leap(F, p); if (until < .42) { if (this.took(tm, 'hit')) go = F.tried = true; } else if (this.took(tm, 'hit')) F.tried = true; /* far too soon to jump, but it's still a press */ if (this.took(tm, 'pass') | this.took(tm, 'dive')) F.soft = true; }
      else { if (this.meter[tm] >= 1 && F.ai.sup && until < .25) return this.leap(F, p); go = until <= F.ai.jump; }
      if (go && left > .1) { const T = Math.max(.12, Math.min(left, JUMP_T)); this.jump(p, JUMP_H * (F.high ? HIGH : 1) * p.st.jump, JUMP_T, 'jump'); const dx = F.x + s * .6 - p.x, dz = F.z - p.z, k = Math.min(1, 9.5 / (hyp(dx, dz) / T || 1)); p.vx = dx / T * k; p.vz = dz / T * k; F.jumped = this.t; F.je = this.t - F.jumpAt; this.meet(F, p); F.press = null; }
      else if (b.y < 2.4 && b.vy < 0 && hyp(p.x - b.x, p.z - b.z) < 1.9) { if (hum && !this.autopass && !F.soft && !F.tried) { if (!F.told && b.y < 2) { F.told = true; this.emit('drop', { p }); } return; } this.lob(p, F.soft ? 1 : 0); } // never left the floor, so it just goes over
      return;
    }
    if (p.state !== 'jump' && p.state !== 'leap') { if (b.y < 2.3 && b.vy < 0) { if (hum && !this.autopass && !(F.soft ||= this.took(tm, 'pass') | this.took(tm, 'dive') | this.took(tm, 'hit'))) return; const o = this.mates(tm).find(q => q !== this.last && q.state === 'run' && hyp(q.x - b.x, q.z - b.z) < 1.3); if (o) this.lob(o, 0); } return; }
    const own = hum && !this.autopass && p.state === 'jump'; if (own && F.told) return; if (own && F.hung && F.press === null) left = -F.hung * LAG;
    if (hum) { this.aim[tm] = this.target(tm, 'spike'); if (F.press === null) { const hit = this.took(tm, 'hit'), tip = this.took(tm, 'pass') | this.took(tm, 'dive'); if ((hit || tip) && this.tap(F, p, left)) F.tip = !!tip && !hit; } } else if (F.press === null && left <= F.ai.err) { F.press = F.ai.err; F.tip = F.ai.tip && p.state === 'jump'; }
    if (p.state === 'leap') this.timeScale = this.t < F.tc ? .5 : 1;
    if (F.miss) { if (p.h <= 0) p.state = 'run'; return; } if (this.t < F.tc) return; const near = hyp(p.x - b.x, p.z - b.z) < 1.5; if (!near) return;
    if (F.press !== null) this.attack(p, F.hung > SAVE * this.slack ? 0 : this.grade(p, F.press, F), F.press, F.tip); else if (own) { F.slow = .3; this.hang(F); if (F.hung >= HANG * this.slack) { F.told = true; this.emit('drop', { p }); } } else if (this.t <= F.tc + LATE) this.wait(tm); else { if (hum) this.missed = { tm, t: this.t, p }; if (p.state === 'leap') this.attack(p, 1, .1, false); else this.roll(p); }
  }
  // Up there with no swing: it's patted over
  roll(p) { const b = this.ball, A = this.hu(p) ? this.target(p.team, 'spike') : this.gap(p.team, 'spike'); this.note(p); this.mark(p, 'tip', 0, .2); this.send(A.x * .85, BR, A.z * .8, 1.05); this.lift(); b.trail = 0; b.spin = 0; this.emit('lob', { p, q: 0, x: b.x, y: b.y, z: b.z }); this.plan('free', { by: p, pow: .15, q: 0 }); }
  // When the falling ball and the rising hand will be at the same height
  meet(F, p) { let t = 0, h = p.h, v = p.hv; const d = 1 / 240; while (t < 1.2) { t += d; h += v * d - .5 * p.pg * d * d; v -= p.pg * d; const b = this.at(t); if (h <= 0) { F.miss = false; F.tc = this.t + t; return; } if (b.y <= REACH + h && this.ball.vy - this.ball.g * t < 2.5) { F.tc = this.t + t; const c = b; F.x = c.x; F.z = c.z; return; } } }
  // Skyline Spike: the meter's worth
  leap(F, p) {
    const tm = p.team, s = this.side(tm), b = this.ball, T = .66, H = 2.8; this.meter[tm] = 0; this.jump(p, H, T, 'leap'); p.lt = 0; const x = s * 1.5, z = clamp(F.z, -3, 3); p.vx = (x + s * .62 - p.x) / T; p.vz = (z - p.z) / T; this.send(x, REACH + H, z, T); F.tc = this.t + T; F.x = x; F.z = z; F.press = null; F.net = 0; F.ai && (F.ai.err *= .6); F.jumped = this.t; b.trail = 1; this.emit('leap', { p }); for (const q of this.mates(tm)) { const d = dist(p, q); if (q !== p && d < 2.2 && q.h <= 0) { q.vx += (q.x - p.x) / (d || 1) * 7 + s * 2; q.vz += (q.z - p.z) / (d || 1) * 7; } }
  }
  // Pass with nobody close enough to get their arms to it, and whoever's nearest throws themselves at it, the way a slide tackle finds the ball
  flung(F, hum) { return (hum ? .25 : 0) + (F.pow < .5 ? 1.95 : this.duel ? 1.45 - .4 * this.tired(F.team) : hum && this.sizes[F.team] === 6 ? 1.3 : 1.65); } // how far a dive's hands stretch. With six there's always someone near, so nobody has to cover as much
  legs(p, F, left) { const I = this.input[p.team], dx = F.x - p.x, dz = F.z - p.z; return Math.max(0, I.x * dx + I.z * dz) / (hyp(dx, dz) || 1) * Math.max(0, left) * p.st.speed * (this.duel ? .8 : .9); } // how much ground they'll cover in time
  reach(F, left) {
    if (left > LUNGE || left < -LATE || F.tc > 1e8 || F.out && F.press === null && left > EARLY || F.who.state !== 'run' || dist(F.who, F) < this.arms(F, true) + .1 + this.legs(F.who, F, left)) return false; const tm = F.team, R = this.flung(F, true) + Math.max(0, left) * 14; let who = null, best = 1e9;
    for (const q of this.mates(tm)) { if (q === this.last && !F.fresh || q.state !== 'run' || q.h > 0 || this.one >= 0 && q.id !== this.one) continue; const d = dist(q, F) - (q === F.who ? .5 : 0); if (d < best) { best = d; who = q; } }
    if (!who || dist(who, F) > Math.min(this.sizes[tm] === 6 ? 3.5 : FULL, R + 1)) return false; const first = F.press === null; F.who = who; this.active[tm] = who.id; F.dove = true; F.far = dist(who, F) > R; F.flung = this.t; if (first) { F.press = -left; if (!F.far) this.emit('grade', { p: who, q: this.grade(who, F.press, F), e: F.press, dive: true }); } this.lunge(who, F); return true;
  }
  lunge(p, F) { const dx = F.x - p.x, dz = F.z - p.z, d = hyp(dx, dz) || 1, v = clamp((d - (this.duel ? 1.3 : 1.42)) / Math.max(.14, F.tc - this.t) * 1.15, .8, this.hu(p) ? 15.5 : 12.5); // a player has to get there on their own legs, so their dive goes further. just far enough that the hands get under it
    p.state = 'dive'; p.T = clamp(F.tc - this.t + .05, .34, .5); p.vx = dx / d * v; p.vz = dz / d * v; p.turn = Math.atan2(dz, dx); this.emit('dive', { p }); }

  // ---------- the net
  blockers(h) {
    const F = this.flight; if (!F || !F.team && F.team !== 0) return; const b = this.ball;
    // In the air, a held direction turns the hands. Still holding the way they ran along the net doesn't count.
    for (const p of this.players) if (p.state === 'block' && this.hu(p)) { const S = this.stick(p.team); if (p.held && S.z * p.held <= 0) p.held = 0; p.palm = p.held ? 0 : S.z; p.press = Math.max(0, S.x); }
    if (['spike', 'tip', 'super'].includes(F.kind) && !F.passed) { const nx = b.x + b.vx * h; if (b.x * nx <= 0) { F.passed = true; const y = b.y, z = b.z; for (const p of this.mates(F.team)) { if (p.state !== 'block' || p.h <= .15) continue; const dz = Math.abs(p.z - z), w = (p.set ? 1.12 : .92) * p.st.block, hands = BLOCK_REACH + p.h; if (dz > w || y > hands + .22) continue; if (F.kind === 'super') { p.state = 'blown'; p.T = 1.2; p.vx = -this.side(1 - p.team) * 7; p.vz = (p.z - z) * 3; this.emit('blown', { p }); continue; } this.blocked(p, dz / w, F); return; } } }
  }
  // How often a side has been swinging for the line lately. Blockers start turning their hands in.
  lines(tm) { const L = this.mem[tm].filter(o => !o.soft); return L.length < 2 ? .3 : L.filter(o => Math.abs(o.z) > this.hz * .72).length / L.length; }
  // The ball meets the hands. Off the outside hand with a swing at the line it flies out and the hitter gets the point. Lined up, or with the hands turned in, the block wins.
  blocked(p, u, F) {
    if (this.taps) { const L = this.taps[1 - p.team], i = L.findIndex(t => t > this.t - 1.45); if (i >= 0) L.splice(i, 1); } // covering your own blocked ball is one more press than usual, and no hammering
    const b = this.ball, tm = p.team, s = this.side(tm), e = this.t - p.peak, a = Math.abs(e), sg = Math.abs(b.z) > 1.4 ? Math.sign(b.z) : 0, turn = clamp(-p.palm * sg + p.press * .6, -1, 1), wide = clamp((F.wipe || 0) * sg, 0, 1), off = (b.z - p.z) * sg / (p.st.block * (p.set ? 1.12 : .92));
    const tool = sg && F.kind === 'spike' && F.q > 0 && wide > .55 && off * .8 + wide * .45 - turn * .4 + (F.q === 2 ? .06 : 0) > .78;
    const clean = !tool && a < ((p.set ? .125 : .1) * (this.hu(p) ? 1.18 : 1) * p.st.touch * this.wide + .015) * (wide > .55 ? 1.6 : 1) && u < .72 && F.kind !== 'tip' && !F.heavy; /* a perfect hit off a lob goes through the hands. Swinging at the line into a block that's there is asking for it */ this.lastTeam = tm; this.last = null; this.touches = 0; p.act = 'stuff'; p.actT = 0; this.emit('grade', { p, q: clean ? 2 : 1, e });
    if (tool) { this.stop = .05; b.x = s * .15; this.send(s * (.6 + this.r() * 3), BR, sg * (this.hz + 2 + this.r() * 1.4), .5); b.trail = 2; b.spin = 1; this.emit('touch', { p, tool: true, x: b.x, y: b.y, z: b.z }); this.plan('touch', { by: p, pow: .6, fresh: true, tool: true }); }
    else if (clean) { this.stop = .1; b.x = s * .12; const x = -s * (1.8 + this.r() * 2.6 * (1 - .5 * p.press)), z = clamp(b.z + p.palm * 3.4 + this.gauss() * (p.palm ? .8 : 2.2), -this.hz - .7, this.hz + .7), lim = p.palm * sg > .3 ? 9 : this.hz - .5; /* hands turned out can send it out */ const T = .34 + Math.abs(x) * .035; this.send(x, BR, clamp(z, -lim, lim), T, 16); b.trail = 3; b.spin = 1; this.gain(tm, .2); this.emit('stuff', { p, x: b.x, y: b.y, z: b.z }); this.plan('stuff', { by: p, pow: .9, fresh: true, stuffed: true }); }
    else { this.stop = .035; const x = s * (3.4 + this.r() * 3.2), z = clamp(b.z * .8 + this.gauss() * 1.5, -5, 5); b.x = s * .15; this.send(x, BR, z, 1.45); /* a piece of it is worth having: it goes up slow, on your own side */ b.trail = 0; b.spin = 0; this.gain(tm, .05); this.emit('touch', { p, x: b.x, y: b.y, z: b.z }); this.plan('touch', { by: p, pow: .1, fresh: true }); }
  }
  netHit() {
    const b = this.ball, F = this.flight, s = this.side(F.team), clip = b.y > NET - BR * .7; // the side it was struck from: by now the ball may already be a hair past the net
    this.emit(clip ? 'tape' : 'net', { x: 0, y: b.y, z: b.z, v: hyp(b.vx, b.vy) });
    if (clip) { b.vx = -s * 2.1; b.vy = 3.3; b.vz *= .35; b.g = G; b.y = Math.max(b.y, NET + .06); b.trail = 0; this.lastTeam = s < 0 ? 0 : 1; this.plan('tip', { by: F.by || this.last, pow: .1, q: 1 }); this.flight.passed = true; return; }
    b.x = s * (BR + .08); b.vx = s * Math.min(2.2, Math.abs(b.vx) * .12); b.vz *= .3; b.vy = Math.min(b.vy * .3, 1.5); b.g = G; b.trail = 0; const tm = s < 0 ? 0 : 1; this.lastTeam = tm; if (this.touches >= 3) { this.flight = { ...F, kind: 'dead', team: tm, who: null, net: 0, tc: 1e9, land: { x: b.x, z: b.z, t: this.t + .5 }, touch: 4, fault: true }; return; } this.plan('net', { pow: .4 });
  }
  // ---------- the point
  landed(F) {
    const b = this.ball, inside = Math.abs(b.x) <= this.hx + BR * .5 && Math.abs(b.z) <= this.hz + BR * .5, half = b.x < 0 ? 0 : 1; let win; if (F.fault) win = 1 - F.team; else win = inside ? 1 - half : 1 - this.lastTeam;
    const A = this.lastHit, sky = A && A.pts === 2 && A.by.team === win && A.cross === this.crossings, shank = sky || A && A.by && A.by.team === win && this.lastTeam !== win && this.touches <= 1 && !F.fault, by = F.by && F.by.team === win && inside ? F.by : shank ? A.by : null, pts = by && (F.kind === 'super' ? F : shank ? A : {}).pts || 1; let how = 'error'; if (F.stuffed && by) { how = 'block'; this.stats[win].blocks++; } else if ((F.serve || shank && A.serve) && by) { how = 'ace'; this.stats[win].aces++; this.gain(win, .12); } else if (by) { how = 'kill'; this.stats[win].kills++; } if (!inside && !by) how = 'out';
    this.score[win] += pts; this.longest = Math.max(this.longest, this.crossings); this.streak[win]++; this.streak[1 - win] = 0; this.gain(1 - win, .06); this.wonBy = win; this.hero = by || (how === 'error' || how === 'out' ? null : this.mates(win)[0]); this.how = how; if (this.serving !== win) { this.serving = win; this.server[win]++; }
    // how hard it was hit into the sand: 3 for a Skyline Spike, 2 for a perfect hit, 1 for the rest
    const slam = F.kind === 'super' ? 3 : F.kind === 'spike' ? (F.pow >= 1.2 ? 2 : F.pow > .6 ? 1 : 0) : F.kind === 'stuff' || F.kind === 'serve' && F.pow >= .8 ? 1 : 0; this.emit('floor', { x: b.x, z: b.z, v: -b.vy, dx: b.vx, dz: b.vz, inside, slam }); if (slam) { this.stop = [0, .035, .075, .13][slam]; if (slam > 1) for (const q of this.players) { const d = dist(q, b); if (d < 2.6 && q.state === 'run') { const k = (slam > 2 ? 6 : 4) * (1 - d / 3); q.vx += (q.x - b.x) / (d || 1) * k; q.vz += (q.z - b.z) / (d || 1) * k; q.act = 'flinch'; q.actT = 0; q.actQ = slam; } } } b.dead = true; b.trail = 0; this.flight = null; this.aim = [null, null]; const [a, c] = this.score, top = Math.max(a, c), lead = Math.abs(a - c), end = !this.practice && (top >= this.points && lead >= 2 || top >= this.points + 6 && lead >= 1);
    this.emit('point', { team: win, pts, how, by, inside, rally: this.crossings, end, fault: !!F.fault, net: F.kind === 'net' || !!F.fault }); this.phase = 'point'; this.phaseT = end ? 2.2 : how === 'kill' || how === 'block' || how === 'ace' ? 1.6 : .9; this.nextZ = (this.r() - .5) * 3; this.over = end; if (pts === 2) this.phaseT += .7; else if (slam > 1) this.phaseT += .2; this.flush();
    if (!end) { const need = Math.max(this.points, Math.min(a, c) + 2); this.matchPoint = [0, 1].findIndex(i => this.score[i] >= need - 1 && this.score[i] > this.score[1 - i]); }
  }
  after(h) { this.phaseT -= h; if (this.over) { const cx = this.side(this.wonBy) * 4.4; for (const q of this.mates(this.wonBy)) if (q.state === 'run') this.seek(q, cx + (q.idx - (this.sizes[this.wonBy] - 1) / 2) * (this.sizes[this.wonBy] > 4 ? 1.25 : 1.6), q.idx % 3 ? 1.4 : .4, .75, h); } if (this.phaseT < .95 && !this.over && !this.practice) { const q = this.mates(this.serving)[this.server[this.serving] % this.sizes[this.serving]]; if (q.state === 'run' && (q !== this.hero || this.phaseT < .5)) this.seek(q, this.side(this.serving) * (this.hx + 1.7), this.nextZ, 1.15, h); this.formation(h, this.phaseT > .5 ? this.hero : q, .8); } if (this.phaseT > 0) return; if (this.practice) { this.phase = 'rest'; return; } if (this.over) { this.phase = 'end'; this.emit('end', { team: this.wonBy }); } else this.setServe(); }

  // ---------- running
  think(F, h) {
    const tm = F.team, s = this.side(tm), p = F.who, now = this.t; if (F.who && F.touch === 3 && F.hitter) { // the run-up: wait back, then arrive as it's time to leave the ground
      if (p.id === this.one) { if (p.state === 'run') this.run(p, this.input[tm].x, this.input[tm].z, 1.15, h); }
      else if (p.state === 'run') { const until = (F.jumpAt ?? F.tc - JUMP_T) - now, back = Math.min(clamp(until * 5.2, 0, 3.4), Math.max(.8, F.wide ?? 9)); const [ox, oz] = this.stray(p, until, 4.4); this.seek(p, Math.max(.7, s * (F.x + ox) + (until < -.08 ? .5 : 1.3 + back)) * s, F.z + oz, ox || oz ? 1.25 : 1.12, h, true); }
    } else if (p && p.state === 'run') {
      const hum = this.isHuman(p), I = this.input[tm], push = hyp(I.x, I.z), auto = F.touch === 2 && this.one < 0 || !hum; if (auto) { const [ox, oz] = this.stray(p, F.tc - now - .25, 4.4); if (ox || oz || now - F.t0 >= F.auto) this.seek(p, F.sx + ox, F.sz + oz, F.touch === 2 ? ox || oz ? 1.25 : 1.12 : hum ? 1 : this.lv[tm].speed, h, true); else this.seek(p, p.x, p.z, 1, h); }
      else { // the player does the running, all the way: nothing stops them but their own press. Under the ball the stick aims the pass as well
        const d = hyp(F.sx - p.x, F.sz - p.z), left = F.tc - now; if (d < UNDER) F.set = (F.set || 0) + h;
        F.aim = F.touch === 1 && push > .3 && d < UNDER ? { x: s * clamp(1.7 + I.x * s * 1.1, 1.3, 2.8), z: clamp(I.z * 2.7, -2.7, 2.7) } : F.aim; if (left < .5 && F.aim) this.aim[tm] = F.aim;
        if (F.press !== null && d < UNDER) this.run(p, 0, 0, 1, h); else this.run(p, I.x, I.z, d < UNDER ? .8 : 1.15, h);
      }
    }
    for (const q of this.players) { if (q === p || q.state !== 'run') continue; if (this.bounce) this.bounce.stand(q, h); else if (q.id === this.one) this.free(q, F, h); else if (q.team === tm) this.support(q, F, h); else this.defend(q, F, h); }
  }
  // Setters and hitters find the ball by themselves, since the stick is busy aiming. They still go where it's pushed, as far as leaves time to get back
  stray(p, left, k) { const I = this.input[p.team], r = this.isHuman(p) && this.one < 0 ? clamp(left * k, 0, this.bounce ? 1 : 2.6) : 0; return [I.x * r, I.z * r]; }
  // The only one a person plays, while it's someone else's ball: they go where the stick says. Hit is a block, and pass calls for the set.
  free(q, F, h) {
    const tm = q.team, I = this.input[tm], s = this.side(tm), pass = this.took(tm, 'pass') | this.took(tm, 'dive'), up = this.took(tm, 'hit'); if (F.team === tm) { if (pass && F.touch < 3) { if (!this.call) this.emit('call', { p: q }); this.call = true; } } else this.call = false;
    if (F.team !== tm) { q.off = Math.abs(q.x) > 1.8; q.early = F.touch !== 3 ? q.z : q.off ? 99 : q.early; if (up || this.t < this.again[tm]) return this.goUp(q); } void s; this.run(q, I.x, I.z, 1.1, h);
  }
  // Team mates of whoever has the ball
  support(q, F, h) {
    const s = this.side(q.team); let x, z; const fk = F.fakes?.find(f => f.p === q); if (F.touch === 1) { [x, z] = q.role === 'net' || this.sizes[q.team] === 2 ? [s * 2.2, F.z * .3] : q.front ? [s * 3.7, q.lane * 3.6 * this.w] : q.lane ? [s * (q.deep ? 6.6 : 4.9) * this.k, q.lane * (q.deep ? 2.6 : 3.2) * this.w] : [s * 7.2 * this.k, F.z * -.2]; }
    else if (F.touch === 2) { const L = this.hitters(q.team, F.who).filter(o => o.p === q), o = L.find(o => o.lane) || L[0]; if (!o) return this.run(q, 0, 0, 1, h); const two = this.sizes[q.team] === 2; x = s * ((two ? 2.9 : o.lane && !o.deep ? 2.45 : BACK_X + 1.3) + clamp((F.tc - this.t + .34) * 5.2, 0, 3.4)); z = two ? q.z * .6 : o.lane * (o.deep ? 2.5 : WING + .15) * this.w; this.seek(q, x, z, 1.05, h); return; } // all three run in before the set goes up, so nobody can tell who it's for
    else if (fk && !fk.done) { const until = fk.at - this.t; if (until <= 0) { fk.done = true; if (Math.abs(q.x - fk.x) < 2.2) { this.jump(q, .85 * q.st.jump, .3, 'jump'); q.vx *= .45; q.vz *= .3; } return; } this.seek(q, fk.x + s * (1.3 + clamp(until * 5.2, 0, 3.4)), fk.z, 1.12, h, true); return; } // the ones who didn't get it go up anyway, as if it were quick
    else if (!F.who) { x = s * (q.deep || !q.lane ? 6.5 : 4.5); z = q.lane * 2.8; }
    else { if (q === this.last && q.x * s < 3) { x = s * 1.7; z = Math.abs(F.z) < 1.4 ? (q.z < 0 ? -1 : 1) * 2 : F.z - Math.sign(F.z) * 2.4; this.seek(q, x, z, .6, h); return; } // whoever set it stays by the net, out of the hitters' way
      const L = this.mates(q.team).filter(e => e !== F.who).sort((a, b) => dist(a, F) - dist(b, F)), i = L.indexOf(q), sg = Math.sign(F.z) || 1; x = s * [3.3, 5, 7, 4, 6.6][i]; z = clamp([F.z - sg * 2.2, F.z + (Math.abs(F.z) > 2 ? -sg * .4 : sg * 2.6), -F.z * .4, -sg * 1.6, F.z + sg * .8][i], -4, 4); } // covering a blocked ball
    this.seek(q, x, z, .85, h);
  }
  // A player's block. From off the net they jump in toward it, as far as a step and a jump would take them
  goUp(q) { const tm = q.team, s = this.side(tm), need = (s * .7 - q.x) / BLOCK_T; this.again[tm] = 0; q.off = false; q.back = 0; this.jump(q, BLOCK_H * (.5 + .5 * q.st.jump), BLOCK_T, 'block'); if (Math.abs(q.x) > 1) q.vx = clamp(need, -6.5, 6.5); }
  // The side waiting for the attack
  defend(q, F, h) {
    const s = this.side(q.team), tm = q.team, I = this.input[tm]; let hum = this.isHuman(q); const push = hyp(I.x, I.z), lv = this.humans[tm] && this.one < 0 ? LEVELS.normal : this.lv[tm];
    if (q.role === 'net') {
      if (hum) { // hit always goes up. Hold away from the net to drop off it and play defense; from there they go where the stick says until they come back up
        const back = I.x * s; if (F.touch !== 3) q.early = q.z; if (this.took(tm, 'hit') || this.t < this.again[tm]) return this.goUp(q); this.took(tm, 'pass'); this.took(tm, 'dive');
        q.back = back > .4 ? (q.back || 0) + h : 0; if (q.back > .1) q.off = true; if (q.off && back < -.3 && Math.abs(q.x) < 1.4) q.off = false;
        if (q.off) { q.early = 99; this.run(q, I.x, I.z, 1, h); return; }
        const top = q.st.speed * 1.05; this.push(q, clamp((s * .82 - q.x) * 8, -top, top), I.z * top, h); return; // they come up to the tape on their own after a serve or a dive, but where along it is the player's call
      }
      const P = q.plan, D = F.touch === 3 && F.hitter; if (!D) q.early = q.z; // where they'd got to when the set went up
      let z = clamp(F.z * (D ? 1 : .25), -3.4 * this.w, 3.4 * this.w); if (F.touch === 2 && q.guess != null && F.tc - this.t < .32) z = q.guess * 2.6; if (D) { z = P && this.t > P.wait ? P.z : q.z; if (P && P.go && this.t >= P.at && Math.abs(q.z - (P.fool ? P.z : F.z)) < 1.15) { P.go = false; this.jump(q, BLOCK_H * (.5 + .5 * q.st.jump), BLOCK_T, 'block'); return; } }
      this.seek(q, s * .82, z, lv.speed, h); return;
    }
    if (q.front && F.touch === 1) { this.seek(q, s * 2.4, q.lane * 3.2 * this.w, .85 * lv.speed, h); return; }
    if (q.front) { // sixes: the wing on the hitter's side goes up with the one at the net, and the other drops off to look for a tip
      const P = q.plan, D = F.touch === 3 && F.hitter; if (!D) q.early = q.z; if (D && P) { if (P.go && this.t >= P.at && Math.abs(q.z - P.z) < .9) { P.go = false; this.jump(q, BLOCK_H * (.5 + .5 * q.st.jump), BLOCK_T, 'block'); return; } this.seek(q, s * .82, this.t > P.wait ? P.z : q.z, lv.speed, h); return; }
      this.seek(q, s * (D && this.t > F.t0 + lv.late ? 3.4 : 1.3), D && this.t > F.t0 + lv.late ? q.lane * 2.2 - Math.sign(F.z) * .4 : q.lane * 2.9 * this.w, .85 * lv.speed, h); return;
    }
    if (this.sizes[q.team] === 2) { let x = s * 5.6, z = 0; if (F.touch === 3 && F.hitter && this.t > F.t0 + lv.late) { x = s * (Math.abs(F.z) < 1.4 ? 5.8 : 5.4); z = -F.z * .3; } if (!(this.humans[tm] && this.one < 0) && F.touch > 1) { const H = this.habit(F.team), k = lv.read * .8 + H.c * .15; x = lerp(x, s * 4.2, H.soft * k); if (H.c > 0) { x = lerp(x, s * H.x, H.c * k); z = lerp(z, H.z, H.c * k); } } const n = this.mates(tm).find(p => p.role === 'net'); if (n?.off) { x = s * 5.4; z = (n.z > 0 ? -1 : 1) * 2.3; } /* the blocker dropped back, so they split it */ this.seek(q, x, z, .95 * lv.speed, h); return; } // one to cover it all: off the block's shoulder, in the middle of what's left
    // the three behind: spread out, then shift toward the hitter. One takes the line, one the long diagonal, one goes deep.
    let x = s * (q.deep && q.lane ? 6.2 : q.lane ? 5.6 : 7.4) * this.k, z = q.lane * 2.9 * this.w; if (F.touch === 3 && F.hitter && this.t > F.t0 + lv.late * (F.back ? 2.4 : 1)) { const sg = Math.abs(F.z) < 1.4 ? 0 : Math.sign(F.z); if (!q.lane) { x = s * 7.6 * this.k; z = -sg * .6; } else if (!sg) x = s * 5.9 * this.k; else if (q.lane === sg) { x = s * 5.1; z = F.z * 1.05; } else { x = s * 5.4; z = -F.z * .85; } }
    // they remember what's been working against them
    if (!(this.humans[tm] && this.one < 0) && F.touch > 1) { const H = this.habit(F.team), k = lv.read * .95; if (q.lane) x = lerp(x, s * 3.9, H.soft * k * .9); if (H.c > 0 && (Math.abs(H.z) > 1.2 ? Math.sign(H.z) : 0) === q.lane) { x = lerp(x, s * H.x, H.c * k); z = lerp(z, H.z, H.c * k); } } this.seek(q, x, z, .85 * lv.speed, h);
  }
  formation(h, skip, k = .8) { for (const q of this.players) { if (q === skip || q.state !== 'run') continue; if (this.bounce) { this.bounce.stand(q, h); continue; } if (q.id === this.one && this.phase === 'serve') { const I = this.input[q.team]; this.run(q, I.x, I.z, 1, h); continue; } const [x, z] = this.sizes[q.team] === 2 && q.team !== this.serving ? this.receive(q) : this.home(q); if (this.phase === 'serve' && q.team !== this.sv.tm) { const hum = this.isHuman(q), I = this.input[q.team]; if (hum && hyp(I.x, I.z) > .25) { this.run(q, I.x, I.z, 1, h); continue; } if (hum) { this.run(q, 0, 0, 1, h); continue; } const [x, z] = this.receive(q); this.seek(q, x, z, k, h); continue; } this.seek(q, x, z, k, h); } }
  // Runs to a spot, easing off so it stops there
  seek(p, x, z, k, h, hard) { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), v = p.st.speed * k; if (d < .05) return this.run(p, 0, 0, 1, h); const want = Math.min(v, d * (hard ? 13 : 7)); let ux = dx / d, uz = dz / d; if (d > .5 && p !== this.flight?.who) { const k = this.around(p, ux, uz, d); if (k) { const x = ux - uz * k, z = uz + ux * k, n = hyp(x, z); ux = x / n; uz = z / n; } } this.push(p, ux * want, uz * want, h); }
  // Which way to bend a run so it goes around a team mate instead of through them
  around(p, ux, uz, d) { let k = 0; for (const o of this.mates(p.team)) { if (o === p) continue; const rx = o.x - p.x, rz = o.z - p.z, a = rx * ux + rz * uz; if (a < 0 || a > Math.min(2.4, d + .6)) continue; const c = rz * ux - rx * uz; if (Math.abs(c) > 1.1) continue; const B = p.bend, held = B && this.t - B.t < .12, sd = held ? B.s : c > .02 || Math.abs(c) <= .02 && p.idx > o.idx ? -1 : 1; p.bend = { s: sd, t: this.t }; /* once they've picked a side they stay on it */ const g = sd * (1.1 - Math.abs(c)) * (1 - a / 3); if (Math.abs(g) > Math.abs(k)) k = g; } return k; }
  run(p, x, z, k, h) { const m = hyp(x, z); if (m > 1) { x /= m; z /= m; } const v = p.st.speed * k; this.push(p, x * v, z * v, h); }
  push(p, vx, vz, h) { const a = 62 * h, dx = vx - p.vx, dz = vz - p.vz, d = hyp(dx, dz); if (d <= a) { p.vx = vx; p.vz = vz; } else { p.vx += dx / d * a; p.vz += dz / d * a; } }
  body(p, h) {
    p.actT += h; const s = this.side(p.team), st = p.state, b = this.ball; if (p.state === 'leap') p.lt += h;
    if (p.h > 0 || p.hv > 0) { p.h += p.hv * h - .5 * p.pg * h * h; p.hv -= p.pg * h; if (p.h <= 0 && p.hv < 0) { p.h = 0; p.hv = 0; if (st === 'jump' || st === 'block' || st === 'leap') { p.state = 'land'; p.T = st === 'leap' ? .28 : .13; p.vx *= .3; p.vz *= st === 'block' ? .55 : .3; this.emit('land', { p }); } } }
    if (st === 'dive') { p.T -= h; if (p.T <= 0) { p.state = 'recover'; p.T = .5; } p.vx *= 1 - 1.6 * h; p.vz *= 1 - 1.6 * h; } else if (st === 'recover' || st === 'land') { p.T -= h; p.vx *= 1 - 8 * h; p.vz *= 1 - 8 * h; if (p.T <= 0) p.state = 'run'; } else if (st === 'blown') { p.T -= h; p.vx *= 1 - 3 * h; p.vz *= 1 - 3 * h; if (p.T <= 0) { p.state = 'run'; } } else if (this.phase === 'point' && this.phaseT > .95 && !this.over && st === 'run') { p.vx *= 1 - 6 * h; p.vz *= 1 - 6 * h; }
    p.x += p.vx * h; p.z += p.vz * h; const air = p.h > 0, m = air ? .42 : .62; if (p.x * s < m) { p.x = s * Math.max(.42, Math.min(m, p.x * s + (air ? 1 : 2.4 * h))); if (p.vx * s < 0) p.vx = 0; } p.x = clamp(p.x, -RAIL_X + .6, RAIL_X - .6); p.z = clamp(p.z, -RAIL_Z + .6, RAIL_Z - .6);
    // eyes on the ball, unless running hard the other way
    if (st === 'dive') { p.face += clamp(wrap(p.turn - p.face), -20 * h, 20 * h); return; } if (st === 'blown' || st === 'recover' && p.T > .16) return; const v = hyp(p.vx, p.vz), F = this.flight, set = F && F.who === p && F.touch === 2, to = set ? (p.team ? Math.PI : 0) + clamp(wrap(Math.atan2(-p.z, -s * 3) - (p.team ? Math.PI : 0)), -.7, .7) : Math.atan2(b.z - p.z, b.x - p.x); const n = p.team ? Math.PI : 0, ours = (this.phase === 'serve' || this.phase === 'ready') && this.sv.tm === p.team; const near = F && F.who === p && F.touch === 1 && F.tc - this.t < .4; let f = ours && (this.sv.p !== p || this.phase === 'serve' || v < 2.5) ? n : to; if (st === 'jump' || st === 'leap' || st === 'block' || this.flight?.hitter === p || this.flight?.fakes?.some(f => f.p === p && !f.done)) { const A = F?.hitter === p && F.hand && (st === 'jump' || st === 'leap') && this.aim[p.team]; f = A ? n + clamp(wrap(Math.atan2(A.z - p.z, A.x - p.x) - n), -.75, .75) : n + clamp(wrap(to - n) * .25, -.5, .5); } /* shoulders open toward where it's going */ else if (ours && (this.phase === 'serve' || v < 2.5)) f = n; else if (near) { const d = dist(p, F), i = Math.atan2(-b.vz, -b.vx); f = d > .45 ? i + clamp(wrap(Math.atan2(F.z - p.z, F.x - p.x) - i), -2.5, 2.5) : i; } // squared up to where it's coming from
    else if (this.phase === 'point' && p.team === this.wonBy && v < 3 && (this.over || this.phaseT > .5)) f = Math.PI / 2 - s * .25; // play to the crowd
    else if (v > 3.5) { const g = Math.atan2(p.vz, p.vx), w = wrap(g - to); f = to + clamp(w, -1.9, 1.9) * .75; } else if (dist(p, b) < .75) f = p.face; const w = wrap(f - p.face); p.face += clamp(w, -14 * h, 14 * h) * 1; if (Math.abs(w) < .02) p.face = f;
  }
  // Nobody stands in a team mate. The one with the ball keeps their line and the other goes around
  apart() {
    const w = this.flight?.who; for (const tm of [0, 1]) { const L = this.mates(tm); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; let dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(a.h - b.h) > 1.1 || a.state === 'jump' && b.state === 'jump') continue; if (Math.abs(dx) + Math.abs(dz) < .02) dz = i % 2 ? .02 : -.02; const d = hyp(dx, dz), up = a.h > .1 || b.h > .1, gap = up ? .85 : this.sizes[tm] < 6 ? 1.7 : Math.abs(a.x) < 1.4 && Math.abs(b.x) < 1.4 ? 1.1 : 1.5; if (d > gap) continue;
      const k = Math.min(d < .8 ? .024 : .014, (gap - d) / 2 * .1), x = dx / d * k, z = dz / d * k, A = w === a ? 0 : w === b ? 1.6 : 1, B = w === b ? 0 : w === a ? 1.6 : 1; a.x += x * A; a.z += z * A; b.x -= x * B; b.z -= z * B;
    } }
  }
  moveBall(h) {
    const b = this.ball; if (b.holder) { this.hold(b.holder); return; } b.x += b.vx * h; b.z += b.vz * h; b.y += b.vy * h - .5 * b.g * h * h; b.vy -= b.g * h; if (!b.dead) { if (b.y < BR) b.y = BR; return; }
    if (b.y < BR) { b.y = BR; if (b.vy < -1.6) { this.emit('bounce', { x: b.x, z: b.z, v: -b.vy }); const up = this.bounce ? this.bounce.rebound(-b.vy) : 0; b.vy = up || b.vy * -.44; b.vx *= up ? .75 : .62; b.vz *= up ? .75 : .62; b.g = G; } else { b.vy = 0; const f = Math.exp(-h * 2.6); b.vx *= f; b.vz *= f; } }
    this.rail(b, 'x', 'vx', RAIL_X, 3); this.rail(b, 'z', 'vz', RAIL_Z, b.z < 0 ? 1.6 : 3);
    if (Math.abs(b.x) < BR + .06 && b.y < NET && b.y > NET_LOW - BR) { const s = Math.sign(b.x) || 1; b.x = s * (BR + .06); b.vx = s * Math.abs(b.vx) * .15; }
  }
  // Low balls come back off the boards. High ones sail over and into the crowd, who bat them back.
  rail(b, k, v, R, over) { const s = Math.sign(b[k]), a = b[k] * s, out = b[v] * s > 0; if (!out) return; const at = a > R - BR && a < R && b.y < 1.15 ? R - BR : a > R + over ? R + over : 0; if (!at) return; b[k] = s * at; this.emit('rail', { x: b.x, y: b.y, z: b.z, v: Math.abs(b[v]) }); b[v] *= -.45; }
  // ---------- what the person playing side tm should be doing right now, for the rings and the button hints
  cue(tm) {
    if (this.one >= 0 && this.humans[tm]) { const p = this.players[this.one], F = this.flight; if (this.phase === 'serve' && this.sv.p !== p) return null; if (this.phase === 'play' && F) { if (F.team === tm && F.who !== p) return { kind: 'wait', p }; if (F.team !== tm) return F.touch === 3 && F.hitter && F.who && Math.abs(p.x) < 3 ? { kind: 'block', p, z: F.z, left: F.tc - BLOCK_T + .06 - this.t, up: p.state === 'block' } : { kind: 'wait', p }; } }
    if (this.phase === 'serve' && this.sv.tm === tm) { const V = this.sv; return V.st === 'hold' ? { kind: 'serve', p: V.p } : { kind: 'swing', p: V.p, left: V.tc - this.t, pressed: V.press !== null, ball: true }; }
    const F = this.flight; if (this.phase !== 'play' || !F) return null;
    if (F.team !== tm) { if (F.touch === 3 && F.hitter && F.who) { const p = this.mates(tm).find(q => q.role === 'net'); if (p.off) return { kind: 'wait', p }; return { kind: 'block', p, z: F.z, left: F.tc - BLOCK_T + .06 - this.t, up: p.state === 'block' }; } return { kind: 'wait', p: this.players[this.active[tm]] }; }
    if (!F.who) return null; if (F.touch === 3 && F.hitter) { if (F.who.state === 'run') return { kind: 'jump', p: F.who, left: (F.jumpAt ?? F.tc - JUMP_T) - this.t, full: this.meter[tm] >= 1 && this.t - F.t0 >= .18, x: F.x, z: F.z }; if (F.who.state === 'jump' || F.who.state === 'leap') return { kind: 'swing', p: F.who, left: F.hung ? -F.hung : F.tc - this.t, pressed: F.press !== null, ball: true, tip: F.who.state === 'jump' }; return null; }
    return { kind: F.touch === 1 ? 'dig' : 'set', p: F.who, left: F.hung ? -F.hung : F.tc - this.t, span: F.tc - F.t0, x: F.x, z: F.z, pressed: F.press !== null, out: F.out && F.touch === 1, dive: F.touch === 1 && !F.out && F.who.state === 'run' && (F.wide || this.short(F.who, F)), far: dist(F.who, F) };
  }
}
