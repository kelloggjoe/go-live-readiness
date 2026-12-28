import * as THREE from 'three';
import { sendBones } from './bones.js';
import { DETAIL } from './assets.js';
import { SKY, skyLight } from './light.js';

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
          if (stars > 0.) { vec2 g = d.xz / (y + .35) * 150., id = floor(g), o = fract(g) - .5 - (vec2(hash(id + 7.), hash(id + 3.)) - .5) * .5; float b = hash(id + 11.); c += vec3(.85 + .3 * hash(id + 5.), 1., 1.1) * stars * step(.991, hash(id)) * smoothstep(.12 + .16 * b, .02, length(o)) * (.12 + 1.5 * b * b * b) * smoothstep(.05, .3, y); }
          vec2 q = d.xz / (y + .16) * 1.15; vec2 warp = vec2(fbm(q * 1.3 + 4.), fbm(q * 1.3 + 9.)) * .5;
          float n = fbm(q + warp), m = smoothstep(.72 - .42 * clouds, .98 - .34 * clouds, n), lit = fbm(q + warp + dir.xz * .22 / (dir.y + .4));
          float thick = clamp((lit - n) * 2.2 + .55, 0., 1.); // the side facing the sun is bright, the belly is not
          vec3 cl = mix(mix(top, low, .55) * .75 + sun * .06, low * .5 + sun * .42 + .08 * disc, thick); cl += sun * pow(s, 10.) * .5 * (1. - m) * disc;
          c = mix(c, cl, m * smoothstep(.02, .16, y) * .93);
        }
        c += sun * disc * (forLight > .5 ? 0. : 1.) * smoothstep(.99982, .99993, s) * 30.;
        // Ground and a tree line, for what shows past the corners of the stands.
        float a = atan(d.x, d.z) * 40., ridge = .012 + .018 * fbm(vec2(a * .35, 2.)) + .012 * vn(vec2(a * 3., 1.));
        vec3 land = mix(low * .2, vec3(.03, .045, .025) * (.3 + dot(low, vec3(.6))), .6); c = mix(land, c, smoothstep(ridge - .002, ridge + .002, y));
        if (forLight > .5) { // the bowl of stands around the pitch, bounce off the grass, and floodlights
          c = mix(c, low * .42 + vec3(.05), smoothstep(.34, .2, y) * .8); c = mix(c, vec3(.045, .085, .025) * (sun * .5 + low * .4), smoothstep(.02, -.1, y));
          c += lamps * vec3(1., .98, .92) * smoothstep(.5, .62, y) * smoothstep(.8, .68, y) * smoothstep(.75, 1., abs(sin(atan(d.x, d.z) * 2.))) * 9.; }
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const box = new THREE.Scene(); box.add(dome);   const cube = () => { const c = new THREE.WebGLCubeRenderTarget(DETAIL.sky, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); if (renderer.extensions.has('EXT_color_buffer_float')) { c.texture.format = THREE.RGBFormat; c.texture.internalFormat = 'R11F_G11F_B10F'; } return c; }; let seen = cube(); const eye = new THREE.CubeCamera(0.1, 100, seen), pm = new THREE.PMREMGenerator(renderer); const light = skyLight(renderer); let last = null; const SKIES = 4, skies = new Map([[null, seen]]), envs = new Map(); // the last few skies are kept, with the one used longest ago first. The light from each sky is kept, as there are only a handful
  // Set going now, so that it is ready by the time the first sky is painted.
  renderer.setRenderTarget(seen); renderer.compile(box, eye.children[0]); renderer.setRenderTarget(null);
  // Drawn last and at the very back, so only the sky you can see is ever worked out.
  const back = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sky: { value: seen.texture }, power: { value: 1 } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }',
    fragmentShader: 'uniform samplerCube sky; uniform float power; varying vec3 way; void main() { gl_FragColor = vec4(textureCube(sky, way).rgb * power, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); back.frustumCulled = false; back.renderOrder = 9; back.matrixAutoUpdate = false; scene.add(back);
  return {
    set(s) {
      if (last === s) return; last = s; const el = THREE.MathUtils.degToRad(s.sunHeight), az = s.sunTurn;
      u.top.value.set(s.top); u.low.value.set(s.horizon); u.sun.value.set(s.sun); u.dir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); u.clouds.value = s.clouds; u.stars.value = s.night ? 1 : 0; u.disc.value = s.night ? 0 : 1; u.lamps.value = s.lamps ? 1 : 0;
      seen = skies.get(s); if (seen) skies.delete(s);
      else { const spare = skies.has(null) || skies.size === SKIES; if (spare) { const old = skies.keys().next().value; seen = skies.get(old); skies.delete(old); } else seen = cube(); u.forLight.value = 0; eye.renderTarget = seen; eye.update(renderer, box); }
      skies.set(s, seen); back.material.uniforms.sky.value = seen.texture; let env = envs.get(s); if (!env) { u.forLight.value = 1; envs.set(s, env = pm.fromScene(box, 0, 0.1, 100)); }
      back.material.uniforms.power.value = s.night ? 1 : 1.15; scene.environment = env.texture; scene.environmentIntensity = s.ambient; light(env.texture); SKY.uSkyPower.value = s.ambient;
    },
    forget() { last = null; for (const c of skies.values()) if (c !== seen) c.dispose(); skies.clear(); skies.set(null, seen); for (const e of envs.values()) e.dispose(); envs.clear(); }, // the graphics card has lost everything painted so far
    dir: u.dir.value,
  };
}

