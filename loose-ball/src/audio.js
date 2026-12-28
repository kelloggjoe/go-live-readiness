// All sound is synthesised, so there are no audio files to load.
// Effects go to the listener directly, and a little of each into the stadium, which is an echo off three stands.
let ctx, master, dry, wet, crowd, joy, roll, noise, muted = false;
const LOUD = 0.62, REST = 0.34; // how loud everything is, and the crowd when nothing is going on

// A crowd is many people each saying something. These are drawn once, in the background: every voice is a buzz
// through two resonances, which is what a vowel is. cheer: everybody holds one long open vowel that rises first.
function voices(rate, secs, people, cheer) {
  const c = new OfflineAudioContext(2, rate * secs, rate), rnd = (a, b) => a + Math.random() * (b - a), VOWELS = [[730, 1090], [570, 840], [530, 1840], [440, 1020], [300, 870]];
  for (let i = 0; i < people; i++) {
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), high = Math.random() < 0.35 ? 1.75 : 1, f0 = rnd(105, 165) * high * (cheer ? 1.55 : 1), far = rnd(0.35, 1); o.type = 'sawtooth'; p.pan.value = rnd(-0.95, 0.95); g.gain.value = 0;
    const forms = [0, 1].map((k) => { const f = c.createBiquadFilter(), v = c.createGain(); f.type = 'bandpass'; f.Q.value = cheer ? 5 : 7; v.gain.value = k ? 0.5 : 1; o.connect(f).connect(v).connect(g); return f; }), say = (v, t) => forms.forEach((f, k) => f.frequency.setTargetAtTime(v[k] * (high > 1 ? 1.15 : 1), t, 0.03));
    if (cheer) {
      const on = rnd(0, 0.22), len = rnd(1.1, secs - 0.9); say(VOWELS[i % 5 ? 0 : 1], 0); o.frequency.setValueAtTime(f0 * 0.8, on); o.frequency.linearRampToValueAtTime(f0 * rnd(1.05, 1.3), on + 0.35); o.frequency.linearRampToValueAtTime(f0 * rnd(0.75, 0.95), secs);
      g.gain.setTargetAtTime(far, on, 0.07); g.gain.setTargetAtTime(0, on + len, rnd(0.25, 0.5));
    } else for (let t = rnd(0, 0.5); t < secs - 0.35;) { // syllables with breaths in between, over by the end so that it loops
      const n = rnd(0.1, 0.24); say(VOWELS[Math.floor(rnd(0, 5))], t); o.frequency.setTargetAtTime(f0 * rnd(0.85, 1.3), t, 0.05); g.gain.setTargetAtTime(far * rnd(0.4, 1), t, 0.025); g.gain.setTargetAtTime(0, t + n, 0.03); t += n + (Math.random() < 0.2 ? rnd(0.4, 1.3) : rnd(0.03, 0.09));
    }
    g.connect(p).connect(c.destination); o.start();
  }
  return c.startRendering().then((b) => { let top = 0; for (let k = 0; k < 2; k++) for (const v of b.getChannelData(k)) top = Math.max(top, Math.abs(v)); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] *= 0.9 / top; } return b; });
}

export function startAudio() {
  if (muted) return; // nothing is made at all until somebody wants to hear it
  if (ctx) { ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); const R = ctx.sampleRate;
    master = ctx.createGain(); master.gain.value = LOUD; const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.16; master.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, R * 2, R); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    dry = ctx.createGain(); dry.connect(master); wet = ctx.createConvolver(); const back = ctx.createGain(), dull = ctx.createBiquadFilter(); back.gain.value = 0.5; dull.type = 'lowpass'; dull.frequency.value = 2600; dry.connect(dull).connect(wet).connect(back).connect(master);
    const echo = ctx.createBuffer(2, Math.round(R * 1.5), R); for (let k = 0; k < 2; k++) { const e = echo.getChannelData(k), slaps = k ? [0.071, 0.128, 0.216] : [0.083, 0.119, 0.231]; let fade = 0.27; const less = Math.exp(-5.2 / R); for (let i = Math.round(R * 0.05); i < e.length; i++) e[i] = (Math.random() * 2 - 1) * (fade *= less); for (const q of slaps) for (let i = Math.round((q - 0.012) * R); i < (q + 0.012) * R; i++) e[i] *= 1 + 4.6 * Math.exp(-(((i / R - q) / 0.006) ** 2)); } wet.buffer = echo;
    const loop = (buffer, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buffer.duration); return s; }, band = (f, q, g, to) => { const b = ctx.createBiquadFilter(), v = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g; b.connect(v).connect(to); return b; };
    crowd = ctx.createGain(); crowd.gain.value = REST; crowd.connect(master); loop(noise, band(480, 0.5, 0.1, crowd)); loop(noise, band(1100, 0.7, 0.035, crowd), 0.83); // far-off rumble under the voices
    const swell = ctx.createOscillator(), depth = ctx.createGain(); swell.frequency.value = 0.09; depth.gain.value = 0.07; swell.connect(depth).connect(crowd.gain); swell.start(); // never quite steady
    roll = { v: ctx.createGain(), f: band(260, 0.9, 1, dry) }; roll.v.gain.value = 0; roll.v.connect(roll.f); loop(noise, roll.v, 0.6);
    const LOW = Math.min(R, 24000); voices(LOW, 7, 70, false).then((b) => { const g = ctx.createGain(); g.gain.value = 0.5; g.connect(crowd); loop(b, g); loop(b, g, 0.91); }).catch(() => {}); voices(LOW, 4, 90, true).then((b) => { joy = b; }).catch(() => {});
    ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
