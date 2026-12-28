// Turns the plans into matches: places the team, picks sprinters, puts the stars out, and makes
// the football and arcade versions.
import { SPRINT, PAD, BOSSES, inOutline } from './sim.js';
import { PLANS, SEASON, LESSON, day, gold, dusk, night } from './plans.js';

// Spreads the sprinters evenly through the team, leaving out the sliders.
function pickSprinters(team, count, speed = SPRINT.speed) {
  const able = team.filter((d) => d.role !== 'ref' && !d.slide && d.z > -38);
  for (let k = 0; k < Math.min(count, able.length); k++) able[Math.floor(((k + 0.5) * able.length) / count)].sprint = speed;
  return team;
}

const KEEPERS = ['', 'line', 'rush', 'dive']; // the season and arcade take them in turn. '' is an ordinary one
const ORDER = SEASON.flat(), when = (name) => ORDER.indexOf(name), EARLY = when('Local derby'); // before this one they are all ordinary
// How hard a match may be, by its place in the season: the plans say what they would like, and get no more than this.
// at: how many matches came before. In between, speed, windup and players run in a straight line from row to row.
// lift: how much quicker than their plans the later ones are.
const EASE = [
  { at: 0, speed: 4.5, windup: 0.7, players: 4, press: 1, slides: 0, sprints: 0, lift: 0 },
  { at: 10, speed: 5.1, windup: 0.55, players: 7, press: 1, slides: 0, sprints: 0, lift: 0 },
  { at: when('Muddy knees'), speed: 5.25, windup: 0.535, players: 7, press: 1, slides: 1, sprints: 0, lift: 0 },
  { at: when('First fast one'), speed: 5.4, windup: 0.515, players: 8, press: 1, slides: 2, sprints: 1, lift: 0 },
  { at: when('Relegation battle'), speed: 5.6, windup: 0.485, players: 9, press: 2, slides: 3, sprints: 1, lift: 0 },
  { at: when('Soft ground'), speed: 5.65, windup: 0.48, players: 9, press: 2, slides: 2, sprints: 1, lift: 0 },
  { at: when('Gentle lean'), speed: 5.9, windup: 0.452, players: 13, press: 2, slides: 4, sprints: 1, lift: 0.05 },
  { at: when('Sunday mowing'), speed: 6.0, windup: 0.44, players: 15, press: 2, slides: 5, sprints: 2, lift: 0.12 },
  { at: when('Top of the table'), speed: 6.27, windup: 0.42, players: 18, press: 2, slides: 6, sprints: 3, lift: 0.27 },
  { at: when('Pitch invasion'), speed: 6.5, windup: 0.4, players: 27, press: 2, slides: 6, sprints: 4, lift: 0.35 },
  { at: when('Bouncy mat'), speed: 6.1, windup: 0.435, players: 16, press: 2, slides: 4, sprints: 2, lift: 0.05 }, // fewer of them, as getting about is harder
  { at: when('Lights out'), speed: 6.4, windup: 0.41, players: 27, press: 3, slides: 10, sprints: 4, lift: 0.05 },
  { at: ORDER.length - 1, speed: 6.8, windup: 0.39, players: 27, press: 3, slides: 10, sprints: 5, lift: 0.08 },
];
// Something new is enough to be getting on with, so the first matches of each chapter after the first ease off again.
const NEW = 5, OFF = { speed: 0.17, windup: 0.025 };
function ease(name) {
  const i = when(name), k = Math.max(0, EASE.findLastIndex((e) => e.at <= i)), a = EASE[k], b = EASE[k + 1] ?? a, f = b === a ? 0 : (i - a.at) / (b.at - a.at), mix = (q) => a[q] + (b[q] - a[q]) * f;
  const c = SEASON.findIndex((names) => names.includes(name)), fresh = c > 0 ? Math.max(0, 1 - SEASON[c].indexOf(name) / NEW) : 0;
  return { ...a, press: fresh > 0.5 ? 1 : a.press, lift: mix('lift') * (1 - fresh), speed: mix('speed') - OFF.speed * fresh, windup: mix('windup') + OFF.windup * fresh, players: Math.round(mix('players')) };
}
// Sends some of them home, evenly from every line but never one who hunts you, and asks some of the sliders to stay on their feet.
function thin(team, { players, slides }) {
  const rest = team.filter((d) => d.role !== 'chase'), n = Math.max(0, Math.min(rest.length, players - (team.length - rest.length))), stay = new Set(Array.from({ length: n }, (_, k) => rest[Math.floor(((k + 0.5) * rest.length) / n)])), out = team.filter((d) => d.role === 'chase' || stay.has(d)); let left = slides;
  return out.map((d) => (d.slide && left-- <= 0 ? { ...d, slide: false } : d));
}
const made = PLANS.map(({ rows, speed: fast, windup: warn, keeper, sprint = 0, refs = [], boss, gk, ...level }) => { const i = when(level.name), most = ease(level.name), speed = Math.min(fast + most.lift, most.speed), windup = Math.max(warn - most.lift * 0.1, most.windup); return {
  ...level, press: Math.min(level.press, most.press),
  defenders: [
    ...pickSprinters(thin(rows.flatMap(([role, z, xs, slide = []]) => xs.map((x, i) => ({ role, x, z, speed: speed - (i % 3) * 0.1, windup, slide: slide.includes(i) }))), most), Math.min(sprint, most.sprints)),
    ...refs.map(([spell, x, z]) => ({ role: 'ref', spell, x, z, speed: 2.2, windup: 1 })),
    ...(boss ? [{ role: BOSSES[boss[0]].role, boss: boss[0], x: boss[1], z: boss[2], speed: boss[3], windup: boss[4], ...(boss[5] ? { spell: boss[5] } : {}) }] : []),
    ...(keeper ? [{ role: 'keeper', x: 0, z: -51.6, speed: keeper, windup: windup - 0.08, gk: gk ?? (i < EARLY || boss || level.hunter ? '' : KEEPERS[i % 4]) }] : []),
  ],
}; });

