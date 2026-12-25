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
];

export const LEVELS = PLANS.map(({ rows, speed, windup, keeper, ...level }) => ({
  ...level,
  defenders: [
    ...rows.flatMap(([role, z, xs, slide = []]) => xs.map((x, i) => ({ role, x, z, speed: speed - (i % 3) * 0.1, windup, slide: slide.includes(i) }))),
    ...(keeper ? [{ role: 'keeper', x: 0, z: -51.6, speed: keeper, windup: windup - 0.08 }] : []),
  ],
}));
