// Films trailer shots frame by frame with a virtual clock (deterministic 60 fps output, speed ramps
// change only how much game time passes per output frame).
// usage (serve fight/ on :8765): node capture.js <outDir> [--shots a,b] [--workers 3] [--preview]
//   --preview: 640x360, every 3rd frame only (for timing checks)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const out = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const preview = args.includes('--preview');
const workers = +opt('workers', 3);
const every = preview ? 3 : 1;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // read the order from shots.js without a browser
  const order = eval(fs.readFileSync(path.join(__dirname, 'shots.js'), 'utf8').match(/window\.SHOT_ORDER = (\[[^\]]*\])/)[1]);
  const want = opt('shots', null)?.split(',') ?? order;
  const queue = [...want];
  const t0 = Date.now();

  async function film(b, name) {
    const ctx = await b.newContext({ viewport: preview ? { width: 640, height: 360 } : { width: 1280, height: 720 }, deviceScaleFactor: preview ? 1 : 1.5 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log(`[${name}] ERR`, e.message));
    p.on('console', (m) => { if (m.type() === 'warning' && !m.text().includes('GL Driver')) console.log(`[${name}]`, m.text()); });
    await p.clock.install({ time: 1e6 });
    await p.goto('http://localhost:8765/index.html');
    await p.waitForFunction(() => !!window.GAME);
    await p.addScriptTag({ path: path.join(__dirname, 'stage.js') });
    await p.addScriptTag({ path: path.join(__dirname, 'shots.js') });
    const len = await p.evaluate(async (name) => {
      const g = window.GAME;
      const f = g.frame.bind(g);
      g.frame = () => {};
      let vt = 100000; g.lastFrame = vt;
      const el = new WeakMap();
      window.vstep = (sp) => {
        vt += (1000 / 60) * sp; f(vt);
        for (const a of document.getAnimations()) {
          if (!el.has(a)) { a.pause(); el.set(a, 0); }
          const t = el.get(a) + (1000 / 60) * sp; el.set(a, t);
          try { a.currentTime = t; } catch (e) {}
        }
      };
      const env = await initTrailer();
      defineShots(env);
      TR.start(name);
      return TR.shots[name].len;
    }, name);
    const dir = path.join(out, name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    let sp = 1;
    for (let i = 0; i < len; i++) {
      await p.clock.runFor(Math.max(1, Math.round((1000 / 60) * sp)));
      sp = await p.evaluate(() => TR.tick(window.vstep));
      if (i % every === 0) await p.screenshot({ path: path.join(dir, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: preview ? 70 : 94 });
    }
    const meta = await p.evaluate(() => ({ audio: TRS.audio, log: { mode: GAME.mode, pHp: GAME.player.hp, eHp: GAME.enemy.hp, eState: GAME.enemy.state, pState: GAME.player.state, named: GAME.stats.named ?? 0 } }));
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ name, len, ...meta }));
    console.log(`[${name}] ${len} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`, JSON.stringify(meta.log));
    await ctx.close();
  }

  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    while (queue.length) await film(b, queue.shift());
    await b.close();
  }));
  fs.writeFileSync(path.join(out, 'order.json'), JSON.stringify(order));
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
})();
