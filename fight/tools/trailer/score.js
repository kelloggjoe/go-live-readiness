// Renders the trailer soundtrack: a synthesized score on a 100 BPM grid aligned to the shot cuts,
// mixed with the game's own SFX replayed at the times they fired during capture.
// usage: node score.js <captureDir> <out.wav>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [dir, outWav] = process.argv.slice(2);
  const order = JSON.parse(fs.readFileSync(path.join(dir, 'order.json')));
  const shots = []; let f = 0;
  for (const name of order) {
    const m = JSON.parse(fs.readFileSync(path.join(dir, name, 'meta.json')));
    shots.push({ name, start: f / 60, len: m.len / 60, audio: m.audio });
    f += m.len;
  }
  const total = f / 60;
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !!window.GAME);
  const b64 = await p.evaluate(async ({ shots, total }) => {
    const sr = 48000;
    const ctx = new OfflineAudioContext(2, Math.ceil(sr * (total + 0.2)), sr);
    const BEAT = 0.6;
    const S = Object.fromEntries(shots.map((s) => [s.name, s]));

    // ---- buses: music → reverb send, master compressor
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -14; master.knee.value = 8; master.ratio.value = 4; master.attack.value = 0.004; master.release.value = 0.18;
    const out = ctx.createGain(); out.gain.value = 0.92;
    master.connect(out).connect(ctx.destination);
    const music = ctx.createGain(); music.gain.value = 0.62; music.connect(master);
    const sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    const verb = ctx.createConvolver();
    { const n = sr * 2.6, ir = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } verb.buffer = ir; }
    const verbIn = ctx.createGain(); verbIn.gain.value = 0.32; verbIn.connect(verb).connect(music);
    const noiseBuf = ctx.createBuffer(1, sr * 2, sr); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const bus = (g, wet = 0.4) => { const n = ctx.createGain(); n.gain.value = g; n.connect(music); if (wet) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w).connect(verbIn); } return n; };
    const noise = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random()); s.stop(t + dur); return s; };
    const env = (node, t, a, peak, d, end = 0.0001) => { const g = node.gain; g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(end, t + a + d); };

    // ---- instruments
    const taiko = (t, g = 1, pitch = 1) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(130 * pitch, t); o.frequency.exponentialRampToValueAtTime(48 * pitch, t + 0.28);
      const a = ctx.createGain(); env(a, t, 0.003, 0.9 * g, 0.75);
      o.connect(a).connect(bus(1, 0.35)); o.start(t); o.stop(t + 1);
      const n = noise(t, 0.12), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700 * pitch; bp.Q.value = 0.8;
      const ng = ctx.createGain(); env(ng, t, 0.002, 0.35 * g, 0.09);
      n.connect(bp).connect(ng).connect(bus(1, 0.3));
    };
    const boom = (t, g = 1) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.4);
      const a = ctx.createGain(); env(a, t, 0.004, 1.1 * g, 2.2);
      o.connect(a).connect(bus(1, 0.5)); o.start(t); o.stop(t + 2.4);
      const n = noise(t, 0.9), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(120, t + 0.8);
      const ng = ctx.createGain(); env(ng, t, 0.002, 0.5 * g, 0.85);
      n.connect(lp).connect(ng).connect(bus(1, 0.6));
    };
    const clack = (t, g = 1) => {
      for (const [fr, k] of [[1150, 1], [1720, 0.6]]) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr;
        const a = ctx.createGain(); env(a, t, 0.001, 0.22 * g * k, 0.06);
        o.connect(a).connect(bus(1, 0.25)); o.start(t); o.stop(t + 0.1);
      }
    };
    const hat = (t, g = 1) => {
      const n = noise(t, 0.06), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      const a = ctx.createGain(); env(a, t, 0.001, 0.09 * g, 0.04);
      n.connect(hp).connect(a).connect(bus(1, 0.1));
    };
    const bass = (t, fr, dur, g = 1) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(160, t + dur); lp.Q.value = 3;
      const a = ctx.createGain(); env(a, t, 0.005, 0.32 * g, dur);
      o.connect(lp).connect(a).connect(bus(1, 0.1)); o.start(t); o.stop(t + dur + 0.05);
    };
    const pad = (t0, t1, freqs, g = 1, cut = 700) => {
      const a = ctx.createGain(); a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(0.11 * g, t0 + Math.min(1.5, (t1 - t0) * 0.4));
      a.gain.setValueAtTime(0.11 * g, Math.max(t0 + 0.01, t1 - 0.6)); a.gain.exponentialRampToValueAtTime(0.0001, t1);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.7;
      lp.connect(a).connect(bus(1, 0.7));
      for (const fr of freqs) for (const det of [-7, 6]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
        o.connect(lp); o.start(t0); o.stop(t1 + 0.05);
      }
    };
    const braam = (t, g = 1, dur = 3) => {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
      lp.frequency.setValueAtTime(180, t); lp.frequency.exponentialRampToValueAtTime(1900, t + 0.18); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
      const a = ctx.createGain(); env(a, t, 0.04, 0.42 * g, dur);
      lp.connect(a).connect(bus(1, 0.6));
      for (const fr of [41.2, 82.4, 123.5, 164.8]) for (const det of [-9, 0, 8]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
        o.connect(lp); o.start(t); o.stop(t + dur + 0.1);
      }
      boom(t, 0.9 * g);
    };
    const riser = (t0, t1, g = 1) => {
      const n = noise(t0, t1 - t0 + 0.05), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(260, t0); bp.frequency.exponentialRampToValueAtTime(7000, t1);
      const a = ctx.createGain(); a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(0.28 * g, t1);
      a.gain.setValueAtTime(0.28 * g, t1); a.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.04);
      n.connect(bp).connect(a).connect(bus(1, 0.5));
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t0); o.frequency.exponentialRampToValueAtTime(700, t1);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.07 * g, t1); og.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.03);
      o.connect(lp).connect(og).connect(bus(1, 0.4)); o.start(t0); o.stop(t1 + 0.05);
    };
    const koto = (t, fr, g = 1) => {
      for (const [type, k, mul] of [['triangle', 1, 1], ['sine', 0.5, 2.005]]) {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(fr * mul * 1.012, t); o.frequency.exponentialRampToValueAtTime(fr * mul, t + 0.05);
        const a = ctx.createGain(); env(a, t, 0.002, 0.16 * g * k, 1.3);
        o.connect(a).connect(bus(1, 0.55)); o.start(t); o.stop(t + 1.4);
      }
    };
    const heartbeat = (t, g = 1) => { taiko(t, 0.45 * g, 0.62); taiko(t + 0.17, 0.3 * g, 0.6); };

    const E2 = 82.4, C2 = 65.4, D2 = 73.4, G2 = 98, B1 = 61.7;
    const PENT = [164.8, 196, 220, 246.9, 293.7, 329.6, 392];
    const st = (n) => S[n].start, en = (n) => S[n].start + S[n].len;

    // ---- intro: drone, heartbeat, sparse taiko, swells into the clash
    pad(0, en('closeE') + 0.2, [E2, 123.5], 1, 420);
    for (let t = 0.6; t < st('clash') - 0.1; t += BEAT * 2) heartbeat(t, 0.6 + 0.4 * (t / st('clash')));
    for (const n of ['open', 'closeP', 'closeE']) boom(st(n) + (n === 'open' ? 0.8 : 0), n === 'open' ? 0.7 : 0.45);
    koto(st('closeP') + 0.3, PENT[0], 0.7); koto(st('closeP') + 0.9, PENT[2], 0.6); koto(st('closeP') + 1.5, PENT[3], 0.6);
    koto(st('closeE') + 0.3, PENT[3], 0.7); koto(st('closeE') + 0.9, PENT[2], 0.6); koto(st('closeE') + 1.5, PENT[1], 0.7);
    // clash: driving taiko roll + riser into the logo braam
    { const t0 = st('clash'), t1 = en('clash');
      for (let i = 0; t0 + i * BEAT / 2 < t1 - 0.05; i++) taiko(t0 + i * BEAT / 2, 0.45 + 0.5 * (i / 8), 1 + (i % 2) * 0.15);
      riser(t0 + 0.2, t1, 1); }
    braam(st('logo'), 1.1, 3.2);
    pad(st('logo'), en('logo'), [E2, 123.5, 164.8], 0.8, 900);

    // ---- montage groove (combo → charge)
    const groove = (t0, t1, inten = 1) => {
      const step = BEAT / 4;
      const prog = [E2, E2, C2, D2];
      for (let i = 0; t0 + i * step < t1 - 0.02; i++) {
        const t = t0 + i * step, s = i % 16, bar = Math.floor(i / 16);
        if ([0, 3, 6, 8, 11, 14].includes(s)) taiko(t, s === 0 || s === 8 ? 0.95 * inten : 0.55 * inten, s === 0 ? 0.9 : 1.05);
        if (s === 4 || s === 12) clack(t, 1);
        if (s % 2 === 1) hat(t, 0.8 + (s % 4 === 3 ? 0.4 : 0));
        if (s % 2 === 0) bass(t, prog[bar % 4], step * 1.7, s === 0 ? 1.1 : 0.7);
        if (s === 0) { const arp = [0, 2, 3, 4, 3, 2]; arp.forEach((k, j) => { if (t + j * step * 2 < t1) koto(t + j * step * 2, PENT[(k + bar) % PENT.length], 0.55); }); }
      }
    };
    groove(st('combo'), en('charge'), 1);
    for (const n of ['combo', 'branch', 'parry', 'dodge', 'throw', 'enemy', 'slam', 'fknee', 'charge']) boom(st(n), 0.55);
    pad(st('combo'), en('charge'), [E2, 123.5], 0.6, 500);
    // rapid: double-time taiko and a riser into the break
    { const t0 = st('rapid'), t1 = en('rapid');
      for (let i = 0; t0 + i * BEAT / 4 < t1 - 0.03; i++) taiko(t0 + i * BEAT / 4, 0.35 + 0.55 * (i / ((t1 - t0) / (BEAT / 4))), 1 + (i % 4 === 0 ? -0.1 : 0.1));
      riser(t0, t1, 1.1); }
    // break: half-time, heavy
    braam(st('break'), 0.9, 2.4);
    { const t0 = st('break'), t1 = en('break');
      for (let i = 0; t0 + i * BEAT < t1 - 0.05; i++) { taiko(t0 + i * BEAT, i % 2 ? 0.55 : 1, 0.85); if (i % 2) clack(t0 + i * BEAT + BEAT / 2, 0.8); bass(t0 + i * BEAT, i % 4 < 2 ? E2 : G2, BEAT * 0.9, 0.9); }
      pad(t0, t1, [E2, 123.5, 196], 0.7, 800); }
    // ko: the music drops out at the KO hit; a boom and a long pad carry the slow motion
    const koEv = S.ko.audio.find((e) => e.name === 'ko');
    const koT = st('ko') + (koEv ? koEv.t : 1.2);
    { const t0 = st('ko');
      for (let i = 0; t0 + i * BEAT / 2 < koT - 0.15; i++) taiko(t0 + i * BEAT / 2, 0.5 + 0.1 * i, 1.05);
      riser(t0, koT - 0.02, 0.9);
      braam(koT, 1.25, 4.5);
      pad(koT, en('ko') + 0.4, [E2, 123.5, 164.8, 246.9], 0.9, 1200);
      koto(koT + 1.2, PENT[5], 0.8); koto(koT + 1.8, PENT[3], 0.7); koto(koT + 2.4, PENT[4], 0.7); }
    // title + end card: calm, then the last hit
    pad(st('title'), en('endcard'), [E2, 123.5, 164.8], 0.75, 650);
    koto(st('title') + 0.2, PENT[0], 0.8); koto(st('title') + 0.8, PENT[3], 0.7); koto(st('title') + 1.4, PENT[4], 0.7);
    braam(st('endcard'), 1.15, 3.6);
    taiko(st('endcard') + BEAT * 4, 0.9, 0.8);

    // ---- game SFX at their capture times
    let T = 0;
    const proxy = new Proxy(ctx, { get(o, k) { if (k === 'currentTime') return T; if (k === 'state') return 'running'; if (k === 'destination') return sfx; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } });
    window.AudioContext = function () { return proxy; };
    const A = new (window.GAME.audio.constructor)();
    A.unlock();
    for (const s of shots) {
      // the title screen's attract audio and dummy silence are skipped; everything else is the real fight audio
      for (const e of s.audio) { if (e.t >= s.len) continue; T = s.start + e.t + 0.001; A.play(e.name, e.k); }
    }

    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    const norm = peak > 0.98 ? 0.98 / peak : 1;
    const ab = new ArrayBuffer(44 + n * 4); const v = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, L[i] * norm * 32767, true); v.setInt16(46 + i * 4, R[i] * norm * 32767, true); }
    let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }, { shots, total });
  fs.writeFileSync(outWav, Buffer.from(b64, 'base64'));
  console.log('wav', outWav, total.toFixed(2), 's');
  await b.close();
})();
