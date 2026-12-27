// Builds vendor/three.module.min.js: three.js with only the parts this game uses, so there is less to fetch and
// less for the browser to read before it can start. Run it after using a new THREE.Something in src/ or test/.
//
//     mkdir /tmp/three && cd /tmp/three && npm init -y && npm install three@0.170.0 esbuild
//     node /path/to/loose-ball/tools/three.mjs /tmp/three
//
// Left out: headset support, and the shaders of materials that nothing here is made of.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';

const from = resolve(process.argv[2] ?? '.'), root = resolve(import.meta.dirname, '..'), need = createRequire(join(from, 'x.js')), { build } = need('esbuild'), three = join(from, 'node_modules/three');
const { version } = JSON.parse(readFileSync(join(three, 'package.json')));
const names = new Set(); for (const dir of ['src', 'test']) for (const f of readdirSync(join(root, dir))) for (const [, n] of readFileSync(join(root, dir, f), 'utf8').matchAll(/\bTHREE\.([A-Za-z0-9]+)/g)) names.add(n);

// No headset is ever connected.
const NO_XR = `import { EventDispatcher } from '../../core/EventDispatcher.js';
export class WebXRManager extends EventDispatcher {
  constructor() { super(); this.enabled = false; this.isPresenting = false; this.cameraAutoUpdate = false; }
  setAnimationLoop() {} getCamera() { return null; } updateCamera() {} hasDepthSensing() { return false; } getDepthSensingMesh() { return null; } getEnvironmentBlendMode() {} getFoveation() {} setFoveation() {} dispose() {}
}`;
const UNUSED = /ShaderLib\/(meshlambert|meshphong|meshtoon|meshmatcap|meshnormal|linedashed|sprite|distanceRGBA|equirect|background)\.glsl\.js$/;
const shrink = (glsl) => glsl.replace(/\/\*[\s\S]*?\*\//g, '').replace(/[ \t]*\/\/.*$/gm, '').replace(/^[ \t]+/gm, '').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n');
const trim = { name: 'trim', setup(b) {
  b.onLoad({ filter: /WebXRManager\.js$/ }, () => ({ contents: NO_XR, loader: 'js' }));
  b.onLoad({ filter: /\.glsl\.js$/ }, ({ path }) => ({ contents: UNUSED.test(path) ? 'export const vertex = "", fragment = "";' : shrink(readFileSync(path, 'utf8')), loader: 'js' }));
} };

const out = join(root, 'vendor/three.module.min.js');
await build({ stdin: { contents: `export { ${[...names].sort().join(', ')} } from 'three/src/Three.js';`, resolveDir: from }, plugins: [trim], bundle: true, format: 'esm', minify: true, target: 'es2021', legalComments: 'none', outfile: out, logLevel: 'warning',
  banner: { js: `/**\n * @license\n * Copyright 2010-2024 Three.js Authors\n * SPDX-License-Identifier: MIT\n * three.js ${version}, trimmed for Loose Ball by tools/three.mjs\n */` } });
console.log(names.size, 'parts,', Math.round(readFileSync(out).length / 1024), 'KB');
