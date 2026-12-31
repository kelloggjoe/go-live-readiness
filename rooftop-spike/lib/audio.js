// Sound effects are synthesised here, the music lives in music.js. No audio files.
import { Music } from './music.js';
let ac, out, song, bus, fx, crowd, wet, wetOn = false, noiseBuf, dst, pans, on = true, vm = 2, vf = 2, scene_ = 'menu', roof_ = 'dusk', vary = 1, seen = {}, calmT = 0, calm = 0;
const LV = [0, .45, .75, 1.1], hz = n => 440 * 2 ** ((n - 69) / 12);
export function start() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); build(ac, ac.destination); setInterval(() => { if (ac.state === 'running') song.tick(); }, 60);
}
// iPhones stop the sound for calls, alarms and app switches. Safe to call at any time.
export function wake() { if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume?.().catch?.(() => {}); }
function build(c, dest) {
  out = c.createGain(); out.gain.value = on ? .55 : 0; const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -16; cmp.ratio.value = 4; cmp.attack.value = .004; cmp.release.value = .18; const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; out.connect(cmp).connect(lim).connect(dest);
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  bus = c.createGain(); bus.gain.value = .42 * LV[vm]; bus.connect(out); song = new Music(c, bus, noiseBuf); song.set(scene_); song.place(roof_);
  fx = c.createGain(); fx.gain.value = LV[vf]; fx.connect(out); dst = fx; pans = [-.55, -.28, 0, .28, .55].map(v => { const p = c.createStereoPanner(); p.pan.value = v; p.connect(fx); return p; });
  wet = c.createGain(); wet.gain.value = wetOn ? .03 : 0; wet.connect(fx); { const n = c.createBufferSource(), h = c.createBiquadFilter(); n.buffer = noiseBuf; n.loop = true; h.type = 'highpass'; h.frequency.value = 3200; n.connect(h).connect(wet); n.start(); }
  crowd = c.createGain(); crowd.gain.value = .02; crowd.connect(fx); for (const [f, q, g] of [[520, .7, 1], [1150, 1.4, .5]]) { const n = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); n.buffer = noiseBuf; n.loop = true; n.playbackRate.value = q; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g; n.connect(b).connect(v).connect(crowd); n.start(); }
}
export function rain(v) { wetOn = v; if (wet) wet.gain.setTargetAtTime(v ? .03 : 0, ac.currentTime, .6); }
export function mute(m) { on = !m; if (out) out.gain.setTargetAtTime(on ? .55 : 0, ac.currentTime, .03); }
export function volume(m, f) { vm = m; vf = f; if (bus) { bus.gain.setTargetAtTime(.42 * LV[m], ac.currentTime, .05); fx.gain.setTargetAtTime(LV[f], ac.currentTime, .05); } }
export function scene(s) { scene_ = s; if (song) { song.set(s); if (s !== 'match') { song.hot = false; crowd.gain.setTargetAtTime(s === 'menu' ? .012 : .006, ac.currentTime, .3); calm = 0; } } }
export function place(name) { roof_ = name; if (song) song.place(name); }
export function heat(h) { if (song) song.hot = h; }
export function pause() { /* the music thins out by itself, see scene() */ }
// the crowd leans in as a rally goes on
export function crowdAt(u, playing) { if (!ac) return; const t = ac.currentTime; if (t < calmT || t < calm + .25) return; calm = t; crowd.gain.setTargetAtTime(.018 + (playing ? u * .055 : 0), t, .45); }
const now = () => ac.currentTime;
function tone(f0, f1, len, type, vol, at = now(), to = dst) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * vary, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * vary), at + len); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + .003); g.gain.exponentialRampToValueAtTime(.001, at + len); o.connect(g).connect(to); o.start(at); o.stop(at + len + .02); }
function hiss(freq, len, vol, at = now(), to = dst, type = 'bandpass') { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len); n.connect(f).connect(g).connect(to); n.start(at, Math.random()); n.stop(at + len + .02); }
function roar(v, len) { const t = now(); calmT = t + len + .8; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(v, t, .08); crowd.gain.setTargetAtTime(.02, t + len, .7); }
// voices: a chirp for raccoons, a coo for pigeons, then squeaks, meows, croaks, squawks and hoots
let sides = [0, 1]; export function cast(t) { sides = t; }
function voice(tm, up, at = now()) {
  tm = sides[tm];
  if (tm === 2) { for (let i = 0; i < 2; i++) tone(up ? 1700 : 2100, up ? 2500 : 1300, .07, 'square', .05, at + i * .1); return; }
  if (tm === 3) { tone(up ? 520 : 760, up ? 940 : 520, .13, 'sawtooth', .07, at); tone(up ? 940 : 520, up ? 620 : 330, .2, 'sawtooth', .07, at + .13); return; }
  if (tm === 4) { for (let i = 0; i < (up ? 3 : 2); i++) { tone(150, up ? 105 : 80, .1, 'square', .12, at + i * .13); tone(310, 240, .08, 'sawtooth', .05, at + i * .13); } return; }
  if (tm === 5) { for (let i = 0; i < 3; i++) tone(up ? 1250 : 1050, up ? 760 : 520, .11, 'sawtooth', .07, at + i * .13); return; }
  if (tm === 6) { tone(330, 300, .12, 'sine', .3, at); tone(up ? 400 : 300, up ? 340 : 230, .3, 'sine', .32, at + .17); return; }
  if (tm) { tone(up ? 420 : 520, up ? 560 : 330, .16, 'triangle', .2, at); tone(up ? 520 : 400, up ? 430 : 280, .2, 'triangle', .16, at + .15); } else for (let i = 0; i < 3; i++) tone((up ? 900 : 800) + i * (up ? 170 : -140), (up ? 1300 : 560) + i * 60, .065, 'sawtooth', .07, at + i * .075); }