// The football game plays the same levels with its own names, no keeper, and a
// line of defenders along the goal line, since you can score anywhere on it.
const FOOTBALL_TEXT = {
  0: ['Backyard game', 'Roll side-on for speed. End over end it hops about.'],
  1: ['Friday night', 'Green boots can outrun your roll. When they come from behind, burst or hop.'],
  2: ['Homecoming', 'Some of them dive. Hop over them.'],
  3: ['Rivalry week', 'Roll straight between their feet to win back some burst.'],
  4: ['Bowl game', 'Hold burst in the air and you tighten into a spiral.'],
  5: ['Road trip', 'Two of them hunt you from the whistle. Keep changing direction.'],
  6: ['Division decider', 'They rush in pairs. Go wide and stretch the line.'],
  7: ['Wild card', 'Divers in every line. Watch their feet.'],
  8: ['Championship', 'Two full teams would be fairer.'],
  9: ['Field storm', 'The whole roster is on. Good luck.'],
  16: ['Bent officials', 'Purple reverses your steering. Leave the circle to break the spell.'],
};
const CHASE = 1.07; // an oval ball rolls faster, so football's sprinters have to
const GRIDIRON = made.filter((l) => !l.added).map((level, i) => {
  const [name, tip] = FOOTBALL_TEXT[i] ?? [level.name, level.tip], field = level.defenders.filter((d) => d.role !== 'keeper' && d.z > -39), { speed, windup } = level.defenders[0];
  const thin = level.dark || level.mowers || i % 10 < 5, n = thin ? 5 : 7, line = Array.from({ length: n }, (_, k) => ({ role: 'hold', x: ((k + 0.5) / n - 0.5) * 60, z: -40.5, speed, windup, slide: k % 3 === 1 }));
  // The ball is a handful, so everyone is a touch slower and easier to read.
  const ease = { speed: 0.88, windup: 0.06, sprint: Math.ceil(field.filter((d) => d.sprint).length / 2), extra: [], ...level.football };
  const extra = ease.extra.map(([x, z]) => ({ role: 'hold', x, z, speed, windup, slide: false }));
  const eased = [...field, ...extra, ...line].map(({ sprint, ...d }) => (d.role === 'ref' ? d : { ...d, speed: d.speed * ease.speed, windup: d.windup + ease.windup })), defenders = pickSprinters(eased, ease.sprint, SPRINT.speed * CHASE);
  return { ...level, name, tip, defenders, press: Math.max(1, level.press - 1) };
});

