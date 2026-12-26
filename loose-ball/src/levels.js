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
// sprint: how many of them are sprinters (green boots), who can outrun your roll
//         for a couple of seconds once you are past them. Speed is in sim.js.
// football: changes for the football version, as { speed, windup, sprint, extra }. By
//         default it runs at 0.88 speed, warns 0.06 s longer and has half the sprinters.
//         extra adds 'hold' players, as [x, z].
// holes:  missing pitch, as { x, z, rx, rz } ellipses, 16 at most. A hop clears
//         about 6 m. opens: 4 makes it give way 4 seconds in, after a warning.
// refs:   spell-casting referees, as [spell, x, z]. Spells are in sim.js.
// pads:    trampolines, as [x, z]. They throw you 4 m up and about 13 m on.
// mowers:  as [x0, z0, x1, z1, speed]. They drive back and forth between the ends.
// eased:   true = a gentle extra match early in the season, which football skips.
// dark:    true = defenders patrol with torches and only chase what they see.
// tilt:   { power, period }. The pitch tips a new way every period seconds.
import { SPRINT, PAD, inOutline } from './sim.js';

// sunHeight is in degrees, sunTurn in radians (0 is behind you, towards your own goal). clouds and wet run 0 to 1.
const day = { top: '#2a6fc4', horizon: '#bcd6ea', sun: '#fff0d8', sunPower: 4.2, ambient: 1.25, lamps: false, sunHeight: 47, sunTurn: 0.95, clouds: 0.45, wet: 0.15 };
const gold = { top: '#3f6fa8', horizon: '#f0bd8c', sun: '#ffd6a0', sunPower: 4.2, ambient: 1.3, lamps: false, sunHeight: 17, sunTurn: 2.5, clouds: 0.55, wet: 0.1 };
const dusk = { top: '#2b3468', horizon: '#dc9484', sun: '#ffc8a2', sunPower: 2.8, ambient: 1.55, lamps: true, sunHeight: 9, sunTurn: 3.7, clouds: 0.75, wet: 0.55 };
const night = { top: '#070d22', horizon: '#1b2a4c', sun: '#eef3ff', sunPower: 3.4, ambient: 1.1, lamps: true, night: true, sunHeight: 62, sunTurn: 0.7, clouds: 0.4, wet: 0.85 };
const black = { top: '#050914', horizon: '#142040', sun: '#9fb8f0', sunPower: 1.5, ambient: 1.9, lamps: false, night: true, led: 0.05, sunHeight: 40, sunTurn: 2.2, clouds: 0.3, wet: 0.5 };

