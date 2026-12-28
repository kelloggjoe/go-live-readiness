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
// added:   when the match joined the season (1, 2...), if it was not there at the start. Football skips
//          these, and saved stars and times find their new places by it. See main.js.
// boss:    one giant, as [kind, x, z, speed, windup, spell]. Kinds are in sim.js.
// hunter:  a mower that comes after you, as [x, z, speed, size].
// sprinklers: as [x, z]. They come on in turn and leave the grass slick.
// gk:      what kind of goalkeeper: 'line', 'rush', 'dive', or '' for an ordinary one. Left out, they take turns.
// dark:    true = defenders patrol with torches and only chase what they see.
// tilt:   { power, period }. The pitch tips a new way every period seconds.

// sunHeight is in degrees, sunTurn in radians (0 is behind you, towards your own goal). clouds and wet run 0 to 1.
export const day = { top: '#2a6fc4', horizon: '#bcd6ea', sun: '#fff0d8', sunPower: 4.2, ambient: 1.25, lamps: false, sunHeight: 47, sunTurn: 0.95, clouds: 0.45, wet: 0.15 };
export const gold = { top: '#3f6fa8', horizon: '#f0bd8c', sun: '#ffd6a0', sunPower: 4.2, ambient: 1.3, lamps: false, sunHeight: 17, sunTurn: 2.5, clouds: 0.55, wet: 0.1 };
export const dusk = { top: '#2b3468', horizon: '#dc9484', sun: '#ffc8a2', sunPower: 2.8, ambient: 1.55, lamps: true, sunHeight: 9, sunTurn: 3.7, clouds: 0.75, wet: 0.55 };
export const night = { top: '#070d22', horizon: '#1b2a4c', sun: '#eef3ff', sunPower: 3.4, ambient: 1.1, lamps: true, night: true, sunHeight: 62, sunTurn: 0.7, clouds: 0.4, wet: 0.85 };
const black = { top: '#050914', horizon: '#142040', sun: '#9fb8f0', sunPower: 1.5, ambient: 1.9, lamps: false, night: true, led: 0.05, sunHeight: 40, sunTurn: 2.2, clouds: 0.3, wet: 0.5 };

// Shorthand for holes: a line of them across the pitch at z, and a ring of n, r metres from x, z, with some left out.
const line = (xs, z, rx, rz, opens) => xs.map((x) => ({ x, z, rx, rz, ...(opens ? { opens } : {}) }));
const ring = (n, r, x, z, rx, rz, gaps = []) => Array.from({ length: n }, (_, i) => i).filter((i) => !gaps.includes(i)).map((i) => ({ x: x + Math.sin((i / n) * Math.PI * 2) * r, z: z + Math.cos((i / n) * Math.PI * 2) * r, rx, rz }));

// The order the season is played in, a list for each chapter. Nothing turns up before the chapter that is about it,
// and every chapter starts with its gentlest match. How hard a match may be at each point is EASE in levels.js.
export const SEASON = [
  ['Jumpers for goalposts', 'Back garden', 'Lunch break', 'School sports day', 'New gloves', 'Evening fives', 'Park rules', 'Village green', 'Kickabout', 'Works league', 'Midweek fixture', 'Evening kick-off', 'Muddy knees', 'Under the lights', 'Friendly abroad', 'First fast one', 'Testimonial'],
  ['Sunday league', 'Bank holiday', 'Cup replay', 'Local derby', 'Pre-season tour', 'Relegation battle', 'Transfer window', 'Promotion push', 'Semi-final', 'Extra time', 'Cup final', 'Away day', 'Big Norman'],
  ['Soft ground', 'Sinkhole', 'Tightrope', 'Potholes', 'Subsidence', 'Doughnut', 'Zigzag', 'Countdown', 'Trapdoor', 'Crumble zone', 'Swiss cheese', 'The moat', "No man's land", 'Stepping stones', 'Mind the gap', 'Fault lines', 'Thunderfoot'],
  ['Trainee referee', 'Card happy', 'Wrong way round', 'The corridor', 'Dark arts', 'Black ice', 'Seance', 'Cursed corners', 'Extra officials', 'Bent officials', 'The coven', 'Dead weight', 'Thin ice', 'The head referee'],
  ['Gentle lean', 'Seasick', 'Home slope', 'Ridge run', 'Bagatelle', 'Rolling boil', 'Slippery slope', 'Uphill battle', 'Avalanche', 'Landslide', 'Crosswind', 'Total collapse', 'Heavyweight'],
  ['Sunday mowing', 'Lawn order', 'Fresh cut', 'Crossfire', 'Stripes', 'Off the line', 'Harvest time', 'Buzz cut', 'Carousel', 'Garden hose', 'Sprinklers on', 'Morning dew', 'Water break', 'Car wash', 'Slip road', 'Tip over', 'Union rules', 'The motorway', 'Gridlock', 'Cutting it fine', 'Flash flood', 'Rush hour', 'Wet weather', 'The groundsman'],
  ['Top of the table', 'Title decider', 'Group stage', 'Quarter-final', 'European night', 'World final', 'Pitch invasion'],
  ['Bouncy mat', 'Springboard', 'Hopscotch', 'Boing', 'Crash mat', 'Bouncy castle', 'Moon landing', 'Air mail', 'Rebound', 'Island hopping', 'Scenic route', 'Long jump', 'Bounce house', 'Leap of faith', 'Skyscraper'],
  ['Lights out', 'Power cut', 'Pitch black', 'Dead of night', 'Cat burglar', 'Night shift', 'Tiptoe', 'Prowlers', 'Shadow play', 'Witching hour', 'Sleepwalk', 'Stakeout', 'Search party', 'Last light', 'The lighthouse'],
];