// The crowd falls silent while the game is out of sight, which also lets the sound hardware rest.
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden || muted ? ctx.suspend() : ctx.resume()).catch(() => {}); });
let rest = 0; // silent means resting too, once everything already under way has run out, or it would carry on when woken
export function setMuted(m) { muted = m; clearTimeout(rest); if (!ctx) return; master.gain.setTargetAtTime(m ? 0 : LOUD, ctx.currentTime, 0.02); if (m) rest = setTimeout(() => muted && ctx.suspend().catch(() => {}), 5000); else ctx.resume().catch(() => {}); }

// Where the sound being made comes from: pan from -1 to 1, near from 0 to 1.
let pan = 0, near = 1;
function env(vol, len, at = 0, attack = 0.002) {
  const g = ctx.createGain(), t = ctx.currentTime + at, v = Math.max(0.0002, vol * near);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(len, attack + 0.01));
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(dry); } else g.connect(dry); return g;
}
function tone(type, a, b, len, vol, at = 0, attack) {
  const o = ctx.createOscillator(), t = ctx.currentTime + at; o.type = type;
  o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); o.connect(env(vol, len, at, attack)); o.start(t); o.stop(t + len + 0.02);
}
function hiss(from, len, vol, { to = from, q = 1, at = 0, attack } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at; s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  s.connect(f).connect(env(vol, len, at, attack)); s.start(t, Math.random(), len + 0.02);
}
// The crowd lifts, and with cheer they shout too.
function roar(level, len, cheer = 0) {
  const g = crowd.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(REST + level, t, 0.1); g.setTargetAtTime(REST, t + len, 0.9);
  if (cheer && joy) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = joy; s.playbackRate.value = 0.94 + Math.random() * 0.12; v.gain.value = cheer; s.connect(v).connect(master); s.start(t + 0.05); }
}
// A groan is the same shout played slower, and falling.
function groan(vol) { if (!joy) return; const s = ctx.createBufferSource(), v = ctx.createGain(), t = ctx.currentTime; s.buffer = joy; s.playbackRate.setValueAtTime(0.74, t); s.playbackRate.linearRampToValueAtTime(0.55, t + 1.4); v.gain.setValueAtTime(vol, t); v.gain.setTargetAtTime(0, t + 0.8, 0.3); s.connect(v).connect(master); s.start(t); s.stop(t + 2.4); }
// The pea rattling round inside is what makes a referee's whistle.
function whistle(at, len) {
  const t = ctx.currentTime + at, g = env(0.17, len + 0.05, at, 0.012), trill = ctx.createGain(), pea = ctx.createOscillator(), deep = ctx.createGain(); g.gain.cancelScheduledValues(t + 0.013); g.gain.setTargetAtTime(0.0001, t + len - 0.03, 0.015); trill.gain.value = 0.62; pea.frequency.value = 31; deep.gain.value = 0.38; pea.connect(deep).connect(trill.gain); trill.connect(g); pea.start(t); pea.stop(t + len + 0.1);
  for (const [f, v] of [[2380, 1], [2510, 0.8], [4790, 0.16]]) { const o = ctx.createOscillator(), k = ctx.createGain(); k.gain.value = v; o.frequency.setValueAtTime(f * 0.93, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); o.connect(k).connect(trill); o.start(t); o.stop(t + len + 0.1); } hiss(3600, len, 0.05, { at, q: 0.8, attack: 0.01 });
}
// Leather being hit: a deep thud, the slap of the skin and the air inside ringing for a moment.
const thump = (k, deep = 1) => { tone('sine', 175 * deep, 46 * deep, 0.17, 0.95 * k); tone('triangle', 330 * deep, 210 * deep, 0.06, 0.32 * k); hiss(1900, 0.03, 0.75 * k, { q: 0.6 }); hiss(620, 0.08, 0.5 * k); };

