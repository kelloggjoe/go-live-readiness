// The full-screen workout. The figure shows the move, the crowd keeps you company.
import { candy, CANDY, clamp, mix, isStill } from './sprite.js';
import { solve, figure, props, shadow, lerpPose } from './rig.js';
import { MOVES, WORKOUTS, RAMP, REST, READY, at, steps, minutes } from './moves.js';
import { stage, only, Crowd } from './stage.js';
import { state, finish } from './store.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), el = $('player');
const img = (n, c = 'cover') => `<img class="${c}" src="art/${n}.webp" alt="">`;
const SCENE = { morning: img('sky') + img('cumulus', 'cumulus') + img('hills') + img('meadow'), noon: img('clearing'), dusk: img('clearing-dusk') };

let st, crowd, id, list, i, phase, left, mt, paused, over, back, lock, beep, done, ground = { y: 500 };
const span = () => phase === 'work' ? list[i].work : phase === 'ready' ? READY : REST;

function stars() { $('pStars').innerHTML = list.map(() => '<canvas width="68" height="68"></canvas>').join(''); dots(); }
function dots() { [...$('pStars').children].forEach((c, n) => { const x = c.getContext('2d'); x.clearRect(0, 0, 68, 68); const got = done.has(n); if (!got) { x.save(); x.filter = 'none'; candy(x, 34, 34, 25, n === i ? 'rgba(255,250,240,.92)' : 'rgba(255,250,240,.42)'); x.restore(); } else candy(x, 34, 34, 25, CANDY[n % CANDY.length], n); c.className = n === i && !over ? 'now' : ''; }); }
function words() { const s = list[i], m = MOVES[s.m], side = m.sides ? s.side ? 'Other side' : 'First side' : ''; $('pTag').textContent = phase === 'ready' ? 'Get into position' : phase === 'rest' ? 'Rest. Next up' + (side ? `, ${side.toLowerCase()}` : '') : side; $('pName').textContent = m.name; $('pCue').textContent = m.cue; }
function enter(p, n = i) { phase = p; i = n; left = span(); mt = 0; beep = 4; words(); dots(); if (p === 'work') { snd.go(); crowd.wave(.6); } else if (p === 'rest') { snd.rest(); crowd.jump(1.1); snd.chatter(6); } }
function step() { if (phase !== 'work') return enter('work'); done.add(i); if (i < list.length - 1) enter('rest', i + 1); else end(); }
function end() {
  over = true; el.classList.add('over'); snd.music(false); snd.fanfare(); crowd.energy = 1; crowd.wave(1); crowd.rain(isStill() ? 16 : 70, st.w); if (done.size) finish(id, done.size); dots(); lock?.release?.().catch(() => {}); lock = null;
  $('pTag').textContent = ''; $('pName').textContent = WORKOUTS[id].name; $('pCue').textContent = `${new Set([...done].map(n => list[n].m)).size} moves, ${done.size} sugar ${done.size === 1 ? 'star' : 'stars'} for the jar.`; $('pDone').focus({ preventScroll: true });
}
function pause(v) { if (over) return; paused = v; el.classList.toggle('paused', v); $('pPlay').setAttribute('aria-label', v ? 'Resume' : 'Pause'); snd.music(!v && state.sound); }

