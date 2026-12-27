import * as THREE from 'three';
import { PITCH, GOAL } from './sim.js';
import { surface, canvasTexture } from './materials.js';
import { DETAIL } from './assets.js';
import { createHoles } from './holes.js';
import { createTurf } from './turf.js';
import { createSky } from './look.js';
import { SKY, byCorners } from './light.js';
import { createCrowd } from './crowd.js';
import { Builder, sheet, between, metres } from './build.js';
import { createGoals } from './goal.js';
import { createProps } from './props.js';

// The ground around the pitch. Inside a stand, x runs along it, y is up and z is
// how far back from the pitch, so every stand is drawn the same way round.
const W = PITCH.halfW + PITCH.apron, L = PITCH.halfL + PITCH.apron, WALK = 2.9; // paved walk between grass and stand

function materials() {
  const metal = (color, roughness = 0.45, metalness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const seats = canvasTexture(256, 128, (c) => { // two folded seats, seen from the pitch
    c.clearRect(0, 0, 256, 128); for (const x of [0, 128]) { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#d8343b'); g.addColorStop(0.5, '#a5161d'); g.addColorStop(0.56, '#5d0b10'); g.addColorStop(1, '#8e1219'); c.fillStyle = g; c.beginPath(); c.roundRect(x + 10, 6, 108, 74, 16); c.fill(); c.beginPath(); c.roundRect(x + 14, 72, 100, 34, 8); c.fill(); c.fillStyle = '#2a2d33'; c.fillRect(x + 22, 104, 8, 24); c.fillRect(x + 98, 104, 8, 24); c.fillStyle = '#ffffffcc'; c.fillRect(x + 56, 14, 16, 9); } });
  const ribs = canvasTexture(64, 8, (c) => { const g = c.createLinearGradient(0, 0, 64, 0); for (const [t, k] of [[0, 95], [0.12, 215], [0.38, 225], [0.5, 120], [0.62, 90], [0.88, 100], [1, 95]]) g.addColorStop(t, `rgb(${k},${k},${k})`); c.fillStyle = g; c.fillRect(0, 0, 64, 8); }); ribs.repeat.set(3, 1);
  const panels = canvasTexture(64, 8, (c) => { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, 64, 8); c.fillStyle = '#a2a2a2'; c.fillRect(0, 0, 7, 8); }); // the underside: flat sheets with a dark joint
  const inside = canvasTexture(512, 256, (c) => { // what you glimpse through the box windows
    c.fillStyle = '#5a4128'; c.fillRect(0, 0, 512, 256); const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffdf9e'); g.addColorStop(0.25, '#c98f4c'); g.addColorStop(1, '#2a1c12'); c.fillStyle = g; c.fillRect(0, 0, 512, 256); c.fillStyle = '#fff3cf'; for (let x = 40; x < 512; x += 108) c.fillRect(x, 16, 50, 7);
    for (let i = 0; i < 11; i++) { const x = 20 + ((i * 97) % 470), h = 96 + ((i * 31) % 30); c.fillStyle = ['#17181d', '#2b2230', '#3a1518', '#1b2434'][i % 4]; c.beginPath(); c.arc(x, 256 - h, 15, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - 27, 256 - h + 17, 54, 130, 18); c.fill(); } });
  const plain = new THREE.MeshStandardMaterial(), thin = new THREE.MeshStandardMaterial(); // made first so that they are drawn first, as the lamps sit right on their housings
  const M = {
    concrete: surface('concrete', { roughness: 0.9 }), dark: surface('concrete', { color: '#6d7078', tint: true, roughness: 0.9 }), paving: surface('paving', { roughness: 0.85 }),
    steel: metal('#e6e9ee', 0.42, 0.35), frame: metal('#23272e', 0.4, 0.5), galv: metal('#a7adb5', 0.78, 0.25), red: metal('#b5151c', 0.45, 0.1), gold: metal('#f0b429', 0.5, 0.1), rubber: new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.85 }),
    roof: new THREE.MeshStandardMaterial({ color: '#c3c9d2', roughness: 0.55, metalness: 0.35, map: ribs }), soffit: new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.7, map: panels }), brick: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.92, map: bricks() }),
    seats: new THREE.MeshStandardMaterial({ map: seats, alphaTest: 0.5, roughness: 0.5 }), glass: new THREE.MeshPhysicalMaterial({ color: '#9fb6c4', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }), window: new THREE.MeshStandardMaterial({ color: '#0c1014', roughness: 0.05, metalness: 0.2, emissive: '#fff', emissiveMap: inside, emissiveIntensity: 0.5 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#fff' }), strip: new THREE.MeshBasicMaterial({ color: '#fff3d6' }), yellow: new THREE.MeshStandardMaterial({ color: '#e8b90c', roughness: 0.8 }), cloth: new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85, side: THREE.DoubleSide, map: stripes() }), wood: new THREE.MeshStandardMaterial({ color: '#8a5f38', roughness: 0.75 }), white: new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.6 }),
  };
  for (const m of Object.values(M)) if (m !== M.glass) m.side = THREE.DoubleSide; // thin sheets are seen from either side
  for (const k of ['concrete', 'dark', 'steel', 'frame', 'galv', 'red', 'gold', 'rubber', 'roof', 'soffit', 'brick', 'yellow', 'wood', 'white']) { M[k].side = THREE.FrontSide; M[k].userData.front = true; } // see Builder
  // Rain and hoses leave the walk damp in its low joints and dry on the crowns.
  const wet = { value: 0 }; M.wet = wet; const old = M.paving.onBeforeCompile;
  M.paving.onBeforeCompile = (s) => { old(s); s.uniforms.uWet = wet; s.vertexShader = 'varying vec3 vSpot;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'uniform float uWet; varying vec3 vSpot;\n' + s.fragmentShader
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float hgt = texture2D(normalMap, vNormalMapUv).b, low = .5 + .25 * sin(vSpot.x * .7 + sin(vSpot.z * .5) * 2.) + .25 * sin(vSpot.z * .43 + 1.), damp = smoothstep(.25, .75, low + (.5 - hgt) * .5) * uWet, pool = smoothstep(.62, .5, hgt) * smoothstep(.55, .8, low) * uWet;
        diffuseColor.rgb *= 1. - .42 * damp; roughnessFactor = mix(roughnessFactor, .42, damp); roughnessFactor = mix(roughnessFactor, .05, pool);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), pool * .9));'); };
  for (const [name, m] of Object.entries(M)) if (m.isMeshStandardMaterial && !['paving', 'glass', 'window'].includes(name)) byCorners(m, name === 'concrete' || name === 'dark', name === 'steel' || name === 'galv');
  // Plain painted things differ in nothing but a few numbers, so in the stands they share one material and one draw.
  painted(M, 'plain', plain, ['red', 'gold', 'rubber', 'yellow', 'white', 'wood', 'frame'], false); painted(M, 'thin', thin, ['steel', 'galv'], true);
  return M;
}
// One material in place of several without pictures. Each corner carries the number of the paint it wears. See Builder.
function painted(M, name, blank, from, thin) {
  const m = M[name] = byCorners(blank, false, thin), coat = from.map((k) => new THREE.Vector4(...M[k].color.toArray(), M[k].roughness)), metal = from.map((k) => M[k].metalness), key = m.customProgramCacheKey(), corners = m.onBeforeCompile;
  m.userData.front = true; from.forEach((k, i) => { M[k].userData.paint = [name, i]; });
  m.customProgramCacheKey = () => `${key} painted ${from.length}`; m.onBeforeCompile = (s, r) => {
    corners(s, r); s.uniforms.uCoat = { value: coat }; s.uniforms.uMetal = { value: metal };
    s.vertexShader = `attribute float paint; uniform vec4 uCoat[${from.length}]; uniform float uMetal[${from.length}]; flat varying vec4 vCoat;\n` + s.vertexShader.replace('float r = roughness', 'vec4 coat = uCoat[int(paint + .5)]; vCoat = vec4(coat.rgb, uMetal[int(paint + .5)]); float r = coat.w');
    s.fragmentShader = 'flat varying vec4 vCoat;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vCoat.rgb;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vCoat.a;');
  };
}
const bricks = () => { const t = canvasTexture(256, 256, (c) => { c.fillStyle = '#8f8578'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) { const v = ((r * 7 + k * 13) % 10) / 10; c.fillStyle = `rgb(${120 + v * 45},${52 + v * 18},${40 + v * 12})`; c.fillRect(k * 64 + (r % 2) * 32 + 2, r * 16 + 2, 60, 12); c.fillStyle = '#ffffff14'; c.fillRect(k * 64 + (r % 2) * 32 + 2, r * 16 + 2, 60, 2); } }); t.repeat.set(1 / 0.9, 1 / 1.2); return t; };
const stripes = () => canvasTexture(256, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f1efe9' : '#b5151c'; c.fillRect(i * 32, 0, 32, 64); } c.fillStyle = '#0001'; for (let y = 0; y < 64; y += 2) c.fillRect(0, y, 256, 1); c.fillStyle = '#0003'; c.fillRect(0, 3, 256, 1); c.fillRect(0, 60, 256, 1); });

// A bank of seating. gaps: [x, half width, first row, last row] openings for stairs up from below.
function tier(b, seats, { len, z0, y0, rows, rise, run, gaps = [], turn, place, wall = 1.05, aisle = 9.6, glassy = false }) {
  const half = len / 2, open = (x0, x1, r) => { let s = [[x0, x1]]; for (const [gx, gw, a, z] of gaps) if (r >= a && r <= z) s = s.flatMap(([p, q]) => [[p, Math.min(q, gx - gw)], [Math.max(p, gx + gw), q]].filter(([u, w]) => w - u > 0.05)); return s; };
  const flat = (mat, x0, x1, y, za, zb) => b.add(mat, metres(sheet(1, 1, (u, v) => [x0 + u * (x1 - x0), y, -(zb + v * (za - zb))])), 0, 0, 0), face = (mat, x0, x1, y1, y2, z, tile) => b.add(mat, tile ? sheet(1, 1, (u, v) => [x0 + u * (x1 - x0), y2 + v * (y1 - y2), -z], (u, v) => [(x0 + u * (x1 - x0)) / tile, 1 - v]) : metres(sheet(1, 1, (u, v) => [x0 + u * (x1 - x0), y2 + v * (y1 - y2), -z])));
  const aisles = []; for (let x = -half + aisle; x < half - 2; x += aisle) aisles.push(x);
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * rise, z = z0 + r * run;
    for (const [a, c] of open(-half, half, r)) {
      flat('concrete', a, c, y, z, z + run); if (r) face('concrete', a, c, y - rise, y, z); let p = a; for (const s of [...aisles.filter((x) => x > a && x < c), c + 0.55]) { const q = Math.min(s - 0.55, c); if (q - p > 0.6) { const n = Math.floor((q - p) / 0.52), w = n * 0.52, x0 = (p + q - w) / 2; face('seats', x0, x0 + w, y, y + 0.52, z + run * 0.62, 1.04); for (let i = 0; i < n; i++) seats.push(place(x0 + (i + 0.5) * 0.52, y, -(z + run * 0.5), turn)); } p = s + 0.55; }
    }
    if (r) for (const x of aisles) if (!gaps.some(([gx, gw, s, e]) => r >= s && r <= e && Math.abs(x - gx) < gw + 0.6)) { b.box('concrete', 1.06, rise / 2, run / 2, x, y - rise * 0.75, -(z - run * 0.25), 0.012); b.box('yellow', 1.0, 0.012, 0.05, x, y + 0.004, -(z + 0.04), 0.003); }
  }
  // Front wall with a coping, and a rail that is bolted down.
  for (const [a, c] of open(-half, half, 0)) {
    const w = c - a, x = (a + c) / 2; b.box('concrete', w, wall + y0 - (glassy ? y0 : 0), 0.18, x, (glassy ? y0 + wall / 2 : (wall + y0) / 2), -z0 + 0.09, 0.02); b.box('dark', w + 0.04, 0.09, 0.28, x, y0 + wall + 0.04, -z0 + 0.09, 0.025);
    for (let q = a + 0.3; q < c; q += 2.4) { b.bar('galv', [q, y0 + wall + 0.08, -z0 + 0.09], [q, y0 + wall + 0.42, -z0 + 0.09], 0.02, 6); b.box('galv', 0.1, 0.012, 0.1, q, y0 + wall + 0.09, -z0 + 0.09, 0.003); } b.bar('galv', [a + 0.1, y0 + wall + 0.42, -z0 + 0.09], [c - 0.1, y0 + wall + 0.42, -z0 + 0.09], 0.024, 6);
  }
  const zb = z0 + rows * run, yb = y0 + (rows - 1) * rise; for (const s of [-1, 1]) b.add('concrete', metres(sheet(rows, 1, (u, v) => { const r = Math.min(rows - 1, Math.floor(u * rows)); return [s * half, v ? 0 : y0 + r * rise + wall * 0.6, -(z0 + u * rows * run)]; }))).add('concrete', metres(sheet(rows, 1, (u, v) => { const r = Math.min(rows - 1, Math.floor(u * rows)); return [s * half, v ? y0 + r * rise + wall * 0.6 : 0, -(z0 + u * rows * run)]; })));
  return { zb, yb };
}

