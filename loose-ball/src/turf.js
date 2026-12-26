import * as THREE from 'three';
import { PITCH, GOAL, TD_LINE } from './sim.js';
import { DETAIL } from './assets.js';
import { surface, canvasTexture } from './materials.js';
import { patchHoles } from './holes.js';

// The pitch: ground, markings, wear, damp and 3D grass. Markings are worked out in
// the shader, so they stay sharp up close and the grass standing in them is painted too.
const W = PITCH.halfW + PITCH.apron, L = PITCH.halfL + PITCH.apron, f = (n) => n.toFixed(3);

const TURF = `
  uniform float uFootball, uWet; uniform sampler2D uPaint;
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float line(float d, float w) { float a = fwidth(d) * .75 + .006; return 1. - smoothstep(w - a, w + a, abs(d)); }
  float seg(float d, float w, float inside) { return line(d, w) * step(0., inside); }
  float markings(vec2 p) {
    vec2 a = abs(p); float inX = ${f(PITCH.halfW)} + .06 - a.x, inZ = ${f(PITCH.halfL)} + .06 - a.y, m = max(seg(a.x - ${f(PITCH.halfW)}, .06, inZ), seg(a.y - ${f(PITCH.halfL)}, .06, inX));
    if (uFootball > .5) {
      float g = ${f(-TD_LINE)}, yd = g / 50.; m = max(m, seg(a.y - g, .1, inX)); float y = p.y / yd, five = abs(y / 5. - floor(y / 5. + .5)) * 5. * yd;
      if (a.y < g + .1) { m = max(m, seg(five, .06, inX)); float one = abs(y - floor(y + .5)) * yd, tick = min(abs(a.x - 6.), abs(a.x - ${f(PITCH.halfW - 0.7)})); m = max(m, line(one, .05) * step(tick, .3)); }
      return m;
    }
    float r = length(p), b = ${f(PITCH.halfL)} - a.y; m = max(m, max(line(r - 9.15, .06), step(r, .16))); m = max(m, seg(p.y, .06, inX));
    m = max(m, max(seg(b - 16.5, .06, 20.22 - a.x), seg(a.x - 20.16, .06, 16.5 - b))); m = max(m, max(seg(b - 5.5, .06, 9.22 - a.x), seg(a.x - 9.16, .06, 5.5 - b)));
    float s = length(vec2(p.x, b - 11.)); m = max(m, step(s, .13)); m = max(m, seg(s - 9.15, .06, b - 16.5)); m = max(m, seg(length(vec2(${f(PITCH.halfW)}, ${f(PITCH.halfL)}) - a) - 1., .06, min(inX, inZ)));
    return m;
  }
  // Where feet go most: goalmouths, penalty spots, the centre, one touchline.
  float wear(vec2 p) {
    float b = ${f(PITCH.halfL)} - abs(p.y), n = vnoise(p * 1.7) * .6 + vnoise(p * 6.) * .4;
    float w = uFootball > .5 ? .55 * exp(-pow(p.x / 7., 2.)) * .8 : max(1.05 * exp(-pow(p.x / 3.2, 2.) - pow((b - 1.) / 2.2, 2.)), .8 * exp(-pow(p.x / 1.1, 2.) - pow((b - 11.) / 1., 2.)));
    w = max(w, .75 * exp(-dot(p, p) / 5.)); w = max(w, .5 * exp(-pow((p.x + ${f(PITCH.halfW + 0.9)}) / .8, 2.)));
    return smoothstep(.42, .8, w * (.55 + .75 * n));
  }
  // Mown stripes are one grass lying two ways, so how strong they look depends on where you stand.
  vec3 turfTint(vec2 p, vec3 eye) {
    float s = sin(p.y * 3.14159 / 5.25) * 6.; s = clamp(s, -1., 1.); vec2 d = normalize(eye.xz - p + 1e-4); float big = vnoise(p * .11), mid = vnoise(p * .7);
    vec3 c = mix(vec3(.070, .150, .030), vec3(.098, .172, .034), big) * (.9 + .22 * mid) * (1. + .2 * s * d.y); return mix(c, c * vec3(1.35, 1.08, .8), smoothstep(.6, .95, vnoise(p * .33 + 7.)) * .5);
  }
  vec4 paintAt(vec2 p) { if (uFootball < .5) return vec4(0.); vec4 t = texture2D(uPaint, vec2(p.x / ${f(PITCH.halfW * 2)} + .5, .5 - p.y / ${f(PITCH.halfL * 2)})); t.a = smoothstep(.35, .65, t.a); return t; }
`;

