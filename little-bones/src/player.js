// The full-screen workout. The figure shows the move, the crowd keeps you company.
import { candy, CANDY, clamp, mix, isStill, rng } from './sprite.js';
import { solve, figure, props, shadow, lerpPose } from './rig.js';
import { MOVES, WORKOUTS, RAMP, REST, READY, at, steps, minutes } from './moves.js';
import { stage, only } from './stage.js';
import { Troupe, glyph, pyramids } from './troupe.js';
import { state, finish } from './store.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), el = $('player');
const img = (n, c = 'cover') => `<img class="${c}" src="art/${n}.webp" alt="">`;
const SCENE = { morning: img('sky') + img('cumulus', 'cumulus') + img('hills') + img('meadow'), noon: img('clearing'), dusk: img('clearing-dusk') };

let st, troupe, act, party, sweets = [], energy = .2, id, list, i, phase, left, mt, paused, over, back, lock, beep, done, ground = { y: 500 };
const span = () => phase === 'work' ? list[i].work : phase === 'ready' ? READY : REST;

function stars() { $('pStars').innerHTML = list.map(() => '<canvas width="68" height="68"></canvas>').join(''); dots(); }
function dots() { [...$('pStars').children].forEach((c, n) => { const x = c.getContext('2d'); x.clearRect(0, 0, 68, 68); const got = done.has(n); if (!got) { x.save(); x.filter = 'none'; candy(x, 34, 34, 25, n === i ? 'rgba(255,250,240,.92)' : 'rgba(255,250,240,.42)'); x.restore(); } else candy(x, 34, 34, 25, CANDY[n % CANDY.length], n); c.className = n === i && !over ? 'now' : ''; }); }
function words() { const s = list[i], m = MOVES[s.m], side = m.sides ? s.side ? 'Other side' : 'First side' : ''; $('pTag').textContent = phase === 'ready' ? 'Get into position' : phase === 'rest' ? 'Rest. Next up' + (side ? `, ${side.toLowerCase()}` : '') : side; $('pName').textContent = m.name; $('pCue').textContent = m.cue; }
function enter(p, n = i) { phase = p; i = n; left = span(); mt = 0; beep = 4; words(); dots(); if (p === 'work') { snd.go(); act.wave(); } else if (p === 'rest') { snd.rest(); act.wave(); snd.chatter(6); } }
function step() { if (phase !== 'work') return enter('work'); done.add(i); if (i < list.length - 1) enter('rest', i + 1); else end(); }
function end() {
  over = true; el.classList.add('over'); snd.music(false); snd.fanfare(); energy = 1; party = 0; rain(isStill() ? 16 : 70); if (done.size) finish(id, done.size); dots(); lock?.release?.().catch(() => {}); lock = null;
  $('pTag').textContent = ''; $('pName').textContent = WORKOUTS[id].name; $('pCue').textContent = `${new Set([...done].map(n => list[n].m)).size} moves, ${done.size} sugar ${done.size === 1 ? 'star' : 'stars'} for the jar.`; $('pDone').focus({ preventScroll: true });
}
function pause(v) { if (over) return; paused = v; el.classList.toggle('paused', v); $('pPlay').setAttribute('aria-label', v ? 'Resume' : 'Pause'); snd.music(!v && state.sound); }

