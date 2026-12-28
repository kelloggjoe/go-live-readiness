// Checks the bosses, the arcade power-ups, the warm-up and the trophies. Run with: node test/extras.js
import { Sim, POWERS, BOSSES } from '../src/sim.js';
import { LEVELS, CHAPTER_ENDS, LESSON, isBoss, arcadeRound } from '../src/levels.js';
import { PLANS } from '../src/plans.js';
import { SHAPES } from '../src/powers.js';

const kept = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; globalThis.matchMedia = () => ({ matches: false }); globalThis.document = { querySelector: () => null };
const { TROPHIES, has, watchMatch, watch, watchRound, saw, wonSeason, news } = await import('../src/trophies.js'), { S } = await import('../src/saved.js');

let failed = 0; const check = (name, ok, more = '') => { if (!ok) { failed++; console.log(`FAILED: ${name} ${more}`); } };
const STAY = { x: 0, z: 0, boost: false, hop: false }, UP = { ...STAY, z: -1 };
const run = (sim, secs, input = STAY, each) => { const all = []; for (let i = 0; i < secs * 120; i++) { sim.step(1 / 120, typeof input === 'function' ? input(sim) : input); all.push(...sim.events); each?.(sim, sim.events); sim.events.length = 0; } return all; };
const of = (all, type) => all.filter((e) => e.type === type);
const by = (name) => LEVELS.find((l) => l.name === name), dice = (q) => () => ((q = (q * 16807) % 2147483647) / 2147483647);

// The season: everything is new once, in the chapter that is about it, and nothing gets hard in a hurry.
{
  const first = (test) => LEVELS.findIndex(test), start = CHAPTER_ENDS.map((_, c) => (c ? CHAPTER_ENDS[c - 1] + 1 : 0)), names = new Set(LEVELS.map((l) => l.name));
  check('every match has a place in the season', LEVELS.length === PLANS.length && names.size === PLANS.length && !names.has(undefined));
  for (const [what, test, c] of [['holes', (l) => l.holes?.length, 2], ['referees', (l) => l.defenders.some((d) => d.role === 'ref'), 3], ['slopes', (l) => l.tilt, 4], ['trampolines', (l) => l.pads?.length, 7], ['mowers', (l) => l.mowers?.length, 5], ['darkness', (l) => l.dark, 8]]) check(`${what} wait for their chapter, and open it`, first(test) === start[c], `${first(test)} not ${start[c]}`);
  check('sprinklers come after mowers', first((l) => l.sprinklers?.length) > start[5]); check('no slides in the first ten', first((l) => l.defenders.some((d) => d.slide)) >= 10); check('no green boots in the first fifteen', first((l) => l.defenders.some((d) => d.sprint)) >= 15);
  const top = (l) => Math.max(...l.defenders.filter((d) => d.role === 'hold' || d.role === 'chase').map((d) => d.speed)); for (const [n, v, many] of [[10, 5, 6], [30, 5.65, 9], [60, 5.85, 12]]) check(`gentle up to match ${n}`, LEVELS.slice(0, n).every((l) => top(l) <= v && l.defenders.filter((d) => !d.boss && d.role !== 'keeper' && d.role !== 'ref').length <= many), Math.max(...LEVELS.slice(0, n).map(top)));
}

