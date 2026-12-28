import { LEVELS as SOCCER, JOINING, FOOTBALL } from './levels.js';
import { SHELF } from './balls.js';

// What is kept between visits, and where you are in the menus. Shared by the menus and the game.
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('loose-ball:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('loose-ball:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
export const S = { game: 'soccer', levels: SOCCER, level: 0, best: {}, stars: {}, far: 0, arcade: false, lesson: null }; // far: the furthest arcade round reached
export function pick(game) { S.game = game; S.levels = game === 'football' ? FOOTBALL : SOCCER; S.best = loadSaved('best'); S.stars = loadSaved('stars'); S.far = store.get(`arcade-${game}`, 0); }

// Times and stars are saved by match name, so adding matches never mixes them up. They used to be saved
// by number: OLD has those keys, newest first, and which matches had been added by then.
const OLD = {
  soccer: { best: [['best-v4', 1], ['best-v3', 0], ['best-v2', 0, true]], stars: [['stars-soccer-v2', 1], ['stars-soccer', 0]] },
  football: { best: [['best-football-v2', 0], ['best-football', 0, true]], stars: [['stars-football', 0]] },
};
function loadSaved(what) {
  const key = `${what}-by-name-${S.game}`; let named = store.get(key, null);
  if (!named) {
    const [old, by, cut] = OLD[S.game][what].find(([k]) => store.get(k, null)) ?? ['', 0], list = (S.game === 'soccer' ? JOINING : S.levels).filter((l) => (l.added ?? 0) <= by); named = {};
    // The oldest times also count six matches (24 to 29) that were taken out.
    for (const [i, v] of Object.entries(store.get(old, {}))) { const l = cut && i > 23 ? (i > 29 ? list[i - 6] : null) : list[i]; if (l) named[l.name] = v; }
    // Later balls cost more stars now that there are more to find, so keep the ones already won.
    if (what === 'stars' && S.game === 'soccer') { const had = Object.values(named).reduce((n, v) => n + v, 0); store.set('balls-kept', SHELF.filter((q) => q.was <= had).map((q) => q.id)); }
    store.set(key, named);
  }
  return Object.fromEntries(S.levels.map((l, i) => [i, named[l.name]]).filter(([, v]) => v));
}
export const save = (what, all) => store.set(`${what}-by-name-${S.game}`, Object.fromEntries(Object.entries(all).map(([i, v]) => [S.levels[i].name, v])));
// Collecting stars in the season unlocks more balls.
export const starTotal = () => Object.values(S.stars).reduce((n, s) => n + s, 0), unlocked = (b, n = starTotal()) => n >= b.stars || store.get('balls-kept', []).includes(b.id);
export const myBall = () => { const b = SHELF.find((q) => q.id === store.get('ball', 'classic')); return b && (S.game === 'football' || unlocked(b)) ? b.id : 'classic'; };