function frame(x, w, h, t, dt, s) {
  const small = w < 760, m = MOVES[list[i].m]; ground.y = h - (small ? 58 : 74);
  if (!paused && !over) { left -= dt; mt += dt; if (left <= beep - 1 && beep > 1) { beep = Math.ceil(left); if (beep >= 1) snd.tick(); } if (left <= 0) step(); }
  const secs = String(Math.max(0, Math.ceil(left))); if ($('pTime').textContent !== secs) $('pTime').textContent = secs;
  const wk = phase === 'work', part = wk ? 1 - left / span() : 0;
  if (!over) energy = paused ? 0 : wk ? mix(.16, .85, part ** 1.6) + (left < 5 ? .15 : 0) : .3; const tick = paused ? 0 : dt; fallRain(tick);
  const look = (a, b) => over ? [0, -.8] : [clamp((w / 2 - a) / 200, -1, 1), -.6], mood = { energy, mood: paused ? 'sleep' : null, look }, spots = pyramids(w, ground.y + (small ? 24 : 18), small ? 10 : 19, w * (small ? .13 : .14), w * (small ? .87 : .86));
  // finished: the whole troupe turns into a star, then a heart, then you, cheering
  if (over) { party += dt; const turn = (party / 5.5 | 0) % 3, size = Math.min(w * .82, ground.y - 90), g = turn < 2 && glyph(turn ? 'heart' : 'star', size, troupe.n, small ? 17 : 25); act.begin(s, g ? g.key : 'cheer', h / 2, dt); if (g) { act.onlookers(x, w, false, spots, mood); for (const c of sweets) candy(x, c.x, c.y, c.r, c.c, c.a); act.emblem(x, g, w / 2, 70 + size / 2, size, { mood: 'happy' }); act.end(); act.onlookers(x, w, true, spots, mood); troupe.fly(x, dt, s.box.left, s.box.top); return; } }
  else act.begin(s, `${id} ${list[i].m} ${list[i].side}`, h / 2, dt);
  act.onlookers(x, w, false, spots, mood); for (const c of sweets) candy(x, c.x, c.y, c.r, c.c, c.a);
  const flip = list[i].side && !over, put = flip ? (x, px, py, r, q) => { x.save(); x.translate(w, 0); x.scale(-1, 1); act.put(x, w - px, py, r, { ...q, rot: -(q.rot || 0), flip: true }); x.restore(); } : act.put.bind(act);
  const a = over ? { pose: cheer(t), key: 1, hold: 1 } : at(m, mt), j = solve(a.pose), flat = !over && m.props?.includes('mat'), sc = Math.min((ground.y - 74) / 122, w / (flat ? 142 : 88)), o = { ox: w / 2, oy: ground.y, s: sc, t, put, alpha: act.pres, moodOf: (kind, n) => over ? 'happy' : paused ? 'sleep' : kind === m.part && a.key % 2 && a.hold > 0 ? (left < 8 ? 'strain' : 'happy') : 'calm', glow: wk && !paused && !over ? m.part : null };
  x.save(); if (flip) { x.translate(w, 0); x.scale(-1, 1); } shadow(x, j, o); if (!over) props(x, m.props, j, o, 'back'); figure(x, j, '', o); if (!over) props(x, m.props, j, o, 'front'); x.restore();
  act.end(); act.onlookers(x, w, true, spots, mood); troupe.fly(x, dt, s.box.left, s.box.top);
}
function rain(n) { const q = rng(9); sweets = Array.from({ length: n }, (_, k) => ({ x: q() * st.w, y: -30 - q() * 700, v: 60 + q() * 60, r: 8 + q() * 6, c: CANDY[k % CANDY.length], a: q() * 6, g: ground.y + q() * (st.h - ground.y), down: false })); }
function fallRain(dt) { for (const c of sweets) if (!c.down) { c.v += 520 * dt; c.y += c.v * dt; c.a += dt * 4; if (c.y > c.g) { c.y = c.g; if (c.v > 130) c.v *= -.38; else c.down = true; } } }
const cheer = t => { const m = MOVES.reach, b = isStill() ? 1 : .5 + .5 * Math.sin(t * 6); return lerpPose(m.keys[1][0], { ...m.keys[1][0], hip: [0, 46], armN: [30, 20], armF: [30, 20], legN: [6.5, 3], legF: [-6.5, 3], tall: 1 }, b); };

export function openPlayer(which) {
  id = which; list = steps(id, RAMP[state.level]); done = new Set(); paused = over = false; el.classList.remove('over', 'paused'); $('pPlay').setAttribute('aria-label', 'Pause'); back = document.activeElement; $('playPaint').innerHTML = SCENE[WORKOUTS[id].time];
  el.hidden = false; document.body.classList.add('playing'); for (const k of ['main', 'footer', 'header']) document.querySelector(k).inert = true;
  troupe = new Troupe(innerWidth < 760 ? 40 : 56, 8); act = troupe.act(); sweets = [];
  st ||= stage($('playC'), frame); only(st); i = 0; stars(); if (state.sound) { snd.wake(); snd.music(true); } enter('ready', 0); $('pPlay').focus({ preventScroll: true });
  navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
}
function close() { el.hidden = true; document.body.classList.remove('playing'); for (const k of ['main', 'footer', 'header']) document.querySelector(k).inert = false; only(null); snd.music(false); lock?.release?.().catch(() => {}); lock = null; back?.focus?.({ preventScroll: true }); }
const nudge = n => { if (over) return; if (n > 0) { if (phase === 'work') { if (i < list.length - 1) enter('ready', i + 1); else if (done.size) end(); else close(); } else enter('work'); } else enter('ready', mt > 3 || !i ? i : i - 1); };
$('pExit').addEventListener('click', close); $('pDone').addEventListener('click', close); $('pWeek').addEventListener('click', close);
$('pPlay').addEventListener('click', () => pause(!paused)); $('pNext').addEventListener('click', () => nudge(1)); $('pBack').addEventListener('click', () => nudge(-1));
$('pSound').addEventListener('click', () => { if (!paused && !over) snd.music(state.sound); });
$('playC').addEventListener('pointerdown', e => { const n = troupe.poke(e.clientX, e.clientY, 110); for (let k = 0; k < Math.min(n, 5); k++) snd.squeak(Math.random(), .07, k * .06); });
addEventListener('keydown', e => { if (el.hidden) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') nudge(1); else if (e.key === 'ArrowLeft') nudge(-1); else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); pause(!paused); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !el.hidden && !paused) pause(true); });
// Lets a test jump to the end of the current phase.
export const debug = { skip: s => { left = Math.min(left, s); } };
