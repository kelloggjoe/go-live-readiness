import * as THREE from 'three';
import { PITCH, GOAL, TD_LINE } from './sim.js';
import { surface, canvasTexture, metreUVs } from './materials.js';
import { DETAIL } from './assets.js';
import { cutHoles, patchHoles, createHoles } from './holes.js';

const GRASS = '#3f9a45', STRIPE = 5.25; // mown stripes, metres
const W = PITCH.halfW + PITCH.apron, L = PITCH.halfL + PITCH.apron;
const box = (w, h, d) => metreUVs(new THREE.BoxGeometry(w, h, d));

function pitch(root, soccer) {
  // Vertex colours carry the stripes, so they still show through an HD grass map.
  const rows = [];
  for (let z = -L - 3; z < L + 3;) { const n = Math.min(L + 3, (Math.floor(z / STRIPE + 1e-6) + 1) * STRIPE); rows.push([z, n]); z = n; }
  const pos = [], uv = [], col = [], idx = [];
  for (const [a, b] of rows) {
    const i = pos.length / 3, c = Math.floor((a + 0.01) / STRIPE) & 1 ? 0.8 : 1;
    for (const [x, z] of [[-W - 3, a], [W + 3, a], [-W - 3, b], [W + 3, b]]) { pos.push(x, 0, z); uv.push(x, z); col.push(c, c, c); }
    idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, cutHoles(surface('grass', { color: GRASS, vertexColors: true, roughness: 1 })));
  m.receiveShadow = true; root.add(m);

  const paint = cutHoles(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const flat = (geo, x, z) => { const o = new THREE.Mesh(geo, paint); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.006, z); o.receiveShadow = true; soccer.add(o); };
  const t = 0.12, line = (x, z, w, d) => flat(new THREE.PlaneGeometry(w, d), x, z);
  const w = PITCH.halfW, l = PITCH.halfL;
  for (const s of [-1, 1]) {
    line(s * w, 0, t, l * 2); line(0, s * l, w * 2, t);
    for (const [hw, dep] of [[20.16, 16.5], [9.16, 5.5]]) {
      line(0, s * (l - dep), hw * 2, t);
      for (const e of [-1, 1]) line(e * hw, s * (l - dep / 2), t, dep);
    }
    flat(new THREE.CircleGeometry(0.14, 20), 0, s * (l - 11));
    const a = Math.acos(5.5 / 9.15);
    flat(new THREE.RingGeometry(9.09, 9.21, 40, 1, (s > 0 ? Math.PI / 2 : -Math.PI / 2) - a, a * 2), 0, s * (l - 11));
  }
  line(0, 0, w * 2, t);
  flat(new THREE.RingGeometry(9.09, 9.21, 80), 0, 0); flat(new THREE.CircleGeometry(0.16, 20), 0, 0);
}

