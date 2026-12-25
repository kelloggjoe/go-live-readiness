// Each level is plain data. Add one to the array and it shows up in the menu.
//
// ball:   where the ball starts. The goal is at z = -52.5, halfway is z = 0.
// press:  how many 'hold' players may leave formation to go for the ball at once.
//         Every 'chase' player goes for it as well, all the time.
// speed:  defenders' running speed, metres per second (the ball rolls at 7.5).
// windup: seconds of warning before a kick lands. Lower is harder.
// keeper: the goalkeeper's speed, or leave it out for an open goal.
// rows:   lines of players, as [role, z, x positions, slide]. slide lists which
//         players in that row (0 = first) also do slide tackles.
// holes:  missing pitch, as { x, z, rx, rz } ellipses, 16 at most. A hop clears
//         about 6 m. opens: 4 makes it give way 4 seconds in, after a warning.
// refs:   spell-casting referees, as [spell, x, z]. Spells are in sim.js.
// tilt:   { power, period }. The pitch tips a new way every period seconds.
const day = { top: '#2f8fd6', horizon: '#d9f0f7', sun: '#fff1d0', sunPower: 3.0, ambient: 1.5, lamps: false };
const gold = { top: '#3f78b5', horizon: '#ffd3a1', sun: '#ffcf8f', sunPower: 3.2, ambient: 1.3, lamps: false };
const dusk = { top: '#3a3f86', horizon: '#ff9d7a', sun: '#ffb08a', sunPower: 2.7, ambient: 1.35, lamps: true };
const night = { top: '#0a1230', horizon: '#263b6b', sun: '#e6efff', sunPower: 2.8, ambient: 1.1, lamps: true };


