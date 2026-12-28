// Repaints art/*.webp. Usage: node tools/paint.mjs [name ...]   (needs Playwright)
// Pieces right up against the lens are drawn blurred and full plates are graded, so they can be packed tighter.
const QUALITY = { 'meadow-near': .6, 'clearing-near': .6, 'gym-near': .6, 'dusk-near': .6, 'night-near': .6, fringe: .68, meadow: .74, clearing: .74, dusk: .76, gym: .76, night: .78, hills: .76 };
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const srv = createServer(async (q, s) => { try { const f = await readFile(root + q.url.split('?')[0]); s.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'text/html'); s.end(f); } catch { s.statusCode = 404; s.end(); } }).listen(0);
const b = await chromium.launch(), p = await b.newPage();
p.on('pageerror', e => console.error(e.message)); p.on('console', m => console.log(m.text()));
await p.goto(`http://localhost:${srv.address().port}/tools/paint.html`); await p.waitForFunction('window.ready');
for (const n of process.argv.slice(2).length ? process.argv.slice(2) : await p.evaluate('Object.keys(jobs)')) {
  const t = Date.now(), u = await p.evaluate(([n, q]) => { const x = jobs[n](); return x.canvas.toDataURL('image/webp', q); }, [n, QUALITY[n] || .84]);
  const d = Buffer.from(u.split(',')[1], 'base64'); await writeFile(`${root}art/${n}.webp`, d); console.log(n, (d.length / 1024 | 0) + 'KB', Date.now() - t + 'ms');
}
await b.close(); srv.close();
