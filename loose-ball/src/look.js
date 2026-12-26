import * as THREE from 'three';
import { DETAIL } from './assets.js';

// Sky, the light that comes from it, and what happens to the picture afterwards.

const NOISE = `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 6; i++) { a += w * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= .5; } return a; }`;

// The sky is painted once per level into a cube, then used both as the backdrop and
// as the light on every surface, so reflections and shadows agree with what you see.
export function createSky(scene, renderer) {
  const u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, clouds: { value: 0.5 }, stars: { value: 0 }, disc: { value: 1 }, lamps: { value: 0 }, forLight: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, low, sun, dir; uniform float clouds, stars, disc, lamps, forLight; varying vec3 p; ${NOISE}
      void main() {
        vec3 d = normalize(p); float y = d.y, s = max(dot(d, dir), 0.);
        vec3 c = mix(low, top, pow(clamp(y, 0., 1.), .42)); c += sun * (.1 * pow(s, 5.) + .28 * pow(s, 48.)) * disc;
        if (y > .0) {
          c += stars * step(.9985, hash(floor(d.xz / (y + .35) * 260.))) * smoothstep(.05, .3, y) * .8;
          vec2 q = d.xz / (y + .16) * 1.15; vec2 warp = vec2(fbm(q * 1.3 + 4.), fbm(q * 1.3 + 9.)) * .5;
          float n = fbm(q + warp), m = smoothstep(.72 - .42 * clouds, .98 - .34 * clouds, n), lit = fbm(q + warp + dir.xz * .22 / (dir.y + .4));
          float thick = clamp((lit - n) * 2.2 + .55, 0., 1.); // the side facing the sun is bright, the belly is not
          vec3 cl = mix(mix(top, low, .55) * .75 + sun * .06, low * .5 + sun * .42 + .08 * disc, thick); cl += sun * pow(s, 10.) * .5 * (1. - m) * disc;
          c = mix(c, cl, m * smoothstep(.02, .16, y) * .93);
        }
        c += sun * disc * (forLight > .5 ? 0. : 1.) * smoothstep(.99955, .9998, s) * 24.;
        // Ground and a tree line, for what shows past the corners of the stands.
        float a = atan(d.x, d.z) * 40., ridge = .012 + .018 * fbm(vec2(a * .35, 2.)) + .012 * vn(vec2(a * 3., 1.));
        vec3 land = mix(low * .2, vec3(.03, .045, .025) * (.3 + dot(low, vec3(.6))), .6); c = mix(land, c, smoothstep(ridge - .002, ridge + .002, y));
        if (forLight > .5) { // the bowl of stands around the pitch, bounce off the grass, and floodlights
          c = mix(c, low * .42 + vec3(.05), smoothstep(.34, .2, y) * .8); c = mix(c, vec3(.045, .085, .025) * (sun * .5 + low * .4), smoothstep(.02, -.1, y));
          c += lamps * vec3(1., .98, .92) * smoothstep(.5, .62, y) * smoothstep(.8, .68, y) * smoothstep(.75, 1., abs(sin(atan(d.x, d.z) * 2.))) * 9.; }
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const box = new THREE.Scene(); box.add(dome);
  const seen = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = new THREE.CubeCamera(0.1, 100, seen), pm = new THREE.PMREMGenerator(renderer); let env = null, last = null;
  return {
    set(s) {
      if (last === s) return; last = s; const el = THREE.MathUtils.degToRad(s.sunHeight), az = s.sunTurn;
      u.top.value.set(s.top); u.low.value.set(s.horizon); u.sun.value.set(s.sun); u.dir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); u.clouds.value = s.clouds; u.stars.value = s.night ? 1 : 0; u.disc.value = s.night ? 0 : 1; u.lamps.value = s.lamps ? 1 : 0;
      u.forLight.value = 0; eye.update(renderer, box); u.forLight.value = 1; const old = env; env = pm.fromScene(box, 0, 0.1, 100); old?.dispose();
      scene.background = seen.texture; scene.backgroundIntensity = s.night ? 1 : 1.15; scene.environment = env.texture; scene.environmentIntensity = s.ambient;
    },
    dir: u.dir.value,
  };
}

const quad = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + fragmentShader, ...extra });

// Draws the scene in high dynamic range, lets bright things glow, then grades it.
export function createLens(renderer) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), LEVELS = 5;
  const mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); plane.frustumCulled = false; scene.add(plane);
  const down = quad(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o) { vec3 c = min(texture2D(t, v + o * px).rgb, 40.); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.2, l) / (1. + l * .08); } return c; }
    void main() { vec3 c = g(vec2(0)) * .2 + (g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * .125 + (g(vec2(-2, 0)) + g(vec2(2, 0)) + g(vec2(0, -2)) + g(vec2(0, 2))) * .075; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = quad(`uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, v).rgb * .25; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; c += texture2D(t, v + vec2(cos(a), sin(a)) * px).rgb * .125 + texture2D(t, v + vec2(cos(a + .785), sin(a + .785)) * px * 1.41).rgb * .0625; } gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  const grade = quad(`uniform sampler2D t, glow; uniform vec2 px; uniform vec3 warm; uniform float time, hurt; 
    void main() {
      vec3 c = texture2D(t, v).rgb, soft = (texture2D(t, v + vec2(px.x, 0)).rgb + texture2D(t, v - vec2(px.x, 0)).rgb + texture2D(t, v + vec2(0, px.y)).rgb + texture2D(t, v - vec2(0, px.y)).rgb) * .25;
      c = max(c + clamp(c - soft, -.12, .12) * .35, 0.); c += texture2D(glow, v).rgb * .16;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 k = gl_FragColor.rgb; float l = dot(k, vec3(.2126, .7152, .0722)); k = mix(vec3(l), k, 1.06); k *= mix(warm, vec3(1.02, 1., .97), smoothstep(.0, .6, l));
      vec2 q = v - .5; k *= 1. - dot(q, q) * .42; k = mix(k, k * vec3(1.15, .55, .5), hurt * smoothstep(.12, .5, dot(q, q)));
      gl_FragColor.rgb = max(k, 0.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
    }`, { t: { value: null }, glow: { value: null }, px: { value: new THREE.Vector2() }, warm: { value: new THREE.Color(0.95, 0.99, 1.07) }, time: { value: 0 }, hurt: { value: 0 } });
  const pass = (mat, to) => { plane.material = mat; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const lens = {
    on: DETAIL.effects, hurt: 0,
    resize() {
      const s = renderer.getDrawingBufferSize(new THREE.Vector2()); target.setSize(s.x, s.y); let w = s.x, h = s.y; for (const m of mips) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); m.setSize(w, h); }
    },
    render(world, camera, clock) {
      if (!lens.on) { renderer.setRenderTarget(null); renderer.render(world, camera); return; }
      const auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.render(world, camera); renderer.shadowMap.autoUpdate = false;
      let from = target; mips.forEach((m, i) => { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; pass(down, m); from = m; });
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
      renderer.autoClear = auto; const g = grade.uniforms; g.t.value = target.texture; g.glow.value = mips[0].texture; g.px.value.set(1 / target.width, 1 / target.height); g.time.value = (clock * 60) % 97; g.hurt.value = lens.hurt; pass(grade, null); renderer.shadowMap.autoUpdate = true;
    },
  };
  return lens;
}
