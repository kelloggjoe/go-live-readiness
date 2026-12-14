// Films the scripted showcase match frame by frame (deterministic 60fps, fake clock).
// usage: (serve fight/ on :8765) node showcase.js <outDir>   then: node renderaudio.js <outDir>/meta.json sfx.wav
// encode: ffmpeg -framerate 60 -i <outDir>/%05d.jpg -i sfx.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac out.mp4
// node showcase.js <outDir> [capture=1] [w] [h]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out, capArg, W, H] = process.argv.slice(2);
  const capture = capArg !== '0';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +W || 1280, height: +H || 720 }, deviceScaleFactor: 1.5 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.clock.install({ time: 1e6 });
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !!window.GAME);
  await p.addScriptTag({ path: require('path').join(__dirname, 'director.js') });
  await p.evaluate(() => {
    const g = window.GAME;
    const f = g.frame.bind(g);
    g.frame = () => {};
    window.audioEvents = [];
    window.vframe = 0;
    let vt = 100000; g.lastFrame = vt;
    const play = g.audio.play.bind(g.audio);
    g.audio.play = (name, k = 1) => { audioEvents.push({ t: window.vframe / 60, name, k }); play(name, k); };
    document.getElementById('hints').classList.add('hidden');
    // CSS animations follow the fake clock: pause them all and step by hand
    const el = new WeakMap();
    window.vstep = () => {
      window.vframe++;
      vt += 1000 / 60; f(vt);
      for (const a of document.getAnimations()) {
        if (!el.has(a)) { a.pause(); el.set(a, 0); }
        const t = el.get(a) + 1000 / 60; el.set(a, t);
        try { a.currentTime = t; } catch (e) {}
      }
    };
  });
  const ms = [17, 17, 16];
  let n = 0;
  const shot = async () => {
    await p.clock.runFor(ms[n % 3]);
    await p.evaluate(() => vstep());
    if (capture) await p.screenshot({ path: `${out}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
    n++;
  };
  // title screen (attract mode)
  for (let i = 0; i < 150; i++) await shot();
  await p.evaluate(() => { GAME.showEnd = () => {}; GAME.startFight('adept'); setupShow(); });
  let done = false;
  for (let i = 0; i < 6000 && !done; i++) {
    await shot();
    done = await p.evaluate(() => GAME.mode !== 'fight' && GAME.mode !== 'intro' && GAME.koT > 4.2);
    if (i % 600 === 0) console.log('frame', n);
  }
  const res = await p.evaluate(() => ({ log: showLog, audio: audioEvents, mode: GAME.mode, stats: GAME.stats, winner: GAME.winner?.name }));
  fs.writeFileSync(`${out}/meta.json`, JSON.stringify({ ...res, frames: n }));
  console.log(res.log.join('\n'));
  console.log('frames', n, 'mode', res.mode, 'winner', res.winner, JSON.stringify(res.stats));
  await b.close();
})();