const PLANS = [
  {
    name: 'Kickabout', tip: 'Swerve when a red ring appears. You bounce off players, so go around.', sky: day,
    ball: { x: 0, z: -4 }, press: 1, speed: 5.4, windup: 0.52,
    rows: [['chase', -24, [-5, 6]], ['hold', -34, [-13, 0, 13]], ['hold', -44, [-6, 6]]],
  },
  {
    name: 'Sunday league', tip: 'Now there is a keeper. Make them commit, then go the other way.', sky: gold,
    ball: { x: 4, z: 0 }, press: 1, speed: 5.7, windup: 0.48, keeper: 2.6,
    rows: [['chase', -20, [-5, 7]], ['hold', -31, [-15, -5, 5, 15]], ['hold', -42, [-7, 0, 7]]],
  },
  {
    name: 'Local derby', tip: 'Some of them slide. Hop over the legs.', sky: gold,
    ball: { x: -6, z: 4 }, press: 2, speed: 5.9, windup: 0.46, keeper: 2.8,
    rows: [['chase', -14, [-8, 5], [0]], ['hold', -26, [-17, -6, 6, 17]], ['hold', -40, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Promotion push', tip: 'Roll straight between their feet to win back some burst.', sky: dusk,
    ball: { x: 6, z: 8 }, press: 2, speed: 5.95, windup: 0.46, keeper: 2.9,
    rows: [['chase', -10, [-7, 8], [0]], ['hold', -20, [-18, -6, 6, 18]], ['hold', -32, [-9, 9]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Cup final', tip: 'Everyone is back. Save your burst for the box.', sky: night,
    ball: { x: 0, z: 12 }, press: 2, speed: 6.2, windup: 0.43, keeper: 3.2,
    rows: [['chase', -4, [-9, 0, 9], [0, 2]], ['hold', -15, [-20, -7, 7, 20]], ['hold', -28, [-14, 0, 14], [1]], ['hold', -41, [-16, -8, 0, 8, 16], [2]]],
  },
  {
    name: 'Away day', tip: 'Three of them hunt you from the whistle. Keep changing direction.', sky: day,
    ball: { x: -8, z: 16 }, press: 2, speed: 6.3, windup: 0.42, keeper: 3.3,
    rows: [['chase', -2, [-12, 0, 12], [1]], ['hold', -14, [-21, -7, 7, 21], [2]], ['hold', -28, [-16, -5, 5, 16], [0]], ['hold', -41, [-17, -8, 0, 8, 17], [1]]],
  },
  {
    name: 'Title decider', tip: 'They press in threes. Go wide and stretch the line.', sky: gold,
    ball: { x: 8, z: 20 }, press: 3, speed: 6.4, windup: 0.41, keeper: 3.4,
    rows: [['chase', 0, [-10, 0, 10], [0, 2]], ['hold', -12, [-22, -11, 0, 11, 22], [2]], ['hold', -27, [-18, -6, 6, 18], [1]], ['hold', -41, [-18, -9, 0, 9, 18], [1, 3]]],
  },
  {
    name: 'European night', tip: 'Sliders in every line. Watch their feet.', sky: dusk,
    ball: { x: 0, z: 25 }, press: 3, speed: 6.5, windup: 0.4, keeper: 3.5,
    rows: [['chase', 4, [-10, 0, 10], [0, 2]], ['hold', -8, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -24, [-21, -10, 0, 10, 21], [2]], ['hold', -40, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'World final', tip: 'Two full teams would be fairer.', sky: night,
    ball: { x: -5, z: 30 }, press: 3, speed: 6.6, windup: 0.39, keeper: 3.6,
    rows: [['chase', 10, [-14, -5, 5, 14], [0, 3]], ['hold', -4, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -20, [-24, -14, -5, 5, 14, 24], [2, 3]], ['hold', -39, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'Pitch invasion', tip: 'The whole club is on. Good luck.', sky: night,
    ball: { x: 0, z: 36 }, press: 3, speed: 6.6, windup: 0.4, keeper: 3.7,
    rows: [['chase', 13, [-16, -6, 6, 16], [0, 3]], ['hold', 3, [-24, -12, 0, 12, 24], [1, 3]], ['hold', -11, [-24, -14, -5, 5, 14, 24], [0, 5]], ['hold', -26, [-22, -11, 0, 11, 22], [2]], ['hold', -40, [-21, -14, -7, 0, 7, 14, 21], [1, 3, 5]]],
  },

  {
    chapter: 1, name: 'Sinkhole', tip: 'Go round the hole, or hop across a narrow end.', sky: day,
    ball: { x: 0, z: 0 }, press: 1, speed: 5.8, windup: 0.46, keeper: 2.8,
    holes: [{ x: 0, z: -19, rx: 9, rz: 5 }, { x: -20, z: -31, rx: 6, rz: 4 }, { x: 19, z: -34, rx: 6, rz: 4.5 }],
    rows: [['chase', -11, [-9, 9], [0]], ['hold', -29, [-8, 8]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    chapter: 1, name: 'Subsidence', tip: 'Bait a slide tackle at the edge and watch them drop.', sky: gold,
    ball: { x: -4, z: 8 }, press: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    holes: [{ x: -13, z: -6, rx: 6, rz: 4 }, { x: 7, z: -9, rx: 5, rz: 5 }, { x: 25, z: -14, rx: 6, rz: 3 }, { x: -4, z: -23, rx: 7, rz: 3.5 }, { x: -25, z: -27, rx: 5, rz: 5 }, { x: 15, z: -31, rx: 7, rz: 4 }],
    rows: [['chase', -3, [-3, 16], [0, 1]], ['hold', -17, [-15, 6, 17], [0]], ['hold', -30, [-13, 3]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    chapter: 1, name: 'Mind the gap', tip: 'The pitch has split. Get up to speed and hop.', sky: dusk,
    ball: { x: 0, z: 10 }, press: 2, speed: 6.0, windup: 0.45, keeper: 3.1,
    holes: [{ x: 0, z: -7, rx: 48, rz: 1.7 }, { x: 4, z: -33, rx: 48, rz: 1.6 }],
    rows: [['chase', 0, [-12, 12]], ['hold', -16, [-18, -6, 6, 18], [1, 2]], ['chase', -23, [0], [0]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    chapter: 1, name: 'Stepping stones', tip: 'More hole than pitch. The defenders hate it too.', sky: gold,
    ball: { x: 0, z: 14 }, press: 2, speed: 6.1, windup: 0.44, keeper: 3.2,
    holes: [
      ...[-30, -15, 0, 15, 30].map((x) => ({ x, z: 1, rx: 5, rz: 2.2 })), ...[-22.5, -7.5, 7.5, 22.5].map((x) => ({ x, z: -9, rx: 5, rz: 2.4 })),
      ...[-30, -15, 0, 15, 30].map((x) => ({ x, z: -20, rx: 5, rz: 2.4 })), { x: -10, z: -31, rx: 6, rz: 2.6 }, { x: 10, z: -31, rx: 6, rz: 2.6 },
    ],
    rows: [['chase', -4, [-7, 7], [0]], ['hold', -14.5, [-15, 0, 15], [1]], ['hold', -26, [-14, 0, 14]], ['hold', -41, [-15, -5, 5, 15], [1, 2]]],
  },
  {
    chapter: 1, name: 'Crumble zone', tip: 'Dark, cracked grass is about to go. Do not stand on it.', sky: night,
    ball: { x: 0, z: 16 }, press: 2, speed: 6.2, windup: 0.43, keeper: 3.3,
    holes: [
      { x: -22, z: 2, rx: 6, rz: 4 }, { x: 22, z: -2, rx: 6, rz: 4 }, { x: 0, z: 5, rx: 6, rz: 3, opens: 2.4 }, { x: -9, z: -5, rx: 6, rz: 4, opens: 3.6 }, { x: 9, z: -9, rx: 6, rz: 4, opens: 4.4 },
      { x: -4, z: -18, rx: 7, rz: 3, opens: 5.6 }, { x: 17, z: -23, rx: 6, rz: 4, opens: 6.4 }, { x: -18, z: -25, rx: 6, rz: 4, opens: 7 }, { x: 3, z: -33, rx: 8, rz: 2.8, opens: 8 },
    ],
    rows: [['chase', -2, [-10, 0, 10], [0, 2]], ['hold', -14, [-18, 0, 18]], ['hold', -28, [-12, 0, 12], [1]], ['hold', -42, [-15, -5, 5, 15], [0, 3]]],
  },

  {
    chapter: 2, name: 'Dark arts', tip: 'Stay in a referee\'s circle too long and you are cursed.', sky: dusk,
    ball: { x: 0, z: 8 }, press: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    refs: [['heavy', -7, -8], ['ice', 9, -24]],
    rows: [['chase', -4, [-12, 12], [0]], ['hold', -18, [-17, -5, 5, 17]], ['hold', -32, [-10, 2, 13]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    chapter: 2, name: 'Bent officials', tip: 'Purple reverses your steering. Leave the circle to break the spell.', sky: gold,
    ball: { x: -5, z: 14 }, press: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    refs: [['reverse', 0, -2], ['ice', -14, -20], ['heavy', 13, -22]],
    holes: [{ x: -13, z: -8, rx: 5, rz: 3.5 }, { x: 14, z: -10, rx: 5, rz: 3.5 }, { x: 0, z: -28, rx: 7, rz: 3 }],
    rows: [['chase', 1, [-12, 12], [0]], ['hold', -15, [-20, -4, 4, 20], [1]], ['hold', -32, [-14, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    chapter: 2, name: 'The coven', tip: 'Five of them. Find the gaps between the circles.', sky: night,
    ball: { x: 0, z: 20 }, press: 2, speed: 6.3, windup: 0.43, keeper: 3.4,
    refs: [['heavy', -10, 4], ['ice', 11, 0], ['reverse', 0, -14], ['ice', -16, -28], ['reverse', 16, -30]],
    holes: [{ x: -24, z: -10, rx: 6, rz: 4 }, { x: 24, z: -14, rx: 6, rz: 4 }, { x: 0, z: -30, rx: 6, rz: 3 }],
    rows: [['chase', 7, [-9, 9], [1]], ['hold', -8, [-15, -6, 6, 15], [1]], ['hold', -22, [-14, -5, 5, 14]], ['hold', -41, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    chapter: 3, name: 'Home slope', tip: 'The whole pitch tips. The dial shows which way is down.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, speed: 6.0, windup: 0.45, keeper: 3.0, tilt: { power: 5, period: 4.5 },
    rows: [['chase', -4, [-10, 10], [0]], ['hold', -16, [-18, -6, 6, 18], [1]], ['hold', -29, [-12, 0, 12]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    chapter: 3, name: 'Slippery slope', tip: 'Now there is something to roll into. Steer uphill of the holes.', sky: gold,
    ball: { x: 6, z: 16 }, press: 2, speed: 6.2, windup: 0.44, keeper: 3.2, tilt: { power: 5.5, period: 4 },
    holes: [{ x: -11, z: 0, rx: 6, rz: 4 }, { x: 13, z: -5, rx: 6, rz: 4 }, { x: -2, z: -17, rx: 6, rz: 3 }, { x: -22, z: -24, rx: 6, rz: 4 }, { x: 18, z: -28, rx: 6, rz: 4 }],
    rows: [['chase', 3, [0, 18], [0]], ['hold', -10, [-18, -2, 24], [1]], ['hold', -25, [-10, 0, 9]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    chapter: 3, name: 'Total collapse', tip: 'Slopes, sinkholes and sorcery. Everything at once.', sky: night,
    ball: { x: 0, z: 22 }, press: 2, speed: 6.4, windup: 0.43, keeper: 3.4, tilt: { power: 6, period: 3.6 },
    refs: [['reverse', -8, -4], ['ice', 12, -14], ['heavy', -13, -30]],
    holes: [
      { x: -18, z: 8, rx: 6, rz: 4 }, { x: 17, z: 4, rx: 6, rz: 4 }, { x: 3, z: -8, rx: 5, rz: 3, opens: 4 }, { x: -20, z: -16, rx: 6, rz: 4 },
      { x: 0, z: -22, rx: 7, rz: 3, opens: 6.5 }, { x: 22, z: -26, rx: 6, rz: 4 }, { x: 8, z: -35, rx: 5, rz: 2.4, opens: 9 },
    ],
    rows: [['chase', 8, [-8, 0, 8], [0, 2]], ['hold', -5, [-19, 14]], ['hold', -17, [-9, 0, 9], [1]], ['hold', -29, [-6, 12]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },
];

export const CHAPTERS = ['The season', 'Fallen pitch', 'Bad referees', 'Tipping point'];

export const LEVELS = PLANS.map(({ rows, speed, windup, keeper, refs = [], ...level }) => ({
  chapter: 0,
  ...level,
  defenders: [
    ...rows.flatMap(([role, z, xs, slide = []]) => xs.map((x, i) => ({ role, x, z, speed: speed - (i % 3) * 0.1, windup, slide: slide.includes(i) }))),
    ...refs.map(([spell, x, z]) => ({ role: 'ref', spell, x, z, speed: 2.2, windup: 1 })),
    ...(keeper ? [{ role: 'keeper', x: 0, z: -51.6, speed: keeper, windup: windup - 0.08 }] : []),
  ],
}));