// Bosses
const bosses = LEVELS.filter(isBoss); check('seven bosses in 135 matches', bosses.length === 7 && LEVELS.length === 135, `${bosses.length} of ${LEVELS.length}`); check('the season ends with one', isBoss(LEVELS.at(-1)));
{ const s = new Sim(by('Big Norman'), dice(3)), k = s.defenders.find((d) => d.boss); s.defenders = [k]; s.ball.x = k.x; s.ball.z = k.z + 4; s.ball.vz = -7.5; s.time = 5; let through = 0; for (let q = 1; q < 30; q++) { const t = new Sim(by('Big Norman'), dice(q)), n = t.defenders.find((d) => d.boss); t.defenders = [n]; t.time = 5; t.ball.x = n.x; t.ball.z = n.z + 5; t.ball.vz = -10; n.speed = 0; n.cooldown = 9; const all = run(t, 1.5, UP); if (of(all, 'nutmeg').length && of(all, 'goal').length) through++; } check('you can go between the giant\'s legs and score', through > 20, through); }
{ const s = new Sim(by('Thunderfoot'), dice(4)); s.kick = () => {}; const all = run(s, 9, UP); check('his boot opens the ground', of(all, 'stomp').length && of(all, 'collapse').length, `${of(all, 'stomp').length} ${of(all, 'collapse').length}`); check('nothing opens without him', !run(Object.assign(new Sim(by('Thunderfoot'), dice(4)), { defenders: [] }), 9).some((e) => e.type === 'collapse')); }
{ const s = new Sim(by('The head referee'), dice(5)); s.kick = () => {}; s.holes = []; const spells = of(run(s, 30, (q) => { const d = q.defenders.find((o) => o.boss); q.ball.x = d.x + 4; q.ball.z = d.z + 4; return STAY; }), 'spell').map((e) => e.kind); check('three different spells', new Set(spells).size === 3, spells); }
{ const s = new Sim(by('Heavyweight'), dice(6)), d = s.defenders.find((o) => o.boss); s.defenders = [d]; d.speed = 0; s.kick = () => {}; s.ball.x = 10; s.ball.z = 10; d.x = -12; d.z = 10; run(s, 2.5); check('the pitch tips towards him', s.slope.x < -2 && s.ball.x < 9, `${s.slope.x} ${s.ball.x}`); }
{ const s = new Sim(by('Skyscraper'), dice(7)), d = s.defenders.find((o) => o.boss); s.defenders = [d]; s.holes = []; s.time = 5; s.ball.x = d.x; s.ball.z = d.z + 1.3; s.ball.y = 2.6; d.state = 'windup'; d.t = d.windup; let y = 0; s.kick = () => { y ||= s.ball.y; }; run(s, 0.3, STAY, (q) => { if (!y) { q.ball.y = 2.6; q.ball.vy = 0; } }); check('he reaches you in the air', y > 2, y); }
{ const s = new Sim(by('The groundsman'), dice(8)); s.defenders = []; const m = s.mowers.find((o) => o.hunt); s.ball.x = 15; s.ball.z = 20; const before = Math.hypot(m.x - 15, m.z - 20); let hit = false; const all = run(s, 9); hit = all.some((e) => e.type === 'kicked' && e.by === 'mower'); check('the mower comes for you', hit, before); }
{ const s = new Sim(by('The lighthouse'), dice(9)), d = s.defenders.find((o) => o.boss); s.time = 5; d.speed = 0; s.defenders = s.defenders.filter((o) => o === d || Math.hypot(o.x - d.x, o.z - d.z) > 9); s.kick = () => {}; let all = false; run(s, 6, (q) => { q.ball.x = d.x; q.ball.z = d.z + 16; return STAY; }, (q) => { all ||= q.defenders.filter((o) => o.role !== 'keeper').every((o) => o.alert > 0); }); check('one look from him wakes them all', all); }

// Power-ups
check('only in arcade', LEVELS.every((l) => !l.drops) && arcadeRound(3, 'soccer').drops && !arcadeRound(3, 'football').drops); for (const k in POWERS) check(`${k} has a shape`, SHAPES[k]?.length > 4);
const round = (kind, q = 11) => { const s = new Sim(arcadeRound(6, 'soccer'), dice(q)); s.dropNext = Infinity; s.time = 5; s.drops.push({ kind, x: s.ball.x, z: s.ball.z, t: 1, got: false }); return s; };
{ const s = round('turbo'); s.defenders = []; run(s, 3, { ...UP, boost: true }); check('turbo keeps the burst full', s.boost > 0.98 && s.bursting); run(s, 2); check('and wears off', !s.power); }
{ const s = round('freeze'); run(s, 0.05); const was = s.defenders.map((d) => d.x + d.z); run(s, 2.5); check('freeze stops everyone', s.defenders.every((d, i) => d.x + d.z === was[i])); run(s, 2.5); check('then they move again', s.defenders.some((d, i) => d.x + d.z !== was[i])); }
{ const s = round('iron'), d = s.defenders[1]; run(s, 0.05); d.x = s.ball.x; d.z = s.ball.z - 1.5; d.speed = 0; const all = run(s, 1, UP); check('iron knocks them flat and is not kicked', of(all, 'flat').length === 1 && !of(all, 'kicked').length && s.kicksLeft === 3); }
{ const s = round('shield'); run(s, 0.05); check('shield is on', s.shield); s.kick(s.defenders[1]); check('takes one kick', !s.shield && s.kicksLeft === 3 && s.phase === 'play'); s.kick(s.defenders[1]); check('and only one', s.phase === 'kicked'); }
{ const s = round('life'); s.kicksLeft = 1; run(s, 0.05); check('a life back', s.kicksLeft === 2); s.drops.push({ kind: 'life', x: s.ball.x, z: s.ball.z, t: 1, got: false }, { kind: 'life', x: s.ball.x, z: s.ball.z, t: 1, got: false }); run(s, 0.05); check('never more than three', s.kicksLeft === 3); }
{ const s = new Sim(arcadeRound(2, 'soccer'), dice(12)); s.defenders = []; run(s, 40); const near = s.drops.every((p) => Math.abs(p.x) < 32 && p.z > -48); check('they keep coming, on the pitch', s.drops.length >= 9 && near, s.drops.length); check('and go again', s.drops[0].t > 30 && !s.drops[0].got); check('no life offered with all three', s.drops.every((p) => p.kind !== 'life')); }

