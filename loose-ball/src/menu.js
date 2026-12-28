import { S, store, pick, starTotal, unlocked, myBall } from './saved.js';
import { STAR, SHELF, ballPicture } from './balls.js';
import { TROPHIES, has, found, icon, backdate, wonOn } from './trophies.js';
import { MAX_KICKS } from './sim.js';
import { change } from './motion.js';
import { keeperTip } from './levels.js';
import { drawRoad, lookAlong } from './season.js';
import { startAudio, setMuted, sound } from './audio.js';

// Every screen you see when not playing. None of this needs the 3D game, so it works as soon as the page
// opens and the stadium is built behind it. The game plugs itself in through ready().
export const $ = (id) => document.getElementById(id);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let game = null, broken = '', wish = ''; // wish: what was pressed before the game was ready to play it

// Three star icons, the first n of them filled in.
const starPath = STAR.map(([x, y], i) => `${i ? 'L' : 'M'}${(12 + x * 9.5).toFixed(1)} ${(12.6 - y * 9.5).toFixed(1)}`).join('') + 'Z';
const starIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${starPath}"/></svg>`;
export const starRow = (n) => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map((k) => `<svg viewBox="0 0 24 24" class="${k < n ? 'on' : ''}"><path d="${starPath}"/></svg>`).join('')}</span>`;

const boss = (l) => l.added === 3;
// Writes out one of the screens. Season is the road through the matches.
export function draw(screen) {
  const { levels, level, best, stars, far } = S; document.body.dataset.mode = 'menu'; document.body.dataset.screen = screen;
  const l = levels[level], facts = [...(boss(l) ? ['Boss match'] : []), `${l.defenders.length} ${l.defenders.length === 1 ? 'player' : 'players'}`, ...(keeperTip(l) ? [keeperTip(l)] : []), ...(best[level] ? [`your best ${best[level].toFixed(1)} s`] : [])], won = Object.keys(best).length;
  $('fixture').innerHTML = `<b>${level + 1}. ${l.name}</b> <span>${facts.join(', ')}. ${l.tip}</span>`;
  $('seasonLine').textContent = won ? `${won} of ${levels.length} matches won` : `${levels.length} matches, three stars in each`;
  const total = starTotal(), next = SHELF.find((b) => !unlocked(b, total)); $('shopLine').textContent = next ? `Next ball in ${next.stars - total} star${next.stars - total === 1 ? '' : 's'}` : 'Every ball unlocked';
  if (broken) $('fixture').textContent = broken;
  if (screen === 'season') drawRoad($('levels'), starRow, still);
  if (screen === 'shop') drawShop();
  $('trophyLine').textContent = `${found()} of ${TROPHIES.length} found`; if (screen === 'trophies') drawCups();
  $('arcadeLine').textContent = far > 1 ? `Your furthest: round ${far}` : 'One more defender every goal';
}
// A trophy you have found turns over to show when.
function drawCups() {
  $('cups').innerHTML = TROPHIES.map((t, i) => {
    const n = `style="--n:${i * 0.35 + 1};--i:${i}"`, front = `${icon(t)}<b>${t.name}</b>`; if (!has(t.id)) return `<div ${n} role="img" aria-label="${t.name}, not found yet"><span class="face">${front}</span></div>`;
    const d = wonOn(t.id), say = (o) => d.toLocaleDateString(undefined, o); return `<button ${n} class="got" aria-pressed="false" aria-label="${t.name}. ${t.how}. ${d ? `Won ${say({ day: 'numeric', month: 'long', year: 'numeric' })}` : 'Won early on'}"><span class="turn"><span class="face">${front}<span>${t.how}</span></span><span class="face date">${d ? `<b>${say({ day: 'numeric', month: 'short' })}</b><span>${d.getFullYear()}</span>` : '<b>Early on</b>'}</span></span></button>`;
  }).join('');
}
$('cups').addEventListener('click', (e) => { const b = e.target.closest('.got'); if (!b) return; startAudio(); const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); sound(on ? 'glint' : 'whoosh'); });
function drawShop() {
  const total = starTotal(), mine = myBall(); $('stand').firstElementChild.src = ballPicture(mine); game?.stand(mine); $('shopStars').innerHTML = `${starIcon}<b>${total}</b> of ${S.levels.length * 3} stars`;
  $('balls').innerHTML = SHELF.map((b, i) => { const open = unlocked(b, total), on = mine === b.id; return `<button data-ball="${b.id}" style="--n:${i * 0.6 + 1}" class="${open ? '' : 'shut'}" aria-pressed="${on}" ${open ? '' : 'aria-disabled="true"'} aria-label="${b.name}, ${on ? 'in use' : open ? 'unlocked' : `needs ${b.stars} stars`}"><img src="${ballPicture(b.id)}" alt="" width="110" height="110"><b>${b.name}</b><span>${on ? 'In use' : open ? 'Use' : `${starIcon}${b.stars}`}</span></button>`; }).join('');
}
$('balls').addEventListener('click', (e) => {
  const el = e.target.closest('[data-ball]'); if (!el) return; startAudio(); const b = SHELF.find((q) => q.id === el.dataset.ball);
  if (!unlocked(b)) { if (!still) el.animate([0, -7, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260); return; }
  store.set('ball', b.id); game?.ball(); $('stand').firstElementChild.src = ballPicture(b.id); if (game) game.stand(b.id, true); else sound('hop'); for (const q of $('balls').children) { const on = q === el; q.setAttribute('aria-pressed', on); if (!q.classList.contains('shut')) { q.lastElementChild.textContent = on ? 'In use' : 'Use'; q.setAttribute('aria-label', `${q.children[1].textContent}, ${on ? 'in use' : 'unlocked'}`); } }
});

export const waiting = () => !!wish; // somebody has pressed play already
export const show = (screen) => (game ? game.show(screen) : draw(screen));
const menu = () => show('season'), focusOn = { title: 'toSeason', season: 'play', options: 'optBack', shop: 'shopBack', trophies: 'cupBack' };
let from = 'toSeason'; // the title button to go back to
function forget() { wish = ''; $('play').textContent = broken ? 'Could not load' : 'Kick off'; }
function go(screen, back) { forget(); sound('whoosh'); change(back ? 'back' : 'on', () => { show(screen); $(screen === 'title' ? from : focusOn[screen]).focus({ preventScroll: true }); }, still); }
export const home = () => go(S.arcade ? 'title' : 'season', true);
// Into a match. Pressed too early, it says so and goes by itself the moment everything is there.
function kickOff(what) {
  startAudio(); if (game) { change('kick', game[what], still); return; }
  wish = what; $(what === 'arcade' ? 'arcadeLine' : 'play').textContent = 'Loading';
}

lookAlong($('levels'));
function choose(i) { if (i === S.level || !S.levels[i]) return; forget(); S.level = i; sound(boss(S.levels[i]) ? 'gate' : 'hop'); menu(); }
$('levels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { startAudio(); choose(+b.dataset.i); b.focus({ preventScroll: true }); } });
$('play').onclick = () => kickOff('start');
$('toSeason').onclick = () => { startAudio(); from = 'toSeason'; go('season'); }; $('toOptions').onclick = () => { startAudio(); from = 'toOptions'; go('options'); };
$('toArcade').onclick = () => { from = 'toArcade'; kickOff('arcade'); };
$('toShop').onclick = () => { startAudio(); from = 'toShop'; go('shop'); };
$('toTrophies').onclick = () => { startAudio(); from = 'toTrophies'; go('trophies'); }; $('toLesson').onclick = () => { if (game) kickOff('lesson'); };
$('cupBack').onclick = $('back').onclick = $('optBack').onclick = $('shopBack').onclick = () => go('title', true);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && document.body.dataset.mode === 'menu' && document.body.dataset.screen !== 'title') { go('title', true); e.stopImmediatePropagation(); }
  const way = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
  if (way && document.body.dataset.mode === 'menu' && document.body.dataset.screen === 'season') { choose(S.level + way); if (document.activeElement?.closest('#levels')) $('level' + S.level).focus({ preventScroll: true }); e.preventDefault(); }
  if (e.code === 'KeyM') { setOption('sound', options.sound === 'on' ? 'off' : 'on'); startAudio(); }
});

// Options, kept between visits.
export const options = { sound: store.get('muted', false) ? 'off' : 'on', shake: store.get('shake', 'on'), picture: store.get('picture', 'best'), replay: store.get('replay', 'on') };
function setOption(key, v) {
  options[key] = v; if (key === 'sound') { store.set('muted', v === 'off'); setMuted(v === 'off'); } else store.set(key, v);
  game?.option(key); for (const b of document.querySelectorAll(`[data-opt=${key}] button`)) b.setAttribute('aria-pressed', b.dataset.v === v);
}
for (const [k, v] of Object.entries(options)) setOption(k, v);
$('options').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { setOption(b.parentElement.dataset.opt, b.dataset.v); startAudio(); } });

// The match to offer first, and the screen to open on. d: where you were, when a new version of the page is published.
function open(d) {
  pick('soccer'); backdate(); S.level = S.levels[d?.level] ? d.level : Math.max(0, S.levels.findIndex((_, i) => !S.best[i])); $('kicks').innerHTML = '<i></i>'.repeat(MAX_KICKS);
  show(focusOn[d?.screen] ? d.screen : 'title'); $('status').hidden = true; forget(); for (const id of ['toSeason', 'toArcade', 'toShop', 'toTrophies', 'toOptions', 'play']) $(id).disabled = false;
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ level: S.level, screen: document.body.dataset.screen }));
if (hot?.ready) hot.ready(open); else open();

// Called by the game once it can be played: { show, start, arcade, ball, stand, option }.
export function ready(g) {
  game = g; show(document.body.dataset.screen || 'title'); if (wish) { const w = wish; forget(); kickOff(w); }
}
export function failed(why) {
  broken = why; draw(document.body.dataset.screen || 'title'); forget(); $('status').textContent = why; $('status').hidden = false; for (const id of ['play', 'toArcade']) $(id).disabled = true;
}