// A way out through the seats: walls, a vaulted ceiling with depth, and an arch of
// wedge-shaped stones standing on two piers.
function portal(b, x, z, y, w, h, depth, stone = 'concrete', shell = 4.6) {
  b.at(x, y, -z, 0, () => {
    const r = w / 2, spring = h - r, N = 13;
    for (const s of [-1, 1]) { b.add('concrete', metres(sheet(1, 1, (u, v) => [s * r, v * spring, s > 0 ? -depth * u : -depth * (1 - u)]))); b.box(stone, 0.34, spring, 0.42, s * (r + 0.17), spring / 2, 0.05, 0.03); b.box(stone, 0.44, 0.12, 0.5, s * (r + 0.17), spring - 0.02, 0.05, 0.02); }
    b.add('concrete', metres(sheet(14, 1, (u, v) => { const a = Math.PI * u; return [Math.cos(a) * r, spring + Math.sin(a) * r, -depth * (1 - v)]; })));
    for (let i = 0; i < N; i++) { // voussoirs: each block narrows towards the opening
      const a0 = (Math.PI * (i + 0.03)) / N, a1 = (Math.PI * (i + 0.97)) / N, key = i === (N - 1) / 2, ro = r + (key ? 0.46 : 0.36), zf = key ? 0.31 : 0.26, pt = (a, q, zz) => [Math.cos(a) * q, spring + Math.sin(a) * q, zz], cut = 0.015;
      const front = sheet(1, 1, (u, v) => pt(a0 + (a1 - a0) * (u * 0.94 + 0.03), r + cut + (ro - r - 2 * cut) * v, zf)), under = sheet(1, 1, (u, v) => pt(a0 + (a1 - a0) * u, r, zf - cut - v * 0.4)), over = sheet(1, 1, (u, v) => pt(a0 + (a1 - a0) * (1 - u), ro, zf - cut - v * 0.4));
      const lip = sheet(1, 1, (u, v) => (v ? pt(a0 + (a1 - a0) * (u * 0.94 + 0.03), r + cut, zf) : pt(a0 + (a1 - a0) * u, r, zf - cut))), lip2 = sheet(1, 1, (u, v) => (v ? pt(a0 + (a1 - a0) * u, ro, zf - cut) : pt(a0 + (a1 - a0) * (u * 0.94 + 0.03), ro - cut, zf)));
      for (const g of [front, under, over, lip, lip2]) { // face the right way, whatever order the points came in
        const n = g.attributes.normal, mid = (a0 + a1) / 2, want = g === front ? [0, 0, 1] : g === over || g === lip2 ? [Math.cos(mid), Math.sin(mid), 0.3] : [-Math.cos(mid), -Math.sin(mid), 0.3]; if (n.getX(0) * want[0] + n.getY(0) * want[1] + n.getZ(0) * want[2] < 0) { g.setIndex([0, 2, 1, 2, 3, 1]); g.computeVertexNormals(); } b.add(stone, metres(g)); }
    }
    if (shell) { for (const s of [-1, 1]) b.box('concrete', 0.3, h + 0.5, shell, s * (r + 0.17), (h + 0.5) / 2, -shell / 2 - 0.12, 0.03); b.box('concrete', w + 0.7, 0.3, shell, 0, h + 0.3, -shell / 2 - 0.12, 0.04); b.bar('galv', [-r, h + 0.85, -0.2], [r, h + 0.85, -0.2], 0.024, 6); for (const s of [-1, 0, 1]) b.bar('galv', [s * r, h + 0.4, -0.2], [s * r, h + 0.85, -0.2], 0.02, 6); }
    b.add('rubber', sheet(1, 1, (u, v) => [(u - 0.5) * w, 0.004, -depth * (1 - v)])); b.add('dark', metres(sheet(1, 1, (u, v) => [(u - 0.5) * w, h * (1 - v), -depth])));
    for (let q = 0.8; q < depth; q += 1.8) b.box('strip', 0.1, 0.05, 0.9, 0, h - 0.06, -q, 0.01);
  });
}

