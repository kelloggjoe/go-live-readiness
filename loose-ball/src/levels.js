// Each level is plain data. Add one to the array and it shows up in the menu.
//
// ball:      where the ball starts. The goal is at z = -52.5, halfway is z = 0.
// defenders: x, z     start position
//            speed    metres per second (the ball rolls at 7.5, bursts at 12)
//            windup   seconds of warning before a kick lands. Lower is harder.
//            slide    true = also does slide tackles (hop over them)
//            role     'chase' runs at the ball, 'cover' protects the goal until
//                     the ball is close, 'keeper' guards the goal line
const day = { top: '#2f8fd6', horizon: '#d9f0f7', sun: '#fff1d0', sunPower: 3.0, ambient: 1.5, lamps: false };
const gold = { top: '#3f78b5', horizon: '#ffd3a1', sun: '#ffcf8f', sunPower: 3.2, ambient: 1.3, lamps: false };
const dusk = { top: '#3a3f86', horizon: '#ff9d7a', sun: '#ffb08a', sunPower: 2.7, ambient: 1.35, lamps: true };
const night = { top: '#0a1230', horizon: '#263b6b', sun: '#e6efff', sunPower: 2.8, ambient: 1.1, lamps: true };

export const LEVELS = [
  {
    name: 'Kickabout', tip: 'Two chasers and an open goal. Swerve when a red ring appears.',
    ball: { x: 0, z: -10 }, sky: day,
    defenders: [
      { x: -5, z: -27, speed: 5.6, windup: 0.5, role: 'chase' },
      { x: 6, z: -33, speed: 5.4, windup: 0.5, role: 'chase' },
    ],
  },
  {
    name: 'Sunday league', tip: 'Now there is a keeper. Make them commit, then go the other way.',
    ball: { x: 4, z: -8 }, sky: gold,
    defenders: [
      { x: -4, z: -24, speed: 5.9, windup: 0.46, role: 'chase' },
      { x: 7, z: -30, speed: 5.8, windup: 0.46, role: 'chase' },
      { x: 0, z: -51.6, speed: 2.6, windup: 0.38, role: 'keeper' },
    ],
  },
  {
    name: 'Local derby', tip: 'Some of them slide. Hop over the legs.',
    ball: { x: -6, z: -4 }, sky: gold,
    defenders: [
      { x: -8, z: -20, speed: 6.1, windup: 0.44, role: 'chase', slide: true },
      { x: 5, z: -24, speed: 6.0, windup: 0.44, role: 'chase' },
      { x: 0, z: -38, speed: 6.0, windup: 0.44, role: 'cover' },
      { x: 0, z: -51.6, speed: 3.0, windup: 0.36, role: 'keeper' },
    ],
  },
  {
    name: 'Promotion push', tip: 'Roll between their legs to refill your burst.',
    ball: { x: 6, z: 0 }, sky: dusk,
    defenders: [
      { x: -7, z: -14, speed: 6.4, windup: 0.42, role: 'chase', slide: true },
      { x: 9, z: -18, speed: 6.3, windup: 0.42, role: 'chase' },
      { x: -5, z: -36, speed: 6.2, windup: 0.42, role: 'cover' },
      { x: 5, z: -38, speed: 6.2, windup: 0.42, role: 'cover', slide: true },
      { x: 0, z: -51.6, speed: 3.3, windup: 0.34, role: 'keeper' },
    ],
  },
  {
    name: 'Cup final', tip: 'Everyone is back. Save your burst for the box.',
    ball: { x: 0, z: 6 }, sky: night,
    defenders: [
      { x: -8, z: -8, speed: 6.6, windup: 0.4, role: 'chase', slide: true },
      { x: 8, z: -8, speed: 6.6, windup: 0.4, role: 'chase', slide: true },
      { x: 0, z: -20, speed: 6.5, windup: 0.4, role: 'chase' },
      { x: -8, z: -36, speed: 6.4, windup: 0.4, role: 'cover' },
      { x: 8, z: -36, speed: 6.4, windup: 0.4, role: 'cover' },
      { x: 0, z: -41, speed: 6.4, windup: 0.4, role: 'cover', slide: true },
      { x: 0, z: -51.6, speed: 3.5, windup: 0.32, role: 'keeper' },
    ],
  },
];