const SOUNDS = {
  start: () => whistle(0, 0.5),
  hop: () => { tone('sine', 150, 330, 0.13, 0.32); hiss(900, 0.09, 0.22, { to: 2200 }); },
  bounce: (e) => thump(0.2 + 0.4 * Math.min(1, (e.power ?? 4) / 9), 0.9),
  wall: (e) => { thump(0.3 + 0.35 * Math.min(1, (e.power ?? 4) / 9), 0.75); hiss(260, 0.22, 0.4); },
  bump: () => { tone('sine', 120, 52, 0.14, 0.6); hiss(420, 0.07, 0.4); },
  post: () => { for (const [f, v, l] of [[523, 0.3, 1.1], [1347, 0.2, 0.8], [2284, 0.12, 0.5], [3420, 0.07, 0.3]]) tone('sine', f, f * 0.995, l, v); thump(0.5); roar(0.35, 0.5); groan(0.3); },
  windup: () => hiss(700, 0.16, 0.16, { to: 1500, attack: 0.08 }),
  sprint: () => tone('triangle', 620, 980, 0.15, 0.1),
  swing: () => hiss(500, 0.16, 0.5, { to: 1500, attack: 0.05 }),
  missed: () => { roar(0.28, 0.35); groan(0.16); },
  slide: () => { hiss(520, 0.6, 0.6, { to: 300, q: 0.6 }); hiss(2400, 0.45, 0.14, { to: 1300 }); },
  kicked: () => { thump(1); roar(0.4, 0.8); groan(0.42); },
  nutmeg: () => { tone('triangle', 520, 780, 0.12, 0.26); tone('triangle', 780, 1170, 0.18, 0.26, 0.1); tone('sawtooth', 160, 900, 0.34, 0.07, 0.28); tone('triangle', 1560, 1580, 0.3, 0.2, 0.6); roar(0.4, 0.8, 0.28); },
  star: () => { tone('triangle', 880, 880, 0.14, 0.24); tone('triangle', 1175, 1175, 0.14, 0.24, 0.08); tone('triangle', 1760, 1760, 0.4, 0.22, 0.16); },
  slot: ({ k = 0 }) => { const f = [880, 1047, 1319][k]; tone('triangle', f, f, 0.22, 0.22); hiss(5200, 0.05, 0.1); if (k === 2) { for (const [i, n] of [1319, 1568, 2093].entries()) tone('triangle', n, n, 0.4, 0.18, 0.09 + i * 0.08); roar(0.35, 0.6, 0.22); } },
  drop: () => { tone('triangle', 660, 990, 0.12, 0.12); tone('triangle', 1320, 1320, 0.16, 0.08, 0.09); },
  power: ({ kind }) => {
    if (kind === 'freeze') { for (const [i, f] of [2093, 1760, 1397, 1047].entries()) tone('sine', f, f * 0.98, 0.5, 0.16, i * 0.05); hiss(6000, 0.6, 0.3, { to: 2500 }); }
    else if (kind === 'iron') { for (const [f, v] of [[196, 0.4], [523, 0.22], [1244, 0.12]]) tone('sine', f, f * 0.99, 0.8, v); thump(0.6, 0.7); }
    else if (kind === 'life') { tone('triangle', 523, 523, 0.14, 0.25); tone('triangle', 659, 659, 0.14, 0.25, 0.11); tone('triangle', 1047, 1047, 0.4, 0.25, 0.22); roar(0.4, 0.7, 0.25); }
    else if (kind === 'shield') { tone('sine', 330, 660, 0.3, 0.3); tone('sine', 495, 990, 0.35, 0.18, 0.05); }
    else { tone('sawtooth', 180, 1100, 0.32, 0.1); hiss(700, 0.4, 0.5, { to: 3200 }); }
  },
  flat: () => { thump(0.9, 0.7); tone('sine', 392, 386, 0.5, 0.2); roar(0.35, 0.5, 0.15); },
  clang: () => { for (const [f, v] of [[311, 0.4], [830, 0.26], [1661, 0.14]]) tone('sine', f, f * 0.99, 0.7, v); groan(0.2); },
  saved: () => { tone('sine', 990, 220, 0.4, 0.3); hiss(3600, 0.3, 0.4, { to: 900 }); roar(0.4, 0.6, 0.2); },
  stomp: () => { thump(1.3, 0.5); tone('sine', 62, 28, 0.6, 1); hiss(150, 0.5, 1); },
  spray: () => { hiss(2600, 0.2, 0.3, { to: 5200, attack: 0.03 }); for (let i = 0; i < 9; i++) hiss(4300, 0.12, 0.16, { at: 0.2 + i * 0.24, attack: 0.03 }); },
  slip: () => { hiss(900, 0.3, 0.45, { to: 2600 }); thump(0.45, 0.7); },
  dive: () => { hiss(600, 0.3, 0.4, { to: 1500, attack: 0.05 }); hiss(300, 0.25, 0.6, { at: 0.42 }); },
  heart: () => { tone('sine', 62, 44, 0.16, 0.85, 0, 0.012); tone('sine', 54, 38, 0.2, 0.6, 0.19, 0.012); },
  count: ({ k = 0 }) => tone('triangle', 520 + k * 26, 520 + k * 26, 0.05, 0.09),
  tally: () => { tone('triangle', 784, 784, 0.16, 0.18); hiss(5200, 0.04, 0.09); },
  glint: () => { tone('sine', 2093, 2093, 0.3, 0.06); tone('sine', 3136, 3136, 0.4, 0.04, 0.05); },
  gate: () => { thump(0.7, 0.6); tone('sine', 196, 196, 0.6, 0.2); tone('sine', 294, 293, 0.7, 0.14, 0.05); },
  whoosh: () => hiss(600, 0.34, 0.34, { to: 1700, attack: 0.05 }),
  boing: () => { tone('sine', 140, 620, 0.3, 0.5); tone('triangle', 210, 930, 0.25, 0.15); },
  squash: () => { tone('square', 110, 50, 0.25, 0.2); hiss(700, 0.2, 0.5); },
  spotted: () => { tone('square', 740, 740, 0.09, 0.08); tone('square', 990, 990, 0.16, 0.08, 0.1); },
  crack: () => { for (let i = 0; i < 5; i++) hiss(300 + Math.random() * 900, 0.05, 0.6, { at: i * 0.11 + Math.random() * 0.05 }); hiss(180, 0.7, 0.7); },
  collapse: () => { hiss(140, 1.1, 1.4); tone('sine', 80, 30, 0.9, 0.7); for (let i = 0; i < 8; i++) hiss(400 + Math.random() * 800, 0.06, 0.3, { at: 0.1 + Math.random() * 0.8 }); },
  fall: () => { tone('sine', 620, 90, 0.9, 0.26); groan(0.35); },
  dropped: () => { tone('sine', 480, 80, 0.8, 0.2); roar(0.4, 0.7, 0.2); },
  respawn: () => tone('triangle', 260, 520, 0.2, 0.22),
  cast: () => { tone('sawtooth', 220, 660, 1, 0.04); tone('sine', 330, 990, 1, 0.08); },
  spell: () => { tone('triangle', 990, 330, 0.5, 0.26); tone('triangle', 1320, 440, 0.6, 0.18, 0.06); },
  tilt: () => { tone('sawtooth', 70, 46, 1.2, 0.14, 0, 0.1); tone('sawtooth', 104, 70, 1.1, 0.08, 0.15, 0.1); },
  net: () => { hiss(1500, 0.5, 0.75, { to: 3600, q: 0.6 }); hiss(5200, 0.25, 0.2, { at: 0.03 }); thump(0.8, 0.8); },
  goal: () => { roar(1.1, 2.6, 0.85); whistle(0.45, 0.2); whistle(0.74, 0.65); },
  lost: () => { groan(0.4); whistle(0.2, 0.2); whistle(0.5, 0.2); whistle(0.8, 0.9); },
};
export function sound(name, e = {}, from = 0, close = 1) { if (ctx && !muted && SOUNDS[name]) { pan = Math.max(-0.8, Math.min(0.8, from)); near = close; SOUNDS[name](e); pan = 0; near = 1; } }
// A boot landing in the grass. force goes up with how fast they run.
export function step(from, close, force) { if (!ctx || muted) return; pan = from; near = close * force; tone('sine', 105, 48, 0.07, 0.42); hiss(480 + Math.random() * 260, 0.06, 0.3, { q: 0.7 }); pan = 0; near = 1; }
// The ball brushing through the grass, louder and brighter the faster it goes.
let rolls = -1;
export function rolling(speed) { if (!ctx) return; const t = ctx.currentTime, k = Math.min(1, speed / 13); if (k ? Math.abs(k - rolls) < 0.01 : rolls === 0) return; rolls = k; roll.v.gain.setTargetAtTime(k * k * 0.2, t, 0.05); roll.f.frequency.setTargetAtTime(190 + 330 * k, t, 0.08); }
