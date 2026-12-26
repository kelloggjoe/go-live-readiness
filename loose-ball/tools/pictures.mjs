// Makes textures/crowd.webp and textures/balls/*.webp from the game's own models. Run it again after
// changing the players or the balls. Needs playwright, and python3 with numpy and Pillow.
//
//   node tools/pictures.mjs
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), root = fileURLToPath(new URL('..', import.meta.url)), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const server = createServer((q, r) => { const f = join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise((k) => server.listen(0, k));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage(); await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.looseBall && !document.getElementById('toSeason').disabled);
const shots = await page.evaluate(async () => {
  const P = await import(new URL('tools/pictures.js', location.href)), { BALLS } = await import(new URL('src/ball.js', location.href)), L = window.looseBall, out = { crowd: P.photographCrowd(L.renderer) };
  L.show('season'); for (const b of BALLS) out['balls/' + b.id] = P.ballPicture(L.renderer, L.stage, b.id); return out;
});
await browser.close(); server.close();
// The crowd comes out in linear light with its edges fading to black, so it is made ready to blend here.
const py = `
import sys, json, base64, os
import numpy as np
from PIL import Image
for name, s in json.load(sys.stdin).items():
    a = np.frombuffer(base64.b64decode(s['data']), np.uint8).reshape(s['h'], s['w'], 4)[::-1].astype(float) / 255
    if name == 'crowd':
        k = a[..., 3:]; c = np.where(k > 0, a[..., :3] / np.maximum(k, 1e-3), 0).clip(0, 1); have = k[..., 0] > .1
        for _ in range(24): # spread colour outward, so shrunken copies do not pick up dark edges
            n = sum(np.roll(have, d, (0, 1)).astype(float) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); m = sum(np.roll(c * have[..., None], d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0)))
            new = ~have & (n > 0); c[new] = m[new] / n[new][:, None]; have = have | new
        a = np.concatenate([np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055), k], 2)
    path = os.path.join(sys.argv[1], 'textures', name + '.webp'); os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA').save(path, quality=88, method=6, exact=True); print(path, os.path.getsize(path))
`;
const made = spawnSync(process.env.PYTHON ?? 'python3', ['-c', py, root], { input: JSON.stringify(shots), encoding: 'utf8' }); process.stdout.write(made.stdout); if (made.status) { console.error(made.stderr); process.exit(1); }