// A row of glass-fronted boxes. The wall is thick and the frame sits back in it.
function boxes(b, len, z, y, h = 2.7) {
  const n = Math.floor(len / 3.4), w = len / n, deep = 0.32, sill = 0.75, head = 0.4;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * w, ow = w - 0.5, oh = h - sill - head, my = y + sill + oh / 2; b.box('concrete', 0.5, h, 0.5, x - w / 2, y + h / 2, -z - 0.1, 0.02); b.box('concrete', ow, sill, 0.4, x, y + sill / 2, -z - 0.15, 0.01); b.box('concrete', ow, head, 0.4, x, y + h - head / 2, -z - 0.15, 0.01);
    b.box('galv', ow + 0.06, 0.05, 0.3, x, y + sill + 0.02, -z + 0.12, 0.012, 0.12); // the sill falls away from the glass and overhangs, so it drips clear
    b.add('window', sheet(1, 1, (u, v) => [x + (u - 0.5) * ow, my + (0.5 - v) * oh, -z - deep], (u, v) => [(u + (i * 0.37)) * 0.9, 1 - v]));
    for (const [fw, fh, fx, fy] of [[ow, 0.07, 0, oh / 2 - 0.035], [ow, 0.07, 0, -oh / 2 + 0.035], [0.07, oh, -ow / 2 + 0.035, 0], [0.07, oh, ow / 2 - 0.035, 0], [0.06, oh, -ow / 6, 0], [0.06, oh, ow / 6, 0]]) b.box('frame', fw, fh, 0.12, x + fx, my + fy, -z - deep + 0.04, 0.008);
    for (const s of [-1, 1]) b.add('frame', between([x + ow / 6 * s + 0.09 * s, my - 0.12, -z - deep + 0.12], [x + ow / 6 * s + 0.09 * s, my + 0.12, -z - deep + 0.12], 0.011, 6)); // door pulls
  }
  b.box('concrete', len + 0.6, 0.22, 1.5, 0, y - 0.11, -z + 0.35, 0.03); b.box('dark', len + 0.6, 0.16, 0.9, 0, y + h + 0.08, -z, 0.03); b.bar('galv', [-len / 2, y + 1.0, -z + 1.05], [len / 2, y + 1.0, -z + 1.05], 0.022, 6);
  for (let x = -len / 2; x <= len / 2 + 0.01; x += w) b.bar('galv', [x, y, -z + 1.05], [x, y + 1.0, -z + 1.05], 0.018, 6); b.add('glass', sheet(1, 1, (u, v) => [(u - 0.5) * len, y + 0.95 * (1 - v), -z + 1.05]));
}

