import * as THREE from 'three';
import { PITCH, GOAL, TD_LINE } from './sim.js';
import { DETAIL } from './assets.js';
import { surface, canvasTexture } from './materials.js';
import { patchHoles, holeUniforms, HOLES } from './holes.js';
import { SKY, SKY_GLSL, SHADE_GLSL, QUICK_SHADOW, relight } from './light.js';
import { length2 } from './gait.js';

// The pitch: ground, markings, wear, damp and 3D grass. Markings are worked out in
// the shader, so they stay sharp up close and the grass standing in them is painted too.
const W = PITCH.halfW + PITCH.apron, L = PITCH.halfL + PITCH.apron, f = (n) => n.toFixed(3);

const NOISE = `
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

// dx and dy are how far one pixel moves across the pitch, so lines fade out evenly with distance.
const MARKINGS = `
  float line(float d, float w, float px) { float a = px * .75 + .006; return 1. - smoothstep(w - a, w + a, abs(d)); }
  float seg(float d, float w, float px, float inside) { return line(d, w, px) * step(-GROW, inside); }
  float ring(vec2 c, float r, vec2 dx, vec2 dy) { float l = max(length(c), .01); return line(l - r, .06 + GROW, (abs(dot(c, dx)) + abs(dot(c, dy))) / l); }
  float markings(vec2 p, vec2 dx, vec2 dy) {
    const float w = .06 + GROW; vec2 a = abs(p), aa = abs(dx) + abs(dy), way = sign(p); float inX = ${f(PITCH.halfW)} + .06 - a.x, inZ = ${f(PITCH.halfL)} + .06 - a.y, m = max(seg(a.x - ${f(PITCH.halfW)}, w, aa.x, inZ), seg(a.y - ${f(PITCH.halfL)}, w, aa.y, inX));
    if (uFootball > .5) {
      float g = ${f(-TD_LINE)}, yd = g / 50.; m = max(m, seg(a.y - g, .1 + GROW, aa.y, inX)); float y = p.y / yd, five = abs(y / 5. - floor(y / 5. + .5)) * 5. * yd;
      if (a.y < g + .1) { m = max(m, seg(five, w, aa.y, inX)); float one = abs(y - floor(y + .5)) * yd, tick = min(abs(a.x - 6.), abs(a.x - ${f(PITCH.halfW - 0.7)})); m = max(m, line(one, .05 + GROW, aa.y) * step(tick, .3 + GROW)); }
      return m;
    }
    float r = length(p), b = ${f(PITCH.halfL)} - a.y; m = max(m, max(ring(p, 9.15, dx, dy), step(r, .16 + GROW))); m = max(m, seg(p.y, w, aa.y, inX));
    m = max(m, max(seg(b - 16.5, w, aa.y, 20.22 - a.x), seg(a.x - 20.16, w, aa.x, 16.5 - b))); m = max(m, max(seg(b - 5.5, w, aa.y, 9.22 - a.x), seg(a.x - 9.16, w, aa.x, 5.5 - b)));
    vec2 s = vec2(a.x, b - 11.); m = max(m, step(length(s), .13 + GROW)); m = max(m, ring(s, 9.15, dx * way * vec2(1., -1.), dy * way * vec2(1., -1.)) * step(-GROW, b - 16.5)); m = max(m, ring(vec2(${f(PITCH.halfW)}, ${f(PITCH.halfL)}) - a, 1., dx * way, dy * way) * step(-GROW, min(inX, inZ)));
    return m;
  }`;

// The colour and wear of the pitch never change, so they are painted once into two pictures of the
// whole field. field: colour of the grass and, in alpha, how worn it is. mix: r picks between two
// lays of the texture, g is where the markings are (with a margin), b is where puddles gather.
const MOST = 'vec3(.17, .25, .048)';
const PAINT = `precision highp float; varying vec2 v; uniform float uFootball, uPart; ${NOISE}
  #define GROW .35
  ${MARKINGS}
  // Where feet go most: goalmouths, penalty spots, the centre, one touchline.
  float wear(vec2 p) {
    float b = ${f(PITCH.halfL)} - abs(p.y), n = vnoise(p * 1.7) * .6 + vnoise(p * 6.) * .4;
    float w = uFootball > .5 ? .55 * exp(-pow(p.x / 7., 2.)) * .8 : max(1.05 * exp(-pow(p.x / 3.2, 2.) - pow((b - 1.) / 2.2, 2.)), .8 * exp(-pow(p.x / 1.1, 2.) - pow((b - 11.) / 1., 2.)));
    w = max(w, .75 * exp(-dot(p, p) / 5.)); w = max(w, .5 * exp(-pow((p.x + ${f(PITCH.halfW + 0.9)}) / .8, 2.)));
    return smoothstep(.42, .8, w * (.55 + .75 * n));
  }
  void main() {
    vec2 p = (v - .5) * vec2(${f(W * 2)}, ${f(L * 2)});
    if (uPart > .5) { gl_FragColor = vec4(vnoise(p * .9), markings(p, vec2(0.), vec2(0.)), vnoise(p * 2.3), 1.); return; }
    float big = vnoise(p * .11), mid = vnoise(p * .7); vec3 c = mix(vec3(.070, .150, .030), vec3(.098, .172, .034), big) * (.9 + .22 * mid);
    c = mix(c, c * vec3(1.35, 1.08, .8), smoothstep(.6, .95, vnoise(p * .33 + 7.)) * .5); gl_FragColor = vec4(sqrt(c / ${MOST}), wear(p));
  }`;

const TURF = `
  uniform float uFootball, uWet, uRush; uniform sampler2D uPaint, uField, uMix;
  #define GROW 0.
  ${MARKINGS}
  vec2 fieldAt(vec2 p) { return p / vec2(${f(W * 2)}, ${f(L * 2)}) + .5; }
  // Mown stripes are one grass lying two ways, so how strong they look depends on where you stand.
  vec3 turfTint(vec3 c, vec2 p, vec3 eye) { float s = clamp(sin(p.y * 3.14159 / 5.25) * 6., -1., 1.); return c * c * ${MOST} * (1. + .27 * s * normalize(eye.xz - p + 1e-4).y); }
  vec4 paintAt(vec2 p) { if (uFootball < .5) return vec4(0.); vec4 t = textureLod(uPaint, vec2(p.x / ${f(PITCH.halfW * 2)} + .5, .5 - p.y / ${f(PITCH.halfL * 2)}), 0.); t.a = smoothstep(.35, .65, t.a); return t; }