function fieldPaint() { // football's numbers and end zones, one picture for the whole field
  const S = 20, H = PITCH.halfL * 2 * S, Wd = PITCH.halfW * 2 * S, yard = -TD_LINE / 50;
  const t = canvasTexture(Wd, H, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; const at = (x, z, turn, fn) => { c.save(); c.translate((x + PITCH.halfW) * S, (z + PITCH.halfL) * S); c.rotate(turn); fn(); c.restore(); }, depth = PITCH.halfL + TD_LINE;
    for (const s of [-1, 1]) at(0, s * (PITCH.halfL - depth / 2), s > 0 ? Math.PI : 0, () => { c.fillStyle = s < 0 ? '#16307c' : '#92221c'; c.fillRect(-Wd / 2, -depth * S / 2, Wd, depth * S); c.fillStyle = '#fff'; c.font = `700 ${depth * S * 0.82}px "Barlow Condensed", Impact, sans-serif`; c.fillText('L O O S E   B A L L', 0, 8); });
    c.fillStyle = '#fff'; c.font = `700 ${2.6 * S}px "Barlow Condensed", Impact, sans-serif`;
    for (let y = 10; y < 100; y += 10) for (const s of [-1, 1]) at(s * 20, -TD_LINE - y * yard, 0, () => c.fillText(String(y > 50 ? 100 - y : y).split('').join(' '), 0, 2));
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function createTurf(root) {
  const U = { uFootball: { value: 0 }, uWet: { value: 0 }, uPaint: { value: null }, at: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: new THREE.Color() } };
  const g = new THREE.PlaneGeometry(W * 2, L * 2, 1, 1).rotateX(-Math.PI / 2), m = surface('grass', { roughness: 1 });
  m.onBeforeCompile = (s) => {
    patchHoles(s); Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader.replace('void main() {', TURF + 'vec3 gHeight; float gMud, gPaint, gFar; void main() {')
      .replace('#include <map_fragment>', `
        vec2 P = vGround; gFar = smoothstep(3., 26., length(vViewPosition)); float pick = smoothstep(.35, .65, vnoise(P * .9)); vec2 u1 = P / ${f(0.95)}, u2 = mat2(.8, .6, -.6, .8) * P / 1.31 + .37;
        vec3 t1 = texture2D(map, u1).rgb, t2 = texture2D(map, u2).rgb, tex = mix(t1, t2, pick) / vec3(.0496, .0976, .0178); vec3 n1 = texture2D(normalMap, u1).xyz, n2 = texture2D(normalMap, u2).xyz; gHeight = mix(n1, n2, pick);
        vec3 tint = turfTint(P, cameraPosition), c = tint * mix(tex, vec3(1.), gFar * .7) * mix(.62 + .75 * gHeight.b, .92, gFar);
        gMud = wear(P); vec3 mud = vec3(.115, .072, .038) * (.55 + .6 * vnoise(P * 23.) + .3 * vnoise(P * 71.)); c = mix(c, mix(mud, c, .25 + .5 * smoothstep(.4, .7, gHeight.b)), gMud);
        vec4 deco = paintAt(P); float grain = .55 + .75 * gHeight.b; c = mix(c, deco.rgb * deco.rgb * .8 * grain + c * .12, deco.a * .9);
        gPaint = markings(P) * (.82 + .18 * vnoise(P * 30.)) * (1. - gMud * .6); c = mix(c, vec3(.66) * grain, gPaint * .93);
        diffuseColor.rgb = c * (1. - .22 * uWet);`)
      .replace('#include <roughnessmap_fragment>', `float puddle = smoothstep(.5, .85, gMud * (.6 + .7 * vnoise(P * 2.3))) * uWet, roughnessFactor = mix(mix(.95, .62, uWet * (1. - gFar * .4)), .06, puddle); diffuseColor.rgb *= 1. - .45 * puddle;`)
      .replace('#include <normal_fragment_maps>', `vec2 e = (gHeight.xy * 2. - 1.) * (1. - gFar) * .75 * (1. - puddle); normal = normalize((viewMatrix * vec4(e.x, 1., -e.y, 0.)).xyz);`);
  };
  const ground = new THREE.Mesh(g, m); ground.receiveShadow = true; root.add(ground);

  // Grass lives in a patch that follows the ball. The shader wraps each tuft to the
  // nearest repeat of its position, so it never appears to move.
  if (DETAIL.tufts) {
    const S = 15, B = 6, pos = [], bend = [], idx = []; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let b = 0; b < B; b++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r, t = rnd() * 6.283, w = 0.0024 + rnd() * 0.0018, h = 0.55 + rnd() * 0.45, lean = 0.25 + rnd() * 0.6, base = pos.length / 3;
      for (const [y, k] of [[0, 1], [0.5, 0.85], [1, 0]]) for (const s of k ? [-1, 1] : [0]) { pos.push(x - Math.sin(t) * w * k * s, y * h, z + Math.cos(t) * w * k * s); bend.push(Math.cos(t) * lean * y * y, Math.sin(t) * lean * y * y, s); }
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4); }
    const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); bg.setAttribute('bend', new THREE.Float32BufferAttribute(bend, 3)); bg.setIndex(idx);
    const s4 = new Float32Array(DETAIL.tufts * 4); for (let i = 0; i < s4.length; i++) s4[i] = Math.random(); bg.setAttribute('seed', new THREE.InstancedBufferAttribute(s4, 4)); bg.instanceCount = DETAIL.tufts;
    const bm = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide });
    bm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = `attribute vec3 bend; attribute vec4 seed; uniform vec2 at; uniform vec3 uBall; uniform float uTime; varying vec3 vBlade; varying vec2 vRoot;\n` + s.vertexShader
        .replace('#include <begin_vertex>', `
          vec2 cell = at + mod(seed.xy * ${f(S)} - at, ${f(S)}) - ${f(S / 2)}; float a = seed.z * 6.283, away = length(cell - at), fade = 1. - smoothstep(${f(S * 0.3)}, ${f(S * 0.49)}, away), ca = cos(a), sa = sin(a), tall = (.021 + .017 * seed.w) * fade, wide = 1. + away * .28;
          vec3 transformed = vec3((position.x + bend.x * .03) * ca - (position.z + bend.y * .03) * sa, position.y * tall, (position.x + bend.x * .03) * sa + (position.z + bend.y * .03) * ca);
          transformed.xz *= vec2(wide); float gust = sin(uTime * 1.7 + cell.x * .9 + cell.y * .5) + .5 * sin(uTime * 4.1 + cell.x * 3.); transformed.xz += vec2(.0035, .002) * gust * position.y;
          vec2 off = cell - uBall.xz; float near = length(off), flatten = smoothstep(.24, .1, near) * smoothstep(.34, .15, uBall.y); transformed.y *= 1. - .8 * flatten; transformed.xz += off / (near + .01) * flatten * .05 * position.y;
          vRoot = cell; vBlade = vec3(position.y, bend.z, seed.w); transformed.xz += cell;`);
      patchHoles(s); // cuts on the blade's own position
      s.fragmentShader = 'varying vec3 vBlade; varying vec2 vRoot;\n' + s.fragmentShader.replace('void main() {', TURF + 'uniform vec3 uSun; void main() {')
        .replace('#include <color_fragment>', `
          float worn = wear(vRoot); if (worn > .35 + vBlade.z * .6) discard; vec3 c = turfTint(vRoot, cameraPosition) * mix(.5, 1.75, vBlade.x) * (.72 + .5 * vBlade.z); c = mix(c, c * vec3(1.7, 1.25, .8), step(.93, vBlade.z) * .6);
          vec4 deco = paintAt(vRoot); c = mix(c, deco.rgb * deco.rgb * mix(.35, 1., vBlade.x) * .9, deco.a * .85); c = mix(c, vec3(.74) * mix(.4, 1., vBlade.x), markings(vRoot) * .9); diffuseColor.rgb = c * (1. - .15 * uWet);`)
        .replace('#include <normal_fragment_begin>', `vec3 nonPerturbedNormal = normalize(vNormal); vec3 normal = normalize(nonPerturbedNormal + vec3(vBlade.y * .35, 0., .15));`)
        .replace('#include <aomap_fragment>', `reflectedLight.directDiffuse *= mix(.55, 1.15, vBlade.x); reflectedLight.directSpecular *= vBlade.x * (.35 + uWet);
          #if NUM_DIR_LIGHTS > 0
          vec3 toEye = normalize(vViewPosition); float through = pow(max(dot(-toEye, directionalLights[0].direction), 0.), 4.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.2, 1.3, .3) * directionalLights[0].color * through * vBlade.x * .35;
          #endif`);
    };
    const blades = new THREE.Mesh(bg, bm); blades.frustumCulled = false; blades.receiveShadow = true; root.add(blades);
  }
  return {
    setGame(game) { U.uFootball.value = game === 'football' ? 1 : 0; if (game === 'football') U.uPaint.value ??= fieldPaint(); },
    setWet(w) { U.uWet.value = w; },
    // The patch sits a little ahead of the ball, where the camera is looking.
    update(b, time) { U.at.value.set(b.x, b.z - 1.5); U.uBall.value.set(b.x, b.y, b.z); U.uTime.value = time; },
  };
}