// Cantilever roof: trusses, purlins, ribbed sheet with a real edge, and a gutter with downpipes.
function roof(b, len, back, reach, y, slope, { bay = 8, trim = 'red', deep = 1.5 } = {}) {
  const n = Math.round(len / bay), at = (t) => [y + slope * reach * t, -(back - reach * t)]; // t runs from the back wall to the front edge
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i * len) / n; let prev = null; for (let k = 0; k <= 8; k++) { const t = k / 8, [yt, zt] = at(t), d = deep * (1 - t * 0.78); if (prev) { b.bar('steel', [x, prev[0], prev[2]], [x, yt - 0.12, zt], 0.085, 6); b.bar('steel', [x, prev[1], prev[2]], [x, yt - d, zt], 0.075, 6); b.bar('steel', k % 2 ? [x, prev[1], prev[2]] : [x, prev[0], prev[2]], k % 2 ? [x, yt - 0.12, zt] : [x, yt - d, zt], 0.045, 5); } b.bar('steel', [x, yt - 0.12, zt], [x, yt - d, zt], 0.04, 5); prev = [yt - 0.12, yt - d, zt]; }
    b.box('steel', 0.5, y, 0.7, x, y / 2, -back - 0.35, 0.03); b.bar('steel', [x, y + 2.6, -back - 0.35], [x, y + slope * reach * 0.55, -(back - reach * 0.55)], 0.05, 6); b.box('steel', 0.36, 2.8, 0.5, x, y + 1.3, -back - 0.35, 0.03);
  }
  for (let k = 1; k <= 7; k++) { const [yt, zt] = at(k / 7.3); b.box('galv', len, 0.16, 0.08, 0, yt - 0.03, zt, 0.01); }
  const lap = 0.6, F = (t, dy) => { const [yt, zt] = at(t); return [yt + 0.09 + dy, zt]; }, plane = (mat, dy, flip) => b.add(mat, sheet(1, 1, (u, v) => { const q = flip ? 1 - u : u, [a, c] = F(1.02 * (1 - v), dy); return [(q - 0.5) * (len + lap * 2), a, c]; }, (u, v) => [(u * (len + lap * 2)) / 3, v])); plane('roof', 0.09, true); plane('soffit', 0, false);
  const [ye, ze] = F(1.02, 0); b.box(trim, len + lap * 2 + 0.1, 0.62, 0.09, 0, ye - 0.02, ze + 0.05, 0.015); b.add('galv', new THREE.CylinderGeometry(0.11, 0.11, len + lap * 2, 10, 1, false, 0, Math.PI), 0, ye + 0.32, ze + 0.16, Math.PI / 2 + Math.PI, 0, Math.PI / 2);
  for (const s of [-1, 1]) { b.box(trim, 0.08, 0.4, reach * 1.03 * Math.hypot(1, slope), s * (len / 2 + lap), y + slope * reach * 0.5 + 0.09, -(back - reach * 0.5), 0.015, -Math.atan(slope)); b.bar('galv', [s * (len / 2 + 0.25), y - 0.3, -back - 0.75], [s * (len / 2 + 0.25), 0, -back - 0.75], 0.06, 8); }
  for (let x = -len / 2 + 3; x < len / 2; x += 6) { const [yl, zl] = at(0.86); b.box('frame', 1.5, 0.12, 0.28, x, yl - 0.32, zl, 0.02); b.box('strip', 1.36, 0.09, 0.2, x, yl - 0.4, zl, 0.004); }
}

