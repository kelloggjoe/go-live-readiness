// node renderaudio.js <meta.json> <out.wav>  — re-renders the game's own synth SFX offline at logged times
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [metaPath, outWav] = process.argv.slice(2);
  const meta = JSON.parse(fs.readFileSync(metaPath));
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !!window.GAME);
  const b64 = await p.evaluate(async ({ events, dur }) => {
    const sr = 48000;
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    let T = 0;
    const proxy = new Proxy(off, { get(o, k) { if (k === 'currentTime') return T; if (k === 'state') return 'running'; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } });
    window.AudioContext = function () { return proxy; };
    const A = new (window.GAME.audio.constructor)();
    A.unlock();
    // a low room tone so silence isn't dead air
    const room = off.createBufferSource(); room.buffer = A.noise; room.loop = true;
    const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const rg = off.createGain(); rg.gain.value = 0.035;
    room.connect(lp).connect(rg).connect(off.destination); room.start(0);
    for (const e of events) { T = e.t + 0.001; A.play(e.name, e.k); }
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    const ab = new ArrayBuffer(44 + n * 4); const v = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }, { events: meta.audio, dur: meta.frames / 60 + 0.5 });
  fs.writeFileSync(outWav, Buffer.from(b64, 'base64'));
  console.log('wav', outWav, meta.audio.length, 'events');
  await b.close();
})();