// Three stars a level: one near the way you would go anyway, one out wide on the other side, and one
// wide again near the end. Each is moved to the nearest spot clear of holes, mowers and trampolines.
function placeStars(level, i, last) {
  const { ball, holes = [], mowers = [], pads = [] } = level, side = i % 2 ? 1 : -1, out = [];
  const ok = (x, z) => Math.abs(x) <= 31 && z >= last && z <= ball.z - 6 && !holes.some((h) => inOutline(h, x, z, 1.3))
    && !pads.some(([px, pz]) => Math.hypot(px - x, pz - z) < PAD.r + 1) && !out.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 8)
    && !mowers.some(([x0, z0, x1, z1]) => { const l = (x1 - x0) ** 2 + (z1 - z0) ** 2, t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / l)); return Math.hypot(x0 + (x1 - x0) * t - x, z0 + (z1 - z0) * t - z) < 2; });
  for (const [f, across] of [[0.24, side * (3 + (i * 3) % 5)], [0.53, -side * (11 + (i * 7) % 9)], [0.84, side * (13 + (i * 5) % 12)]]) {
    const x0 = Math.max(-31, Math.min(31, ball.x * (1 - f) + across)), z0 = ball.z + (last - ball.z) * f;
    search: for (let r = 0; r < 40; r += 0.5) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r; if (ok(x, z)) { out.push([x, z]); break search; } }
  }
  return out;
}
// Worked out the first time a match is asked for, as nobody plays them all in one go.
function withStars(level, i, last) { let stars; return Object.defineProperty({ ...level }, 'stars', { enumerable: true, get: () => (stars ??= placeStars(level, i, last)) }); }
// i only varies the pattern. The eased matches take numbers after everyone else's, so adding them moved no other star.
const JOINED = [3, 4, 5]; // 1 and 2 count as one group, in the order they are played
const regular = made.filter((l) => !l.added), spare = made.filter((l) => l.added).sort((p, q) => JOINED.indexOf(p.added) - JOINED.indexOf(q.added)); // each group takes its places after the one before
export { LESSON };
export const keeperTip = (l) => ({ line: 'The keeper stays on his line', rush: 'The keeper rushes out', dive: 'The keeper dives early' })[l.defenders.find((d) => d.role === 'keeper')?.gk];
export const isBoss = (l) => !!l.hunter || l.defenders.some((d) => d.boss);
const starred = made.map((l) => withStars(l, l.added ? regular.length + spare.indexOf(l) : regular.indexOf(l), -46));
export const LEVELS = ORDER.map((name) => starred.find((l) => l.name === name)), JOINING = starred; // JOINING: as they were before the season had its own order
export const CHAPTER_ENDS = SEASON.map((names) => when(names.at(-1)));
export const FOOTBALL = GRIDIRON.map((l, i) => withStars(l, i, -38));

// Arcade: round 1 is one on one, and every round after it has one more defender. The same
// players keep their places from round to round, and they all get a little quicker. Past
// 30 the pitch is full, so from there only the speed goes up.
const FULL = 30, LINES = [-28, -16, -40, -22, -34, -10, -43];
export function arcadeRound(n, game) {
  const football = game === 'football', speed = (Math.min(6.6, 5.4 + n * 0.07) + Math.max(0, n - FULL) * 0.04) * (football ? 0.88 : 1), windup = Math.max(0.38, 0.52 - n * 0.008) + (football ? 0.06 : 0);
  const defenders = Array.from({ length: Math.min(n, FULL) }, (_, k) => {
    if (k === 3 && !football) return { role: 'keeper', x: 0, z: -51.6, speed: Math.min(3.7, 2.4 + n * 0.06), windup: windup - 0.08, gk: KEEPERS[n % 4] };
    const d = { role: k % 5 === 0 && k < 20 ? 'chase' : 'hold', x: (((k * 0.618034 + 0.5) % 1) - 0.5) * 46, z: LINES[k % LINES.length], speed: speed - (k % 3) * 0.1, windup, slide: k % 5 === 4 };
    if (k % 6 === 5 && !d.slide) d.sprint = SPRINT.speed * (football ? CHASE : 1); return d;
  });
  return { name: `Round ${n}`, tip: '', sky: [day, gold, dusk, night][Math.floor((n - 1) / 4) % 4], ball: { x: 0, z: 2 }, press: Math.min(3, 1 + Math.floor(n / 7)), defenders, drops: !football };
}