function pylon(b, x, z) { // floodlight mast: four braced legs and a head of shaded lamps
  b.at(x, 0, z, Math.atan2(-x, -z), () => {
    const H = 34, half = (y) => 1.35 - (y / H) * 0.85, lv = 11; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.bar('galv', [sx * half(0), 0, sz * half(0)], [sx * half(H), H, sz * half(H)], 0.09, 6); b.box('concrete', 0.7, 0.5, 0.7, sx * half(0), 0.25, sz * half(0), 0.05); }
    for (let i = 0; i < lv; i++) { const y0 = (H * i) / lv, y1 = (H * (i + 1)) / lv, a = half(y0), c = half(y1); for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { b.bar('galv', [p[0] * a, y0, p[1] * a], [q[0] * c, y1, q[1] * c], 0.035, 5); b.bar('galv', [p[0] * c, y1, p[1] * c], [q[0] * c, y1, q[1] * c], 0.035, 5); } }
    b.at(0, H + 1.4, 0.4, 0, () => { for (let r = 0; r < 5; r++) { b.box('galv', 7.4, 0.12, 0.16, 0, r * 0.95 - 1.9, -0.18, 0.02); for (let i = 0; i < 7; i++) { const px = (i - 3) * 1.02, py = r * 0.95 - 1.9; b.add('frame', new THREE.CylinderGeometry(0.4, 0.3, 0.34, 14, 1, true), px, py, 0.05, Math.PI / 2 + 0.5); b.add('lamp', new THREE.CircleGeometry(0.36, 16), px, py - 0.03, 0.14, 0.5); b.box('frame', 0.86, 0.03, 0.3, px, py + 0.4, 0.26, 0.008, 0.45); } } for (const s of [-1, 1]) b.box('galv', 0.14, 4.6, 0.2, s * 2.6, 0, -0.32, 0.02); });
  });
}

