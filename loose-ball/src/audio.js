// All sound is synthesised, so there are no audio files to load.
let ctx, master, crowdGain, noise, muted = false;

export function startAudio() {
  if (ctx) { ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); src.buffer = noise; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.05; src.connect(f).connect(crowdGain).connect(master); src.start();
    ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
// The crowd falls silent while the game is out of sight, which also lets the sound hardware rest.
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02); }

function env(vol, len, at = 0) {
  const g = ctx.createGain(), t = ctx.currentTime + at;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(master); return g;
}
function tone(type, a, b, len, vol, at = 0) {
  const o = ctx.createOscillator(), t = ctx.currentTime + at; o.type = type;
  o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); o.connect(env(vol, len, at)); o.start(t); o.stop(t + len);
}
function hiss(freq, len, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq;
  s.connect(f).connect(env(vol, len)); s.start(0, Math.random(), len);
}
const roar = (level, len) => { const g = crowdGain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(level, t, 0.12); g.setTargetAtTime(0.05, t + len, 0.9); };
const whistle = (at, len) => { tone('square', 2350, 2300, len, 0.06, at); tone('square', 2480, 2440, len, 0.05, at); };

const SOUNDS = {
  start: () => whistle(0, 0.45),
  hop: () => tone('sine', 180, 420, 0.14, 0.3),
  bounce: () => tone('sine', 150, 70, 0.12, 0.4),
  wall: () => tone('triangle', 130, 60, 0.18, 0.5),
  bump: () => tone('sine', 120, 55, 0.13, 0.55),
  post: () => { tone('triangle', 920, 860, 0.7, 0.35); roar(0.2, 0.4); },
  windup: () => tone('square', 660, 880, 0.09, 0.07),
  sprint: () => { for (let i = 0; i < 6; i++) tone('sine', 130 + i * 12, 60, 0.07, 0.35, i * 0.1); tone('triangle', 700, 1050, 0.16, 0.12); },
  swing: () => hiss(900, 0.18, 0.5),
  slide: () => hiss(420, 0.55, 0.7),
  kicked: () => { tone('sine', 190, 45, 0.22, 1); hiss(1500, 0.08, 0.7); roar(0.22, 0.8); },
  nutmeg: () => { tone('triangle', 520, 780, 0.12, 0.3); tone('triangle', 780, 1170, 0.18, 0.3, 0.1); tone('sawtooth', 160, 900, 0.34, 0.1, 0.28); tone('triangle', 1560, 1580, 0.3, 0.26, 0.6); roar(0.18, 0.6); },
  star: () => { tone('triangle', 880, 880, 0.12, 0.28); tone('triangle', 1175, 1175, 0.12, 0.28, 0.08); tone('triangle', 1760, 1760, 0.3, 0.26, 0.16); },
  whoosh: () => hiss(800, 0.3, 0.25),
  boing: () => { tone('sine', 140, 620, 0.3, 0.5); tone('triangle', 210, 930, 0.25, 0.15); },
  squash: () => { tone('square', 110, 50, 0.25, 0.2); hiss(700, 0.2, 0.5); },
  spotted: () => { tone('square', 740, 740, 0.09, 0.1); tone('square', 990, 990, 0.16, 0.1, 0.1); },
  crack: () => hiss(240, 0.7, 0.9),
  collapse: () => { hiss(140, 1.1, 1.6); tone('sine', 80, 30, 0.9, 0.7); },
  fall: () => tone('sine', 620, 90, 0.9, 0.3),
  dropped: () => { tone('sine', 480, 80, 0.8, 0.2); roar(0.25, 0.7); },
  respawn: () => tone('triangle', 260, 520, 0.2, 0.25),
  cast: () => tone('sawtooth', 220, 660, 1, 0.05),
  spell: () => { tone('triangle', 990, 330, 0.5, 0.3); tone('triangle', 1320, 440, 0.6, 0.2, 0.06); },
  tilt: () => { tone('sawtooth', 70, 46, 1.2, 0.16); tone('sawtooth', 104, 70, 1.1, 0.09, 0.15); },
  net: () => { hiss(2600, 0.42, 0.8); tone('sine', 150, 42, 0.3, 0.8); },
  goal: () => { hiss(1200, 0.3, 0.4); roar(0.5, 2.6); whistle(0.35, 0.2); whistle(0.62, 0.6); },
  lost: () => { whistle(0.2, 0.2); whistle(0.5, 0.2); whistle(0.8, 0.8); },
};
export function sound(name) { if (ctx && SOUNDS[name]) SOUNDS[name](); }