`;

function paintField(renderer, U) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), part = { value: 0 }, rt = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.texture.anisotropy = 2; return t; }, field = rt(1024, 1536), mix = rt(512, 768);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { uFootball: U.uFootball, uPart: part }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PAINT })); quad.frustumCulled = false; scene.add(quad);
  U.uField.value = field.texture; U.uMix.value = mix.texture;
  return () => { const was = renderer.getRenderTarget(); for (const [i, t] of [field, mix].entries()) { part.value = i; renderer.setRenderTarget(t); renderer.render(scene, cam); } renderer.setRenderTarget(was); };
}

function fieldPaint() { // football's numbers and end zones, one picture for the whole field
  const S = 20, H = PITCH.halfL * 2 * S, Wd = PITCH.halfW * 2 * S, yard = -TD_LINE / 50;
  const t = canvasTexture(Wd, H, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; const at = (x, z, turn, fn) => { c.save(); c.translate((x + PITCH.halfW) * S, (z + PITCH.halfL) * S); c.rotate(turn); fn(); c.restore(); }, depth = PITCH.halfL + TD_LINE;
    for (const s of [-1, 1]) at(0, s * (PITCH.halfL - depth / 2), s > 0 ? Math.PI : 0, () => { c.fillStyle = s < 0 ? '#2a55cc' : '#c02a22'; c.fillRect(-Wd / 2, -depth * S / 2, Wd, depth * S); c.fillStyle = '#fff'; c.font = `${depth * S * 0.74}px Ruckus, Impact, sans-serif`; c.fillText('LOOSE  BALL', 0, 8); });
    c.fillStyle = '#fff'; c.font = `${2.3 * S}px Ruckus, Impact, sans-serif`;
    for (let y = 10; y < 100; y += 10) for (const s of [-1, 1]) at(s * 20, -TD_LINE - y * yard, 0, () => c.fillText(String(y > 50 ? 100 - y : y).split('').join(' '), 0, 2));
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function createTurf(root, renderer, shadow) {
  const U = { uFootball: { value: 0 }, uWet: { value: 0 }, uPaint: { value: null }, uField: { value: null }, uMix: { value: null }, at: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector3() }, uTime: { value: 0 }, uRush: { value: 0 } }, paint = paintField(renderer, U);
  const g = new THREE.PlaneGeometry(W * 2, L * 2, 1, 1).rotateX(-Math.PI / 2), m = surface('grass', { roughness: 1 });
  m.onBeforeCompile = (s) => {
    if (m.defines.HOLES) patchHoles(s); else { s.vertexShader = 'varying vec2 vGround;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xz;'); s.fragmentShader = 'varying vec2 vGround;\n' + s.fragmentShader; }
    Object.assign(s.uniforms, U, SKY, holeUniforms);
    // Light from the sky on flat ground is the same all over, so it is looked up once at the corners, with how it changes as a blade leans.
    s.vertexShader = `varying vec3 vUp, vEast, vSouth;\n${SKY_GLSL}` + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vUp = skyLight(vec3(0., 1., 0.), 0.); vEast = (skyLight(normalize(vec3(.4, 1., 0.)), 0.) - skyLight(normalize(vec3(-.4, 1., 0.)), 0.)) / .8; vSouth = (skyLight(normalize(vec3(0., 1., .4)), 0.) - skyLight(normalize(vec3(0., 1., -.4)), 0.)) / .8;`);
    s.fragmentShader = `varying vec3 vUp, vEast, vSouth;\n${SKY_GLSL}` + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace('void main() {', NOISE + TURF + QUICK_SHADOW + 'vec3 gHeight; float gMud, gFar; void main() {')
      .replace('#include <map_fragment>', `
        vec2 P = vGround, dx = dFdx(P), dy = dFdy(P), aa = abs(dx) + abs(dy); gFar = smoothstep(3. - uRush, 26. - 8. * uRush, length(vViewPosition)); vec4 fieldC = texture2D(uField, fieldAt(P)); vec3 mixC = texture2D(uMix, fieldAt(P)).rgb;
        float pick = smoothstep(.35, .65, mixC.r); const mat2 turn = mat2(.8, .6, -.6, .8); vec3 tex = vec3(.0496, .0976, .0178); gHeight = vec3(.5);
        vec2 u1 = P / ${f(0.95)}, u2 = turn * P / 1.31 + .37; // most of the pitch shows only one of the two lays
        if (gFar < 1.) { // beyond that the grain of the grass is finer than a pixel
          tex = gHeight = vec3(0.);
          if (pick < .99) { tex = texture2D(map, u1).rgb * (1. - pick); gHeight = texture2D(normalMap, u1).xyz * (1. - pick); }
          if (pick > .01) { tex += texture2D(map, u2).rgb * pick; gHeight += texture2D(normalMap, u2).xyz * pick; }
        }
        tex /= vec3(.0496, .0976, .0178); vec3 c = turfTint(fieldC.rgb, P, cameraPosition) * mix(tex, vec3(1.), gFar * .7) * mix(.62 + .75 * gHeight.b, .92, gFar);
        gMud = fieldC.a; if (gMud > .004) { vec3 mud = vec3(.115, .072, .038) * (.55 + .6 * vnoise(P * 23.) + .3 * vnoise(P * 71.)); c = mix(c, mix(mud, c, .25 + .5 * smoothstep(.4, .7, gHeight.b)), gMud); }
        float grain = .55 + .75 * gHeight.b; if (uFootball > .5) { vec4 deco = paintAt(P); c = mix(c, deco.rgb * deco.rgb * .8 * grain + c * .12, deco.a * .9); }
        if (mixC.g > .004) c = mix(c, vec3(.66) * grain, markings(P, dx, dy) * (.82 + .18 * vnoise(P * 30.)) * (1. - gMud * .6) * .93);
        diffuseColor.rgb = c * (1. - .22 * uWet);`)
      .replace('#include <roughnessmap_fragment>', `float puddle = smoothstep(.5, .85, gMud * (.6 + .7 * mixC.b)) * uWet, roughnessFactor = mix(mix(.95, .62, uWet * (1. - gFar * .4)), .06, puddle); diffuseColor.rgb *= 1. - .45 * puddle;`)