function frame(x, w, h, t, dt, s) {
  const small = w < 760, m = MOVES[list[i].m]; ground.y = h - (small ? 58 : 74);
  if (!paused && !over) { left -= dt; mt += dt; if (left <= beep - 1 && beep > 1) { beep = Math.ceil(left); if (beep >= 1) snd.tick(); } if (left <= 0) step(); }
  const secs = String(Math.max(0, Math.ceil(left))); if ($('pTime').textContent !== secs) $('pTime').textContent = secs;
  const wk = phase === 'work', part = wk ? 1 - left / span() : 0; crowd.mood = paused ? 'sleep' : null;
  if (!over) crowd.energy = paused ? 0 : wk ? mix(.16, .85, part ** 1.6) + (left < 5 ? .15 : 0) : .3; if (paused) dt = 0; crowd.update(dt, w, h); if (over && Math.random() < dt * .9) crowd.wave(Math.random());
  const look = (a, b) => over ? [0, -.8] : [clamp((w / 2 - a) / 200, -1, 1), -.6], all = crowd.all;
  crowd.all = all.filter(q => q.z < .35); const cd = crowd.candies; crowd.candies = cd.filter(q => q.z < .5); crowd.draw(x, w, h, s, look);
  const a = over ? { pose: cheer(t), key: 1, hold: 1 } : at(m, mt), j = solve(a.pose), flat = !over && m.props?.includes('mat'), sc = Math.min((ground.y - 74) / 122, w / (flat ? 142 : 88)), o = { ox: w / 2, oy: ground.y, s: sc, t, moodOf: (kind, n) => over ? 'happy' : paused ? 'sleep' : kind === m.part && a.key % 2 && a.hold > 0 ? (left < 8 ? 'strain' : 'happy') : 'calm', glow: wk && !paused && !over ? m.part : null };
  x.save(); if (list[i].side && !over) { x.translate(w, 0); x.scale(-1, 1); } shadow(x, j, o); if (!over) props(x, m.props, j, o, 'back'); figure(x, j, '', o); if (!over) props(x, m.props, j, o, 'front'); x.restore();
  crowd.all = all.filter(q => q.z >= .35); crowd.candies = cd.filter(q => q.z >= .5); crowd.draw(x, w, h, s, look); crowd.all = all; crowd.candies = cd;
}
const cheer = t => { const m = MOVES.reach, b = isStill() ? 1 : .5 + .5 * Math.sin(t * 6); return lerpPose(m.keys[1][0], { ...m.keys[1][0], hip: [0, 46], armN: [30, 20], armF: [30, 20], legN: [6.5, 3], legF: [-6.5, 3], tall: 1 }, b); };

export function openPlayer(which) {
  id = which; list = steps(id, RAMP[state.level]); done = new Set(); paused = over = false; el.classList.remove('over', 'paused'); $('pPlay').setAttribute('aria-label', 'Pause'); back = document.activeElement; $('playPaint').innerHTML = SCENE[WORKOUTS[id].time];
  el.hidden = false; document.body.classList.add('playing'); for (const k of ['main', 'footer', 'header']) document.querySelector(k).inert = true;
  crowd = new Crowd(innerWidth < 760 ? 11 : 24, { seed: 5, r: innerWidth < 760 ? 14 : 20, span: [.02, .98], avoid: innerWidth < 760 ? null : [.4, .6], ground: (px, w, h, z) => z < .35 ? ground.y - 4 + z * 20 : mix(ground.y + 26, h - 4, (z - .35) / .65) });
  st ||= stage($('playC'), frame); only(st); i = 0; stars(); if (state.sound) { snd.wake(); snd.music(true); } enter('ready', 0); $('pPlay').focus({ preventScroll: true });
  navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
}
function close() { el.hidden = true; document.body.classList.remove('playing'); for (const k of ['main', 'footer', 'header']) document.querySelector(k).inert = false; only(null); snd.music(false); lock?.release?.().catch(() => {}); lock = null; back?.focus?.({ preventScroll: true }); }
const nudge = n => { if (over) return; if (n > 0) { if (phase === 'work') { if (i < list.length - 1) enter('ready', i + 1); else if (done.size) end(); else close(); } else enter('work'); } else enter('ready', mt > 3 || !i ? i : i - 1); };
$('pExit').addEventListener('click', close); $('pDone').addEventListener('click', close); $('pWeek').addEventListener('click', close);
$('pPlay').addEventListener('click', () => pause(!paused)); $('pNext').addEventListener('click', () => nudge(1)); $('pBack').addEventListener('click', () => nudge(-1));
$('pSound').addEventListener('click', () => { if (!paused && !over) snd.music(state.sound); });
$('playC').addEventListener('pointerdown', e => { const u = e.offsetX / $('playC').clientWidth; for (const c of crowd.all) if (Math.abs(c.u - u) < .08) { c.late = Math.random() * .2 + .01; c.big = 1.2; snd.squeak(); } });
addEventListener('keydown', e => { if (el.hidden) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') nudge(1); else if (e.key === 'ArrowLeft') nudge(-1); else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); pause(!paused); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !el.hidden && !paused) pause(true); });
// Lets a test jump to the end of the current phase.
export const debug = { skip: s => { left = Math.min(left, s); } };