function boards(root, football) {
  const ads = [['LOOSE BALL', '#17317f', '#fff'], ['MIND THE BOOTS', '#eceff4', '#c8141c'], ['HOP TO IT', '#16110f', '#fff'], ['KEEP ROLLING', '#b5151c', '#fff']];
  const face = ads.map(([text, bg, ink]) => canvasTexture(2048, 160, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff12'; for (let i = -2; i < 24; i += 2) { c.beginPath(); c.moveTo(i * 100, h); c.lineTo(i * 100 + 90, 0); c.lineTo(i * 100 + 150, 0); c.lineTo(i * 100 + 60, h); c.fill(); } c.fillStyle = ink; c.font = '104px Ruckus, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w * 0.26, h / 2 + 8); c.fillText(text, w * 0.76, h / 2 + 8); }));
  const mats = face.map((map) => { // an LED wall: light comes from rows of dots, which melt together at a distance
    const m = new THREE.MeshStandardMaterial({ color: '#0a0b0d', roughness: 0.3, emissive: '#fff', emissiveMap: map, emissiveIntensity: 1 }); m.onBeforeCompile = (s) => { s.uniforms.uLed = led; s.fragmentShader = 'uniform float uLed;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `vec4 ad = texture2D(emissiveMap, vEmissiveMapUv); vec2 dots = vEmissiveMapUv * vec2(1200., 94.), cell = fract(dots) - .5; float fine = clamp(1.6 - fwidth(dots.y) * 3., 0., 1.); totalEmissiveRadiance = ad.rgb * uLed * mix(1., 2.3 * smoothstep(.48, .2, length(cell)), fine);`); }; return m; });
  const BW = PITCH.halfW + PITCH.margin, BL = PITCH.halfL + PITCH.margin, H = 0.94, b = { frame: new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.45, metalness: 0.5 }) }, bld = new Builder(b, 0.011), fb = new Builder(b, 0.011);
  // From behind, a board turns to glass, so it never hides the ball.
  const glass = new THREE.MeshBasicMaterial({ color: '#dfe9f5', transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false });
  mats.forEach((m, i) => { b['ad' + i] = m; }); b.glass = glass; // each picture is one mesh all the way round
  const run = (len, x, z, turn, bb = bld) => { const n = Math.max(1, Math.round(len / 12)), w = len / n; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(w, H - 0.06), u = -len / 2 + (i + 0.5) * w; bb.at(x, 0, z, turn, () => bb.add('ad' + (i + (turn ? 1 : 0)) % 4, g, u, H / 2).add('glass', g, u, H / 2)); }
    bb.at(x, 0, z, turn, () => { bb.box('frame', len, 0.045, 0.09, 0, H - 0.005, -0.02, 0.01); bb.box('frame', len, 0.03, 0.05, 0, 0.02, -0.02, 0.006); }); };
  const gap = GOAL.halfW + 0.1, end = BW - gap; for (const s of [-1, 1]) run(end, s * (gap + end / 2), -BL, 0); run(gap * 2, 0, -BL, 0, fb); run(BW * 2, 0, BL, Math.PI); run(BL * 2, -BW, 0, Math.PI / 2); run(BL * 2, BW, 0, -Math.PI / 2); bld.build(root, { receive: false }); fb.build(football, { receive: false });
}
const led = { value: 1 };