const quad = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + fragmentShader, ...extra });

// Draws the scene in high dynamic range, lets bright things glow, then grades it.
export function createLens(renderer) {
  // The glow needs range but not precision, so its pictures use the small 32-bit float format where there is one.
  const small = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : {}, LEVELS = 4;
  let target = null, samples = 4, scale = 1; const mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...small }));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); plane.frustumCulled = false; scene.add(plane);
  const first = quad(`uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o) { vec3 c = min(texture2D(t, v + o * px).rgb, 40.); // each look takes in four pixels
      float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.95, 2.2, l) / (1. + l * .08); }
    void main() { gl_FragColor = vec4((g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * .25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const down = quad(`uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o) { return texture2D(t, v + o * px).rgb; }
    void main() { gl_FragColor = vec4(g(vec2(0)) * .2 + (g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * .125 + (g(vec2(-2, 0)) + g(vec2(2, 0)) + g(vec2(0, -2)) + g(vec2(0, 2))) * .075, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const up = quad(`uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o) { return texture2D(t, v + o * px).rgb; } void main() { gl_FragColor = vec4((g(vec2(-.6, -.6)) + g(vec2(.6, -.6)) + g(vec2(-.6, .6)) + g(vec2(.6, .6))) * .25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  // Grading is done at the size of the scene. When that is smaller than the screen the finished colours are then enlarged,
  // which takes a few looks a pixel, where grading the big picture would do all of these sums over again for no gain.
  const GRAIN = 'gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + time * 5.6, vec2(.06711056, .00583715)))) - .5) * .012;';
  const grade = quad(`uniform sampler2D t, glow; uniform vec2 px; uniform vec3 warm; uniform float time, hurt, light, rush, last;
    // The engine's own film curve, which it leaves out of anything not drawn straight to the screen.
    vec3 film(vec3 c) {
      c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * (c * light / .6);
      c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
      return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
    }
    void main() {
      vec3 c = texture2D(t, v).rgb;
      #if !LATER
        vec3 soft = (texture2D(t, v + vec2(px.x, 0)).rgb + texture2D(t, v - vec2(px.x, 0)).rgb + texture2D(t, v + vec2(0, px.y)).rgb + texture2D(t, v - vec2(0, px.y)).rgb) * .25; c = max(c + clamp(c - soft, -.12, .12) * .35, 0.);
      #endif
      vec3 k = film(c + texture2D(glow, v).rgb * .16); float l = dot(k, vec3(.2126, .7152, .0722)); k = mix(vec3(l), k, 1.06); k *= mix(warm, vec3(1.02, 1., .97), smoothstep(.0, .6, l));
      vec2 q = v - .5; k *= 1. - dot(q, q) * .42; k = mix(k, k * vec3(1.15, .55, .5), hurt * smoothstep(.12, .5, dot(q, q)));
      if (last > .001) { float g = dot(k, vec3(.2126, .7152, .0722)); k = mix(k, vec3(g), last * .36) * (1. - last * .7 * dot(q, q)); } // on your last life
      if (rush > .01) { // thin streaks running out of the middle, at the edges only
        float r = length(q), a = atan(q.y, q.x) * 15.; for (int i = 0; i < 2; i++) { float c = floor(a), f = a - c - .5, h = fract(sin(c * 12.9898 + float(i) * 7.) * 43758.5453), at = fract(h * 9. + time / 97. * floor(3. + h * 3.)) * .95 + .12;
          k += rush * .34 * step(.42, h) * smoothstep(.09 + h * .08, 0., abs(f)) * smoothstep(.3, .56, r) * smoothstep(at - .3, at, r) * step(r, at); a = a * 1.71 + 3.; } }
      gl_FragColor = sRGBTransferOETF(vec4(max(k, 0.), 1.));
      #if !LATER
        ${GRAIN}
      #endif
    }`, { t: { value: null }, glow: { value: null }, px: { value: new THREE.Vector2() }, warm: { value: new THREE.Color(0.95, 0.99, 1.07) }, time: { value: 0 }, hurt: { value: 0 }, light: { value: 1 }, rush: { value: 0 }, last: { value: 0 } }, { defines: { LATER: 0 }, toneMapped: false });
  // Stretched plainly the picture goes soft, so it is enlarged along a curve that keeps edges crisp,
  // held between the colours nearby so nothing rings. Five looks do for sixteen.
  const enlarge = quad(`uniform sampler2D t; uniform vec2 px; uniform float time;
    void main() {
      vec2 p = v / px, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w3 = f * f * (-.5 + .5 * f), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = 1. - w0 - w1 - w3, w = w1 + w2, m = (c + w2 / w) * px, a = (c - 1.) * px, b = (c + 2.) * px;
      float s1 = w.x * w0.y, s2 = w0.x * w.y, s3 = w.x * w.y, s4 = w3.x * w.y, s5 = w.x * w3.y;
      vec3 N = texture2D(t, vec2(m.x, a.y)).rgb, W = texture2D(t, vec2(a.x, m.y)).rgb, C = texture2D(t, m).rgb, E = texture2D(t, vec2(b.x, m.y)).rgb, S = texture2D(t, vec2(m.x, b.y)).rgb, k = (N * s1 + W * s2 + C * s3 + E * s4 + S * s5) / (s1 + s2 + s3 + s4 + s5);
      k += clamp(k - (N + W + E + S) * .25, -.12, .12) * .3;
      gl_FragColor = vec4(clamp(k, min(C, min(min(N, S), min(E, W))), max(C, max(max(N, S), max(E, W)))), 1.);
      ${GRAIN}
    }`, { t: { value: null }, px: { value: new THREE.Vector2() }, time: { value: 0 } });
  let done = null; // the finished colours, before they are enlarged
  // Phones draw in tiles, and copy a whole picture into and out of the chip at the start and end of every pass unless
  // told that nobody needs it. over: what is in there already shows through, so it does have to be loaded.
  const gl = renderer.getContext(), COLOR = [gl.COLOR_ATTACHMENT0], ALL = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT], unwanted = (what) => gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, what);
  const pass = (mat, to, over) => { plane.material = mat; renderer.setRenderTarget(to); if (to && !over) unwanted(COLOR); renderer.render(scene, cam); };
  // Until the graphics card has done everything asked of it so far.
  const caughtUp = async () => { const gl = renderer.getContext(), mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let t = performance.now(); mark && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - t < 2500;) await new Promise((r) => setTimeout(r, 4)); if (mark) gl.deleteSync(mark); };
  const size = new THREE.Vector2(), read = (mat, from) => { mat.uniforms.t.value = from.texture; mat.uniforms.px.value.set(1 / from.width, 1 / from.height); return mat; };
  const lens = {
    on: DETAIL.effects, hurt: 0, rush: 0, last: 0,
    get samples() { return samples; }, set samples(n) { if (n !== samples) { samples = n; target?.dispose(); target = null; } }, // call resize() after changing this or scale
    get scale() { return scale; }, set scale(k) { scale = k; }, // size of the scene compared with the canvas
    // Gets every shader ready for the picture it will be drawn into, without holding anything up:
    // they are only set going here, and browsers build them in the background.
    warm(world, camera) { renderer.setRenderTarget(lens.on ? target : null); renderer.compile(world, camera); renderer.setRenderTarget(null);
      world.traverse((o) => { if (o.material) for (const k of ['map', 'normalMap', 'emissiveMap', 'alphaMap']) if (o.material[k]?.image) renderer.initTexture(o.material[k]); }); },
    // The same a few at a time, for the first go, when there is everything to do and the menus are up.
    async prepare(world, camera, breathe) {
      const one = new Map(); world.traverse((o) => { if (o.material && !one.has(o.material)) one.set(o.material, o); }); let n = 0;
      for (const [m, o] of one) {
        renderer.setRenderTarget(lens.on ? target : null); const kids = o.children; o.children = []; renderer.compile(o, camera, world); o.children = kids; renderer.setRenderTarget(null);
        for (const k of ['map', 'normalMap', 'emissiveMap', 'alphaMap']) if (m[k]?.image) renderer.initTexture(m[k]); if (++n % 5 === 0) await breathe();
      }
    },
    // The same for the finishing touches and for shadows, then waits until all of them are built. The page stays
    // quick meanwhile, where drawing straight away would freeze it until every last one was done.
    async built(shades, world) {
      if (lens.on) { for (const [mat, to] of [[first, mips[0]], [down, mips[1]], [up, mips[0]], [grade, done], ...(done ? [[enlarge, null]] : [])]) { plane.material = mat; renderer.setRenderTarget(to); renderer.compile(scene, cam); } }
      renderer.setRenderTarget(mips[0]); const { fog } = world; world.fog = null; for (const o of shades) renderer.compile(o, cam, world); world.fog = fog; /* shadows know the lights but no fog */ renderer.setRenderTarget(null);
      for (let t = performance.now(); renderer.info.programs.some((p) => !p.isReady()) && performance.now() - t < 5000;) await new Promise((r) => setTimeout(r, 12));
      for (let i = 0, t = performance.now(); i < renderer.info.programs.length; i++) { const p = renderer.info.programs[i]; p.getUniforms(); p.getAttributes(); if (performance.now() - t > 12) { await new Promise((r) => setTimeout(r)); t = performance.now(); } } // asking what a shader needs makes some browsers wait for it, so never for all of them at once
    },
    // Draws everything for the first time into a corner two pixels wide, a few shaders at a time. Graphics cards put
    // off a lot of work until something is first drawn, and all at once that is a long stop. going() says to carry on,
    // and hurry() that somebody is waiting to play.
    async rehearse(world, camera, going, hurry) {
      const kinds = new Map(), all = [], eye = camera.clone(); world.traverseVisible((o) => { if (o.isLight) o.layers.enable(1); else if (o.material) { const k = renderer.properties.get(o.material).currentProgram?.id ?? o.material.uuid; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(o); all.push([o, o.frustumCulled]); o.frustumCulled = false; } });
      eye.layers.set(1); const lists = [...kinds.values()], back = () => { for (const [o, was] of all) o.frustumCulled = was; }, front = () => { for (const [o] of all) o.frustumCulled = false; };
      for (let i = 0, n = 4; i < lists.length && going(); i += n) {
        n = hurry() ? 10 : 4;
        front(); const some = lists.slice(i, i + n).flat(), to = lens.on ? target : null, auto = renderer.shadowMap.autoUpdate; for (const o of some) o.layers.enable(1); renderer.shadowMap.autoUpdate = i === 0;
        if (to) { to.scissor.set(0, 0, 2, 2); to.scissorTest = true; } renderer.setRenderTarget(to); renderer.render(world, eye); renderer.setRenderTarget(null);
        if (to) { to.scissor.set(0, 0, to.width, to.height); to.scissorTest = false; } renderer.shadowMap.autoUpdate = auto; for (const o of some) o.layers.disable(1); back();
        await (hurry() ? new Promise((r) => requestAnimationFrame(r)) : caughtUp());
      }
    },
    resize() {
      renderer.getDrawingBufferSize(size); const w = Math.max(2, Math.round(size.x * scale)), h = Math.max(2, Math.round(size.y * scale)); if (!lens.on) { if (target) { target.dispose(); target = null; } if (done) { done.dispose(); done = null; } return; }
      target ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false, ...small }); target.setSize(w, h); mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
      const later = scale < 0.98 ? 1 : 0; if (grade.defines.LATER !== later) { grade.defines.LATER = later; grade.needsUpdate = true; }
      if (later) { done ??= new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); done.setSize(w, h); } else if (done) { done.dispose(); done = null; }
    },
    render(world, camera, clock) {
      sendBones(renderer);
      if (!lens.on) { renderer.setRenderTarget(null); renderer.render(world, camera); return; }
      const auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.render(world, camera); if (samples) unwanted(ALL); /* it has been smoothed into one plain picture by now */ renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; // every pass covers its whole picture, so nothing needs clearing first
      let from = target; mips.forEach((m, i) => { pass(read(i ? down : first, from), m); from = m; });
      for (let i = LEVELS - 1; i > 0; i--) pass(read(up, mips[i]), mips[i - 1], true);
      const g = read(grade, target).uniforms; g.glow.value = mips[0].texture; g.time.value = (clock * 60) % 97; g.hurt.value = lens.hurt; g.rush.value = lens.rush; g.last.value = lens.last; g.light.value = renderer.toneMappingExposure; pass(grade, done); if (done) { read(enlarge, done).uniforms.time.value = g.time.value; pass(enlarge, null); } renderer.autoClear = auto; renderer.shadowMap.autoUpdate = true;
    },
  };
  return lens;
}