// The matches themselves, in no order that matters to the season. Football plays the ones without 'added' in this order.
export const PLANS = [
  {
    name: 'Jumpers for goalposts', tip: 'One defender, one goal. Roll round him.', sky: day, added: 5,
    ball: { x: 0, z: -12 }, press: 1, speed: 4.4, windup: 0.7,
    rows: [['hold', -30, [0]]],
  },
  {
    name: 'Back garden', tip: 'Two of them now. Go where they are not.', sky: gold, added: 5,
    ball: { x: 3, z: -10 }, press: 1, speed: 4.6, windup: 0.68,
    rows: [['hold', -27, [-7]], ['hold', -38, [7]]],
  },
  {
    name: 'Lunch break', tip: 'Hold burst to get away, then let it fill up again.', sky: day, added: 5,
    ball: { x: -3, z: -8 }, press: 1, speed: 4.7, windup: 0.66,
    rows: [['chase', -26, [6]], ['hold', -36, [-9, 9]]],
  },
  {
    name: 'School sports day', tip: 'Turn late. They cannot stop as fast as you can.', sky: day, added: 5,
    ball: { x: 0, z: -6 }, press: 1, speed: 4.8, windup: 0.64,
    rows: [['chase', -24, [-6]], ['hold', -33, [-11, 11]], ['hold', -43, [0]]],
  },
  {
    name: 'New gloves', tip: 'Your first goalkeeper. Aim for a corner.', sky: gold, added: 5,
    ball: { x: 2, z: -6 }, press: 1, speed: 4.85, windup: 0.62, keeper: 1.8,
    rows: [['chase', -25, [7]], ['hold', -34, [-9, 9]]],
  },
  {
    name: 'Soft ground', tip: 'Mind the hole. You can hop across it.', sky: day, added: 5,
    ball: { x: 0, z: -6 }, press: 1, speed: 4.9, windup: 0.61,
    holes: [{ x: 0, z: -22, rx: 5, rz: 2.6 }],
    rows: [['chase', -14, [-13]], ['hold', -33, [-12, 0, 12]]],
  },
  {
    name: 'Evening fives', tip: 'Wait for the red ring, then swerve.', sky: dusk, added: 5,
    ball: { x: -4, z: -5 }, press: 1, speed: 5, windup: 0.6, keeper: 2,
    rows: [['chase', -23, [6]], ['hold', -32, [-12, 0, 12]]],
  },
  {
    name: 'Garden hose', tip: 'Wet grass is slippery. For them too.', sky: day, added: 5,
    ball: { x: 0, z: -4 }, press: 1, speed: 5.05, windup: 0.59,
    sprinklers: [[-7, -20], [8, -31]],
    rows: [['chase', -23, [-8]], ['hold', -34, [-11, 0, 11]]],
  },
  {
    name: 'Park rules', tip: 'Burst down the wing and cut inside.', sky: gold, added: 5,
    ball: { x: 5, z: -4 }, press: 1, speed: 5.15, windup: 0.57, keeper: 2,
    rows: [['chase', -23, [-5]], ['hold', -33, [-13, 0, 13]], ['hold', -44, [6]]],
  },
  {
    name: 'Kickabout', tip: 'Swerve when a red ring appears. You bounce off players, so go around.', sky: day,
    ball: { x: 0, z: -4 }, press: 1, speed: 5.4, windup: 0.52,
    rows: [['chase', -24, [-5, 6]], ['hold', -34, [-13, 0, 13]], ['hold', -44, [-6, 6]]],
  },
  {
    name: 'Village green', tip: 'Look for the widest gap, not the nearest.', sky: day, added: 5,
    ball: { x: 3, z: -3 }, press: 1, speed: 5.35, windup: 0.53, keeper: 2.1,
    rows: [['chase', -22, [-6, 7]], ['hold', -33, [-12, 0, 12]]],
  },
  {
    name: 'Muddy knees', tip: 'One of them slides. Hop over the legs.', sky: dusk, added: 5,
    ball: { x: -3, z: -3 }, press: 1, speed: 5.3, windup: 0.54, keeper: 2.1,
    rows: [['chase', -22, [6]], ['hold', -32, [-13, 0, 13], [1]], ['hold', -42, [-6, 6]]],
  },
  {
    name: 'Bouncy mat', tip: 'Roll onto the trampoline and sail over them.', sky: day, added: 5,
    ball: { x: 0, z: -2 }, press: 1, speed: 5.35, windup: 0.53, keeper: 2.1,
    pads: [[0, -14]],
    rows: [['chase', -20, [-9, 9]], ['hold', -31, [-13, 0, 13]]],
  },
  {
    name: 'Trainee referee', tip: 'Do not hang about in the orange circle.', sky: gold, added: 5,
    ball: { x: 4, z: -2 }, press: 1, speed: 5.35, windup: 0.53, keeper: 2.2,
    refs: [['heavy', -9, -19]],
    rows: [['chase', -21, [-7]], ['hold', -32, [-14, 0, 14]], ['hold', -43, [-6, 6]]],
  },
  {
    name: 'First fast one', tip: 'Green boots are quick. Burst when he comes from behind.', sky: day, added: 5,
    ball: { x: -4, z: -2 }, press: 1, sprint: 1, speed: 5.4, windup: 0.52, keeper: 2.2,
    rows: [['chase', -21, [6]], ['hold', -32, [-13, 0, 13]], ['hold', -42, [-6, 6]]],
  },
  {
    name: 'Sunday mowing', tip: 'The mower goes back and forth. Cross behind it.', sky: day, added: 5,
    ball: { x: 0, z: -1 }, press: 1, speed: 5.4, windup: 0.52, keeper: 2.2,
    mowers: [[-14, -25, 14, -25, 4]],
    rows: [['chase', -20, [-7]], ['hold', -33, [-13, 0, 13]], ['hold', -43, [-6, 6]]],
  },
  {
    name: 'Works league', tip: 'Get past the first one and keep going.', sky: gold, added: 5,
    ball: { x: 4, z: -1 }, press: 1, speed: 5.45, windup: 0.53, keeper: 2.2,
    rows: [['chase', -20, [6]], ['hold', -31, [-14, 0, 14]], ['hold', -42, [-7, 7]]],
  },
  {
    name: 'Testimonial', tip: 'A proper crowd. Give them a goal.', sky: night, added: 5,
    ball: { x: 0, z: 0 }, press: 1, sprint: 1, speed: 5.5, windup: 0.52, keeper: 2.4,
    rows: [['chase', -20, [-6, 6]], ['hold', -31, [-14, 0, 14]], ['hold', -42, [-6, 6]]],
  },
  {
    name: 'Sunday league', tip: 'Green boots can outrun your roll. When they come from behind, burst or hop.', sky: gold,
    ball: { x: 4, z: 0 }, press: 1, sprint: 1, speed: 5.7, windup: 0.48, keeper: 2.6,
    rows: [['chase', -20, [-5, 7]], ['hold', -31, [-15, -5, 5, 15]], ['hold', -42, [-7, 0, 7]]],
  },
  {
    name: 'Midweek fixture', tip: 'Pick your gap in the line before you burst.', sky: day, added: 1,
    ball: { x: -4, z: 0 }, press: 1, sprint: 1, speed: 5.72, windup: 0.48, keeper: 2.6,
    rows: [['chase', -20, [-8, 6]], ['hold', -31, [-16, -6, 4, 14]], ['hold', -42, [-10, 0, 10]]],
  },
  {
    name: 'Evening kick-off', tip: 'The middle is crowded. Try the wing.', sky: dusk, added: 5,
    ball: { x: 5, z: 1 }, press: 1, sprint: 1, speed: 5.74, windup: 0.48, keeper: 2.6,
    rows: [['chase', -19, [-7, 5]], ['hold', -30, [-16, -5, 5, 16]], ['hold', -42, [-9, 0, 9]]],
  },
  {
    name: 'Under the lights', tip: 'One of them slides. Hop over the legs.', sky: night, added: 1,
    ball: { x: 3, z: 2 }, press: 1, sprint: 1, speed: 5.78, windup: 0.475, keeper: 2.65,
    rows: [['chase', -18, [-7, 6]], ['hold', -28, [-17, -6, 6, 17]], ['hold', -41, [-12, -4, 4, 12], [1]]],
  },
  {
    name: 'Friendly abroad', tip: 'Slow down to let one run past you.', sky: day, added: 5,
    ball: { x: -3, z: 2 }, press: 1, sprint: 1, speed: 5.8, windup: 0.47, keeper: 2.7,
    rows: [['chase', -18, [-6, 7]], ['hold', -28, [-16, -5, 6, 17], [2]], ['hold', -41, [-11, 0, 11]]],
  },
  {
    name: 'Cup replay', tip: 'When two close in, cut back the other way.', sky: dusk, added: 1,
    ball: { x: -5, z: 3 }, press: 1, sprint: 2, speed: 5.84, windup: 0.465, keeper: 2.75,
    rows: [['chase', -16, [-7, 6], [1]], ['hold', -27, [-17, -6, 6, 17]], ['hold', -41, [-15, -5, 5, 15], [2]]],
  },
  {
    name: 'Bank holiday', tip: 'Watch who crouches. He is about to slide.', sky: gold, added: 5,
    ball: { x: 4, z: 3 }, press: 1, sprint: 2, speed: 5.86, windup: 0.465, keeper: 2.75,
    rows: [['chase', -16, [-6, 7]], ['hold', -27, [-17, -6, 6, 17], [1]], ['hold', -41, [-12, -4, 4, 12], [2]]],
  },
  {
    name: 'Local derby', tip: 'Some of them slide. Hop over the legs.', sky: gold,
    ball: { x: -6, z: 4 }, press: 2, sprint: 2, speed: 5.9, windup: 0.46, keeper: 2.8,
    rows: [['chase', -14, [-8, 5], [0]], ['hold', -26, [-17, -6, 6, 17]], ['hold', -40, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Relegation battle', tip: 'Two come at once now. Split them, then go through.', sky: day, added: 5,
    ball: { x: 0, z: 4 }, press: 2, sprint: 2, speed: 5.9, windup: 0.46, keeper: 2.8,
    rows: [['chase', -14, [-7, 7]], ['hold', -26, [-17, -6, 6, 17], [2]], ['hold', -40, [-13, -4, 4, 13]]],
  },
  {
    name: 'Promotion push', gk: 'rush', tip: 'Roll straight between their feet to win back some burst.', sky: dusk,
    ball: { x: 6, z: 8 }, press: 2, sprint: 2, speed: 5.95, windup: 0.48, keeper: 2.9,
    rows: [['chase', -10, [-7, 8], [0]], ['hold', -20, [-18, -6, 6, 18]], ['hold', -32, [-9, 9]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Transfer window', tip: 'New faces, same red rings.', sky: gold, added: 5,
    ball: { x: -6, z: 8 }, press: 2, sprint: 2, speed: 5.98, windup: 0.455, keeper: 2.9,
    rows: [['chase', -9, [-8, 7], [1]], ['hold', -20, [-18, -6, 6, 18]], ['hold', -32, [-10, 10], [0]], ['hold', -42, [-13, -4, 4, 13]]],
  },
  {
    name: 'Semi-final', tip: 'Save some burst for the last line.', sky: dusk, added: 5,
    ball: { x: 4, z: 10 }, press: 2, sprint: 2, speed: 6.05, windup: 0.45, keeper: 3,
    rows: [['chase', -7, [-8, 8], [0]], ['hold', -18, [-19, -6, 6, 19]], ['hold', -30, [-12, 0, 12], [1]], ['hold', -42, [-13, -4, 4, 13]]],
  },
  {
    name: 'Extra time', tip: 'They are tired. So are you.', sky: night, added: 5,
    ball: { x: -4, z: 11 }, press: 2, sprint: 2, speed: 6.12, windup: 0.44, keeper: 3.1,
    rows: [['chase', -6, [-9, 8], [1]], ['hold', -17, [-19, -6, 6, 19], [0]], ['hold', -29, [-13, 0, 13]], ['hold', -41, [-15, -5, 5, 15], [2]]],
  },
  {
    name: 'Cup final', gk: 'line', tip: 'Everyone is back. Save your burst for the box.', sky: night,
    ball: { x: 0, z: 12 }, press: 2, sprint: 3, speed: 6.2, windup: 0.43, keeper: 3.2,
    rows: [['chase', -4, [-9, 0, 9], [0, 2]], ['hold', -15, [-20, -7, 7, 20]], ['hold', -28, [-14, 0, 14], [1]], ['hold', -41, [-16, -8, 0, 8, 16], [2]]],
  },
  {
    name: 'Pre-season tour', tip: 'A bit of a rest. Enjoy the sun.', sky: day, added: 5,
    ball: { x: 6, z: 12 }, press: 2, sprint: 2, speed: 6.05, windup: 0.45, keeper: 3,
    rows: [['chase', -5, [-9, 9]], ['hold', -17, [-19, -6, 6, 19], [1]], ['hold', -30, [-13, 0, 13]], ['hold', -42, [-12, -4, 4, 12]]],
  },
  {
    name: 'Away day', gk: '', tip: 'Two of them hunt you from the whistle. Keep changing direction.', sky: day,
    ball: { x: -8, z: 16 }, press: 2, sprint: 3, speed: 6.18, windup: 0.435, keeper: 3.3,
    rows: [['chase', -2, [-11, 11], [1]], ['hold', -14, [-21, -7, 7, 21], [2]], ['hold', -28, [-16, -5, 5, 16], [0]], ['hold', -41, [-17, -8, 0, 8, 17], [1]]],
  },
  {
    name: 'Top of the table', gk: '', tip: 'Draw them to one side, then switch.', sky: dusk, added: 5,
    ball: { x: -6, z: 18 }, press: 2, sprint: 3, speed: 6.22, windup: 0.43, keeper: 3.3,
    rows: [['chase', -1, [-10, 10], [1]], ['hold', -13, [-21, -7, 7, 21], [1]], ['hold', -28, [-17, -6, 6, 17], [2]], ['hold', -41, [-16, -8, 0, 8, 16], [3]]],
  },
  {
    name: 'Title decider', gk: 'line', tip: 'Two hunt you while the rest hold. Go wide and stretch the line.', sky: gold,
    ball: { x: 8, z: 20 }, press: 2, sprint: 3, speed: 6.26, windup: 0.43, keeper: 3.4,
    rows: [['chase', 0, [-10, 10], [0]], ['hold', -12, [-22, -11, 0, 11, 22], [2]], ['hold', -27, [-18, -6, 6, 18], [1]], ['hold', -41, [-18, -9, 0, 9, 18], [1, 3]]],
  },
  {
    name: 'Group stage', gk: '', tip: 'Two full lines behind them. Never run straight at them.', sky: night, added: 5,
    ball: { x: 5, z: 20 }, press: 2, sprint: 3, speed: 6.3, windup: 0.425, keeper: 3.4,
    rows: [['chase', 1, [-9, 11], [1]], ['hold', -11, [-21, -7, 7, 21], [0]], ['hold', -26, [-18, -6, 6, 18], [2]], ['hold', -41, [-18, -9, 0, 9, 18], [1, 3]]],
  },
  {
    name: 'European night', gk: 'rush', football: { sprint: 1, windup: 0.1 }, tip: 'Sliders in every line. Watch their feet.', sky: dusk,
    ball: { x: 0, z: 25 }, press: 3, sprint: 3, speed: 6.35, windup: 0.42, keeper: 3.5,
    rows: [['chase', 4, [-10, 0, 10], [0, 2]], ['hold', -8, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -24, [-21, -10, 0, 10, 21], [2]], ['hold', -40, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'Quarter-final', gk: 'rush', tip: 'Every line has a slider. Keep your hops short.', sky: gold, added: 5,
    ball: { x: -4, z: 25 }, press: 2, sprint: 3, speed: 6.4, windup: 0.415, keeper: 3.5,
    rows: [['chase', 5, [-10, 10], [1]], ['hold', -8, [-22, -11, 0, 11, 22], [2]], ['hold', -24, [-19, -7, 7, 19], [1]], ['hold', -40, [-19, -11, -4, 4, 11, 19], [1, 4]]],
  },
  {
    name: 'World final', gk: 'line', tip: 'Two full teams would be fairer.', sky: night,
    ball: { x: -5, z: 30 }, press: 2, sprint: 4, speed: 6.45, windup: 0.41, keeper: 3.6,
    rows: [['chase', 10, [-14, -5, 5, 14], [0, 3]], ['hold', -4, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -20, [-24, -14, -5, 5, 14, 24], [2, 3]], ['hold', -39, [-20, -12, -4, 4, 12, 20], [1, 4]]],
  },
  {
    name: 'Pitch invasion', football: { sprint: 1, speed: 0.82, windup: 0.13 }, tip: 'The whole club is on. Good luck.', sky: night,
    ball: { x: 0, z: 36 }, press: 3, sprint: 2, speed: 6.45, windup: 0.415, keeper: 3.7,
    rows: [['chase', 13, [-16, -6, 6, 16], [0, 3]], ['hold', 3, [-24, -12, 0, 12, 24], [1, 3]], ['hold', -11, [-24, -14, -5, 5, 14, 24], [0, 5]], ['hold', -26, [-22, -11, 0, 11, 22], [2]], ['hold', -40, [-21, -14, -7, 0, 7, 14, 21], [1, 3, 5]]],
  },
  {
    name: 'Big Norman', added: 3, tip: 'He fills the whole goal. Look at the gap between his legs.', sky: gold,
    ball: { x: 0, z: 12 }, press: 1, sprint: 1, speed: 6, windup: 0.46, boss: ['wall', 0, -51, 1.8, 0.72],
    rows: [['chase', -10, [-9, 9]], ['hold', -21, [-15, 0, 15]], ['hold', -34, [-10, 10]]],
  },

  // Missing pitch.
  {
    name: 'Sinkhole', tip: 'Go round the hole, or hop across a narrow end.', sky: day,
    ball: { x: 0, z: 0 }, press: 1, sprint: 1, speed: 5.8, windup: 0.46, keeper: 2.8,
    holes: [{ x: 0, z: -19, rx: 9, rz: 5 }, { x: -20, z: -31, rx: 6, rz: 4 }, { x: 19, z: -34, rx: 6, rz: 4.5 }],
    rows: [['chase', -11, [-9, 9], [0]], ['hold', -29, [-8, 8]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Potholes', added: 2, tip: 'Small holes, lots of them. Weave, or skip across the tops.', sky: day,
    ball: { x: 0, z: 4 }, press: 1, sprint: 1, speed: 5.85, windup: 0.46, keeper: 2.8,
    holes: [...line([-22, -8, 6, 20], -5, 2.6, 2), ...line([-15, 0, 14], -13, 2.6, 2), ...line([-24, -8, 8, 24], -21, 2.6, 2), ...line([-16, 1, 16], -29, 2.6, 2), ...line([-7, 9], -37, 2.4, 1.8)],
    rows: [['chase', -9, [-8, 9]], ['hold', -25, [-16, 0, 16], [1]], ['hold', -42, [-13, -4, 4, 13], [2]]],
  },
  {
    name: 'Tightrope', added: 2, tip: 'One narrow strip down the middle. Do not look down.', sky: day,
    ball: { x: 0, z: 16 }, press: 1, sprint: 1, speed: 5.9, windup: 0.46, keeper: 3.0,
    holes: [{ x: -20, z: -9, rx: 15, rz: 12 }, { x: 20, z: -9, rx: 15, rz: 12 }],
    rows: [['chase', 8, [-12, 12]], ['hold', -9, [0]], ['hold', -26, [-12, 0, 12], [1]], ['hold', -41, [-16, -6, 6, 16], [2]]],
  },
  {
    name: 'Subsidence', tip: 'Bait a slide tackle at the edge and watch them drop.', sky: gold,
    ball: { x: -4, z: 8 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    holes: [{ x: -13, z: -6, rx: 6, rz: 4 }, { x: 7, z: -9, rx: 5, rz: 5 }, { x: 25, z: -14, rx: 6, rz: 3 }, { x: -4, z: -23, rx: 7, rz: 3.5 }, { x: -25, z: -27, rx: 5, rz: 5 }, { x: 15, z: -31, rx: 7, rz: 4 }],
    rows: [['chase', -3, [-3, 16], [0, 1]], ['hold', -17, [-15, 6, 17], [0]], ['hold', -30, [-13, 3]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Zigzag', added: 2, tip: 'The way through swaps sides every time.', sky: dusk,
    ball: { x: 0, z: 14 }, press: 2, sprint: 1, speed: 5.9, windup: 0.46, keeper: 2.9,
    holes: [{ x: -17, z: 0, rx: 27, rz: 3.2 }, { x: 18, z: -15, rx: 27, rz: 3.2 }, { x: -17, z: -30, rx: 27, rz: 3.2 }],
    rows: [['chase', 7, [16]], ['hold', -7, [-14, 4, 20]], ['hold', -22, [-20, -6, 12], [1]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'The moat', added: 2, tip: 'The goal has a moat. Find one of the two bridges, or jump it.', sky: night,
    ball: { x: -5, z: 4 }, press: 2, sprint: 2, speed: 6.1, windup: 0.45, keeper: 3.1,
    holes: ring(24, 19, 0, -50, 3.1, 2.4, [4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20]),
    rows: [['chase', -8, [-9, 9], [0]], ['hold', -20, [-20, -7, 7, 20], [1]], ['hold', -27, [-17, 17]], ['hold', -40, [-9, 0, 9], [1]]],
  },
  {
    name: 'Doughnut', added: 2, tip: 'There is a way into the ring, and a way out the other side.', sky: gold,
    ball: { x: 0, z: 14 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    holes: ring(12, 15, 0, -16, 3.6, 3.2, [0, 6]),
    rows: [['chase', 4, [-9, 9]], ['hold', -11, [-6, 6], [0]], ['hold', -21, [-5, 5]], ['hold', -27, [-26, 26]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Swiss cheese', added: 2, tip: 'Always more than one way through. Look two holes ahead.', sky: day,
    ball: { x: 5, z: 14 }, press: 2, sprint: 2, speed: 6.1, windup: 0.44, keeper: 3.2,
    holes: [...line([-24, -8, 8, 24], 3, 4.6, 3), ...line([-16, 0, 16], -7, 4.6, 3), ...line([-24, -8, 8, 24], -17, 4.6, 3), ...line([-16, 0, 16], -27, 4.6, 3), ...line([-9, 9], -37, 4, 2.2)],
    rows: [['chase', -1.5, [-8, 9]], ['hold', -12, [-16, 0, 16], [1]], ['hold', -22, [-9, 9]], ['hold', -32, [-14, 0, 14], [0]], ['hold', -43, [-12, -4, 4, 12]]],
  },
  {
    name: 'Mind the gap', tip: 'The pitch has split. Get up to speed and hop.', sky: dusk,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.1,
    holes: [{ x: 0, z: -7, rx: 48, rz: 1.7 }, { x: 4, z: -33, rx: 48, rz: 1.6 }],
    rows: [['chase', 0, [-12, 12]], ['hold', -16, [-18, -6, 6, 18], [1, 2]], ['chase', -23, [0], [0]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Countdown', added: 2, tip: 'The pitch goes in rows, back to front. Keep rolling.', sky: gold,
    ball: { x: 0, z: 22 }, press: 2, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.1,
    holes: [...line([-24, 0, 24], 14, 9, 2.4, 3.2), ...line([-14, 14], 4, 10, 2.4, 5), ...line([-24, 0, 24], -7, 9, 2.4, 6.8), ...line([-14, 14], -18, 10, 2.4, 8.6), ...line([-24, 0, 24], -29, 9, 2.4, 10.5)],
    rows: [['chase', 9, [-12, 12]], ['hold', -2, [-18, 0, 18]], ['hold', -13, [-8, 8], [0]], ['hold', -24, [-16, 0, 16]], ['hold', -41, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Fault lines', added: 2, tip: 'Four cracks, all the way across. Find a rhythm and hop.', sky: day,
    ball: { x: 0, z: 18 }, press: 1, sprint: 1, speed: 6.0, windup: 0.46, keeper: 3.0,
    holes: [6, -7, -20, -33].map((z, i) => ({ x: i * 3 - 4, z, rx: 60, rz: 1.25 })),
    rows: [['chase', 11, [-12, 12]], ['hold', 0, [-14, 0, 14]], ['hold', -13, [-18, -5, 8], [1]], ['hold', -26, [-8, 5, 18]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Trapdoor', added: 2, tip: 'It looks like a clear run on goal. It will not last.', sky: dusk,
    ball: { x: -6, z: 8 }, press: 2, sprint: 1, speed: 6.0, windup: 0.44, keeper: 3.2,
    holes: [{ x: 0, z: -36, rx: 7, rz: 2.4, opens: 6 }, { x: -16, z: -39, rx: 5, rz: 2.6, opens: 7 }, { x: 16, z: -39, rx: 5, rz: 2.6, opens: 7 }, { x: -17, z: -6, rx: 6, rz: 3.5 }, { x: 15, z: -8, rx: 7, rz: 3.5 }, { x: -2, z: -21, rx: 6, rz: 2.4, opens: 4 }],
    rows: [['chase', -4, [-6, 6], [1]], ['hold', -15, [-18, -5, 6, 19], [1]], ['hold', -28, [-14, -3, 10], [2]], ['hold', -44, [-12, -4, 4, 12]]],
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
    name: 'No man\'s land', added: 2, tip: 'Cracks, craters and grass that will not hold.', sky: night,
    ball: { x: 0, z: 27 }, press: 2, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.4,
    holes: [{ x: 2, z: 15, rx: 60, rz: 1.25 }, ...line([-20, 0, 20], 1, 5, 2.8), ...line([-10, 10], -8, 5, 2.6, 6), { x: -20, z: -19, rx: 20, rz: 3 }, { x: 24, z: -26, rx: 7, rz: 3 }, ...line([-13, 4], -31, 6, 2.6, 9)],
    rows: [['chase', 9, [-10, 10], [0]], ['hold', -4, [-20, 0, 20]], ['hold', -13, [-4, 8, 20], [1]], ['hold', -25, [-16, -2, 10]], ['hold', -42, [-15, -5, 5, 15], [1, 2]]],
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
    name: 'Thunderfoot', added: 3, tip: 'When he lifts that boot, change direction. The grass in front of you is about to go.', sky: dusk,
    ball: { x: 0, z: 22 }, press: 1, sprint: 0, speed: 5.9, windup: 0.46, keeper: 2.9, boss: ['stomp', 0, -6, 4.1, 0.6],
    holes: [[-9, 10], [9, 8], [0, 3], [-17, 0], [17, -2], [-8, -9], [8, -10], [0, -17], [-16, -19], [16, -20], [-7, -28], [7, -29], [0, -37], [-14, -38], [14, -38]].map(([x, z]) => ({ x, z, rx: 5, rz: 3, opens: Infinity })),
    rows: [['chase', -14, [-12, 12]], ['hold', -24, [-20, 20]], ['hold', -42, [-11, 0, 11]]],
  },

  // Referees who cast spells.
  {
    name: 'Card happy', added: 2, tip: 'Orange makes you slow and heavy. Do not get caught near a defender.', sky: day,
    ball: { x: 0, z: 6 }, press: 1, sprint: 1, speed: 5.85, windup: 0.46, keeper: 2.9,
    refs: [['heavy', -15, -14], ['heavy', 13, -20]],
    rows: [['chase', -8, [-7, 8]], ['hold', -20, [-22, -4, 5]], ['hold', -31, [-10, 8]], ['hold', -42, [-13, -4, 4, 13], [1]]],
  },
  {
    name: 'Dark arts', tip: 'Stay in a referee\'s circle too long and you are cursed.', sky: dusk,
    ball: { x: 0, z: 8 }, press: 1, sprint: 0, speed: 6.0, windup: 0.45, keeper: 3.0,
    refs: [['heavy', -7, -8], ['ice', 9, -24]],
    rows: [['chase', -4, [-12, 12], [0]], ['hold', -18, [-17, -5, 5, 17]], ['hold', -32, [-10, 2, 13]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Wrong way round', added: 2, tip: 'Purple swaps your steering. Take a breath, then push the other way.', sky: gold,
    ball: { x: 0, z: 10 }, press: 2, sprint: 1, speed: 5.95, windup: 0.46, keeper: 3.0,
    refs: [['reverse', -13, -4], ['reverse', 13, -12], ['reverse', -4, -29]],
    rows: [['chase', -4, [0, 10]], ['hold', -17, [-18, -6, 5]], ['hold', -30, [-16, 9, 20], [1]], ['hold', -42, [-13, -4, 5, 14]]],
  },
  {
    name: 'The corridor', added: 2, tip: 'Magic on both sides, defenders down the middle. Pick your poison.', sky: dusk,
    ball: { x: 0, z: 14 }, press: 1, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.1,
    refs: [['ice', -15, 2], ['heavy', 15, 2], ['reverse', -16, -16], ['ice', 16, -16]],
    rows: [['chase', 0, [-3, 4]], ['hold', -11, [-5, 5], [0]], ['hold', -22, [-6, 0, 6]], ['hold', -33, [-4, 4], [1]], ['hold', -43, [-13, 13]]],
  },
  {
    name: 'Black ice', added: 2, tip: 'With no grip you cannot turn. Line up early and coast.', sky: night,
    ball: { x: -6, z: 10 }, press: 2, sprint: 1, speed: 5.9, windup: 0.46, keeper: 3.0,
    refs: [['ice', 8, 0], ['ice', -9, -13], ['ice', 9, -26]],
    rows: [['chase', -3, [-14, 2]], ['hold', -14, [4, 18]], ['hold', -27, [-16, -5], [1]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Cursed corners', added: 2, tip: 'The middle has gone. The wings are haunted.', sky: gold,
    ball: { x: 0, z: 20 }, press: 2, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.3,
    refs: [['reverse', -25, 2], ['ice', 25, 0], ['heavy', -24, -22], ['reverse', 24, -24]],
    holes: [{ x: 0, z: 3, rx: 11, rz: 4 }, { x: 0, z: -11, rx: 9, rz: 3.5 }, { x: 0, z: -26, rx: 11, rz: 4 }],
    rows: [['chase', 11, [-12, 12]], ['hold', -4, [-15, 15], [0]], ['hold', -18, [-13, 0, 13]], ['hold', -34, [-14, 14], [1]], ['hold', -42, [-12, -4, 4, 12], [1]]],
  },
  {
    name: 'Bent officials', tip: 'Purple reverses your steering. Leave the circle to break the spell.', sky: gold,
    ball: { x: -5, z: 14 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    refs: [['reverse', 0, -2], ['ice', -14, -20], ['heavy', 13, -22]],
    holes: [{ x: -13, z: -8, rx: 5, rz: 3.5 }, { x: 14, z: -10, rx: 5, rz: 3.5 }, { x: 0, z: -28, rx: 7, rz: 3 }],
    rows: [['chase', 1, [-12, 12], [0]], ['hold', -15, [-20, -4, 4, 20], [1]], ['hold', -32, [-14, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Dead weight', added: 2, tip: 'A lead ball cannot hop. Shake the curse off before you reach the crack.', sky: gold,
    ball: { x: 0, z: 14 }, press: 1, sprint: 0, speed: 5.6, windup: 0.46, keeper: 3.1,
    refs: [['heavy', -12, 3], ['heavy', 11, -11], ['heavy', -10, -24]],
    holes: [{ x: 0, z: -5, rx: 60, rz: 1.3 }, { x: 5, z: -32, rx: 60, rz: 1.3 }],
    rows: [['chase', 5, [4, 16]], ['hold', -13, [-15, -2], [1]], ['hold', -25, [2, 14]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Thin ice', added: 2, tip: 'Blue circles next to big holes. Slide past, not in.', sky: day,
    ball: { x: 4, z: 12 }, press: 1, sprint: 0, speed: 5.4, windup: 0.45, keeper: 3.1,
    refs: [['ice', 0, 0], ['ice', -13, -20], ['ice', 13, -24]],
    holes: [{ x: -12, z: -4, rx: 5, rz: 3.5 }, { x: 13, z: -7, rx: 6, rz: 3.5 }, { x: 0, z: -19, rx: 6, rz: 3.5 }, { x: -20, z: -31, rx: 6, rz: 3 }, { x: 18, z: -34, rx: 6, rz: 3 }],
    rows: [['chase', 2, [-14, 14]], ['hold', -11, [-4, 4], [1]], ['hold', -26, [-8, 6]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Seance', added: 2, tip: 'Five in a ring round the centre circle. Go through fast or go wide.', sky: night,
    ball: { x: 0, z: 22 }, press: 2, sprint: 2, speed: 6.1, windup: 0.45, keeper: 3.2,
    refs: [['heavy', 0, 9], ['ice', -14, 0], ['reverse', 14, 0], ['reverse', -9, -15], ['ice', 9, -15]],
    rows: [['chase', 7, [-14, 15]], ['hold', -5, [-4, 5]], ['hold', -20, [-18, 0, 18], [1]], ['hold', -31, [-9, 9]], ['hold', -42, [-14, -5, 5, 14], [0]]],
  },
  {
    name: 'Extra officials', added: 2, tip: 'One behind each goal, they said. There are six.', sky: dusk,
    ball: { x: -8, z: 20 }, press: 1, sprint: 0, speed: 6.2, windup: 0.44, keeper: 3.3,
    refs: [['ice', -4, 7], ['heavy', 15, 4], ['reverse', -16, -10], ['ice', 4, -13], ['heavy', -7, -29], ['reverse', 15, -29]],
    rows: [['chase', 8, [-16, 6], [0]], ['hold', -4, [-20, -6, 7, 20], [2]], ['hold', -20, [-14, 0, 13]], ['hold', -34, [-14, 4]], ['hold', -42, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Witching hour', added: 2, tip: 'Torches off, magic on. The circles are the only light.', sky: black, dark: true,
    ball: { x: 0, z: 20 }, press: 2, sprint: 1, speed: 6.3, windup: 0.43, keeper: 3.3,
    refs: [['reverse', -10, 4], ['ice', 12, -4], ['heavy', -4, -18], ['reverse', 14, -28], ['ice', -16, -31]],
    rows: [['hold', 7, [4, 18]], ['hold', -8, [-18, 0]], ['hold', -20, [-16, 9, 22]], ['hold', -33, [-4, 6]], ['hold', -42, [-14, 13]]],
  },
  {
    name: 'The coven', tip: 'Five of them. Find the gaps between the circles.', sky: night,
    ball: { x: 0, z: 20 }, press: 2, sprint: 2, speed: 6.3, windup: 0.43, keeper: 3.4,
    refs: [['heavy', -10, 4], ['ice', 11, 0], ['reverse', 0, -14], ['ice', -16, -28], ['reverse', 16, -30]],
    holes: [{ x: -24, z: -10, rx: 6, rz: 4 }, { x: 24, z: -14, rx: 6, rz: 4 }, { x: 0, z: -30, rx: 6, rz: 3 }],
    rows: [['chase', 7, [-9, 9], [1]], ['hold', -8, [-15, -6, 6, 15], [1]], ['hold', -22, [-14, -5, 5, 14]], ['hold', -41, [-16, -8, 0, 8, 16], [1, 3]]],
  },
  {
    name: 'The head referee', added: 3, tip: 'He knows all three spells, and he follows you. Do not stay in his circle.', sky: night,
    ball: { x: 0, z: 20 }, press: 3, sprint: 1, speed: 6.4, windup: 0.44, keeper: 3.4, boss: ['wizard', 0, -14, 4.8, 0.8, 'reverse'],
    holes: [{ x: -20, z: -4, rx: 6, rz: 4 }, { x: 20, z: -6, rx: 6, rz: 4 }, { x: 0, z: -31, rx: 6, rz: 3 }],
    rows: [['chase', 2, [-9, 0, 9], [1]], ['hold', -12, [-14, -5, 5, 14]], ['hold', -25, [-9, 0, 9]], ['hold', -41, [-14, -5, 5, 14], [1, 2]]],
  },

  // A pitch that tips.
  {
    name: 'Gentle lean', added: 2, tip: 'Let the slope do the work when it goes your way.', sky: day,
    ball: { x: 0, z: 4 }, press: 1, sprint: 1, speed: 5.85, windup: 0.47, keeper: 2.9, tilt: { power: 3.5, period: 5 },
    rows: [['chase', -9, [-8, 8]], ['hold', -21, [-16, -5, 6, 17], [1]], ['hold', -33, [-9, 9]], ['hold', -43, [-12, 0, 12]]],
  },
  {
    name: 'Home slope', tip: 'The whole pitch tips. The dial shows which way is down.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0, tilt: { power: 5, period: 4.5 },
    rows: [['chase', -4, [-10, 10], [0]], ['hold', -16, [-18, -6, 6, 18], [1]], ['hold', -29, [-12, 0, 12]], ['hold', -42, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Seasick', added: 2, tip: 'It rocks fast. Small corrections, and wait for the swing.', sky: dusk,
    ball: { x: 4, z: 10 }, press: 2, sprint: 1, speed: 5.95, windup: 0.46, keeper: 3.0, tilt: { power: 5, period: 1.9 },
    rows: [['chase', -4, [-10, 10]], ['hold', -16, [-17, -5, 7, 18], [2]], ['hold', -29, [-12, 0, 12]], ['hold', -42, [-13, -4, 5, 14], [1]]],
  },
  {
    name: 'Bagatelle', added: 2, tip: 'Small holes and a tipping table. You are the ball bearing.', sky: day,
    ball: { x: 0, z: 14 }, press: 1, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.1, tilt: { power: 5, period: 3.5 },
    holes: [...line([-18, -4, 11, 25], 2, 2.6, 2.2), ...line([-25, -11, 4, 18], -9, 2.6, 2.2), ...line([-18, -4, 11, 25], -20, 2.6, 2.2), ...line([-12, 3, 17], -31, 2.6, 2.2)],
    rows: [['chase', 7, [-14, 14]], ['hold', -4, [-10, 10]], ['hold', -15, [-15, 0, 15], [1]], ['hold', -26, [-9, 8]], ['hold', -42, [-13, -4, 5, 14], [1]]],
  },
  {
    name: 'Ridge run', added: 2, tip: 'A narrow ridge that will not stay level. Hold the middle.', sky: gold,
    ball: { x: 0, z: 16 }, press: 1, sprint: 1, speed: 5.9, windup: 0.46, keeper: 3.1, tilt: { power: 4.5, period: 3 },
    holes: [{ x: -21, z: -8, rx: 14, rz: 11 }, { x: 21, z: -8, rx: 14, rz: 11 }],
    rows: [['chase', 7, [-10, 10]], ['hold', -8, [-1]], ['hold', -25, [-14, 0, 14], [0]], ['hold', -41, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Landslide', added: 2, tip: 'Very steep and very few of them. Mind your speed.', sky: gold,
    ball: { x: 0, z: 16 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0, tilt: { power: 8.5, period: 4.5 },
    rows: [['chase', 2, [-11, 11], [1]], ['hold', -14, [-15, 0, 15], [1]], ['hold', -28, [-9, 9]], ['hold', -42, [-13, -4, 5, 13], [2]]],
  },
  {
    name: 'Slippery slope', tip: 'Now there is something to roll into. Steer uphill of the holes.', sky: gold,
    ball: { x: 6, z: 16 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2, tilt: { power: 5.5, period: 4 },
    holes: [{ x: -11, z: 0, rx: 6, rz: 4 }, { x: 13, z: -5, rx: 6, rz: 4 }, { x: -2, z: -17, rx: 6, rz: 3 }, { x: -22, z: -24, rx: 6, rz: 4 }, { x: 18, z: -28, rx: 6, rz: 4 }],
    rows: [['chase', 3, [0, 18], [0]], ['hold', -10, [-18, -2, 24], [1]], ['hold', -25, [-10, 0, 9]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Tip over', added: 2, tip: 'Mowers, on a slope. They have better tyres than you.', sky: gold,
    ball: { x: 0, z: 16 }, press: 2, sprint: 1, speed: 6.05, windup: 0.45, keeper: 3.2, tilt: { power: 5.5, period: 3.8 },
    mowers: [[-30, 5, 30, 5, 8], [30, -14, -30, -14, 9], [-30, -33, 30, -33, 8]],
    rows: [['chase', 0, [-9, 9], [0]], ['hold', -9, [-15, 0, 15]], ['hold', -21, [-10, 10]], ['hold', -27, [-16, 0, 16], [1]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'Crosswind', added: 2, tip: 'Sloping pitch, icy ball. Start turning before you need to.', sky: night,
    ball: { x: -5, z: 14 }, press: 2, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.2, tilt: { power: 5.5, period: 3.8 },
    refs: [['ice', -9, 0], ['ice', 10, -13], ['ice', -9, -27]],
    rows: [['chase', 1, [3, 15]], ['hold', -12, [-18, -6], [1]], ['hold', -23, [1, 13]], ['hold', -33, [5, 18]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Uphill battle', added: 2, tip: 'Hop the cracks while the pitch is tipping forward, not back.', sky: day,
    ball: { x: 0, z: 18 }, press: 1, sprint: 1, speed: 6.0, windup: 0.46, keeper: 3.1, tilt: { power: 5, period: 3.2 },
    holes: [{ x: 0, z: 3, rx: 60, rz: 1.2 }, { x: 4, z: -14, rx: 60, rz: 1.2 }, { x: -3, z: -31, rx: 60, rz: 1.2 }],
    rows: [['chase', 10, [-11, 11]], ['hold', -5, [-14, 0, 14], [1]], ['hold', -22, [-16, -4, 9], [0]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'Rolling boil', added: 2, tip: 'The ground is going while it tips. Never stand still.', sky: dusk,
    ball: { x: 0, z: 20 }, press: 2, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.3, tilt: { power: 6, period: 3 },
    holes: [{ x: -14, z: 9, rx: 6, rz: 3.4, opens: 2.6 }, { x: 12, z: 5, rx: 6, rz: 3.4, opens: 3.4 }, { x: -3, z: -4, rx: 6, rz: 3.2, opens: 4.4 }, { x: 19, z: -9, rx: 6, rz: 3.4, opens: 5.2 }, { x: -18, z: -13, rx: 6, rz: 3.4, opens: 6 }, { x: 5, z: -20, rx: 7, rz: 3, opens: 7 }, { x: -12, z: -30, rx: 6, rz: 3, opens: 8.4 }, { x: 14, z: -33, rx: 6, rz: 3, opens: 9.4 }],
    rows: [['chase', 7, [-7, 2]], ['hold', -9, [-13, 4], [1]], ['hold', -25, [-15, 0, 14]], ['hold', -42, [-14, -5, 5, 14], [0, 2]]],
  },
  {
    name: 'Avalanche', added: 2, tip: 'They all come down the hill at once. So will you.', sky: night,
    ball: { x: 0, z: 26 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.4, tilt: { power: 7.5, period: 3.2 },
    holes: [{ x: -16, z: -2, rx: 7, rz: 3.5 }, { x: 16, z: -6, rx: 7, rz: 3.5 }, { x: 0, z: -25, rx: 8, rz: 3.5 }],
    rows: [['chase', 9, [-12, -4, 4, 12], [0, 3]], ['hold', -11, [-18, 0, 20], [1]], ['hold', -19, [-9, 9]], ['hold', -32, [-14, 14]], ['hold', -42, [-15, -5, 5, 15], [1, 2]]],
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
    name: 'Heavyweight', added: 3, tip: 'The pitch tips towards him wherever he goes. Keep well away and burst.', sky: day,
    ball: { x: -6, z: 22 }, press: 2, sprint: 1, speed: 6.2, windup: 0.45, keeper: 3.2, boss: ['heavy', 6, -8, 3.7, 0.6], tilt: { power: 5, period: 3, boss: true },
    holes: [{ x: -19, z: -4, rx: 5, rz: 3 }, { x: 20, z: -12, rx: 5, rz: 3 }, { x: -6, z: -29, rx: 5, rz: 2.6 }],
    rows: [['chase', 2, [-12]], ['hold', -14, [-14, 14]], ['hold', -26, [-4, 12]], ['hold', -41, [-10, 0, 10]]],
  },

  // Trampolines.
  {
    name: 'Springboard', added: 2, tip: 'A long wall of them. Roll onto a trampoline and clear the lot.', sky: gold,
    ball: { x: 0, z: 4 }, press: 1, sprint: 1, speed: 5.85, windup: 0.47, keeper: 2.9,
    pads: [[-10, -12], [0, -12], [10, -12]],
    rows: [['chase', -6, [-16, 16]], ['hold', -20, [-16, -12, -8, -4, 0, 4, 8, 12, 16]], ['hold', -42, [-11, 0, 11], [1]]],
  },
  {
    name: 'Boing', tip: 'Roll onto a trampoline to sail over their heads.', sky: day,
    ball: { x: 0, z: 6 }, press: 2, sprint: 1, speed: 5.9, windup: 0.46, keeper: 2.9,
    pads: [[0, -6], [-13, -9], [13, -9], [-7, -27], [7, -27]],
    rows: [['chase', -3, [-14, 14]], ['hold', -14, [-15, -10, -5, 0, 5, 10, 15]], ['hold', -33, [-12, -6, 0, 6, 12], [2]], ['hold', -43, [-8, 8]]],
  },
  {
    name: 'Hopscotch', added: 2, tip: 'Each trampoline drops you near the next. Aim for the line.', sky: day,
    ball: { x: 0, z: 14 }, press: 2, sprint: 1, speed: 5.95, windup: 0.46, keeper: 3.0,
    pads: [[0, 5], [0, -8], [0, -21], [-12, -2], [12, -2], [-12, -16], [12, -16]],
    rows: [['chase', 2, [-14, 14]], ['hold', -3, [-6, 0, 6]], ['hold', -15, [-7, 0, 7], [1]], ['hold', -28, [-14, -5, 5, 14]], ['hold', -42, [-12, -4, 4, 12], [2]]],
  },
  {
    name: 'Crash mat', added: 2, tip: 'Sail over the mowers. Landing in front of one is on you.', sky: day,
    ball: { x: 0, z: 14 }, press: 2, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.1,
    pads: [[-10, 5], [10, 5], [0, -13], [-15, -15], [15, -15]], mowers: [[-30, -2, 30, -2, 9], [30, -6, -30, -6, 8], [-30, -23, 30, -23, 10]],
    rows: [['chase', 1, [-16, 16]], ['hold', -10, [-10, 0, 10], [1]], ['hold', -19, [-15, -5, 5, 15]], ['hold', -30, [-9, 9]], ['hold', -42, [-13, -4, 5, 14], [1]]],
  },
  {
    name: 'Air mail', added: 2, tip: 'Nobody can curse what they cannot reach. Fly over the circles.', sky: dusk,
    ball: { x: 0, z: 16 }, press: 1, sprint: 0, speed: 6.05, windup: 0.45, keeper: 3.2,
    refs: [['heavy', 0, -1], ['reverse', -12, -20], ['ice', 12, -20]], pads: [[0, 9], [-11, 6], [11, 6], [-9, -10], [9, -10], [0, -29]],
    rows: [['chase', 4, [-16, 16]], ['hold', -7, [-14, -4, 4, 14], [1]], ['hold', -19, [-3, 4]], ['hold', -33, [-12, -5, 5, 12]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'Long jump', tip: 'Far too wide to hop. Hit a trampoline at full speed.', sky: gold,
    ball: { x: 0, z: 14 }, press: 1, sprint: 0, speed: 5.5, windup: 0.46, keeper: 3.0,
    holes: [{ x: 0, z: -9.5, rx: 60, rz: 2.6 }, { x: 3, z: -31.5, rx: 60, rz: 2.6 }],
    pads: [[-15, -4], [0, -4], [15, -4], [-10, -26], [10, -26]],
    rows: [['chase', 1, [-8, 8]], ['hold', -19, [-20, -7, 7, 20]], ['hold', -42, [-15, -5, 5, 15], [1]]],
  },
  {
    name: 'Island hopping', added: 2, tip: 'Three big gaps. There is a trampoline on every island.', sky: day,
    ball: { x: 0, z: 25 }, press: 1, sprint: 0, speed: 5.6, windup: 0.47, keeper: 3.0,
    holes: [{ x: 0, z: 6, rx: 60, rz: 2.1 }, { x: 3, z: -13, rx: 60, rz: 2.1 }, { x: -3, z: -32, rx: 60, rz: 2.1 }],
    pads: [[-6, 11], [6, 11], [-15, -8], [0, -8], [15, -8], [-7, -27], [7, -27]],
    rows: [['chase', 14, [-16, 16]], ['hold', -3, [-9, 9]], ['hold', -21, [-15, 0, 15], [1]], ['hold', -42, [-13, -4, 5, 14], [1]]],
  },
  {
    name: 'Scenic route', added: 2, tip: 'The short way is a hole. The bouncy way is round the outside.', sky: gold,
    ball: { x: 0, z: 16 }, press: 1, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.1,
    holes: [{ x: 0, z: 0, rx: 15, rz: 5 }, { x: 0, z: -24, rx: 15, rz: 5 }],
    pads: [[-6, 8], [6, 8], [-24, 4], [24, 4], [-6, -15], [6, -15], [-24, -19], [24, -19]],
    rows: [['chase', 9, [-14, 14]], ['hold', -9, [-22, -8, 8, 22], [1]], ['hold', -27, [-22, 22]], ['hold', -34, [-9, 0, 9]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'Leap of faith', added: 2, tip: 'One enormous hole, two trampolines. Burst before you hit one.', sky: night,
    ball: { x: 0, z: 18 }, press: 1, sprint: 0, speed: 5.2, windup: 0.52, keeper: 3.2,
    holes: [{ x: 0, z: -7, rx: 60, rz: 3.2 }],
    pads: [[-19, 0], [19, 0]],
    rows: [['chase', 9, [-9, 9], [0]], ['hold', 4, [-14, 0, 14]], ['hold', -17, [-22, -8, 8, 22], [1]], ['hold', -29, [-13, 0, 13]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Rebound', added: 2, tip: 'The pitch tips under the trampolines. Fly the way it leans.', sky: dusk,
    ball: { x: 4, z: 18 }, press: 1, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.3, tilt: { power: 5, period: 3.6 },
    holes: [{ x: -13, z: -3, rx: 8, rz: 3.4 }, { x: 13, z: -5, rx: 8, rz: 3.4 }, { x: 0, z: -24, rx: 11, rz: 3.6 }],
    pads: [[-10, 5], [11, 4], [0, -5], [-8, -16], [8, -16]],
    rows: [['chase', 8, [-6, 16]], ['hold', -11, [-18, 0, 18], [1]], ['hold', -20, [-14, 14]], ['hold', -32, [-10, 0, 10]], ['hold', -42, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'Moon landing', added: 2, tip: 'Craters all over. One small hop will not do it.', sky: night,
    ball: { x: 0, z: 26 }, press: 1, sprint: 1, speed: 6.2, windup: 0.44, keeper: 3.4,
    holes: [{ x: 0, z: 9, rx: 60, rz: 2.5 }, ...line([-20, 0, 20], -7, 6.5, 3.6), { x: 2, z: -26, rx: 60, rz: 2.5 }],
    pads: [[-13, 14.5], [13, 14.5], [-10, 1], [10, 1], [-15, -20.5], [0, -20.5], [15, -20.5]],
    rows: [['chase', 18, [-10, 10]], ['hold', -1, [-22, 0, 22]], ['hold', -14, [-12, 0, 12], [1]], ['hold', -34, [-13, 0, 13], [0]], ['hold', -42, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'Bouncy castle', added: 2, tip: 'Trampolines everywhere. Staying on the ground is the hard part.', sky: gold,
    ball: { x: 0, z: 18 }, press: 3, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.3,
    pads: [...[-18, -6, 6, 18].map((x) => [x, 9]), ...[-12, 0, 12].map((x) => [x, -1]), ...[-18, -6, 6, 18].map((x) => [x, -11]), ...[-12, 0, 12].map((x) => [x, -21]), [-6, -31], [6, -31]],
    rows: [['chase', 4, [-12, 12]], ['hold', -6, [-18, -6, 6, 18], [1]], ['hold', -16, [-13, 0, 13]], ['hold', -26, [-18, -6, 6, 18], [2]], ['hold', -37, [-10, 0, 10]], ['hold', -43, [-6, 6]]],
  },
  {
    name: 'Bounce house', tip: 'Chain the bounces. You can steer a little in the air.', sky: dusk,
    ball: { x: -4, z: 18 }, press: 3, sprint: 1, speed: 6.2, windup: 0.44, keeper: 3.3,
    holes: [{ x: -14, z: 2, rx: 9, rz: 3.6 }, { x: 14, z: 0, rx: 9, rz: 3.6 }, { x: 0, z: -18, rx: 14, rz: 4 }, { x: -27, z: -22, rx: 5, rz: 4 }, { x: 27, z: -22, rx: 5, rz: 4 }],
    pads: [[-12, 9], [12, 7], [0, 1], [-8, -11], [8, -11], [0, -28], [-17, -29], [17, -29]],
    rows: [['chase', 8, [-3, 4], [1]], ['hold', -6, [-20, -4, 4, 20], [2]], ['hold', -26, [-12, -4, 4, 12]], ['hold', -37, [-10, -3, 3, 10], [0, 3]], ['hold', -43, [-6, 6]]],
  },
  {
    name: 'Skyscraper', added: 3, tip: 'Fly near him and he heads you away. Bounce where he is not.', sky: day,
    ball: { x: 0, z: 22 }, press: 1, sprint: 1, speed: 6, windup: 0.46, keeper: 3, boss: ['tall', 0, -10, 4.4, 0.5],
    holes: [{ x: 0, z: -2, rx: 60, rz: 3.7 }, { x: -20, z: -22, rx: 6, rz: 4 }, { x: 20, z: -24, rx: 6, rz: 4 }],
    pads: [[-20, 4], [0, 4.5], [20, 4], [0, -26]],
    rows: [['chase', 12, [-10, 10]], ['hold', -14, [-15, 15]], ['hold', -28, [-9, 9]], ['hold', -42, [-12, 0, 12]]],
  },

  // Mowers.
  {
    name: 'Lawn order', added: 2, tip: 'Two mowers, up and down. The defenders know to keep clear.', sky: day,
    ball: { x: 0, z: 4 }, press: 1, sprint: 1, speed: 5.9, windup: 0.46, keeper: 2.9,
    mowers: [[-9, -40, -9, -4, 6], [9, -4, 9, -40, 6]],
    rows: [['chase', -9, [-14, 14]], ['hold', -21, [-17, 0, 17], [1]], ['hold', -32, [-15, 0, 15]], ['hold', -43, [-13, -4, 4, 13]]],
  },
  {
    name: 'Fresh cut', tip: 'Mowers flatten everyone. Let one clear the way for you.', sky: day,
    ball: { x: 0, z: 10 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.0,
    mowers: [[-30, 0, 30, 0, 7], [30, -19, -30, -19, 8], [-24, -36, 24, -36, 7]],
    rows: [['chase', -5, [-8, 8], [0]], ['hold', -13, [-16, -5, 5, 16]], ['hold', -27, [-12, 0, 12], [1]], ['hold', -43, [-12, -4, 4, 12]]],
  },
  {
    name: 'Stripes', added: 2, tip: 'Five lanes side by side. Follow one mower up the pitch.', sky: gold,
    ball: { x: 0, z: 8 }, press: 2, sprint: 1, speed: 5.95, windup: 0.46, keeper: 3.0,
    mowers: [-24, -12, 0, 12, 24].map((x, i) => (i % 2 ? [x, -4, x, -38, 7] : [x, -38, x, -4, 6])),
    rows: [['chase', -5, [-6, 6]], ['hold', -15, [-18, -6, 6, 18], [1]], ['hold', -27, [-18, -6, 6, 18]], ['hold', -43, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'The motorway', added: 2, tip: 'Four lanes with no central reservation. Wait for it.', sky: night,
    ball: { x: 0, z: 12 }, press: 2, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.2,
    mowers: [[-31, -4, 31, -4, 11], [10, -7.5, -31, -7.5, 9], [31, -11, -31, -11, 12], [-10, -14.5, 31, -14.5, 9]],
    rows: [['chase', 3, [-12, 12]], ['hold', -20, [-18, -6, 6, 18], [2]], ['hold', -30, [-11, 0, 11]], ['hold', -42, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'Crossfire', added: 2, tip: 'Diagonal lanes. The gap is never where it was.', sky: day,
    ball: { x: -4, z: 12 }, press: 2, sprint: 1, speed: 6.0, windup: 0.45, keeper: 3.1,
    mowers: [[-28, 2, 28, -22, 10], [28, 2, -28, -22, 10], [-26, -18, 26, -38, 9], [26, -18, -26, -38, 9]],
    rows: [['chase', 0, [-12, 12]], ['hold', -16, [-20, 0, 20], [1]], ['hold', -22, [-8, 8]], ['hold', -34, [-14, 0, 14]], ['hold', -43, [-12, -4, 4, 12], [1]]],
  },
  {
    name: 'Off the line', added: 2, tip: 'Two of them guard the mouth of the goal. Time your shot.', sky: day,
    ball: { x: 5, z: 12 }, press: 2, sprint: 2, speed: 6.1, windup: 0.44, keeper: 3.0,
    mowers: [[-13, -46, 13, -46, 7], [20, -40, -20, -40, 9], [-30, -12, 30, -12, 9]],
    rows: [['chase', -2, [-8, 11], [0]], ['hold', -18, [-20, -7, 7, 20], [1]], ['hold', -30, [-14, -5, 5, 14], [2]]],
  },
  {
    name: 'Gridlock', added: 2, tip: 'Three across, three up. Hide in the squares between.', sky: dusk,
    ball: { x: 0, z: 16 }, press: 2, sprint: 1, speed: 6.1, windup: 0.44, keeper: 3.3,
    mowers: [[-30, 6, 30, 6, 9], [30, -11, -30, -11, 9], [-30, -28, 30, -28, 9], [-15, 9, -15, -36, 8], [0, -36, 0, 9, 8], [15, 9, 15, -36, 8]],
    rows: [['chase', 0, [-8, 8]], ['hold', -5, [-22, 22]], ['hold', -18, [-22, -7, 8, 22], [1]], ['hold', -34, [-8, 7]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Rush hour', tip: 'Cross each lane just behind a mower, never in front.', sky: gold,
    ball: { x: 5, z: 18 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.2,
    mowers: [[-31, 8, 31, 8, 9], [31, 4, -31, 4, 8], [-31, -10, 31, -10, 10], [31, -14, -31, -14, 9], [-31, -30, 31, -30, 11], [31, -34, -31, -34, 9], [-15, -20, -15, 0, 6], [15, 0, 15, -20, 6]],
    rows: [['chase', -2, [-9, 0, 9], [1]], ['hold', -20, [-18, -6, 6, 18], [1]], ['hold', -25, [-11, 0, 11]], ['hold', -42, [-15, -5, 5, 15], [0, 2]]],
  },
  {
    name: 'Buzz cut', added: 2, tip: 'Holes in the middle, mowers on the wings.', sky: gold,
    ball: { x: 0, z: 16 }, press: 2, sprint: 1, speed: 6.05, windup: 0.45, keeper: 3.2,
    holes: [{ x: 0, z: 2, rx: 11, rz: 3.5 }, { x: 0, z: -14, rx: 9, rz: 4 }, { x: 0, z: -30, rx: 11, rz: 3 }],
    mowers: [[-18, 8, -18, -36, 9], [18, -36, 18, 8, 9], [-27, -36, -27, 8, 7], [27, 8, 27, -36, 7]],
    rows: [['chase', 7, [-9, 9]], ['hold', -6, [-13, 0, 13], [1]], ['hold', -22, [-12, 0, 12]], ['hold', -42, [-14, -5, 5, 14], [1]]],
  },
  {
    name: 'Union rules', added: 2, tip: 'Referees, mowers and no lunch break.', sky: gold,
    ball: { x: -6, z: 18 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.3,
    refs: [['heavy', 6, 4], ['reverse', -13, -14], ['ice', 13, -25]], mowers: [[-30, 9, 30, 9, 8], [30, -5, -30, -5, 9], [-30, -20, 30, -20, 9], [30, -34, -30, -34, 10]],
    rows: [['chase', 3, [-14, 15], [1]], ['hold', -10, [-18, -6, 6, 17], [1]], ['hold', -16, [2, 20]], ['hold', -27, [-15, -3, 6], [1]], ['hold', -42, [-14, -5, 5, 14], [0, 2]]],
  },
  {
    name: 'Carousel', added: 2, tip: 'Four of them drive round the centre. Cut in behind one and out behind another.', sky: dusk,
    ball: { x: 0, z: 14 }, press: 2, sprint: 2, speed: 6.0, windup: 0.45, keeper: 3.1,
    mowers: [[-14, 3, 14, 3, 8], [16, 1, 16, -25, 8], [14, -27, -14, -27, 8], [-16, -25, -16, 1, 8]],
    rows: [['chase', -5, [-7, 7], [1]], ['hold', -12, [-10, 0, 10]], ['hold', -20, [-6, 6]], ['hold', -33, [-15, 0, 15], [1]], ['hold', -42, [-13, -4, 5, 14], [2]]],
  },
  {
    name: 'Cutting it fine', tip: 'Mowers, missing pitch and very little room for either.', sky: dusk,
    ball: { x: 0, z: 22 }, press: 2, sprint: 2, speed: 6.2, windup: 0.44, keeper: 3.4,
    holes: [{ x: -20, z: 9, rx: 10, rz: 3 }, { x: 20, z: 7, rx: 10, rz: 3 }, { x: 0, z: -6, rx: 9, rz: 3, opens: 4 }, { x: -22, z: -18, rx: 9, rz: 3 }, { x: 18, z: -20, rx: 9, rz: 3 }, { x: -2, z: -31, rx: 7, rz: 2.4, opens: 8 }],
    mowers: [[-31, 15, 31, 15, 10], [0, 12, 0, 0, 5], [31, -12, -31, -12, 9], [-5, -28, -5, -14, 6], [31, -36, -31, -36, 11]],
    rows: [['chase', 5, [-7, 0, 7], [0]], ['hold', -9, [-18, 14], [0]], ['hold', -16, [-8, 4]], ['hold', -26, [-14, 0, 14], [1]], ['hold', -42, [-16, -8, 0, 8, 16], [1, 3]]],
  },
  {
    name: 'Harvest time', added: 2, tip: 'Eight of them, flat out. Do not be the wheat.', sky: night,
    ball: { x: 0, z: 24 }, press: 1, sprint: 1, speed: 6.2, windup: 0.44, keeper: 3.4,
    mowers: [[-31, 15, 31, 15, 11], [31, 11, -31, 11, 10], [-20, 6, -20, -18, 8], [20, -18, 20, 6, 8], [-31, -8, 31, -23, 11], [31, -8, -31, -23, 11], [-31, -29, 31, -29, 12], [31, -35, -31, -35, 10]],
    rows: [['chase', 6, [-9, 0, 9], [1]], ['hold', -5, [-12, 0, 12]], ['hold', -15, [-8, 8], [0]], ['hold', -25, [-15, 0, 15]], ['hold', -42, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'Sprinklers on', added: 4, tip: 'Wet grass is slick. Get your line right before you reach it.', sky: day,
    ball: { x: 0, z: 22 }, press: 1, sprint: 0, speed: 5.8, windup: 0.48, keeper: 2.8, sprinklers: [[-7, 9], [8, 2], [-6, -12], [7, -24]],
    rows: [['chase', 0, [-9, 9]], ['hold', -14, [-15, 0, 15]], ['hold', -28, [-10, 10]], ['hold', -41, [-12, 0, 12]]],
  },
  {
    name: 'Slip road', added: 4, tip: 'They cannot turn on it either. Cut back and watch them go down.', sky: gold,
    ball: { x: -8, z: 24 }, press: 2, sprint: 1, speed: 6, windup: 0.47, keeper: 2.9, sprinklers: [[-8, 11], [1, 5], [9, -4], [3, -14], [-6, -22], [2, -33]],
    rows: [['chase', 3, [-12, 0, 12]], ['hold', -10, [-16, 16]], ['hold', -21, [-12, 6]], ['hold', -40, [-13, 0, 13], [1]]],
  },
  {
    name: 'Morning dew', added: 4, tip: 'Mowers and wet grass. Leave yourself room to stop.', sky: gold,
    ball: { x: 0, z: 24 }, press: 1, sprint: 1, speed: 6, windup: 0.46, keeper: 3, sprinklers: [[-10, 12], [10, 8], [0, -8], [-12, -24], [12, -26]], mowers: [[-31, 2, 31, 2, 7], [31, -17, -31, -17, 7]],
    rows: [['chase', 9, [-10, 10]], ['hold', -10, [-14, 14]], ['hold', -30, [-9, 9]], ['hold', -42, [-12, 0, 12]]],
  },
  {
    name: 'Water break', added: 4, tip: 'Hop over the wettest part. Nothing slows you in the air.', sky: dusk,
    ball: { x: 6, z: 22 }, press: 2, sprint: 1, speed: 6.2, windup: 0.45, keeper: 3.1, sprinklers: [[-18, 4], [-9, 4], [0, 4], [9, 4], [18, 4], [-13, -20], [-4, -20], [5, -20], [14, -20]],
    rows: [['chase', 10, [-9, 9], [1]], ['hold', -8, [-15, -4, 7, 18]], ['hold', -28, [-10, 0, 10]], ['hold', -41, [-14, 0, 14], [1]]],
  },
  {
    name: 'Car wash', added: 4, tip: 'One dry lane down the middle, and everybody knows it.', sky: day,
    ball: { x: 0, z: 24 }, press: 2, sprint: 1, speed: 6.3, windup: 0.45, keeper: 3.2, sprinklers: [[-7, 14], [7, 10], [-7, 4], [7, 0], [-7, -6], [7, -10], [-7, -16], [7, -20], [-7, -26], [7, -30]],
    rows: [['chase', 7, [-3, 3]], ['hold', -4, [-16, 0, 16]], ['hold', -15, [-1, 12]], ['hold', -26, [-12, 1]], ['hold', -41, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'Wet weather', added: 4, tip: 'Sprinters slide furthest. Make them turn.', sky: night,
    ball: { x: 0, z: 26 }, press: 3, sprint: 3, speed: 6.3, windup: 0.44, keeper: 3.3, sprinklers: [[-12, 14], [4, 9], [15, 2], [-5, -4], [8, -13], [-14, -16], [0, -26], [14, -30]],
    rows: [['chase', 6, [-12, 0, 12], [1]], ['hold', -8, [-17, -6, 6, 17]], ['hold', -22, [-12, 0, 12]], ['hold', -41, [-15, -5, 5, 15], [0, 3]]],
  },
  {
    name: 'Flash flood', added: 4, tip: 'All of it is wet and four mowers are out. Think two moves ahead.', sky: night,
    ball: { x: 0, z: 24 }, press: 2, sprint: 1, speed: 6.3, windup: 0.44, keeper: 3.3, sprinklers: [[-15, 13], [0, 13], [15, 13], [-8, 1], [8, 1], [-17, -9], [0, -9], [17, -9], [-9, -22], [9, -22], [0, -34]], mowers: [[-31, 7, 31, 7, 7], [31, -4, -31, -4, 8], [-31, -16, 31, -16, 8], [31, -29, -31, -29, 8]],
    rows: [['chase', 10, [-9, 9]], ['hold', -11, [-12, 5]], ['hold', -24, [-14, 0, 14]], ['hold', -42, [-14, -5, 5, 14], [1, 2]]],
  },
  {
    name: 'The groundsman', added: 3, tip: 'He mows whatever is in front of him, his own side too. He cannot turn quickly.', sky: gold,
    ball: { x: 0, z: 24 }, press: 1, sprint: 1, speed: 6, windup: 0.46, keeper: 3, hunter: [0, -8, 6.1, 1.5],
    rows: [['chase', 2, [-14, 14]], ['hold', -12, [-10, 0, 10]], ['hold', -26, [-14, 14]], ['hold', -41, [-11, 0, 11]]],
  },

  // Torches in the dark.
  {
    name: 'Lights out', added: 2, tip: 'They can only chase what they can see. Go round the beams.', sky: black, dark: true,
    ball: { x: 0, z: 4 }, press: 1, sprint: 0, speed: 6.1, windup: 0.45, keeper: 2.9,
    rows: [['hold', -13, [-14, 8]], ['hold', -26, [-6, 16]], ['hold', -40, [-15, 0, 13]]],
  },
  {
    name: 'Power cut', football: { extra: [[0, -6]] }, tip: 'Stay out of the torch beams. Bursting makes a noise.', sky: black, dark: true,
    ball: { x: 0, z: 10 }, press: 2, sprint: 1, speed: 6.4, windup: 0.42, keeper: 3.0,
    rows: [['hold', -8, [-12, 10]], ['hold', -20, [-18, 0, 17]], ['hold', -32, [-10, 1, 11]], ['hold', -42, [-14, 13]]],
  },
  {
    name: 'Dead of night', added: 2, tip: 'Listen for the ground cracking.', sky: black, dark: true,
    ball: { x: 0, z: 25 }, press: 2, sprint: 1, speed: 6.45, windup: 0.43, keeper: 3.3,
    holes: [{ x: -13, z: 7, rx: 6, rz: 3.2, opens: 2.8 }, { x: 11, z: 3, rx: 6, rz: 3.2, opens: 3.6 }, { x: -4, z: -7, rx: 6, rz: 3.2, opens: 5 }, { x: 18, z: -13, rx: 6, rz: 3.2 }, { x: -18, z: -17, rx: 6, rz: 3.2 }, { x: 3, z: -23, rx: 7, rz: 3, opens: 8 }, { x: -11, z: -34, rx: 6, rz: 2.6, opens: 10 }],
    rows: [['hold', 8, [2, 20]], ['hold', -1, [-15, 0]], ['hold', -14, [-6, 8]], ['hold', -28, [-14, 0, 15], [1]], ['hold', -42, [-13, 0, 13], [0]]],
  },
  {
    name: 'Pitch black', added: 2, tip: 'There are holes out there somewhere. Follow the torchlight.', sky: black, dark: true,
    ball: { x: 5, z: 14 }, press: 2, sprint: 1, speed: 6.35, windup: 0.43, keeper: 3.1,
    holes: [{ x: 0, z: 0, rx: 6, rz: 3.5 }, { x: -18, z: -6, rx: 6, rz: 3.5 }, { x: 17, z: -8, rx: 6, rz: 3.5 }, { x: -6, z: -19, rx: 6, rz: 3.5 }, { x: 13, z: -27, rx: 6, rz: 3.5 }, { x: -18, z: -32, rx: 6, rz: 3 }],
    rows: [['hold', -2, [-11, 12]], ['hold', -13, [-13, 3, 22]], ['hold', -26, [-14, 2]], ['hold', -36, [-6, 16], [0]], ['hold', -43, [-10, 10]]],
  },
  {
    name: 'Night shift', added: 2, tip: 'You can hear a mower long before you see it.', sky: black, dark: true,
    ball: { x: 0, z: 14 }, press: 2, sprint: 0, speed: 6.3, windup: 0.44, keeper: 3.1,
    mowers: [[-30, 2, 30, 2, 7], [30, -17, -30, -17, 8], [-30, -34, 30, -34, 7]],
    rows: [['hold', -5, [-14, 3, 19]], ['hold', -12, [-5]], ['hold', -25, [-15, 0, 14], [1]], ['hold', -42, [-13, 0, 12]]],
  },
  {
    name: 'Tiptoe', added: 2, tip: 'Bursting is loud. Roll past quietly and save it for the box.', sky: black, dark: true,
    ball: { x: -8, z: 10 }, press: 2, sprint: 1, speed: 6.3, windup: 0.44, keeper: 3.0,
    rows: [['hold', -4, [2, 18]], ['hold', -16, [-18, -4, 12]], ['hold', -29, [-10, 6, 22]], ['hold', -42, [-14, -3, 11], [1]]],
  },
  {
    name: 'Cat burglar', added: 2, tip: 'Getting to the box is easy. Everybody is waiting inside it.', sky: black, dark: true,
    ball: { x: 0, z: 10 }, press: 2, sprint: 0, speed: 6.3, windup: 0.44, keeper: 3.4,
    rows: [['hold', -8, [-20, 20]], ['hold', -24, [0]], ['hold', -33, [-17, -6, 6, 17]], ['hold', -40, [-22, -11, 0, 11, 22], [1, 3]], ['hold', -45, [-8, 8]]],
  },
  {
    name: 'Shadow play', added: 2, tip: 'Trampolines throw you out of the light as fast as into it.', sky: black, dark: true,
    ball: { x: 0, z: 16 }, press: 2, sprint: 1, speed: 6.4, windup: 0.43, keeper: 3.3,
    pads: [[-9, 7], [9, 7], [0, -4], [-14, -14], [14, -14], [0, -26]],
    rows: [['hold', 2, [-16, 0, 16]], ['hold', -9, [-8, 9]], ['hold', -20, [-16, 0, 16], [1]], ['hold', -32, [-12, 12]], ['hold', -42, [-14, -4, 5, 14], [2]]],
  },
  {
    name: 'Stakeout', added: 2, tip: 'Twelve torches. Watch how each one turns before you go.', sky: black, dark: true,
    ball: { x: 8, z: 22 }, press: 2, sprint: 1, speed: 6.5, windup: 0.42, keeper: 3.4,
    rows: [['hold', 8, [-12, 4]], ['hold', -3, [-20, -4, 14]], ['hold', -15, [-12, 5, 22], [1]], ['hold', -27, [-18, -2, 13]], ['hold', -42, [-14, 0, 14], [2]]],
  },
  {
    name: 'Sleepwalk', added: 2, tip: 'It is dark, and the floor is moving.', sky: black, dark: true,
    ball: { x: -5, z: 16 }, press: 2, sprint: 1, speed: 6.4, windup: 0.43, keeper: 3.2, tilt: { power: 5, period: 4 },
    rows: [['hold', 0, [-14, 6]], ['hold', -12, [-4, 15]], ['hold', -23, [-18, 0, 17], [1]], ['hold', -33, [-9, 9]], ['hold', -42, [-15, 0, 14], [1]]],
  },
  {
    name: 'Prowlers', added: 2, tip: 'Green boots glow in the dark. If they spot you, burst.', sky: black, dark: true,
    ball: { x: 0, z: 24 }, press: 2, sprint: 4, speed: 6.5, windup: 0.42, keeper: 3.4,
    holes: [{ x: -14, z: 4, rx: 7, rz: 3.5 }, { x: 14, z: -6, rx: 7, rz: 3.5 }, { x: -10, z: -26, rx: 7, rz: 3.5 }],
    rows: [['hold', 9, [-6, 12]], ['hold', -3, [-20, 0]], ['hold', -14, [-10, 6, 23]], ['hold', -27, [3, 17]], ['hold', -37, [-15, 0], [1]], ['hold', -43, [-7, 8]]],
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
  {
    name: 'The lighthouse', added: 3, tip: 'If he sees you, they all do. Wait for his light to pass.', sky: black, dark: true,
    ball: { x: -10, z: 26 }, press: 2, sprint: 1, speed: 6.2, windup: 0.45, keeper: 3.1, boss: ['lamp', 0, -14, 2.6, 0.62],
    holes: [{ x: -14, z: 2, rx: 6, rz: 3 }, { x: 16, z: -8, rx: 6, rz: 3 }],
    rows: [['hold', 8, [-4, 16]], ['hold', -6, [-20, 26]], ['hold', -24, [-14, 0, 14]], ['hold', -38, [-12, 12]]],
  },
];

// The first lesson: a warm-up in a straight line. Roll, burst, hop a gap, go between the legs of somebody
// standing still, dodge one kick, score. coach.js says what to do at each point.
export const LESSON = {
  name: 'Warm-up', tip: '', sky: day, lesson: true, ball: { x: 0, z: 34 }, press: 1,
  holes: [-28, -10, 10, 28].map((x) => ({ x, z: 0, rx: 13, rz: 1.15 })), stars: [[0, 23], [0, -7], [0, -44]],
  defenders: [{ role: 'hold', x: 0, z: -17, speed: 0, windup: 1, dummy: true }, { role: 'hold', x: 0, z: -33, speed: 4.6, windup: 0.8 }],
};