// The warm-up cannot be lost
{ const s = new Sim(LESSON, dice(13)); s.time = 5; for (let i = 0; i < 8; i++) { s.kick(s.defenders[1]); run(s, 4); } check('the warm-up never runs out of lives', s.phase === 'play' && s.kicksLeft === 3); check('its teacher never kicks', !of(run(Object.assign(new Sim(LESSON, dice(2)), { defenders: [new Sim(LESSON).defenders[0]] }), 6, (q) => { q.ball.x = 0; q.ball.z = -16; return STAY; }), 'swing').length); }

// Trophies
check('twenty, all different', TROPHIES.length === 20 && new Set(TROPHIES.map((t) => t.id)).size === 20 && new Set(TROPHIES.map((t) => t.icon)).size === 20);
const now = (set) => ({ nutmegs: 0, time: 20, kicksLeft: 2, height: 0.1, spell: null, dark: false, starCount: 0, defenders: [], bursting: true, ...set }), goal = (set, before = []) => { watchMatch(true); const s = now(set); watch(s); for (const e of before) saw({ type: e }, s); saw({ type: 'goal' }, s); return news().map((t) => t.id).sort().join(); };
const want = (name, got, ids) => check(name, got === ids, `gave "${got}"`);
want('first goal', goal({}), 'off'); want('nothing twice', goal({}), ''); want('calm', goal({ bursting: false }), 'calm'); want('quick', goal({ time: 6.9 }), 'quick'); want('last life', goal({ kicksLeft: 1 }), 'last'); want('in the air', goal({ height: 1.3 }), 'air'); want('under a spell', goal({ spell: 'ice' }), 'hex');
want('post', goal({}, ['post']), 'post'); want('seen in the dark', goal({ dark: true }, ['spotted']), ''); want('unseen', goal({ dark: true }), 'ninja'); want('three stars, a life lost', goal({ starCount: 3 }), ''); want('three stars', goal({ starCount: 3, kicksLeft: 3 }), 'full');
want('bounces', goal({}, ['boing', 'boing', 'boing', 'boing', 'boing']), 'fly'); want('hole and mower', goal({}, ['dropped', 'squash']), 'hole,mow'); want('five power-ups', goal({}, Array(5).fill('power')), 'hungry'); want('three nutmegs', goal({ nutmegs: 3 }, ['nutmeg']), 'hat');
for (let i = 0; i < 50; i++) saw({ type: 'nutmeg' }, now({})); check('fifty nutmegs', has('needle')); watch(now({ defenders: [{ boss: 'wall', under: true }] })); check('between a giant\'s legs', has('legs')); watchRound(9); check('not yet ten', !has('ten')); watchRound(10); check('round ten', has('ten'));
const at = LEVELS.map((l, i) => (isBoss(l) ? i : -1)).filter((i) => i >= 0); S.levels = LEVELS; S.best = { [at[0]]: 9 }; S.level = 0; wonSeason(at); check('not a boss', !has('boss')); S.level = at[0]; wonSeason(at); check('a boss', has('boss') && !has('seven')); for (const i of at) S.best[i] = 9; wonSeason(at); check('all seven', has('seven') && !has('champ')); LEVELS.forEach((_, i) => { S.best[i] = 9; }); wonSeason(at); check('champions', has('champ')); check('every trophy can be won', TROPHIES.every((t) => has(t.id)), TROPHIES.filter((t) => !has(t.id)).map((t) => t.id));
if (failed) process.exit(1); console.log('Boss, power-up, warm-up and trophy checks passed');