;
    // The same sums the standard material does for rough ground, without the parts that come out the same everywhere.
    relight(s, `vec2 e = (gHeight.xy * 2. - 1.) * (1. - gFar) * .75 * (1. - puddle); vec3 n = normalize(vec3(e.x, 1., -e.y)), eye = normalize(cameraPosition - vec3(P.x, 0., P.y));
      float r = roughnessFactor, nl = dot(n, uSunDir), nv = clamp(dot(n, eye), 0., 1.), lit = nl > 0. ? quickShadow() : 0.; nl = max(nl, 0.);
      vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float k = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; vec2 ab = vec2(-1.04, 1.04) * k + q.zw;
      vec3 soft = vUp + vEast * e.x - vSouth * e.y, mirror = soft;
      if (uWet > 0.) { vec3 way = reflect(-eye, n); way = normalize(mix(way, n, r * r)); mirror = puddle > .005 ? textureCubeUV(envMap, way, r).rgb * uSkyPower : skyLight(way, step(r, .8)); }
      vec3 h = normalize(uSunDir + eye); float al = r * r, a2 = al * al, nh = clamp(dot(n, h), 0., 1.), den = nh * nh * (a2 - 1.) + 1., f = .04 + .96 * exp2((-5.55473 * dot(eye, h) - 6.98316) * dot(eye, h));
      float shine = f * a2 / (den * den) * .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), 1e-4);
      reflectedLight.directDiffuse = diffuseColor.rgb * uSunColor * (nl * lit * .3183099); reflectedLight.indirectDiffuse = diffuseColor.rgb * soft;
      reflectedLight.directSpecular = uSunColor * (nl * lit * shine * .3183099); reflectedLight.indirectSpecular = mirror * (.04 * ab.x + ab.y);`);
  };
  m.defines.HOLES = false; m.customProgramCacheKey = () => 'turf' + m.defines.HOLES;
  const ground = new THREE.Mesh(g, m); ground.receiveShadow = true; ground.renderOrder = 2; root.add(ground); // after everything that stands on it
  const blades = DETAIL.tufts ? createBlades(root, U, shadow) : null;
  return {
    ground, blades,
    setGame(game) { U.uFootball.value = game === 'football' ? 1 : 0; if (game === 'football') U.uPaint.value ??= fieldPaint(); paint(); },
    setWet(w) { U.uWet.value = w; },
    // Pitches without holes get a shader that knows nothing about them.
    setHoles(on) { if (m.defines.HOLES !== on) { m.defines.HOLES = on; m.needsUpdate = true; } blades?.setHoles(on); },
    update(b, time, camera) { U.at.value.set(b.x, b.z - 1.5); U.uBall.value.set(b.x, b.y, b.z); U.uTime.value = time; U.uRush.value = Math.min(1.3, length2(b.vx, b.vz) * 0.085); blades?.update(U.at.value, camera); }, // the patch sits a little ahead of the ball, where the camera is looking
  };
}