function brass(list, step, len, vol = .1) { list.forEach((ch, i) => ch.forEach((n, k) => song.note(n, now() + i * step, i === list.length - 1 ? len * 3 : len, 'sawtooth', vol * 1.9, 2800, { det: k * 6 - 6, fall: .6, sus: .75, to: fx }))); }
const GAP = { bounce: .07, rail: .08, land: .06, jump: .04, dive: .05 }, LOOSE = new Set(['dig', 'set', 'spike', 'lob', 'tip', 'serve', 'bounce', 'floor', 'net', 'touch', 'land', 'jump', 'dive']);
// how far the music drops and for how long
const DIP = { super: [.3, .8], leap: [.35, .7], end: [.3, 1.5], stuff: [.6, .35], floor: [.75, .3] };
export function play(e, M) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, w = e.p || e.by || (e.x !== undefined ? e : null); dst = w ? pans[Math.max(0, Math.min(4, Math.round(w.x / 9 * 1.5 + 2)))] : fx;
  // The same sound twice at once is just louder, so repeats within a blink are dropped. Hits, kicks and bounces vary a little in pitch.
  if (GAP[e.type] && t - (seen[e.type] ?? -9) < GAP[e.type]) return; seen[e.type] = t; vary = LOOSE.has(e.type) ? .93 + Math.random() * .14 : 1; const d = DIP[e.type]; if (d) song.dip(...d);
  switch (e.type) {
    // a hand or a forearm on leather: a low thump, a slap of noise, and a clear note on top when it was timed perfectly
    case 'dig': tone(e.hard ? 210 : 250, 95, .11, 'sine', e.hard ? .75 : .5); hiss(700, .045, e.hard ? .55 : .3); if (e.q === 2) tone(587, 880, .16, 'triangle', .26); else if (!e.q) tone(150, 90, .1, 'square', .07); if (e.hard) roar(.05, .3); break;
    case 'set': tone(330, 210, .06, 'sine', .32); hiss(2400, .03, .16); if (e.q === 2) tone(740, 1109, .16, 'triangle', .24); break;
    case 'lob': case 'tip': case 'dump': tone(300, 170, .07, 'sine', .4); hiss(1800, .03, .2); if (e.q === 2) tone(880, 660, .14, 'triangle', .2); break;
    case 'toss': hiss(900, .12, .08); break;
    case 'serve': case 'spike': { const h = e.soft ? .3 : .55 + e.q * .22; tone(260 + e.q * 25, 48, .13 + e.q * .05, 'sine', h); hiss(1500 + e.q * 500, .05 + e.q * .02, h * .95); hiss(420, .1, h * .5); if (e.perfect || e.q === 2) { tone(880, 1760, .22, 'triangle', .26); tone(78, 34, .26, 'triangle', .5); hiss(3600, .16, .22); } if (e.type === 'spike' && e.q) roar(.05 + e.q * .03, .35); break; }
    case 'super': tone(320, 32, .8, 'sawtooth', .5); tone(90, 28, .5, 'sine', .9); hiss(600, .7, .85); hiss(3200, .3, .4); roar(.22, 1.3); break;
    case 'leap': tone(150, 1100, .6, 'sawtooth', .16); tone(300, 1500, .6, 'triangle', .16); hiss(1500, .55, .35); break;
    case 'full': tone(660, 660, .08, 'triangle', .3); tone(880, 880, .08, 'triangle', .3, t + .08); tone(1320, 1320, .2, 'triangle', .3, t + .16); break;
    case 'stuff': tone(190, 45, .18, 'square', .4); hiss(1100, .09, .85); tone(110, 40, .2, 'sine', .7); roar(.18, .9); break;
    case 'touch': tone(240, 120, .08, 'sine', .45); hiss(1300, .05, .4); break;
    case 'net': hiss(520, .16, .5); hiss(2300, .1, .16); break;
    case 'tape': hiss(900, .1, .5); tone(420, 300, .1, 'triangle', .18); roar(.1, .5); break;
    case 'floor': if (e.slam) { const n = e.slam; tone(95 + 20 * n, 30, .2 + .12 * n, 'sine', Math.min(.95, .55 + .16 * n)); tone(60, 26, .25 + .15 * n, 'triangle', .2 + .15 * n); hiss(300, .16 + .1 * n, .5 + .15 * n); hiss(1700, .3 + .12 * n, .22 + .08 * n, t + .03); hiss(3800, .5, .05 * n, t + .12); if (n > 1) roar(.1 + .05 * n, .7); break; } tone(120, 42, .16, 'sine', Math.min(.9, .35 + e.v * .03)); hiss(480, .2, Math.min(.9, .3 + e.v * .035)); hiss(2800, .22, .16, t + .02); break;
    case 'bounce': tone(110, 60, .07, 'sine', Math.min(.3, e.v * .05)); hiss(600, .07, Math.min(.25, e.v * .04)); break;
    case 'rail': tone(220, 130, .09, 'square', .1); hiss(900, .06, .25); break;
    case 'jump': case 'blockjump': hiss(700, .1, .18); tone(180, 340, .1, 'sine', .12); break;
    case 'land': hiss(420, .09, .26); tone(110, 60, .07, 'sine', .22); break;
    case 'dive': hiss(560, .24, .4); tone(300, 140, .14, 'sine', .16); break;
    case 'blown': tone(200, 40, .4, 'sawtooth', .4); hiss(2600, .3, .4); voice(e.p.team, false, t + .15); break;
    case 'dot': tone(520 * 2 ** ((e.n || 0) % 12 / 12), 620 * 2 ** ((e.n || 0) % 12 / 12), .06, 'triangle', .22); break;
    case 'hop': tone(300, 620, .1, 'triangle', .22); break;
    case 'award': tone(660, 660, .07, 'triangle', .3); tone(990, 990, .12, 'triangle', .3, t + .08); break;
    case 'whistle': tone(2300, 2250, .22, 'square', .07); tone(2380, 2330, .22, 'square', .05); break;
    case 'whoosh': hiss(500, .22, .16); hiss(1500, .16, .1, t + .07); tone(150, 420, .2, 'sine', .12); break;
    case 'roll': hiss(300, .4, .25); hiss(1100, .35, .2, t + .28); tone(70, 260, .42, 'triangle', .3); tone(420, 90, .4, 'sine', .22, t + .5); break;
    case 'grade': if (!M?.humans[e.p.team]) break; if (e.q) { tone(e.q > 1 ? 1180 : 760, e.q > 1 ? 1320 : 760, .035, 'triangle', .13); hiss(3000, .018, .12); } else tone(200, 130, .09, 'square', .07); break;
    case 'soon': tone(150, 120, .05, 'sine', .2); break;
    case 'ui': tone(700, 880, .05, 'triangle', .16); break;
    case 'win': brass([[64, 67, 71], [67, 71, 74], [69, 72, 76], [71, 76, 79]], .15, .13); roar(.16, 2); break;
    case 'lose': brass([[64, 67, 71], [62, 66, 69], [59, 62, 67], [57, 60, 64]], .24, .2, .08); break;
    case 'cup': brass([[67, 71, 74], [67, 71, 74], [69, 72, 76], [71, 74, 79], [74, 79, 83]], .19, .17, .12); roar(.2, 4); break;
    case 'end': song.hot = false; brass([[59, 63, 66], [63, 66, 71], [66, 71, 75]], .16, .14); for (const d of [0, .3, .6]) tone(2300, 2200, d === .6 ? .6 : .2, 'square', .1, t + d); roar(.2, 2); break;
    case 'point': { const good = e.how === 'kill' || e.how === 'ace' || e.how === 'block', long = Math.min(1, e.rally / 9); roar(e.pts > 1 || e.end ? .3 : good ? .15 + long * .1 : .08 + long * .06, e.pts > 1 || e.end ? 2.4 : .9 + long); if (e.end) break; brass(e.pts > 1 ? [[64, 67, 71], [66, 69, 74], [67, 71, 76], [71, 76, 79]] : good ? [[64, 67, 71], [67, 71, 76]] : [[64, 67]], .12, .11, e.pts > 1 ? .11 : .07); if (good) voice(e.team, true, t + .35); break; }
  }
}
// Used by checks: renders seconds of a scene to a buffer so levels can be measured without speakers.
export async function measure(s, seconds, events = [], hot = false) {
  const was = seen; seen = {}; const keep = [ac, out, song, bus, fx, crowd, wet, noiseBuf, dst, pans], c = new OfflineAudioContext(2, 44100 * seconds, 44100); ac = { __proto__: c }; scene_ = s; let clock = 0; const C = new Proxy(c, { get: (o, k) => k === 'currentTime' ? clock : k === 'state' ? 'running' : typeof o[k] === 'function' ? o[k].bind(o) : o[k] }); ac = C; build(C, c.destination); song.set(s); song.hot = hot;
  for (clock = 0; clock < seconds - .3; clock += .1) { song.tick(); while (events.length && events[0][0] <= clock) play(events.shift()[1]); } const b = await c.startRendering(); [ac, out, song, bus, fx, crowd, wet, noiseBuf, dst, pans] = keep; seen = was; return b;
}
