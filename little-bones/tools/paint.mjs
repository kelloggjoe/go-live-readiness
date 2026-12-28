// Repaints art/*.webp. Usage: node tools/paint.mjs [name ...]   (needs Playwright)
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
  const t = Date.now(), u = await p.evaluate(n => { const x = jobs[n](); return x.canvas.toDataURL('image/webp', .84); }, n);
  const d = Buffer.from(u.split(',')[1], 'base64'); await writeFile(`${root}art/${n}.webp`, d); console.log(n, (d.length / 1024 | 0) + 'KB', Date.now() - t + 'ms');
}
await b.close(); srv.close();