// breathe: waited for between the parts, so that the menus keep moving while all this is built.
export async function createStadium(scene, renderer, breathe) {
  const root = new THREE.Group(); scene.add(root);
  const soccer = new THREE.Group(), football = new THREE.Group(); root.add(soccer, football);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(DETAIL.shadowMap); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -15, near: 5, far: 90 }); sun.shadow.normalBias = 0.018; sun.shadow.bias = -0.0003; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  const turf = createTurf(root, renderer, sun.shadow), holes = createHoles(root), sky = createSky(scene, renderer), M = materials(), goals = createGoals(soccer, football), seats = []; await breathe(); boards(root, football);

  const b = new Builder(M, 0.011), LX = W * 2 + 3, LZ = L * 2 + 3, D0 = W + WALK, E0 = L + WALK; // main numbers: lengths and where the first rows start
  const side = (turn, fn) => { const c = Math.cos(turn), s = Math.sin(turn); b.at(0, 0, 0, turn, () => fn((x, y, z, t) => [x * c + z * s, y, -x * s + z * c, t], turn)); };

  // End behind the goal you attack: one steep home bank under a pitched roof with a clock gable.
  side(0, (place, turn) => {
    const gaps = [-28, -14, 0, 14, 28].map((x) => [x, 1.6, 4, 9]); const t = tier(b, seats, { len: LX, z0: E0, y0: 1.0, rows: 24, rise: 0.46, run: 0.8, gaps, turn, place, aisle: 7 }); for (const [x, w] of gaps) portal(b, x, E0 + 4 * 0.8 + 0.1, 1.0 + 3 * 0.46, w * 2 - 0.7, 2.45, 3.4);
    b.box('brick', LX, t.yb + 4.2, 0.4, 0, (t.yb + 4.2) / 2, -t.zb - 0.2, 0.03); roof(b, LX, t.zb, 19, t.yb + 5.2, 0.1, { deep: 1.9 }); const zf = -(t.zb - 19) + 0.4, yf = t.yb + 7.1;
    b.add('red', new THREE.ExtrudeGeometry(new THREE.Shape([[-9, 0], [9, 0], [0, 3.4]].map((p) => new THREE.Vector2(...p))), { depth: 0.5, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }), 0, yf + 0.3, zf - 0.4); for (const s of [-1, 1]) b.box('white', 9.9, 0.3, 0.8, s * 4.55, yf + 2.02, zf - 0.1, 0.04, 0, 0, -s * 0.3614);
    b.add('frame', new THREE.CylinderGeometry(1.12, 1.12, 0.16, 40), 0, yf + 1.42, zf + 0.22, Math.PI / 2); b.add('white', new THREE.CircleGeometry(1.0, 40), 0, yf + 1.42, zf + 0.31); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.box('frame', 0.05, i % 3 ? 0.12 : 0.22, 0.02, Math.sin(a) * 0.84, yf + 1.42 + Math.cos(a) * 0.84, zf + 0.33, 0.004, 0, 0, -a); } b.box('frame', 0.07, 0.62, 0.02, 0.2, yf + 1.62, zf + 0.35, 0.005, 0, 0, -0.8); b.box('frame', 0.05, 0.84, 0.02, -0.13, yf + 1.82, zf + 0.37, 0.005, 0, 0, 0.32);
  });
  await breathe();
  // Main stand: two tiers with a line of glass boxes, the tunnel, dugouts and a camera gantry.
  side(Math.PI / 2, (place, turn) => {
    const gaps = [[0, 2.5, 0, 7], [-36, 1.6, 4, 9], [-20, 1.6, 4, 9], [20, 1.6, 4, 9], [36, 1.6, 4, 9]], t = tier(b, seats, { len: LZ, z0: D0, y0: 1.0, rows: 12, rise: 0.42, run: 0.8, gaps, turn, place });
    portal(b, 0, D0 + 0.32, 0, 4.4, 3.55, 9, 'concrete', 0); for (const [x, w] of gaps.slice(1)) portal(b, x, D0 + 3.3, 1.0 + 3 * 0.42, w * 2 - 0.7, 2.3, 3); b.box('concrete', 5.4, 1.0, 6, 0, 4.1, -(D0 + 3.2), 0.05); b.box('red', 5.2, 0.5, 0.06, 0, 4.12, -(D0 + 0.17), 0.01);
    const y1 = t.yb + 2.3; b.box('dark', LZ, y1, 0.4, 0, y1 / 2, -t.zb - 0.6, 0.03); boxes(b, LZ - 1, t.zb + 0.2, y1); const u = tier(b, seats, { len: LZ, z0: t.zb - 0.6, y0: y1 + 3.4, rows: 13, rise: 0.56, run: 0.8, turn, place, wall: 0.8, glassy: true, gaps: [-24, 0, 24].map((x) => [x, 1.55, 3, 7]) }); for (const x of [-24, 0, 24]) portal(b, x, t.zb - 0.6 + 2.5, y1 + 3.4 + 2 * 0.56, 2.4, 2.3, 3);
    b.box('concrete', LZ, 0.5, 1.6, 0, y1 + 3.1, -t.zb - 0.1, 0.05); b.box('concrete', LZ, u.yb + 4.4, 0.4, 0, (u.yb + 4.4) / 2, -u.zb - 0.2, 0.03); roof(b, LZ, u.zb, 20, u.yb + 5, 0.06, { deep: 2.2, trim: 'white' }); b.at(0, u.yb + 2.1, -(u.zb - 13), 0, () => { b.box('frame', 9, 0.14, 1.8, 0, 0, 0, 0.02); for (const x of [-4.4, -1.5, 1.5, 4.4]) for (const z of [-0.8, 0.8]) b.bar('steel', [x, 0, z], [x, 3.6, z], 0.03, 6); b.bar('galv', [-4.4, 1, 0.85], [4.4, 1, 0.85], 0.025, 6); for (const x of [-2.6, 0.4, 3]) { b.box('rubber', 0.24, 0.26, 0.6, x, 1.25, 0.6, 0.02); b.add('rubber', new THREE.CylinderGeometry(0.09, 0.11, 0.4, 12), x, 1.25, 1.05, Math.PI / 2); b.bar('rubber', [x, 0, 0.5], [x, 1.1, 0.6], 0.03, 6); } });
  });
  await breathe();
  // Far side: the old covered terrace, low, brick, held up by posts, with a stepped gable at each end.
  side(-Math.PI / 2, (place, turn) => {
    const gaps = [-40, -24, -8, 8, 24, 40].map((x) => [x, 1.55, 3, 8]), t = tier(b, seats, { len: LZ, z0: D0, y0: 0.9, rows: 17, rise: 0.4, run: 0.8, gaps, turn, place, aisle: 8 }); for (const [x, w] of gaps) portal(b, x, D0 + 2.5, 0.9 + 2 * 0.4, w * 2 - 0.7, 2.3, 3, 'brick'); b.box('brick', LZ, t.yb + 3.4, 0.45, 0, (t.yb + 3.4) / 2, -t.zb - 0.2, 0.03);
    roof(b, LZ, t.zb, 12.5, t.yb + 3.7, 0.04, { bay: 6.5, deep: 0.9, trim: 'gold' }); for (let x = -LZ / 2 + 6; x < LZ / 2 - 3; x += 12) b.bar('steel', [x, 1, -(D0 + 5.8)], [x, t.yb + 4, -(D0 + 5.8)], 0.11, 10); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box('brick', 0.5, t.yb + 5.4 - Math.abs(i - 2.5) * 0.9, 2.4, s * (LZ / 2 + 0.6), (t.yb + 5.4 - Math.abs(i - 2.5) * 0.9) / 2, -(D0 + 1.2 + i * 2.4), 0.03);
  });
  await breathe();
  // Behind you: a shallow open stand with a big screen on legs.
  side(Math.PI, (place, turn) => {
    const gaps = [-22, 0, 22].map((x) => [x, 1.6, 3, 8]), t = tier(b, seats, { len: LX, z0: E0, y0: 0.9, rows: 14, rise: 0.38, run: 0.85, gaps, turn, place }); for (const [x, w] of gaps) portal(b, x, E0 + 2.6, 0.9 + 2 * 0.38, w * 2 - 0.7, 2.3, 3); b.box('concrete', LX, t.yb + 1.6, 0.4, 0, (t.yb + 1.6) / 2, -t.zb - 0.2, 0.03);
    b.box('frame', 16, 7, 0.9, 0, t.yb + 7, -t.zb - 1.4, 0.06); b.add('window', sheet(1, 1, (u, v) => [(u - 0.5) * 15.2, t.yb + 7 + (0.5 - v) * 6.2, -t.zb - 0.93])); for (const s of [-1, 1]) { b.box('steel', 0.7, t.yb + 4, 0.7, s * 6, (t.yb + 4) / 2, -t.zb - 1.6, 0.04); }
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) pylon(b, x * (W + 13), z * (L + 13));
  await breathe();
  // The walk round the pitch, with a drain along its low edge.
  const strip = (w, d, x, z) => b.add('paving', metres(sheet(1, 1, (u, v) => [x + (u - 0.5) * w, -0.005, z + (v - 0.5) * d]).rotateX(0))); const out = 40;
  const slab = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -0.004, (z0 + z1) / 2); b.add('paving', metres(g)); }; slab(-W - out, W + out, -L - out, -L); slab(-W - out, W + out, L, L + out); slab(-W - out, -W, -L, L); slab(W, W + out, -L, L);
  for (const s of [-1, 1]) { b.box('dark', 0.16, 0.1, L * 2 + 0.3, s * (W + 0.04), 0.0, 0, 0.02); b.box('dark', W * 2 + 0.3, 0.1, 0.16, 0, 0.0, s * (L + 0.04), 0.02); for (let z = -L + 0.5; z < L; z += 0.5) b.box('frame', 0.11, 0.012, 0.485, s * (W + 0.42), 0.0, z, 0.003); }
  await breathe();
  // Blocks: each end is one, each long side is two halves plus whatever runs the whole way along.
  b.build(root, { order: 3, paint: true, receive: ['paving', 'dark', 'concrete', 'plain'], split: ({ min, max }) => { const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, side = Math.abs(z) > L && Math.abs(x) < W + 6 ? (z < 0 ? 'n' : 's') : x < 0 ? 'w' : 'e'; return 'ns'.includes(side) ? side : side + (min.z < -3 && max.z > 3 ? '' : z < 0 ? 'n' : 's'); } }); await breathe(); createProps(root, M, { W, L, D0, E0 });
  await breathe(); const crowd = createCrowd(root, seats);

  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.5, roughness: 0.3, fog: false })); marker.scale.y = 1.5; soccer.add(marker); // floats over the goal

  scene.fog = new THREE.Fog('#fff', 60, 420);
  const from = new THREE.Vector3(), snap = 30 / DETAIL.shadowMap;
  // Almost nothing in the stadium ever moves, so where everything is gets worked out now and not every frame.
  root.updateMatrixWorld(true); const place = root.updateMatrixWorld; root.updateMatrixWorld = () => {}; const moving = (o) => place.call(o, true);
  return {
    holes, turf, crowd, forget() { sky.forget(); },
    setGame(g) { soccer.visible = g === 'soccer'; football.visible = g === 'football'; turf.setGame(g); },
    setSky(s) {
      sky.set(s); scene.fog.color.set(s.horizon).multiplyScalar(s.night ? 0.5 : 0.85); scene.fog.near = 50; scene.fog.far = s.night ? 420 : 520; sun.color.set(s.sun); sun.intensity = s.sunPower; from.copy(sky.dir); if (from.y < 0.42) { from.y = 0.42; from.normalize(); } // shadows never stretch right across the pitch
      M.lamp.color.set('#fffbe8').multiplyScalar(s.lamps ? 14 : 0.7); M.strip.color.set('#fff0cc').multiplyScalar(s.lamps ? 5 : s.led ? 0.05 : 1.3); M.window.emissiveIntensity = s.lamps ? 1.6 : s.led ? 0.03 : 0.8; led.value = s.led ?? (s.lamps ? 1.05 : 0.95); M.wet.value = s.wet; turf.setWet(s.wet); SKY.uSunDir.value.copy(from); SKY.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity); SKY.uShadowAt.value = sun.shadow.matrix; SKY.uShadowTexel.value = 1 / DETAIL.shadowMap;
    },
    update(b, time, excitement, dt, camera) {
      turf.update(b, time, camera); root.userData.near(camera.position); goals.update(b, dt, camera); moving(goals.struck);
      // Moves in whole texels, so shadow edges do not crawl as you roll.
      const x = Math.round(b.x / snap) * snap, z = Math.round((b.z - 5) / snap) * snap; sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(from, 45);
      marker.position.set(0, GOAL.height + (this.tall ? 2.6 : 1.4) + Math.sin(time * 2.4) * 0.12, GOAL.z); marker.rotation.y = time * 1.3; const show = b.netted || this.film ? 0 : THREE.MathUtils.clamp((b.z - GOAL.z - 5) / 5, 0, 1); marker.visible = show > 0; marker.scale.set(show, show * 1.5, show); // you can see the goal for yourself by then
      moving(marker); crowd.update(time, excitement);
    },
    goals,
  };
}
