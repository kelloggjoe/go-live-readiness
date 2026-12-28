// Draws the app icons and the tab icon from the same creature and paintings as the site.
// Usage: serve this folder, then node tools/icons.mjs http://localhost:8123/   (needs Playwright)
import { createRequire } from 'node:module'; import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright'), art = new URL('../art/', import.meta.url);
const b = await chromium.launch(), p = await b.newPage(); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto(process.argv[2] || 'http://localhost:8123/');
// name, size, creature radius (of 512), centre x, feet y. The masked one keeps clear of the edges, which some phones cut into a circle.
for (const [name, n, r, a, y] of [['app-180', 180, 138, 262, 474], ['app-192', 192, 138, 262, 474], ['app-512', 512, 138, 262, 474], ['app-mask', 512, 108, 260, 432], ['icon', 96, 142, 262, 484]]) {
  const url = await p.evaluate(async ([name, n, r, a, y]) => {
    const { greet } = await import('./src/remind.js'), pic = async f => { const i = new Image(); i.src = `art/${f}.webp`; await i.decode(); return i; }, e = document.createElement('canvas'); e.width = e.height = n; const x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(n / 512, n / 512);
    if (name === 'icon') { x.beginPath(); x.roundRect(0, 0, 512, 512, 110); x.clip(); } // phones round the corners themselves
    {
      x.drawImage(await pic('sky'), 900, 0, 700, 700, 0, 0, 512, 512); const c = await pic('cumulus'); x.drawImage(c, -70, 60, 640, 640 * c.height / c.width); x.drawImage(await pic('meadow'), 500, 480, 860, 860, 0, 0, 512, 512);
      const g = x.createRadialGradient(0, 0, 10, 0, 0, r * 1.15); g.addColorStop(0, 'rgba(14,44,24,.6)'); g.addColorStop(1, 'rgba(14,44,24,0)'); x.save(); x.translate(a + 8, y - 4); x.scale(1, .2); x.fillStyle = g; x.fillRect(-300, -300, 600, 600); x.restore();
    }
    greet(x, a, y, r, .11); return e.toDataURL();
  }, [name, n, r, a, y]);
  await writeFile(new URL(`${name}.png`, art), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