// An American football field on the same ground. Goal lines sit at +-43.5 m, which
// makes a painted yard 0.87 m.
function gridiron(root) {
  const O = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, white = cutHoles(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, ...O }));
  const lay = (w, d, x, z, mat = white, turn = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); o.position.set(x, 0.006, z); o.rotation.y = turn; o.receiveShadow = true; root.add(o); return o; };
  const w = PITCH.halfW, l = PITCH.halfL, g = -TD_LINE, yard = g / 50;
  const letters = (text, ink, back, W = 1024, H = 144) => cutHoles(new THREE.MeshStandardMaterial({ roughness: 1, ...O, map: canvasTexture(W, H, (c) => { if (back) { c.fillStyle = back; c.fillRect(0, 0, W, H); } c.fillStyle = ink; c.font = `700 ${H * 0.86}px "Barlow Condensed", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * 0.54); }) }));
  for (const s of [-1, 1]) {
    lay(w * 2, l - g, 0, s * (g + l) / 2, letters('LOOSE BALL', '#ffffff', s < 0 ? '#1d3a8f' : '#a8332b'), s > 0 ? Math.PI : 0);
    lay(0.16, l * 2, s * w, 0); lay(w * 2, 0.16, 0, s * l);
    lay(w * 2, 0.34, 0, s * g, s < 0 ? cutHoles(new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ffd21f', emissiveIntensity: 0.4, ...O })) : white);
  }
  for (let y = 5; y < 100; y += 5) lay(w * 2, 0.12, 0, g - y * yard);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.6).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), white, 4 * 99), m = new THREE.Matrix4(); let n = 0;
  for (let y = 1; y < 100; y++) for (const x of [-w + 0.7, -6, 6, w - 0.7]) ticks.setMatrixAt(n++, m.makeTranslation(x, 0.006, g - y * yard)); ticks.frustumCulled = false; root.add(ticks);
  for (let y = 10; y < 100; y += 10) { const mat = letters(String(y > 50 ? 100 - y : y).split('').join(' '), '#fff', null, 256, 160); for (const s of [-1, 1]) lay(4.4, 2.75, s * 20, g - y * yard, mat); }
  const yellow = surface('goalFrame', { color: '#ffd21f', roughness: 0.4 });
  const bar = (r, len, x, y, z, side) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), yellow); o.position.set(x, y, z); if (side) o.rotation.z = Math.PI / 2; o.castShadow = true; root.add(o); };
  for (const s of [-1, 1]) { const z = s * (l + 1.4); bar(0.12, 3.05, 0, 1.52, z); bar(0.08, 5.64, 0, 3.05, z, true); for (const e of [-1, 1]) bar(0.06, 6.5, e * 2.82, 6.3, z); }
}

// Blades live in a patch that follows the ball. The shader wraps each blade to
// the nearest repeat of its position, so they never appear to move.
function blades(root) {
  if (!DETAIL.grassBlades) return () => {};
  const S = 13, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.015, 0, 0, 0.015, 0, 0, 0.004, 1, 0.012], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const seed = new Float32Array(DETAIL.grassBlades * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = DETAIL.grassBlades;
  const at = { value: new THREE.Vector2() };
  const m = new THREE.MeshStandardMaterial({ color: DETAIL.bladeColor, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.at = at;
    s.vertexShader = `attribute vec4 seed; uniform vec2 at; varying float shade;\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', `
        vec2 cell = at + mod(seed.xy * ${S.toFixed(1)} - at, ${S.toFixed(1)}) - ${(S / 2).toFixed(1)};
        float a = seed.z * 6.283, fade = 1. - smoothstep(4., 6.4, length(cell - at));
        vec3 transformed = vec3(position.x * cos(a) - position.z * sin(a), position.y * (.03 + .045 * seed.w) * fade, position.x * sin(a) + position.z * cos(a));
        transformed.xz *= 1. + position.y * 2.; transformed.xz += cell;
        shade = (mod(floor(cell.y / ${STRIPE}), 2.) > .5 ? .8 : 1.) * (.95 + .4 * position.y * seed.w);`);
    s.fragmentShader = 'varying float shade;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= shade;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    patchHoles(s);
  };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; root.add(o);
  return (x, z) => at.value.set(x, z);
}

function goal(root, s) {
  const m = surface('goalFrame', { color: '#fff', roughness: 0.35 }), G = GOAL, z = s * -G.z;
  const bar = (len, x, y, dz, axis, r = 0.06) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), m);
    o.position.set(x, y, z + s * dz); if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
    o.castShadow = true; root.add(o);
  };
  bar(G.halfW * 2 + 0.12, 0, G.height, 0, 'x'); bar(G.halfW * 2, 0, 0.03, G.depth, 'x', 0.03);
  for (const e of [-1, 1]) { bar(G.height, e * G.halfW, G.height / 2, 0); bar(G.height, e * G.halfW, G.height / 2, G.depth, '', 0.03); bar(G.depth, e * G.halfW, G.height, G.depth / 2, 'z', 0.03); }
  const mesh = canvasTexture(64, 64, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.strokeRect(0, 0, 64, 64); });
  const net = (w, h) => {
    const t = mesh.clone(); t.repeat.set(w / 0.16, h / 0.16);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  };
  const back = net(G.halfW * 2, G.height); back.position.set(0, G.height / 2, z + s * G.depth);
  const top = net(G.halfW * 2, G.depth); top.rotation.x = Math.PI / 2; top.position.set(0, G.height, z + s * G.depth / 2);
  root.add(back, top);
  for (const e of [-1, 1]) { const o = net(G.depth, G.height); o.rotation.y = Math.PI / 2; o.position.set(e * G.halfW, G.height / 2, z + s * G.depth / 2); root.add(o); }
}

function boards(root, football) {
  const ads = [['Loose Ball', '#123c8c', '#fff'], ['Mind the boots', '#fff', '#d42f2f'], ['Hop to it', '#ffd21f', '#17213a'], ['Keep rolling', '#d42f2f', '#fff']];
  const mats = ads.map(([text, bg, ink]) => surface('boards', { roughness: 0.6, map: canvasTexture(1024, 80, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.font = '700 64px "Barlow Condensed", Impact, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w * 0.27, h / 2 + 4); c.fillText(text, w * 0.75, h / 2 + 4);
  }) }));
  const W = PITCH.halfW + PITCH.margin, L = PITCH.halfL + PITCH.margin; // right on the lines
  // From behind, a board turns to glass, so it never hides the ball.
  const glass = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.28, side: THREE.BackSide, depthWrite: false });
  const run = (len, place) => {
    const n = Math.round(len / 12), w = len / n;
    for (let i = 0; i < n; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.94), mats[i % mats.length]); o.add(new THREE.Mesh(o.geometry, glass)); o.position.y = 0.47; place(o, -len / 2 + (i + 0.5) * w); root.add(o); }
  };
  const gap = GOAL.halfW + 0.08, end = W - gap; // leave the goal you attack open
  for (const s of [-1, 1]) run(end, (o, t) => { o.position.x = s * (gap + end / 2) + t; o.position.z = -L; });
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(gap * 2, 0.94), mats[2]); o.position.set(0, 0.47, -L); football.add(o); }
  run(W * 2, (o, t) => { o.position.x = t; o.position.z = L; o.rotation.y = Math.PI; });
  run(L * 2, (o, t) => { o.position.z = t; o.position.x = -W; o.rotation.y = Math.PI / 2; });
  run(L * 2, (o, t) => { o.position.z = t; o.position.x = W; o.rotation.y = -Math.PI / 2; });
}

function stands(root) {
  const wall = surface('concrete', { color: '#a9b0bb' }), roof = surface('roof', { color: '#e8ecf2', roughness: 0.5 });
  const ROWS = 9, seats = [];
  for (const [len, dist, turn] of [[W * 2 + 8, L, 0], [W * 2 + 8, L, Math.PI], [L * 2 + 2, W, Math.PI / 2], [L * 2 + 2, W, -Math.PI / 2]]) {
    const side = new THREE.Group(); side.rotation.y = turn; root.add(side);
    for (let r = 0; r < ROWS; r++) {
      const h = 1.1 + r * 0.75, z = -dist - 2.6 - r * 1.1;
      const o = new THREE.Mesh(box(len, h, 1.1), wall); o.position.set(0, h / 2, z); side.add(o);
      for (let x = -len / 2 + 0.6; x < len / 2 - 0.4; x += 0.8) if (Math.random() < 0.82) {
        seats.push(new THREE.Vector3(x + (Math.random() - 0.5) * 0.25, h, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn));
      }
    }
    const depth = ROWS * 1.1 + 4, back = -dist - 2.6 - ROWS * 1.1;
    const cover = new THREE.Mesh(box(len, 0.35, depth), roof); cover.position.set(0, 12.2, back + depth / 2 - 1); cover.rotation.x = -0.1; side.add(cover);
    const rear = new THREE.Mesh(box(len, 12, 0.4), wall); rear.position.set(0, 6, back); side.add(rear);
  }
  const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.23, 0.42, 2, 6), new THREE.MeshLambertMaterial(), seats.length);
  const heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 1), new THREE.MeshLambertMaterial(), seats.length);
  const shirts = ['#e23a3a', '#e23a3a', '#ffffff', '#c22b2b', '#27406f', '#f2d9c0', '#4c5566'], skin = ['#8d5a3b', '#f0c3a0', '#5c3a28', '#d79f74'];
  const m = new THREE.Matrix4(), c = new THREE.Color();
  seats.forEach((p, i) => {
    crowd.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.42, p.z)); crowd.setColorAt(i, c.set(shirts[Math.floor(Math.random() * 7)]));
    heads.setMatrixAt(i, m.makeTranslation(p.x, p.y + 1.0, p.z)); heads.setColorAt(i, c.set(skin[i % 4]));
  });
  const fans = new THREE.Group(); fans.add(crowd, heads); root.add(fans);
  return fans;
}

export function createStadium(scene) {
  const root = new THREE.Group(); scene.add(root);
  const soccer = new THREE.Group(), football = new THREE.Group(); root.add(soccer, football);
  pitch(root, soccer); goal(soccer, -1); goal(soccer, 1); gridiron(football); boards(root, football);
  const holes = createHoles(root), moveBlades = blades(root), fans = stands(root);

  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 4), new THREE.MeshBasicMaterial({ color: '#ffd21f', fog: false }));
  marker.rotation.x = Math.PI; soccer.add(marker); // points down at the goal

  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), pole = new THREE.MeshStandardMaterial({ color: '#7d8694' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 26, 8), pole); p.position.set(x * (W + 9), 13, z * (L + 9));
    const head = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 0.5), lampMat); head.position.set(p.position.x, 27, p.position.z); head.lookAt(0, 0, 0);
    root.add(p, head);
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, low; varying vec3 p; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0., .5, normalize(p).y)), 1.);\n#include <colorspace_fragment>\n}',
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog('#fff', 60, 330);

  const sun = new THREE.DirectionalLight('#fff', 3), fill = new THREE.HemisphereLight('#fff', '#8d9684', 1.4);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(DETAIL.shadowMap);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 90 });
  sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target, fill);

  return {
    holes,
    setGame(g) { soccer.visible = g === 'soccer'; football.visible = g === 'football'; },
    setSky(s) {
      sky.material.uniforms.top.value.set(s.top); sky.material.uniforms.low.value.set(s.horizon); scene.fog.color.set(s.horizon);
      sun.color.set(s.sun); sun.intensity = s.sunPower; fill.intensity = s.ambient; fill.color.set(s.horizon).lerp(new THREE.Color('#fff'), 0.5);
      lampMat.color.set(s.lamps ? '#fffbe8' : '#aab3bf');
    },
    update(x, z, time, excitement) {
      moveBlades(x, z);
      sun.target.position.set(x, 0, z - 5); sun.position.set(x + 20, 34, z + 13);
      marker.position.set(0, GOAL.height + 1.5 + Math.sin(time * 3) * 0.15, GOAL.z); marker.rotation.y = time;
      fans.position.y = Math.abs(Math.sin(time * 9)) * 0.28 * excitement;
    },
  };
}
