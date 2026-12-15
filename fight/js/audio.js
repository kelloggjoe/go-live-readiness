// Tiny synthesized sound kit (WebAudio, no assets).
export class Audio {
  constructor() { this.ctx = null; this.master = null; this.muted = false; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 1;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.55; return this.muted; }

  n(t, dur, { type = 'lowpass', f0 = 1000, f1 = f0, q = 1, gain = 0.5, attack = 0.002 } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  o(t, dur, { type = 'sine', f0 = 200, f1 = f0, gain = 0.4, attack = 0.002 } = {}) {
    const c = this.ctx;
    const os = c.createOscillator(); os.type = type;
    os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g).connect(this.master);
    os.start(t); os.stop(t + dur + 0.05);
  }

  play(name, k = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const v = 0.9 + Math.random() * 0.2;
    switch (name) {
      case 'whoosh': this.n(t, 0.16 + 0.1 * k, { type: 'bandpass', f0: 500, f1: 2400 * v, q: 0.8, gain: 0.16 * k + 0.05, attack: 0.05 }); break;
      case 'light':
        this.o(t, 0.09, { f0: 190 * v, f1: 60, gain: 0.7 });
        this.n(t, 0.07, { f0: 3200, f1: 600, gain: 0.5 });
        break;
      case 'heavy':
        this.o(t, 0.2, { f0: 140 * v, f1: 40, gain: 0.9 });
        this.n(t, 0.14, { f0: 2400, f1: 300, gain: 0.7 });
        this.o(t, 0.05, { type: 'square', f0: 90, f1: 40, gain: 0.15 });
        break;
      case 'block':
        this.n(t, 0.06, { type: 'bandpass', f0: 1800 * v, f1: 900, q: 2, gain: 0.55 });
        this.o(t, 0.06, { type: 'triangle', f0: 420 * v, f1: 200, gain: 0.25 });
        break;
      case 'parry':
        for (const [f, gn] of [[1320, 0.18], [1980, 0.12], [2640, 0.08], [3960, 0.05]]) this.o(t, 0.55, { f0: f * v, f1: f * v * 0.98, gain: gn });
        this.n(t, 0.08, { type: 'highpass', f0: 4000, f1: 2000, gain: 0.4 });
        this.o(t, 0.1, { f0: 220, f1: 80, gain: 0.5 });
        break;
      case 'break':
        this.o(t, 0.5, { type: 'sawtooth', f0: 110, f1: 30, gain: 0.35 });
        this.n(t, 0.4, { f0: 1500, f1: 100, gain: 0.7 });
        this.o(t, 0.7, { f0: 880, f1: 860, gain: 0.08 });
        break;
      case 'dodge': this.n(t, 0.14, { type: 'bandpass', f0: 1200, f1: 400, q: 0.7, gain: 0.18, attack: 0.02 }); break;
      case 'perfect':
        this.o(t, 0.4, { f0: 660, f1: 1320, gain: 0.12, attack: 0.02 });
        this.n(t, 0.35, { type: 'bandpass', f0: 3000, f1: 800, q: 1, gain: 0.2, attack: 0.03 });
        break;
      case 'warn':
        this.o(t, 0.22, { type: 'square', f0: 330, f1: 320, gain: 0.08 });
        this.o(t + 0.08, 0.2, { type: 'square', f0: 440, f1: 430, gain: 0.07 });
        break;
      case 'charge': this.o(t, 0.45, { type: 'sawtooth', f0: 80, f1: 220, gain: 0.07, attack: 0.05 }); break;
      case 'ready': this.o(t, 0.25, { f0: 990, f1: 1000, gain: 0.1 }); this.o(t, 0.25, { f0: 1485, f1: 1490, gain: 0.06 }); break;
      case 'ko':
        this.o(t, 1.2, { f0: 70, f1: 30, gain: 0.9 });
        this.n(t, 0.9, { f0: 900, f1: 60, gain: 0.6 });
        this.o(t, 1.6, { f0: 523, f1: 520, gain: 0.06, attack: 0.1 });
        break;
      case 'gong':
        for (const [f, g] of [[196, 0.25], [294, 0.12], [415, 0.08], [587, 0.05]]) this.o(t, 1.8, { f0: f, f1: f * 0.995, gain: g, attack: 0.005 });
        break;
      case 'thud': this.o(t, 0.25, { f0: 90, f1: 35, gain: 0.6 }); this.n(t, 0.2, { f0: 600, f1: 100, gain: 0.4 }); break;
      case 'ui': this.o(t, 0.06, { type: 'triangle', f0: 880, f1: 880, gain: 0.08 }); break;
    }
  }
}
