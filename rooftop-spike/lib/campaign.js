// The campaign: six rooftops in order, who plays there and how they play. No DOM, so the tests can use it.
import { LEVELS } from './sim.js';
// A point between two difficulty levels, u from 0 to 1
export const between = (a, b, u) => Object.fromEntries(Object.keys(LEVELS[a]).map(k => [k, LEVELS[a][k] + (LEVELS[b][k] - LEVELS[a][k]) * u]));
const tuned = (a, b, u, change) => { const v = between(a, b, u); for (const k in change) v[k] *= change[k]; return v; };
// team is who you meet there (null means whichever of the raccoons and pigeons you aren't), x and z are where it sits on the map
export const STOPS = [
  { key: 'dusk', name: 'Home Roof', team: null, x: -25, z: 6, say: 'The neighbors want to use the sand too.', level: between('easy', 'normal', 0) },
  { key: 'boiler', name: 'Boiler Yard', team: 2, x: -15, z: -5, say: 'Fast on their feet. They get to everything.', level: tuned('easy', 'normal', .25, { speed: 1.18, late: .75 }) },
  { key: 'laundry', name: 'Laundry Court', team: 3, x: -4, z: 5.5, say: 'They tip it over when you expect a hit. Stay close to the net.', level: tuned('easy', 'normal', .55, { tip: 5 }) },
  { key: 'lily', name: 'Lily Tank', team: 4, x: 7, z: -5.5, say: 'They jump higher than anyone. Go up on the block early.', level: tuned('easy', 'normal', .82, { block: 1.25 }) },
  { key: 'harbor', name: 'Harbor Deck', team: 5, x: 18, z: 5, say: 'Nobody hits harder. Get your timing right on the first touch.', level: tuned('normal', 'hard', .2, { power: 1.08 }) },
  { key: 'clock', name: 'Midnight Tower', team: 6, x: 27, z: -7, final: true, say: 'The champions. They find the gap every time.', level: between('hard', 'expert', .05) },
];
export const LAST = STOPS.length - 1;
// Who you face at stop i when you play as team me (0 raccoons, 1 pigeons)
export const rival = (i, me) => STOPS[i].team ?? 1 - me;
// Both sides in the order the engine wants them. You keep your usual end.
export const sides = (i, me) => me ? [rival(i, me), 1] : [0, rival(i, me)];
// Stops you can walk to when `won` of them have been beaten
export const open = (i, won) => i >= 0 && i <= Math.min(LAST, won);
