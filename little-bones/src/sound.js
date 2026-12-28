// Every sound is made here, from oscillators. The sprites squeak; they never speak.
import { state } from './store.js';
let ac, out;
function wake() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); out = ac.createGain(); out.gain.value = .5; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
addEventListener('pointerdown', () => { if (state.sound) wake(); }, { once: true });
const live = () => state.sound && ac && ac.state !== 'suspended' ? ac : null;
function tone(f0, f1, dur, vol, type = 'sine', at = 0) { const a = live(); if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.012, dur * .2)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
export const squeak = (pitch = Math.random(), vol = .07, at = 0) => { const f = 950 + pitch * 1100; tone(f, f * 1.55, .075, vol, 'triangle', at); if (pitch > .5) tone(f * 1.25, f * 1.9, .06, vol * .8, 'triangle', at + .085); };
export const chatter = (n = 6, vol = .05) => { for (let i = 0; i < n; i++) squeak(Math.random(), vol * (.5 + Math.random() * .6), Math.random() * .7); };
const NOTE = n => 261.63 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][n] / 12);
export const pluck = (n, vol = .16, at = 0) => { const f = NOTE(n); tone(f, f, 1.5, vol, 'sine', at); tone(f * 2.01, f * 2, .6, vol * .25, 'sine', at); tone(f * 5.4, f * 5.3, .07, vol * .15, 'sine', at); };
export const go = () => { [2, 4, 7].forEach((n, i) => pluck(n, .15, i * .13)); };
export const rest = () => { [5, 3].forEach((n, i) => pluck(n, .13, i * .2)); };
export const tick = () => tone(820, 640, .05, .12, 'triangle');
export const fanfare = () => { [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => pluck(n, .15, i * .12)); for (let k = 0; k < 4; k++) setTimeout(() => chatter(9, .05), 400 + k * 450); };
// a slow waltz that never quite repeats
let tune, beat = 0; export function music(onoff) { clearInterval(tune); tune = null; if (!onoff) return; const bass = [0, 3, 1, 4]; tune = setInterval(() => { const bar = beat / 3 | 0, b = beat % 3; if (!b) pluck(bass[bar % 4], .07); else if (Math.random() < .6) pluck(bass[bar % 4] + 2, .032); if (Math.random() < (b ? .34 : .6)) pluck(3 + (Math.random() * 6 | 0), .055, Math.random() < .3 ? .22 : 0); beat++; }, 520); }
export function toggle(v) { if (v) { wake(); setTimeout(() => chatter(3), 60); } }
export { wake };