// 3D grass lives in a patch that follows the ball. The shader wraps each tuft to the nearest repeat of
// its position, so it never appears to move. The patch is cut into squares and only those in view are
// drawn. A blade is a pixel or two wide, so all its colour and light is worked out at its corners.
function createBlades(root, U, shadow) {
  const S = 15, B = 6, CUT = 6, pos = [], bend = [], idx = []; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let b = 0; b < B; b++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r, t = rnd() * 6.283, w = 0.0024 + rnd() * 0.0018, h = 0.55 + rnd() * 0.45, lean = 0.25 + rnd() * 0.6, base = pos.length / 3;
    for (const [y, k] of [[0, 1], [0.5, 0.85], [1, 0]]) for (const s of k ? [-1, 1] : [0]) { pos.push(x - Math.sin(t) * w * k * s, y * h, z + Math.cos(t) * w * k * s); bend.push(Math.cos(t) * lean * y * y, Math.sin(t) * lean * y * y, s); }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4); }
  const P = new THREE.Float32BufferAttribute(pos, 3), Bd = new THREE.Float32BufferAttribute(bend, 3), I = new THREE.Uint16BufferAttribute(idx, 1);
  // Further off a blade is a pixel wide and its bend cannot be seen, so it is one triangle and not three.
  const NEAR = 4, P2 = [], Bd2 = []; for (let b = 0; b < B; b += 2) { const q = b * 5, mid = [0, 1, 2].map((k) => (pos[q * 3 + k] + pos[q * 3 + 3 + k]) / 2); // and half as many, twice as wide
    for (const v of [q, q + 1, q + 4]) { for (let k = 0; k < 3; k++) P2.push(v === q + 4 ? pos[v * 3 + k] : mid[k] + (pos[v * 3 + k] - mid[k]) * 2); Bd2.push(...bend.slice(v * 3, v * 3 + 3)); } }
  const thick = [P, Bd, I], thin = [new THREE.Float32BufferAttribute(P2, 3), new THREE.Float32BufferAttribute(Bd2, 3), null];
  const all = Array.from({ length: DETAIL.tufts }, () => [Math.random(), Math.random(), Math.random(), Math.random()]), square = ([x, z]) => Math.floor(x * CUT) + Math.floor(z * CUT) * CUT; all.sort((a, b) => square(a) - square(b));
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(all.flat()), 4, 1), count = new Array(CUT * CUT).fill(0); for (const q of all) count[square(q)]++;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { HOLES: false }, uniforms: { ...U, ...SKY, ...holeUniforms },
    vertexShader: `attribute vec3 bend; attribute vec4 seed; uniform vec2 at; uniform vec3 uBall; uniform float uTime; centroid varying vec3 vLit; // centroid: a blade is thinner than a pixel, and measured at the middle of one its colour would run on past its edges, to black or worse
      ${TURF}${SKY_GLSL}${SHADE_GLSL}${HOLES}
      void main() {
        vec2 cell = at + mod(seed.xy * ${f(S)} - at, ${f(S)}) - ${f(S / 2)}; float away = length(cell - at); vLit = vec3(0.); gl_Position = vec4(2., 2., 2., 1.);
        if (away > ${f(S * 0.485)} || abs(cell.x) > ${f(PITCH.halfW + PITCH.apron)} || abs(cell.y) > ${f(PITCH.halfL + PITCH.apron)}) return; float far = smoothstep(2.5, 6.5, away);
        vec4 clip = projectionMatrix * (viewMatrix * vec4(cell.x, 0., cell.y, 1.)); if (clip.w < -.3 || abs(clip.x) > clip.w + .35 || clip.y < -clip.w - .35) return; // off the screen, so there is no colour to work out
        vec4 fieldC = textureLod(uField, fieldAt(cell), 0.); if (fieldC.a > .35 + seed.w * .6) return; // trodden away
        float soil = 0.;
        #ifdef HOLES
          soil = soilAt(cell, -1); if (soil < 0.) return;
        #endif
        float a = seed.z * 6.283, fade = 1. - smoothstep(${f(S * 0.3)}, ${f(S * 0.49)}, away), ca = cos(a), sa = sin(a), tall = (.021 + .017 * seed.w) * fade, wide = 1. + away * .28;
        vec3 p = vec3((position.x + bend.x * .03) * ca - (position.z + bend.y * .03) * sa, position.y * tall, (position.x + bend.x * .03) * sa + (position.z + bend.y * .03) * ca);
        p.xz *= wide; float gust = sin(uTime * 1.7 + cell.x * .9 + cell.y * .5) + .5 * sin(uTime * 4.1 + cell.x * 3.); p.xz += vec2(.0035, .002) * gust * position.y;
        vec2 off = cell - uBall.xz; float near = length(off), flatten = smoothstep(.24, .1, near) * smoothstep(.34, .15, uBall.y); p.y *= 1. - .8 * flatten; p.xz += off / (near + .01) * flatten * .05 * position.y;
        p.xz += cell; vec4 view = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * view;

        float h = position.y; vec3 c = turfTint(fieldC.rgb, cell, cameraPosition) * mix(mix(.5, 1.75, h) * (.72 + .5 * seed.w), 1.45, far); c = mix(c, c * vec3(1.7, 1.25, .8), step(.93, seed.w) * .6 * (1. - far)); // far off, blades melt into the turf instead of speckling it
        if (uFootball > .5) { vec4 deco = paintAt(cell); c = mix(c, deco.rgb * deco.rgb * mix(.35, 1., h) * .9, deco.a * .85); }
        if (textureLod(uMix, fieldAt(cell), 0.).g > .004) c = mix(c, vec3(.74) * mix(.4, 1., h), markings(cell, vec2(0.), vec2(0.)) * .9); c *= 1. - .15 * uWet;
        vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), back = vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z), n = normalize(vec3(0., 1., 0.) + (right * bend.z * .35 + back * .15) * (1. - far)), eye = normalize(cameraPosition - p), soft, spec, sun, shine;
        rough(n, eye, reflect(-eye, n), .62, 1., soft, spec, sun, shine); float lit = inSun(p + vec3(0., .018, 0.)), through = pow(max(dot(-eye, uSunDir), 0.), 4.); // light also comes through a blade from behind
        vLit = c * (sun * lit * mix(mix(.55, 1.15, h), 1.1, far) + soft + vec3(1.2, 1.3, .3) * uSunColor * through * h * .35) + shine * lit * h * (.35 + uWet) + spec; vLit = soiled(vLit, soil);
      }`,
    fragmentShader: 'centroid varying vec3 vLit; void main() { gl_FragColor = vec4(vLit, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const group = new THREE.Group(), ball = new THREE.Sphere(new THREE.Vector3(), S / CUT * 0.72), eyes = new THREE.Frustum(), M = new THREE.Matrix4(); root.add(group); let start = 0;
  const squares = count.map((n, i) => {
    const seeds = new THREE.InterleavedBufferAttribute(buf, 4, start * 4), [fine, plain] = [thick, thin].map(([P, Bd, I]) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', P); g.setAttribute('bend', Bd); g.setIndex(I); g.setAttribute('seed', seeds); g.instanceCount = n; return g; }); start += n;
    const mesh = new THREE.Mesh(fine, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; mesh.onBeforeRender = () => { SKY.uShadow.value = shadow.map?.texture ?? null; }; group.add(mesh); return { mesh, fine, plain, x: (i % CUT + 0.5) * S / CUT, z: (Math.floor(i / CUT) + 0.5) * S / CUT };
  });
  // Where a square can turn up along one axis: usually one place, but two when it straddles the edge of the patch.
  const half = S / CUT / 2, spot = (c, at) => THREE.MathUtils.euclideanModulo(c - at, S) - S / 2, twin = (d) => (d > S / 2 - half ? d - S : d < half - S / 2 ? d + S : d);
  const seen = (at, x, z) => { if (length2(x, z) >= S * 0.49 + ball.radius) return false; ball.center.set(at.x + x, 0, at.y + z); return eyes.intersectsSphere(ball); };
  return {
    group, material: m, setShare(k) { squares.forEach((q, i) => { q.fine.instanceCount = q.plain.instanceCount = Math.ceil(count[i] * k); }); }, setHoles(on) { if (m.defines.HOLES !== on) { m.defines.HOLES = on; m.needsUpdate = true; } },
    update(at, camera) {
      eyes.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const q of squares) {
        const x = spot(q.x, at.x), z = spot(q.z, at.y), x2 = twin(x), z2 = twin(z);
        q.mesh.visible = seen(at, x, z) || (x2 !== x && seen(at, x2, z)) || (z2 !== z && seen(at, x, z2)) || (x2 !== x && z2 !== z && seen(at, x2, z2));
        q.mesh.geometry = x2 === x && z2 === z && length2(at.x + x - camera.position.x, at.y + z - camera.position.z) > NEAR ? q.plain : q.fine; // one that straddles the edge is in two places, so it stays fine
      }
    },
  };
}
