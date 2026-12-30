// Three pieces written for this game, played live by a 16-step sequencer: an easy one for the menus, a fast one for matches, and a thin version while paused.
const hz = n => 440 * 2 ** ((n - 69) / 12);
// notes are MIDI numbers, 0 is a rest, one entry per sixteenth
const A = [[40, 0, 0, 40, 0, 0, 43, 0, 45, 0, 0, 45, 0, 46, 47, 0], [40, 0, 0, 40, 0, 0, 50, 0, 47, 0, 45, 0, 43, 0, 42, 0], [45, 0, 0, 45, 0, 0, 48, 0, 50, 0, 0, 50, 0, 48, 45, 0], [47, 0, 0, 47, 0, 45, 47, 0, 51, 0, 0, 47, 0, 45, 42, 0]];
const B = [[36, 0, 36, 0, 0, 43, 0, 36, 0, 0, 40, 0, 43, 0, 45, 0], [38, 0, 38, 0, 0, 45, 0, 38, 0, 0, 42, 0, 45, 0, 47, 0], [40, 0, 40, 0, 0, 47, 0, 40, 0, 0, 43, 0, 47, 0, 50, 0], [47, 0, 47, 0, 0, 42, 0, 47, 0, 0, 51, 0, 54, 0, 47, 0]];
const HORN = [{ 0: [64, 67, 71], 3: [64, 67, 71], 10: [62, 67, 71] }, { 6: [62, 66, 71], 8: [64, 67, 71] }, { 0: [64, 69, 72], 3: [64, 69, 72], 10: [67, 69, 74] }, { 0: [63, 66, 69], 6: [63, 66, 71], 12: [66, 69, 75] }];
const PADB = [[60, 64, 67, 71], [62, 66, 69, 72], [64, 67, 71, 74], [59, 63, 66, 69]];
const LEAD = [[76, 0, 0, 74, 0, 0, 71, 0, 0, 0, 67, 0, 71, 0, 74, 0], [78, 0, 0, 76, 0, 0, 74, 0, 0, 0, 69, 0, 0, 0, 0, 0], [79, 0, 0, 78, 0, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0], [75, 0, 0, 0, 78, 0, 0, 0, 81, 0, 78, 0, 75, 0, 0, 0]];
const MBASS = [[43, 0, 0, 0, 0, 0, 50, 0, 0, 0, 0, 47, 0, 0, 45, 0], [40, 0, 0, 0, 0, 0, 47, 0, 0, 0, 0, 43, 0, 0, 42, 0], [45, 0, 0, 0, 0, 0, 52, 0, 0, 0, 0, 48, 0, 0, 47, 0], [38, 0, 0, 0, 0, 0, 45, 0, 0, 0, 0, 42, 0, 41, 42, 0]];
const MCH = [[59, 62, 66, 69], [59, 62, 67, 71], [60, 64, 67, 71], [60, 64, 66, 69]];
const MLEAD = [[0, 0, 0, 0, 74, 0, 78, 0, 81, 0, 0, 78, 0, 0, 76, 0], [79, 0, 0, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 76, 0, 79, 0, 83, 0, 0, 79, 0, 0, 76, 0], [78, 0, 0, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0]];
// Third section: up a fourth, with a riff that answers itself
const C = [[45, 0, 45, 0, 45, 0, 48, 0, 0, 45, 0, 43, 0, 0, 40, 0], [41, 0, 41, 0, 41, 0, 45, 0, 0, 41, 0, 40, 0, 0, 38, 0], [43, 0, 43, 0, 43, 0, 47, 0, 0, 43, 0, 47, 0, 0, 50, 0], [40, 0, 40, 0, 44, 0, 47, 0, 0, 52, 0, 50, 0, 47, 44, 0]];
const CCH = [[57, 60, 64, 67], [57, 60, 65, 69], [59, 62, 67, 71], [59, 62, 64, 68]];
const RIFF = [[69, 0, 72, 0, 76, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 77, 0, 76, 0, 72, 0, 69, 0, 72, 0], [71, 0, 74, 0, 79, 0, 0, 78, 0, 74, 0, 71, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 80, 0, 76, 0, 74, 0, 71, 0, 68, 0]];
// Each rooftop plays the match piece its own way: key, speed, drums and the order of its sections.
const ROOF = { dusk: { k: 0, bpm: 132, form: 'AAABBCA-', kit: 0 }, rain: { k: -3, bpm: 122, form: 'AABACB-A', kit: 1 }, dawn: { k: 2, bpm: 138, form: 'CAABCCB-', kit: 2 },
  boiler: { k: -2, bpm: 136, form: 'BABCAAB-', kit: 0 }, laundry: { k: 3, bpm: 134, form: 'ACABCCA-', kit: 2 }, lily: { k: -4, bpm: 124, form: 'BAACBAB-', kit: 1 }, harbor: { k: 1, bpm: 140, form: 'CCABCAB-', kit: 2 }, clock: { k: -5, bpm: 142, form: 'BBACBCA-', kit: 0 } };
