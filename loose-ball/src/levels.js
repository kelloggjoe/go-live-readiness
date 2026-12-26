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
// pads:    trampolines, as [x, z]. They throw you 4 m up and about 13 m on.
// decoys:  other balls the defenders fall for, as [x, z].
// portals: linked pairs, as [x, z, x2, z2]. Only the ball can use them.
// mowers:  as [x0, z0, x1, z1, speed]. They drive back and forth between the ends.
// dark:    true = defenders patrol with torches and only chase what they see.
// tilt:   { power, period }. The pitch tips a new way every period seconds.
const day = { top: '#2f8fd6', horizon: '#d9f0f7', sun: '#fff1d0', sunPower: 3.0, ambient: 1.5, lamps: false };
const gold = { top: '#3f78b5', horizon: '#ffd3a1', sun: '#ffcf8f', sunPower: 3.2, ambient: 1.3, lamps: false };
const dusk = { top: '#3a3f86', horizon: '#ff9d7a', sun: '#ffb08a', sunPower: 2.7, ambient: 1.35, lamps: true };
const night = { top: '#0a1230', horizon: '#263b6b', sun: '#e6efff', sunPower: 2.8, ambient: 1.1, lamps: true };

const black = { top: '#03050d', horizon: '#0a1020', sun: '#9fb4e8', sunPower: 0.45, ambient: 0.35, lamps: false };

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

  {
    chapter: 4, name: 'Boing', tip: 'Roll onto a trampoline to sail over their heads.', sky: day,
    ball: { x: 0, z: 6 }, press: 2, speed: 5.9, windup: 0.46, keeper: 2.9,
    pads: [[0, -6], [-13, -9], [13, -9], [-7, -27], [7, -27]],
    rows: [['chase', -3, [-14, 14]], ['hold', -14, [-15, -10, -5, 0, 5, 10, 15]], ['hold', -33, [-12, -6, 0, 6, 12], [2]], ['hold', -43, [-8, 8]]],
  },
  {
    chapter: 4, name: 'Long jump', tip: 'Far too wide to hop. Hit a trampoline at full speed.', sky: gold,
    ball: { x: 0, z: 14 }, press: 1, speed: 5.9, windup: 0.46, keeper: 3.0,
    holes: [{ x: 0, z: -9.5, rx: 60, rz: 3.4 }, { x: 3, z: -31.5, rx: 60, rz: 3.3 }],
    pads: [[-15, -4], [0, -4], [15, -4], [-10, -26], [10, -26]],
    rows: [['chase', 3, [-8, 8], [0]], ['hold', -19, [-20, -7, 7, 20]], ['hold', -42, [-15, -5, 5, 15], [1]]],
  },
  {
    chapter: 4, name: 'Bounce house', tip: 'Chain the bounces. You can steer a little in the air.', sky: dusk,
    ball: { x: -4, z: 18 }, press: 3, speed: 6.2, windup: 0.44, keeper: 3.3,
    holes: [{ x: -14, z: 2, rx: 9, rz: 3.6 }, { x: 14, z: 0, rx: 9, rz: 3.6 }, { x: 0, z: -18, rx: 14, rz: 4 }, { x: -27, z: -22, rx: 5, rz: 4 }, { x: 27, z: -22, rx: 5, rz: 4 }],
    pads: [[-12, 9], [12, 7], [0, 1], [-8, -11], [8, -11], [0, -28], [-17, -29], [17, -29]],
    rows: [['chase', 8, [-3, 4], [1]], ['hold', -6, [-20, -4, 4, 20], [2]], ['hold', -26, [-12, -4, 4, 12]], ['hold', -37, [-10, -3, 3, 10], [0, 3]], ['hold', -43, [-6, 6]]],
  },

  {
    chapter: 5, name: 'Spare balls', tip: 'You are the white one. They cannot tell unless you get close.', sky: day,
    ball: { x: 0, z: 10 }, press: 3, speed: 6.3, windup: 0.42, keeper: 3.2,
    decoys: [[-7, 0], [8, -6], [0, -20]],
    rows: [['chase', -5, [-12, -4, 4, 12], [1]], ['hold', -17, [-18, -6, 6, 18], [2]], ['hold', -30, [-12, 0, 12]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    chapter: 5, name: 'Which one?', tip: 'Knock a spare ball into space and slip past the other way.', sky: gold,
    ball: { x: -5, z: 18 }, press: 4, speed: 6.6, windup: 0.4, keeper: 3.4,
    decoys: [[-10, 8], [2, 7], [12, 2], [-14, -10], [6, -16], [-3, -28]],
    rows: [['chase', 4, [-15, -8, 0, 8, 15], [1, 3]], ['chase', -8, [-10, 10]], ['hold', -18, [-20, -10, 0, 10, 20], [2]], ['hold', -31, [-15, -5, 5, 15], [0]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },
  {
    chapter: 5, name: 'Ball pit', tip: 'Ten spare balls on a tipping pitch. Get lost in the crowd.', sky: night,
    ball: { x: 0, z: 22 }, press: 4, speed: 6.8, windup: 0.39, keeper: 3.5, tilt: { power: 5, period: 4 },
    decoys: [[-14, 14], [-5, 12], [6, 13], [15, 10], [-10, 0], [4, -3], [13, -10], [-6, -16], [8, -24], [-12, -30]],
    rows: [['chase', 6, [-16, -9, -3, 3, 9, 16], [0, 3]], ['chase', -7, [-12, 0, 12], [1]], ['hold', -18, [-20, -10, 0, 10, 20], [2]], ['hold', -31, [-15, -5, 5, 15], [0]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    chapter: 6, name: 'Shortcut', tip: 'Rings of the same colour are joined. Only you fit through.', sky: dusk,
    ball: { x: 0, z: 10 }, press: 2, speed: 6.2, windup: 0.43, keeper: 3.1,
    portals: [[-12, -4, 14, -26], [12, -4, -20, -36]],
    rows: [['chase', -2, [-5, 5], [0]], ['hold', -14, [-16, -8, 0, 8, 16], [2]], ['hold', -26, [-12, -4, 4]], ['hold', -41, [-12, -4, 4, 12], [1]]],
  },
  {
    chapter: 6, name: 'No way across', tip: 'Nothing jumps this. Find the ring.', sky: gold,
    ball: { x: 0, z: 16 }, press: 2, speed: 6.2, windup: 0.43, keeper: 3.2,
    holes: [{ x: 0, z: -8, rx: 70, rz: 6.5 }, { x: 0, z: -33, rx: 70, rz: 3.8 }],
    portals: [[-18, 5, 16, -21], [18, 5, -16, -21], [0, -24, 0, -42]],
    rows: [['chase', 6, [-8, 8], [1]], ['hold', 3, [-14, 0, 14]], ['hold', -20, [-9, 0, 9], [1]], ['hold', -26, [-6, 6]], ['hold', -43, [-12, -6, 6, 12], [0, 3]]],
  },
  {
    chapter: 6, name: 'Wrong door', tip: 'Some rings take you backwards. Remember the colours.', sky: night,
    ball: { x: 0, z: 24 }, press: 3, speed: 6.4, windup: 0.41, keeper: 3.4,
    holes: [{ x: 0, z: 6, rx: 70, rz: 4.5 }, { x: 0, z: -20, rx: 70, rz: 4.5 }],
    portals: [[-20, 14, 8, -5], [-7, 13, 28, 27], [7, 13, -14, -6], [20, 14, -28, 27], [-24, -11, 14, -31], [0, -12, 0, 30], [24, -11, -14, -31]],
    rows: [['chase', 15, [-13, 0, 13], [0, 2]], ['hold', -4, [-20, -6, 3, 20], [1]], ['hold', -11, [-12, 12]], ['hold', -30, [-6, 0, 6], [1]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    chapter: 7, name: 'Fresh cut', tip: 'Mowers flatten everyone. Let one clear the way for you.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    mowers: [[-30, 0, 30, 0, 7], [30, -19, -30, -19, 8], [-24, -36, 24, -36, 7]],
    rows: [['chase', -5, [-8, 8], [0]], ['hold', -13, [-16, -5, 5, 16]], ['hold', -27, [-12, 0, 12], [1]], ['hold', -43, [-12, -4, 4, 12]]],
  },
  {
    chapter: 7, name: 'Rush hour', tip: 'Cross each lane just behind a mower, never in front.', sky: gold,
    ball: { x: 5, z: 18 }, press: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    mowers: [[-31, 8, 31, 8, 9], [31, 4, -31, 4, 8], [-31, -10, 31, -10, 10], [31, -14, -31, -14, 9], [-31, -30, 31, -30, 11], [31, -34, -31, -34, 9], [-15, -20, -15, 0, 6], [15, 0, 15, -20, 6]],
    rows: [['chase', -2, [-9, 0, 9], [1]], ['hold', -20, [-18, -6, 6, 18], [1]], ['hold', -25, [-11, 0, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    chapter: 7, name: 'Cutting it fine', tip: 'Mowers, missing pitch and very little room for either.', sky: dusk,
    ball: { x: 0, z: 22 }, press: 2, speed: 6.2, windup: 0.44, keeper: 3.4,
    holes: [{ x: -20, z: 9, rx: 10, rz: 3 }, { x: 20, z: 7, rx: 10, rz: 3 }, { x: 0, z: -6, rx: 9, rz: 3, opens: 4 }, { x: -22, z: -18, rx: 9, rz: 3 }, { x: 18, z: -20, rx: 9, rz: 3 }, { x: -2, z: -31, rx: 7, rz: 2.4, opens: 8 }],
    mowers: [[-31, 15, 31, 15, 10], [0, 12, 0, 0, 5], [31, -12, -31, -12, 9], [-5, -28, -5, -14, 6], [31, -36, -31, -36, 11]],
    rows: [['chase', 5, [-7, 0, 7], [0]], ['hold', -9, [-18, 14], [0]], ['hold', -16, [-8, 4]], ['hold', -26, [-14, 0, 14], [1]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },

  {
    chapter: 8, name: 'Power cut', tip: 'Stay out of the torch beams. Bursting makes a noise.', sky: black, dark: true,
    ball: { x: 0, z: 10 }, press: 2, speed: 6.4, windup: 0.42, keeper: 3.0,
    rows: [['hold', -8, [-12, 10]], ['hold', -20, [-18, 0, 17]], ['hold', -32, [-10, 1, 11]], ['hold', -42, [-14, 13]]],
  },
  {
    chapter: 8, name: 'Search party', tip: 'Break their line of sight and they give up after a moment.', sky: black, dark: true,
    ball: { x: -6, z: 18 }, press: 2, speed: 6.7, windup: 0.4, keeper: 3.3,
    holes: [{ x: 0, z: -2, rx: 7, rz: 4 }, { x: -20, z: -14, rx: 6, rz: 4 }, { x: 18, z: -26, rx: 7, rz: 4 }],
    rows: [['hold', 4, [-18, 0, 17], [1]], ['hold', -9, [-10, 10], [0]], ['hold', -20, [-14, 0, 13]], ['hold', -31, [-12, 3, 26], [1]], ['hold', -42, [-16, -6, 8, 18], [2]]],
  },
  {
    chapter: 8, name: 'Last light', tip: 'Trampolines, wormholes, mowers and torches. The way home.', sky: black, dark: true,
    ball: { x: 0, z: 26 }, press: 2, speed: 6.8, windup: 0.4, keeper: 3.5,
    holes: [{ x: 0, z: -4, rx: 60, rz: 3.9 }, { x: -20, z: -24, rx: 7, rz: 4 }, { x: 20, z: -26, rx: 7, rz: 4 }],
    pads: [[-12, 3], [12, 3]], portals: [[25, 8, -16, -14]], mowers: [[-31, 13, 31, 13, 7], [31, -31, -31, -31, 8]],
    rows: [['hold', 18, [-14, 13]], ['hold', 8, [-18, 0, 18], [1]], ['hold', -14, [-6, 8, 22], [0]], ['hold', -23, [-8, 6]], ['hold', -36, [-14, 0, 14], [1]], ['hold', -43, [-9, 9]]],
  },
];

export const CHAPTERS = ['Season', 'Fallen pitch', 'Bad referees', 'Tipping point', 'Trampolines', 'Multiball', 'Wormholes', 'Mowers', 'Lights out'];

export const LEVELS = PLANS.map(({ rows, speed, windup, keeper, refs = [], ...level }) => ({
  chapter: 0,
  ...level,
  defenders: [
    ...rows.flatMap(([role, z, xs, slide = []]) => xs.map((x, i) => ({ role, x, z, speed: speed - (i % 3) * 0.1, windup, slide: slide.includes(i) }))),
    ...refs.map(([spell, x, z]) => ({ role: 'ref', spell, x, z, speed: 2.2, windup: 1 })),
    ...(keeper ? [{ role: 'keeper', x: 0, z: -51.6, speed: keeper, windup: windup - 0.08 }] : []),
  ],
}));

// The football game plays the same levels with its own names, no keeper, and a
// line of defenders along the goal line, since you can score anywhere on it.
const FOOTBALL_TEXT = {
  0: ['Backyard game', 'Roll side-on for speed. End over end it hops about.'],
  1: ['Friday night', 'Reach the end zone anywhere along the line.'],
  2: ['Homecoming', 'Some of them dive. Hop over them.'],
  3: ['Rivalry week', 'Roll straight between their feet to win back some burst.'],
  4: ['Bowl game', 'Hold burst in the air and you tighten into a spiral.'],
  5: ['Road trip', 'Three of them hunt you from the whistle. Keep changing direction.'],
  6: ['Division decider', 'They rush in threes. Go wide and stretch the line.'],
  7: ['Wild card', 'Divers in every line. Watch their feet.'],
  8: ['Championship', 'Two full teams would be fairer.'],
  9: ['Field storm', 'The whole roster is on. Good luck.'],
  16: ['Bent officials', 'Purple reverses your steering. Leave the circle to break the spell.'],
  24: ['Loose balls', 'You are the brown one. They cannot tell unless you get close.'],
};
export const FOOTBALL = LEVELS.map((level, i) => {
  const [name, tip] = FOOTBALL_TEXT[i] ?? [level.name, level.tip], field = level.defenders.filter((d) => d.role !== 'keeper' && d.z > -39), { speed, windup } = level.defenders[0];
  const n = level.dark || i % 10 < 5 ? 5 : 7, line = Array.from({ length: n }, (_, k) => ({ role: 'hold', x: ((k + 0.5) / n - 0.5) * 60, z: -40.5, speed, windup, slide: k % 3 === 1 }));
  // The ball is a handful, so everyone is a touch slower and easier to read.
  const defenders = [...field, ...line].map((d) => (d.role === 'ref' ? d : { ...d, speed: d.speed * 0.88, windup: d.windup + 0.06 }));
  return { ...level, name, tip, defenders, press: Math.max(1, level.press - 1) };
});
