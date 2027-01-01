// The campaign: six rooftops in order, who plays there and how they play. No DOM, so the tests can use it.
import { LEVELS } from './sim.js';
// A point between two difficulty levels, u from 0 to 1
export const between = (a, b, u) => Object.fromEntries(Object.keys(LEVELS[a]).map(k => [k, LEVELS[a][k] + (LEVELS[b][k] - LEVELS[a][k]) * u]));
const bend = (v, change) => { for (const k in change) v[k] *= change[k]; return v; }, tuned = (a, b, u, change) => Object.assign(bend(between(a, b, u), change), { own: change });
// team is who you meet there (null means whichever of the raccoons and pigeons you aren't), x and z are where it sits on the map
export const STOPS = [
  { key: 'dusk', name: 'Home Roof', team: null, x: -25, z: 6, say: 'The neighbors want to use the sand too.', level: between('easy', 'normal', 0) },
  { key: 'boiler', name: 'Boiler Yard', team: 2, x: -15, z: -5, say: 'Fast on their feet. They get to everything.', level: tuned('easy', 'normal', .25, { speed: 1.18, late: .75 }) },
  { key: 'laundry', name: 'Laundry Court', team: 3, x: -4, z: 5.5, say: 'They tip it over when you expect a hit. Stay close to the net.', level: tuned('easy', 'normal', .55, { tip: 5 }) },
  { key: 'lily', name: 'Lily Tank', team: 4, x: 7, z: -5.5, say: 'They jump higher than anyone. Go up on the block early.', level: tuned('easy', 'normal', .82, { block: 1.25 }) },
  { key: 'harbor', name: 'Harbor Deck', team: 5, x: 18, z: 5, say: 'Nobody hits harder. Get your timing right on the first touch.', level: tuned('normal', 'hard', .2, { power: 1.08 }) },
  { key: 'clock', name: 'Midnight Tower', team: 6, x: 27, z: -7, final: true, say: 'The champions. They find the gap every time.', level: between('hard', 'expert', .05) },
];
// Difficulty for the whole road, picked on the map. to is who everyone is pulled toward and by how much, ease is how far they let up after losses,
// and wide is how forgiving your timing is at the first rooftop and the last. Normal is the road as it's written above.
export const TIERS = {
  easy: { name: 'Easy', to: 'easy', pull: .6, ease: 1, wide: [1.35, 1.3] },
  normal: { name: 'Normal', to: null, pull: 0, ease: 1, wide: [1.35, 1.05] },
  hard: { name: 'Hard', to: 'expert', pull: .5, ease: .5, wide: [1.15, 1] },
  expert: { name: 'Expert', to: 'expert', pull: .85, ease: 0, wide: [1, 1] },
  legend: { name: 'Legend', to: 'legend', pull: .9, ease: 0, wide: [1, 1] },
};
export const TIER = Object.keys(TIERS), tier = t => TIERS[t] || TIERS.normal;
const MOST = { speed: 1.14, tip: .3, block: 1 }; // as far as a team's own style gets pushed on the harder roads
const base = (i, D) => { const { own, ...L } = STOPS[i].level; if (!D.to) return L; const to = LEVELS[D.to], v = {}; for (const k in L) { const plain = L[k] / (own?.[k] || 1), x = (plain + (to[k] - plain) * D.pull) * (own?.[k] || 1); v[k] = k in MOST && D.to !== 'easy' ? Math.min(x, MOST[k]) : x; } return v; };
export const wideAt = (i, t) => { const [a, b] = tier(t).wide; return a + (b - a) * Math.min(1, i / 5); };
// How they play at stop i, given how your last few there went: form goes up with easy wins and down with losses
export const levelAt = (i, form = 0, t = 'normal') => { const D = tier(t), L = base(i, D), to = LEVELS[form < 0 ? 'easy' : 'hard'], k = form < 0 ? (i === LAST ? Math.min(4, -form) * .11 : Math.min(2, -form) * .22) * D.ease : i === LAST || D.to ? 0 : Math.min(3, form) * .16; return Object.fromEntries(Object.keys(L).map(n => [n, L[n] + (to[n] - L[n]) * k])); };
export const formAfter = (form, won, margin) => won ? margin >= 7 ? Math.min(3, Math.max(0, form) + 1) : Math.min(form, 0) + (form > 0 ? form : 0) : Math.max(-4, Math.min(0, form) - 1);
export const LAST = STOPS.length - 1;
// Who you face at stop i when you play as team me (0 raccoons, 1 pigeons)
export const rival = (i, me) => STOPS[i].team ?? 1 - me;
// Both sides in the order the engine wants them. You keep your usual end.
export const sides = (i, me) => me ? [rival(i, me), 1] : [0, rival(i, me)];
// Stops you can walk to when `won` of them have been beaten
export const open = (i, won) => i >= 0 && i <= Math.min(LAST, won);