export class Music {
  constructor(ac, bus, noise) {
    this.ac = ac; this.noise = noise; this.scene = 'menu'; this.hot = false; this.roof = ROOF.dusk; this.step = 0; this.next = 0; this.bus = bus;
    this.duck = ac.createGain(); this.duck.connect(bus); this.low = ac.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 18000; this.low.connect(this.duck);
    const d = ac.createDelay(1), f = ac.createGain(), w = ac.createGain(); d.delayTime.value = .29; f.gain.value = .28; w.gain.value = .3; this.send = ac.createGain(); this.send.connect(d); d.connect(f).connect(d); d.connect(w).connect(this.low);
  }
  set(scene) { if (scene === this.scene) return; if (scene === 'match' && this.scene !== 'hold') { this.step = 0; } if (scene === 'menu') this.step = 0; this.scene = scene; this.low.frequency.setTargetAtTime(scene === 'hold' ? 500 : 18000, this.ac.currentTime, .12); }
  place(name) { this.roof = ROOF[name] || ROOF.dusk; }
  // Turns the music down for a moment so a big sound has room
  dip(to, secs) { const g = this.duck.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + secs, .35); }
  // notes: a filtered oscillator with a plucked or held shape
  note(n, at, len, type, vol, cut, o = {}) {
    const ac = this.ac, osc = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); osc.type = type; osc.frequency.value = hz(n + (this.scene === 'menu' ? 0 : this.roof.k)); if (o.det) osc.detune.value = o.det; f.type = 'lowpass'; f.Q.value = o.q || .7; f.frequency.setValueAtTime(cut, at); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * (o.fall || .35)), at + len);
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + (o.att || .006)); g.gain.setTargetAtTime(vol * (o.sus ?? .5), at + .05, .08); g.gain.setTargetAtTime(.0001, at + len, o.rel || .04); osc.connect(f).connect(g).connect(o.to || this.low); if (o.send) { const s = ac.createGain(); s.gain.value = o.send; g.connect(s).connect(this.send); } osc.start(at); osc.stop(at + len + (o.rel || .04) * 6);
  }
  hit(at, freq, len, vol, type = 'bandpass', q = .8) { const ac = this.ac, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0008, at + len); n.connect(f).connect(g).connect(this.low); n.start(at, Math.random()); n.stop(at + len + .01); }
  kick(at, v = .9) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(46, at + .09); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.001, at + .24); o.connect(g).connect(this.low); o.start(at); o.stop(at + .26); }
  snare(at, v = .5) { this.hit(at, 2100, .15, v, 'bandpass', .6); this.hit(at, 6000, .09, v * .4, 'highpass'); this.note(55, at, .05, 'triangle', v * .5, 2000, { sus: .1 }); }
  tick() {
    const ac = this.ac; if (this.next < ac.currentTime - .4) this.next = ac.currentTime + .05; if (this.next === 0) this.next = ac.currentTime + .08;
    while (this.next < ac.currentTime + .22) { const menu = this.scene === 'menu', bpm = menu ? 98 : this.hot ? this.roof.bpm + 14 : this.roof.bpm, six = 15 / bpm, sw = menu ? .22 : .08; const at = this.next + (this.step % 2 ? six * sw : 0); menu ? this.menuStep(this.step, at, six) : this.matchStep(this.step, at, six); this.step++; this.next += six; }
  }
  matchStep(n, at, six) {
    const s = n % 16, bar = n / 16 | 0, R = this.roof, sec = R.form[(bar >> 2) % 8], lap = bar >> 5, i = bar % 4, b = sec === 'B', c = sec === 'C', brk = sec === '-', fill = i === 3 && s >= 12, half = R.kit === 1 && !this.hot && !c;
    if (this.scene === 'hold') { if (s % 8 === 0) this.kick(at, .4); const q = A[i][s]; if (q) this.note(q, at, six * 1.4, 'triangle', .5, 700); return; }
    // drums: straight, half-time in the rain, four to the floor at sunrise
    const kick = brk ? s % 4 === 0 : R.kit === 2 || c ? s % 4 === 0 : half ? s === 0 || s === 7 || s === 10 : s === 0 || s === 6 || s === 10 || (b && s === 3); if (kick) this.kick(at);
    if (half ? s === 8 : s === 4 || s === 12) this.snare(at, brk ? .35 : .5); if (fill && s % 2 === (bar >> 2) % 2) this.snare(at, .2 + (s - 12) * .07); if (i === 3 && s === 7 && (bar >> 2) % 3 === 1) this.snare(at, .22);
    const open = s % 4 === 2; this.hit(at, half ? 7200 : 9000, open ? .1 : .035, open ? .2 : s % 2 ? .07 : .12, 'highpass'); if ((b || c) && open) this.hit(at, 5200, .06, .16, 'bandpass', 2); if (this.hot && (s === 4 || s === 12)) this.hit(at, 1500, .1, .3, 'bandpass', 1.6); // the crowd claps along late on
    const q = (b ? B : c ? C : A)[i][s]; if (q) { this.note(q, at, six * 1.3, 'sawtooth', .34, (half ? 700 : 900) + (s === 0) * 500, { q: 5, fall: .3 }); this.note(q - 12 < 28 ? q : q - 12, at, six * 1.3, 'sine', .42, 400); }
    if (sec === 'A' && (bar > 3 || lap)) { const h = HORN[i][s]; if (h && !(lap % 2 && s > 9)) h.forEach((m, k) => this.note(m, at, six * (s === 0 ? .9 : 1.6), 'sawtooth', .085, 2600, { det: k * 5 - 5, fall: .5, send: .25 })); if (lap % 2) { const l = RIFF[(i + 1) % 4][(s + 8) % 16]; if (l && s % 4 === 2) this.note(l - 5, at, six, 'triangle', .06, 3000, { send: .6 }); } }
    if (b || c) { if (s === 0) (b ? PADB : CCH)[i].forEach((m, k) => this.note(m, at, six * 14, 'sawtooth', .035, 1300, { det: k % 2 ? 7 : -7, att: .08, sus: .9, fall: .8, rel: .1 })); if (c && open) CCH[i].slice(1).forEach(m => this.note(m + 12, at, six * .6, 'square', .028, 3200, { sus: .3 })); const l = (b ? LEAD : RIFF)[i][s]; if (l) this.note(l, at, six * 1.9, b ? 'square' : 'sawtooth', b ? .085 : .075, b ? 3000 : 2400, { send: .5, sus: .6 }); }
    if (brk && (s === 0 || s === 3 || s === 6 || s === 10 || s === 12)) this.note([64, 67, 69, 71][(s + bar) % 4] + 12, at, six, 'square', .06, 2600, { send: .6 }); if (this.hot && s % 2 === 0) this.note(76 + (s % 4 ? 0 : 3), at, six * .5, 'square', .03, 4000);
  }
  menuStep(n, at, six) {
    const s = n % 16, bar = n / 16 | 0, i = bar % 4; if (s === 0 || s === 10) this.kick(at, .55); if (s === 4 || s === 12) { this.hit(at, 1700, .06, .3, 'bandpass', 3); this.hit(at, 5000, .14, .1, 'highpass'); } if (s % 2 === 0) this.hit(at, 8500, s % 4 ? .07 : .03, .07, 'highpass');
    const q = MBASS[i][s]; if (q) { this.note(q, at, six * 2.4, 'triangle', .55, 700, { fall: .5 }); } if (s === 0 || s === 7) MCH[i].forEach((m, k) => { this.note(m, at + k * .012, six * (s ? 6 : 5), 'sine', .1, 3000, { sus: .45, rel: .16, send: .3 }); this.note(m + 12, at + k * .012, six * 2, 'triangle', .022, 4000, { sus: .2 }); });
    if (bar % 8 > 3) { const l = MLEAD[i][s]; if (l) this.note(l, at, six * 1.8, 'triangle', .13, 2600, { send: .7, sus: .5, rel: .1 }); }
  }
}