const PLANS = [
  {
    name: 'Kickabout', tip: 'Swerve when a red ring appears. You bounce off players, so go around.', sky: day,
    ball: { x: 0, z: -4 }, press: 1, speed: 5.4, windup: 0.52,
    rows: [['chase', -24, [-5, 6]], ['hold', -34, [-13, 0, 13]], ['hold', -44, [-6, 6]]],
  },
  {
    name: 'Sunday league', tip: 'Green boots can outrun your roll. When they come from behind, burst or hop.', sky: gold,
    ball: { x: 4, z: 0 }, press: 1, sprint: 1, speed: 5.7, windup: 0.48, keeper: 2.6,
    rows: [['chase', -20, [-5, 7]], ['hold', -31, [-15, -5, 5, 15]], ['hold', -42, [-7, 0, 7]]],
  },
  {
    name: 'Midweek fixture', tip: 'Pick your gap in the line before you burst.', sky: day, eased: true,
    ball: { x: -4, z: 0 }, press: 1, sprint: 1, speed: 5.72, windup: 0.48, keeper: 2.6,
    rows: [['chase', -20, [-8, 6]], ['hold', -31, [-16, -6, 4, 14]], ['hold', -42, [-10, 0, 10]]],
  },
  {
    name: 'Under the lights', tip: 'One of them slides. Hop over the legs.', sky: night, eased: true,
    ball: { x: 3, z: 2 }, press: 1, sprint: 1, speed: 5.78, windup: 0.475, keeper: 2.65,
    rows: [['chase', -18, [-7, 6]], ['hold', -28, [-17, -6, 6, 17]], ['hold', -41, [-12, -4, 4, 12], [1]]],
  },
  {
    name: 'Cup replay', tip: 'When two close in, cut back the other way.', sky: dusk, eased: true,
    ball: { x: -5, z: 3 }, press: 1, sprint: 2, speed: 5.84, windup: 0.465, keeper: 2.75,
    rows: [['chase', -16, [-7, 6], [1]], ['hold', -27, [-17, -6, 6, 17]], ['hold', -41, [-15, -5, 5, 15], [2]]],
  },
  {
    name: 'Local derby', tip: 'Some of them slide. Hop over the legs.', sky: gold,
    ball: { x: -6, z: 4 }, press: 2, sprint: 2, speed: 5.9, windup: 0.46, keeper: 2.8,
    rows: [['chase', -14, [-8, 5], [0]], ['hold', -26, [-17, -6, 6, 17]], ['hold', -40, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Promotion push', tip: 'Roll straight between their feet to win back some burst.', sky: dusk,
    ball: { x: 6, z: 8 }, press: 2, sprint: 2, speed: 5.95, windup: 0.46, keeper: 2.9,
    rows: [['chase', -10, [-7, 8], [0]], ['hold', -20, [-18, -6, 6, 18]], ['hold', -32, [-9, 9]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Cup final', tip: 'Everyone is back. Save your burst for the box.', sky: night,
    ball: { x: 0, z: 12 }, press: 2, sprint: 3, speed: 6.2, windup: 0.43, keeper: 3.2,
    rows: [['chase', -4, [-9, 0, 9], [0, 2]], ['hold', -15, [-20, -7, 7, 20]], ['hold', -28, [-14, 0, 14], [1]], ['hold', -41, [-16, -8, 0, 8, 16], [2]]],
  },
  {
    name: 'Away day', tip: 'Three of them hunt you from the whistle. Keep changing direction.', sky: day,
    ball: { x: -8, z: 16 }, press: 2, sprint: 3, speed: 6.3, windup: 0.42, keeper: 3.3,
    rows: [['chase', -2, [-12, 0, 12], [1]], ['hold', -14, [-21, -7, 7, 21], [2]], ['hold', -28, [-16, -5, 5, 16], [0]], ['hold', -41, [-17, -8, 0, 8, 17], [1]]],
  },
  {
    name: 'Title decider', tip: 'They press in threes. Go wide and stretch the line.', sky: gold,
    ball: { x: 8, z: 20 }, press: 3, sprint: 3, speed: 6.4, windup: 0.41, keeper: 3.4,
    rows: [['chase', 0, [-10, 0, 10], [0, 2]], ['hold', -12, [-22, -11, 0, 11, 22], [2]], ['hold', -27, [-18, -6, 6, 18], [1]], ['hold', -41, [-18, -9, 0, 9, 18], [1, 3]]],
  },
  {
    name: 'European night', football: { sprint: 1, windup: 0.1 }, tip: 'Sliders in every line. Watch their feet.', sky: dusk,
    ball: { x: 0, z: 25 }, press: 3, sprint: 3, speed: 6.5, windup: 0.4, keeper: 3.5,
    rows: [['chase', 4, [-10, 0, 10], [0, 2]], ['hold', -8, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -24, [-21, -10, 0, 10, 21], [2]], ['hold', -40, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'World final', tip: 'Two full teams would be fairer.', sky: night,
    ball: { x: -5, z: 30 }, press: 3, sprint: 4, speed: 6.6, windup: 0.39, keeper: 3.6,
    rows: [['chase', 10, [-14, -5, 5, 14], [0, 3]], ['hold', -4, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -20, [-24, -14, -5, 5, 14, 24], [2, 3]], ['hold', -39, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'Pitch invasion', football: { sprint: 1, speed: 0.82, windup: 0.13 }, tip: 'The whole club is on. Good luck.', sky: night,
    ball: { x: 0, z: 36 }, press: 3, sprint: 2, speed: 6.6, windup: 0.4, keeper: 3.7,
    rows: [['chase', 13, [-16, -6, 6, 16], [0, 3]], ['hold', 3, [-24, -12, 0, 12, 24], [1, 3]], ['hold', -11, [-24, -14, -5, 5, 14, 24], [0, 5]], ['hold', -26, [-22, -11, 0, 11, 22], [2]], ['hold', -40, [-21, -14, -7, 0, 7, 14, 21], [1, 3, 5]]],
  },

  {
    name: 'Sinkhole', tip: 'Go round the hole, or hop across a narrow end.', sky: day,
    ball: { x: 0, z: 0 }, press: 1, sprint: 1, speed: 5.8, windup: 0.46, keeper: 2.8,
    holes: [{ x: 0, z: -19, rx: 9, rz: 5 }, { x: -20, z: -31, rx: 6, rz: 4 }, { x: 19, z: -34, rx: 6, rz: 4.5 }],
    rows: [['chase', -11, [-9, 9], [0]], ['hold', -29, [-8, 8]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Subsidence', tip: 'Bait a slide tackle at the edge and watch them drop.', sky: gold,
    ball: { x: -4, z: 8 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    holes: [{ x: -13, z: -6, rx: 6, rz: 4 }, { x: 7, z: -9, rx: 5, rz: 5 }, { x: 25, z: -14, rx: 6, rz: 3 }, { x: -4, z: -23, rx: 7, rz: 3.5 }, { x: -25, z: -27, rx: 5, rz: 5 }, { x: 15, z: -31, rx: 7, rz: 4 }],
    rows: [['chase', -3, [-3, 16], [0, 1]], ['hold', -17, [-15, 6, 17], [0]], ['hold', -30, [-13, 3]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Mind the gap', tip: 'The pitch has split. Get up to speed and hop.', sky: dusk,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.1,
    holes: [{ x: 0, z: -7, rx: 48, rz: 1.7 }, { x: 4, z: -33, rx: 48, rz: 1.6 }],
    rows: [['chase', 0, [-12, 12]], ['hold', -16, [-18, -6, 6, 18], [1, 2]], ['chase', -23, [0], [0]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Stepping stones', tip: 'More hole than pitch. The defenders hate it too.', sky: gold,
    ball: { x: 0, z: 14 }, press: 2, sprint: 2, speed: 6.1, windup: 0.44, keeper: 3.2,
    holes: [
      ...[-30, -15, 0, 15, 30].map((x) => ({ x, z: 1, rx: 5, rz: 2.2 })), ...[-22.5, -7.5, 7.5, 22.5].map((x) => ({ x, z: -9, rx: 5, rz: 2.4 })),
      ...[-30, -15, 0, 15, 30].map((x) => ({ x, z: -20, rx: 5, rz: 2.4 })), { x: -10, z: -31, rx: 6, rz: 2.6 }, { x: 10, z: -31, rx: 6, rz: 2.6 },
    ],
    rows: [['chase', -4, [-7, 7], [0]], ['hold', -14.5, [-15, 0, 15], [1]], ['hold', -26, [-14, 0, 14]], ['hold', -41, [-15, -5, 5, 15], [1, 2]]],
  },
  {
    name: 'Crumble zone', tip: 'Dark, cracked grass is about to go. Do not stand on it.', sky: night,
    ball: { x: 0, z: 16 }, press: 2, sprint: 2, speed: 6.2, windup: 0.43, keeper: 3.3,
    holes: [
      { x: -22, z: 2, rx: 6, rz: 4 }, { x: 22, z: -2, rx: 6, rz: 4 }, { x: 0, z: 5, rx: 6, rz: 3, opens: 2.4 }, { x: -9, z: -5, rx: 6, rz: 4, opens: 3.6 }, { x: 9, z: -9, rx: 6, rz: 4, opens: 4.4 },
      { x: -4, z: -18, rx: 7, rz: 3, opens: 5.6 }, { x: 17, z: -23, rx: 6, rz: 4, opens: 6.4 }, { x: -18, z: -25, rx: 6, rz: 4, opens: 7 }, { x: 3, z: -33, rx: 8, rz: 2.8, opens: 8 },
    ],
    rows: [['chase', -2, [-10, 0, 10], [0, 2]], ['hold', -14, [-18, 0, 18]], ['hold', -28, [-12, 0, 12], [1]], ['hold', -42, [-15, -5, 5, 15], [0, 3]]],
  },

  {
    name: 'Dark arts', tip: 'Stay in a referee\'s circle too long and you are cursed.', sky: dusk,
    ball: { x: 0, z: 8 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    refs: [['heavy', -7, -8], ['ice', 9, -24]],
    rows: [['chase', -4, [-12, 12], [0]], ['hold', -18, [-17, -5, 5, 17]], ['hold', -32, [-10, 2, 13]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Bent officials', tip: 'Purple reverses your steering. Leave the circle to break the spell.', sky: gold,
    ball: { x: -5, z: 14 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    refs: [['reverse', 0, -2], ['ice', -14, -20], ['heavy', 13, -22]],
    holes: [{ x: -13, z: -8, rx: 5, rz: 3.5 }, { x: 14, z: -10, rx: 5, rz: 3.5 }, { x: 0, z: -28, rx: 7, rz: 3 }],
    rows: [['chase', 1, [-12, 12], [0]], ['hold', -15, [-20, -4, 4, 20], [1]], ['hold', -32, [-14, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'The coven', tip: 'Five of them. Find the gaps between the circles.', sky: night,
    ball: { x: 0, z: 20 }, press: 2, sprint: 2, speed: 6.3, windup: 0.43, keeper: 3.4,
    refs: [['heavy', -10, 4], ['ice', 11, 0], ['reverse', 0, -14], ['ice', -16, -28], ['reverse', 16, -30]],
    holes: [{ x: -24, z: -10, rx: 6, rz: 4 }, { x: 24, z: -14, rx: 6, rz: 4 }, { x: 0, z: -30, rx: 6, rz: 3 }],
    rows: [['chase', 7, [-9, 9], [1]], ['hold', -8, [-15, -6, 6, 15], [1]], ['hold', -22, [-14, -5, 5, 14]], ['hold', -41, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    name: 'Home slope', tip: 'The whole pitch tips. The dial shows which way is down.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0, tilt: { power: 5, period: 4.5 },
    rows: [['chase', -4, [-10, 10], [0]], ['hold', -16, [-18, -6, 6, 18], [1]], ['hold', -29, [-12, 0, 12]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Slippery slope', tip: 'Now there is something to roll into. Steer uphill of the holes.', sky: gold,
    ball: { x: 6, z: 16 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2, tilt: { power: 5.5, period: 4 },
    holes: [{ x: -11, z: 0, rx: 6, rz: 4 }, { x: 13, z: -5, rx: 6, rz: 4 }, { x: -2, z: -17, rx: 6, rz: 3 }, { x: -22, z: -24, rx: 6, rz: 4 }, { x: 18, z: -28, rx: 6, rz: 4 }],
    rows: [['chase', 3, [0, 18], [0]], ['hold', -10, [-18, -2, 24], [1]], ['hold', -25, [-10, 0, 9]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Total collapse', tip: 'Slopes, sinkholes and sorcery. Everything at once.', sky: night,
    ball: { x: 0, z: 22 }, press: 2, sprint: 2, speed: 6.4, windup: 0.43, keeper: 3.4, tilt: { power: 6, period: 3.6 },
    refs: [['reverse', -8, -4], ['ice', 12, -14], ['heavy', -13, -30]],
    holes: [
      { x: -18, z: 8, rx: 6, rz: 4 }, { x: 17, z: 4, rx: 6, rz: 4 }, { x: 3, z: -8, rx: 5, rz: 3, opens: 4 }, { x: -20, z: -16, rx: 6, rz: 4 },
      { x: 0, z: -22, rx: 7, rz: 3, opens: 6.5 }, { x: 22, z: -26, rx: 6, rz: 4 }, { x: 8, z: -35, rx: 5, rz: 2.4, opens: 9 },
    ],
    rows: [['chase', 8, [-8, 0, 8], [0, 2]], ['hold', -5, [-19, 14]], ['hold', -17, [-9, 0, 9], [1]], ['hold', -29, [-6, 12]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    name: 'Boing', tip: 'Roll onto a trampoline to sail over their heads.', sky: day,
    ball: { x: 0, z: 6 }, press: 2, sprint: 1, speed: 5.9, windup: 0.46, keeper: 2.9,
    pads: [[0, -6], [-13, -9], [13, -9], [-7, -27], [7, -27]],
    rows: [['chase', -3, [-14, 14]], ['hold', -14, [-15, -10, -5, 0, 5, 10, 15]], ['hold', -33, [-12, -6, 0, 6, 12], [2]], ['hold', -43, [-8, 8]]],
  },
  {
    name: 'Long jump', tip: 'Far too wide to hop. Hit a trampoline at full speed.', sky: gold,
    ball: { x: 0, z: 14 }, press: 1, sprint: 1, speed: 5.9, windup: 0.46, keeper: 3.0,
    holes: [{ x: 0, z: -9.5, rx: 60, rz: 2.6 }, { x: 3, z: -31.5, rx: 60, rz: 2.6 }],
    pads: [[-15, -4], [0, -4], [15, -4], [-10, -26], [10, -26]],
    rows: [['chase', 1, [-8, 8]], ['hold', -19, [-20, -7, 7, 20]], ['hold', -42, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Bounce house', tip: 'Chain the bounces. You can steer a little in the air.', sky: dusk,
    ball: { x: -4, z: 18 }, press: 3, sprint: 1, speed: 6.2, windup: 0.44, keeper: 3.3,
    holes: [{ x: -14, z: 2, rx: 9, rz: 3.6 }, { x: 14, z: 0, rx: 9, rz: 3.6 }, { x: 0, z: -18, rx: 14, rz: 4 }, { x: -27, z: -22, rx: 5, rz: 4 }, { x: 27, z: -22, rx: 5, rz: 4 }],
    pads: [[-12, 9], [12, 7], [0, 1], [-8, -11], [8, -11], [0, -28], [-17, -29], [17, -29]],
    rows: [['chase', 8, [-3, 4], [1]], ['hold', -6, [-20, -4, 4, 20], [2]], ['hold', -26, [-12, -4, 4, 12]], ['hold', -37, [-10, -3, 3, 10], [0, 3]], ['hold', -43, [-6, 6]]],
  },

  {
    name: 'Fresh cut', tip: 'Mowers flatten everyone. Let one clear the way for you.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    mowers: [[-30, 0, 30, 0, 7], [30, -19, -30, -19, 8], [-24, -36, 24, -36, 7]],
    rows: [['chase', -5, [-8, 8], [0]], ['hold', -13, [-16, -5, 5, 16]], ['hold', -27, [-12, 0, 12], [1]], ['hold', -43, [-12, -4, 4, 12]]],
  },
  {
    name: 'Rush hour', tip: 'Cross each lane just behind a mower, never in front.', sky: gold,
    ball: { x: 5, z: 18 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    mowers: [[-31, 8, 31, 8, 9], [31, 4, -31, 4, 8], [-31, -10, 31, -10, 10], [31, -14, -31, -14, 9], [-31, -30, 31, -30, 11], [31, -34, -31, -34, 9], [-15, -20, -15, 0, 6], [15, 0, 15, -20, 6]],
    rows: [['chase', -2, [-9, 0, 9], [1]], ['hold', -20, [-18, -6, 6, 18], [1]], ['hold', -25, [-11, 0, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Cutting it fine', tip: 'Mowers, missing pitch and very little room for either.', sky: dusk,
    ball: { x: 0, z: 22 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.4,
    holes: [{ x: -20, z: 9, rx: 10, rz: 3 }, { x: 20, z: 7, rx: 10, rz: 3 }, { x: 0, z: -6, rx: 9, rz: 3, opens: 4 }, { x: -22, z: -18, rx: 9, rz: 3 }, { x: 18, z: -20, rx: 9, rz: 3 }, { x: -2, z: -31, rx: 7, rz: 2.4, opens: 8 }],
    mowers: [[-31, 15, 31, 15, 10], [0, 12, 0, 0, 5], [31, -12, -31, -12, 9], [-5, -28, -5, -14, 6], [31, -36, -31, -36, 11]],
    rows: [['chase', 5, [-7, 0, 7], [0]], ['hold', -9, [-18, 14], [0]], ['hold', -16, [-8, 4]], ['hold', -26, [-14, 0, 14], [1]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    name: 'Power cut', football: { extra: [[0, -6]] }, tip: 'Stay out of the torch beams. Bursting makes a noise.', sky: black, dark: true,
    ball: { x: 0, z: 10 }, press: 2, sprint: 1, speed: 6.4, windup: 0.42, keeper: 3.0,
    rows: [['hold', -8, [-12, 10]], ['hold', -20, [-18, 0, 17]], ['hold', -32, [-10, 1, 11]], ['hold', -42, [-14, 13]]],
  },
  {
    name: 'Search party', tip: 'Break their line of sight and they give up after a moment.', sky: black, dark: true,
    ball: { x: -6, z: 18 }, press: 2, sprint: 2, speed: 6.7, windup: 0.4, keeper: 3.3,
    holes: [{ x: 0, z: -2, rx: 7, rz: 4 }, { x: -20, z: -14, rx: 6, rz: 4 }, { x: 18, z: -26, rx: 7, rz: 4 }],
    rows: [['hold', 4, [-18, 0, 17], [1]], ['hold', -9, [-10, 10], [0]], ['hold', -20, [-14, 0, 13]], ['hold', -31, [-12, 3, 26], [1]], ['hold', -42, [-16, -6, 8, 18], [2]]],
  },
  {
    name: 'Last light', football: { sprint: 1, speed: 0.84, windup: 0.12 }, tip: 'Trampolines, mowers and torches. The way home.', sky: black, dark: true,
    ball: { x: 0, z: 26 }, press: 2, sprint: 1, speed: 6.8, windup: 0.4, keeper: 3.5,
    holes: [{ x: 0, z: -4, rx: 60, rz: 3.9 }, { x: -20, z: -24, rx: 7, rz: 4 }, { x: 20, z: -26, rx: 7, rz: 4 }],
    pads: [[-12, 3], [12, 3]], mowers: [[-31, 13, 31, 13, 7], [31, -31, -31, -31, 8]],
    rows: [['hold', 18, [-14, 13]], ['hold', 8, [-18, 0, 18], [1]], ['hold', -14, [-6, 8, 22], [0]], ['hold', -23, [-8, 6]], ['hold', -36, [-14, 0, 14], [1]], ['hold', -43, [-9, 9]]],
  },
];

// Spreads the sprinters evenly through the team, leaving out the sliders.
function pickSprinters(team, count, speed = SPRINT.speed) {
  const able = team.filter((d) => d.role !== 'ref' && !d.slide && d.z > -38);
  for (let k = 0; k < Math.min(count, able.length); k++) able[Math.floor(((k + 0.5) * able.length) / count)].sprint = speed;
  return team;
}

const SOCCER = PLANS.map(({ rows, speed, windup, keeper, sprint = 0, refs = [], ...level }) => ({
  ...level,
  defenders: [
    ...pickSprinters(rows.flatMap(([role, z, xs, slide = []]) => xs.map((x, i) => ({ role, x, z, speed: speed - (i % 3) * 0.1, windup, slide: slide.includes(i) }))), sprint),
    ...refs.map(([spell, x, z]) => ({ role: 'ref', spell, x, z, speed: 2.2, windup: 1 })),
    ...(keeper ? [{ role: 'keeper', x: 0, z: -51.6, speed: keeper, windup: windup - 0.08 }] : []),
  ],
}));

// The football game plays the same levels with its own names, no keeper, and a
// line of defenders along the goal line, since you can score anywhere on it.
const FOOTBALL_TEXT = {
  0: ['Backyard game', 'Roll side-on for speed. End over end it hops about.'],
  1: ['Friday night', 'Green boots can outrun your roll. When they come from behind, burst or hop.'],
  2: ['Homecoming', 'Some of them dive. Hop over them.'],
  3: ['Rivalry week', 'Roll straight between their feet to win back some burst.'],
  4: ['Bowl game', 'Hold burst in the air and you tighten into a spiral.'],
  5: ['Road trip', 'Three of them hunt you from the whistle. Keep changing direction.'],
  6: ['Division decider', 'They rush in threes. Go wide and stretch the line.'],
  7: ['Wild card', 'Divers in every line. Watch their feet.'],
  8: ['Championship', 'Two full teams would be fairer.'],
  9: ['Field storm', 'The whole roster is on. Good luck.'],
  16: ['Bent officials', 'Purple reverses your steering. Leave the circle to break the spell.'],
};
const GRIDIRON = SOCCER.filter((l) => !l.eased).map((level, i) => {
  const [name, tip] = FOOTBALL_TEXT[i] ?? [level.name, level.tip], field = level.defenders.filter((d) => d.role !== 'keeper' && d.z > -39), { speed, windup } = level.defenders[0];
  const thin = level.dark || level.mowers || i % 10 < 5, n = thin ? 5 : 7, line = Array.from({ length: n }, (_, k) => ({ role: 'hold', x: ((k + 0.5) / n - 0.5) * 60, z: -40.5, speed, windup, slide: k % 3 === 1 }));
  // The ball is a handful, so everyone is a touch slower and easier to read.
  const ease = { speed: 0.88, windup: 0.06, sprint: Math.ceil(field.filter((d) => d.sprint).length / 2), extra: [], ...level.football };
  const extra = ease.extra.map(([x, z]) => ({ role: 'hold', x, z, speed, windup, slide: false }));
  const eased = [...field, ...extra, ...line].map(({ sprint, ...d }) => (d.role === 'ref' ? d : { ...d, speed: d.speed * ease.speed, windup: d.windup + ease.windup })), defenders = pickSprinters(eased, ease.sprint, SPRINT.speed * 0.95);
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
  return { ...level, stars: out };
}
// i only varies the pattern. The eased matches take numbers after everyone else's, so adding them moved no other star.
const regular = SOCCER.filter((l) => !l.eased), spare = SOCCER.filter((l) => l.eased);
export const LEVELS = SOCCER.map((l) => placeStars(l, l.eased ? regular.length + spare.indexOf(l) : regular.indexOf(l), -46));
export const FOOTBALL = GRIDIRON.map((l, i) => placeStars(l, i, -38));

// Arcade: round 1 is one on one, and every round after it has one more defender. The same
// players keep their places from round to round, and they all get a little quicker. Past
// 30 the pitch is full, so from there only the speed goes up.
const FULL = 30, LINES = [-28, -16, -40, -22, -34, -10, -43];
export function arcadeRound(n, game) {
  const football = game === 'football', speed = (Math.min(6.6, 5.4 + n * 0.07) + Math.max(0, n - FULL) * 0.04) * (football ? 0.88 : 1), windup = Math.max(0.38, 0.52 - n * 0.008) + (football ? 0.06 : 0);
  const defenders = Array.from({ length: Math.min(n, FULL) }, (_, k) => {
    if (k === 3 && !football) return { role: 'keeper', x: 0, z: -51.6, speed: Math.min(3.7, 2.4 + n * 0.06), windup: windup - 0.08 };
    const d = { role: k % 5 === 0 && k < 20 ? 'chase' : 'hold', x: (((k * 0.618034 + 0.5) % 1) - 0.5) * 46, z: LINES[k % LINES.length], speed: speed - (k % 3) * 0.1, windup, slide: k % 5 === 4 };
    if (k % 6 === 5 && !d.slide) d.sprint = SPRINT.speed * (football ? 0.95 : 1); return d;
  });
  return { name: `Round ${n}`, tip: '', sky: [day, gold, dusk, night][Math.floor((n - 1) / 4) % 4], ball: { x: 0, z: 2 }, press: Math.min(3, 1 + Math.floor(n / 7)) , defenders };
}
