// The full-screen workout: same film, one more scene, with a clock over it.
import { candy, CANDY, isStill, rng } from './sprite.js';
import { MOVES, WORKOUTS, RAMP, REST, READY, steps } from './moves.js';
import { state, finish } from './store.js';
import { go, show, view, scenes } from './show.js';
import { S } from './scenes.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), el = $('player'), P = S.play;
let id, list, i, phase, left, paused, over, back, from, lock, beep, done;
export const playing = () => !el.hidden;
const span = () => phase === 'work' ? list[i].work : phase === 'ready' ? READY : REST;

function dots() { [...$('pStars').children].forEach((c, n) => { const x = c.getContext('2d'); x.clearRect(0, 0, 68, 68); candy(x, 34, 34, 25, done.has(n) ? CANDY[n % CANDY.length] : n === i ? 'rgba(250,244,228,.95)' : 'rgba(250,244,228,.4)', done.has(n) ? n : 0); c.className = n === i && !over ? 'now' : ''; }); }
function words() { const s = list[i], m = MOVES[s.m], side = m.sides ? s.side ? 'Other side' : 'First side' : ''; $('pTag').textContent = phase === 'ready' ? 'Get into position' : phase === 'rest' ? 'Rest. Next up' + (side ? `, ${side.toLowerCase()}` : '') : side; $('pName').textContent = m.name; $('pCue').textContent = m.cue; }
function enter(p, n = i) { phase = p; i = n; left = span(); beep = 4; Object.assign(P, { move: list[i].m, side: list[i].side, mt: 0, rest: p !== 'work', part: 0 }); words(); dots(); if (p === 'work') snd.go(); else if (p === 'rest') { snd.rest(); snd.chatter(6); } }
function step() { if (phase !== 'work') return enter('work'); done.add(i); if (i < list.length - 1) enter('rest', i + 1); else end(); }
function end() {
  over = P.over = true; el.classList.add('over'); snd.music(false); snd.fanfare(); if (done.size) finish(id, done.size); dots(); lock?.release?.().catch(() => {}); lock = null; rain(isStill() ? 14 : 60);
  $('pTag').textContent = ''; $('pName').textContent = WORKOUTS[id].name; const n = new Set([...done].map(n => list[n].m)).size; $('pCue').textContent = `${n} ${n === 1 ? 'move' : 'moves'}, ${done.size} sugar ${done.size === 1 ? 'star' : 'stars'} for the jar.`; $('pDone').focus({ preventScroll: true });
}
function pause(v) { if (over) return; paused = P.paused = v; el.classList.toggle('paused', v); $('pPlay').setAttribute('aria-label', v ? 'Resume' : 'Pause'); snd.music(!v && state.sound); }
P.frame = dt => {
  for (const c of P.sweets || []) if (!c.down) { c.v += 520 * dt; c.y += c.v * dt; c.a += dt * 4; if (c.y > c.g) { c.y = c.g; if (c.v > 130) c.v *= -.38; else c.down = true; } }
  if (paused || over || el.hidden) return; left -= dt; P.mt += dt; if (left <= beep - 1 && beep > 1) { beep = Math.ceil(left); if (beep >= 1) snd.tick(); } if (left <= 0) step(); P.part = phase === 'work' ? 1 - left / span() : 0; const s = String(Math.max(0, Math.ceil(left))); if ($('pTime').textContent !== s) $('pTime').textContent = s;
};
function rain(n) { const q = rng(9), V = view(scenes.play, innerWidth, innerHeight); P.sweets = Array.from({ length: n }, (_, k) => ({ x: q() * innerWidth, y: -30 - q() * 700, v: 60 + q() * 60, r: 7 + q() * 4, c: CANDY[k % CANDY.length], a: q() * 6, g: V.y + (1080 + q() * 190) * V.k, down: false })); }

export function openPlayer(which) {
  id = which; list = steps(id, RAMP[state.level]); done = new Set(); paused = over = false; Object.assign(P, { paused: false, over: false, time: WORKOUTS[id].time, sweets: null }); el.classList.remove('over', 'paused'); $('pPlay').setAttribute('aria-label', 'Pause'); back = document.activeElement; from = show.tab;
  $('pStars').innerHTML = list.map(() => '<canvas width="68" height="68"></canvas>').join(''); el.hidden = false; $('ui').hidden = true; if (state.sound) { snd.wake(); snd.music(true); } enter('ready', 0); go('play'); $('pPlay').focus({ preventScroll: true });
  navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
}
function close() { el.hidden = true; $('ui').hidden = false; P.paused = false; go(from); snd.music(false); lock?.release?.().catch(() => {}); lock = null; back?.focus?.({ preventScroll: true }); }
const nudge = n => { if (over) return; if (n > 0) { if (phase === 'work') { if (i < list.length - 1) enter('ready', i + 1); else if (done.size) end(); else close(); } else enter('work'); } else enter('ready', P.mt > 3 || !i ? i : i - 1); };
$('pExit').addEventListener('click', close); $('pDone').addEventListener('click', close); $('pWeek').addEventListener('click', close);
$('pPlay').addEventListener('click', () => pause(!paused)); $('pNext').addEventListener('click', () => nudge(1)); $('pBack').addEventListener('click', () => nudge(-1));
$('pSound').addEventListener('click', () => { if (!paused && !over) snd.music(state.sound); });
addEventListener('keydown', e => { if (el.hidden) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') nudge(1); else if (e.key === 'ArrowLeft') nudge(-1); else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); pause(!paused); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !el.hidden && !paused) pause(true); });
// Lets a test jump to the end of the current phase.
export const debug = { skip: s => { left = Math.min(left, s); } };
