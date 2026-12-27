import { S, store } from './saved.js';

// Twenty things to find. You only see a trophy's name until you have earned it, so the name is the clue.
// icon: drawn with lines on a 24 by 24 grid. Nothing here needs the 3D game, so the menus can show it at once.
export const TROPHIES = [
  { id: 'off', name: 'Off the mark', how: 'Score a goal', icon: 'M3 19V6h18v13M7 6v13M12 6v13M17 6v13M3 11h18M3 15h18' },
  { id: 'full', name: 'Full house', how: 'All three stars without losing a life', icon: 'M12 3l2 4 4 .5-3 3 .8 4.2L12 12.600l-3.800 2.100L9 10.500l-3-3L10 7zM5 16l1 2 2 .3-1.500 1.400M19 16l-1 2-2 .3 1.500 1.400' },
  { id: 'hat', name: 'Hat-trick', how: 'Three nutmegs in one match', icon: 'M7 17V5h10v12M3 17h18v2.500H3zM7 13h10' },
  { id: 'needle', name: 'Threading the needle', how: 'Fifty nutmegs in all', icon: 'M4 20L18 6M17 4a2.500 2.500 0 1 1 3 3zM19 5c-6-4-14 2-9 6s-1 9-6 5' },
  { id: 'calm', name: 'No hurry', how: 'Win a match without bursting', icon: 'M4 16a8 7 0 0 1 14 0zM18 14c3-1 4 1 3 2h-3M7 16v3M15 16v3M9 16l2-4 3 4' },
  { id: 'quick', name: 'Blink', how: 'Score in under seven seconds', icon: 'M13 2L5 13h6l-1 9 9-12h-6z' },
  { id: 'last', name: 'Last gasp', how: 'Score with your last life', icon: 'M6 3h12M6 21h12M7 3c0 5 4 6 5 9-1 3-5 4-5 9M17 3c0 5-4 6-5 9 1 3 5 4 5 9' },
  { id: 'post', name: 'In off the post', how: 'Hit the post, then score', icon: 'M5 21V4h15M9 12l4-4M9 12v-3M9 12h3M16 15a2.500 2.500 0 1 0 .1 0' },
  { id: 'air', name: 'Not on the floor', how: 'Cross the line in the air', icon: 'M3 20h18M12 9a3.500 3.500 0 1 0 .1 0M6 5l2 2M12 2v3M18 5l-2 2' },
  { id: 'hole', name: 'Long way down', how: 'Get a defender to fall down a hole', icon: 'M3 9h5l1 11h6l1-11h5M12 3v11M9 11l3 3 3-3' },
  { id: 'hex', name: 'Spellbound', how: 'Score while you are under a spell', icon: 'M3 19h18M6 19L13 3l5 16M9 12l7 0M20 5v4M18 7h4' },
  { id: 'fly', name: 'Frequent flyer', how: 'Five trampoline bounces in one match', icon: 'M3 17h18M5 17v3M19 17v3M12 14V4M8 8l4-4 4 4' },
  { id: 'mow', name: 'Friendly fire', how: 'Get a mower to flatten a defender', icon: 'M3 14h12l2-6h3M7 18.500a2 2 0 1 0-.1 0M15 18.500a2 2 0 1 0-.1 0M5 14V9h6v5' },
  { id: 'ninja', name: 'Nobody home', how: 'Win in the dark without being seen', icon: 'M3 12c5-7 13-7 18 0-5 7-13 7-18 0zM4 4l16 16' },
  { id: 'boss', name: 'Giant killer', how: 'Beat a boss', icon: 'M4 8l4 4 4-7 4 7 4-4-2 11H6zM6 16h12' },
  { id: 'legs', name: 'Through the tunnel', how: 'Roll between a giant\'s legs', icon: 'M4 21V10a8 7 0 0 1 16 0v11M8 21v-9a4 4 0 0 1 8 0v9M12 17v4' },
  { id: 'seven', name: 'Seven down', how: 'Beat all seven bosses', icon: 'M5 4h14L10 21M8 12h9' },
  { id: 'hungry', name: 'Power hungry', how: 'Five power-ups in one arcade run', icon: 'M12 3v18M3 12h18M5.500 5.500l13 13M18.500 5.500l-13 13' },
  { id: 'ten', name: 'Double figures', how: 'Reach arcade round 10', icon: 'M4 7l3-2v14M13 5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z' },
  { id: 'champ', name: 'Champions', how: 'Win every match of the season', icon: 'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3c0 4 2 6 4 6M17 5h4c0 4-2 6-4 6M12 15v4M8 21h8' },
];
const got = new Set(store.get('trophies', [])), dates = store.get('trophy-dates', {}), fresh = []; // fresh: earned and not shown yet
export const has = (id) => got.has(id), found = () => got.size;
export const wonOn = (id) => (dates[id] ? new Date(dates[id]) : null); // nothing for those found before dates were kept
export const icon = (t) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.icon}"/></svg>`;
export function award(id, quiet = false) { if (got.has(id)) return false; got.add(id); store.set('trophies', [...got]); if (!quiet) { dates[id] = Date.now(); store.set('trophy-dates', dates); } if (!quiet) fresh.push(TROPHIES.find((t) => t.id === id)); return true; }
export const news = () => fresh.splice(0);
// For anyone who was playing before there were trophies. The menu calls this once their results are loaded.
export function backdate() { if (S.game !== 'soccer') return; if (Object.keys(S.best).length) award('off', true); if (S.far >= 10) award('ten', true); }

// Follows one match. run: what carries over from round to round in arcade.
let m = {}; const run = { taken: 0 };
export const watchMatch = (first) => { m = { burst: false, seen: false, post: -9, pads: 0 }; if (first) run.taken = 0; };
export const watchRound = (n) => { if (n >= 10) award('ten'); };
export function watch(sim) { if (sim.bursting) m.burst = true; for (const d of sim.defenders) if (d.boss && d.under) award('legs'); }
export function saw(e, sim) {
  if (e.type === 'nutmeg') { const n = store.get('nutmegs', 0) + 1; store.set('nutmegs', n); if (n >= 50) award('needle'); if (sim.nutmegs >= 3) award('hat'); }
  else if (e.type === 'spotted') m.seen = true; else if (e.type === 'post') m.post = sim.time;
  else if (e.type === 'boing') { if (++m.pads >= 5) award('fly'); } else if (e.type === 'dropped') award('hole');
  else if (e.type === 'squash') award('mow'); else if (e.type === 'power') { if (++run.taken >= 5) award('hungry'); }
  else if (e.type === 'goal') {
    award('off'); if (sim.kicksLeft === 1) award('last'); if (sim.time - m.post < 3) award('post'); if (sim.height > 1) award('air'); if (sim.spell) award('hex');
    if (sim.time < 7) award('quick'); if (!m.burst) award('calm'); if (sim.dark && !m.seen) award('ninja');
    if (sim.starCount === 3 && sim.kicksLeft === 3) award('full');
  }
}
// After a season win. bosses: where the boss matches are in the list.
export function wonSeason(bosses) { if (bosses.includes(S.level)) award('boss'); if (bosses.every((i) => S.best[i])) award('seven'); if (S.levels.every((_, i) => S.best[i])) award('champ'); }
