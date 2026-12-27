import * as THREE from 'three';
import { PITCH } from './sim.js';

// Light from the sky, boiled down to one small picture. Grass and crowd are so fine that working
// out full lighting for every pixel is wasted, so they look it up here once per corner instead.
// Left half: soft light by direction. Right half: the glossier light the grass picks up.

const SIZE = 32;
export const SKY = {
  uSky: { value: null }, uSkyPower: { value: 1 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
  uShadow: { value: null }, uShadowAt: { value: new THREE.Matrix4() }, uShadowTexel: { value: 1 / 2048 }, uPixel: { value: 0.0012 }, // uPixel: how much one pixel covers, a metre away
};

export const SKY_GLSL = `uniform sampler2D uSky; uniform float uSkyPower; uniform vec3 uSunDir, uSunColor;
  vec3 skyLight(vec3 d, float gloss) { // light from the hemisphere round d, over pi
    float u = atan(d.x, d.z) * .1591549 + .5, v = acos(clamp(d.y, -1., 1.)) * .3183099;
    return textureLod(uSky, vec2((clamp(u, .02, .98) + gloss) * .5, clamp(v, .02, .98)), 0.).rgb * uSkyPower;
  }
  // The same lighting the rest of the stadium gets, for a rough surface: out = diffuse, spec and direct parts.
  void rough(vec3 n, vec3 eye, vec3 mirror, float r, float gloss, out vec3 soft, out vec3 spec, out vec3 sun, out vec3 shine) {
    float nv = clamp(dot(n, eye), 0., 1.), nl = clamp(dot(n, uSunDir), 0., 1.); vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; vec2 ab = vec2(-1.04, 1.04) * a + q.zw; float one = .04 * ab.x + ab.y, ems = 1. - ab.x - ab.y, avg = .04 + .96 * .047619, many = one * avg / (1. - ems * avg) * ems;
    vec3 around = skyLight(n, 0.); soft = around * (1. - one - many); spec = skyLight(normalize(mix(mirror, n, r * r)), gloss) * one + around * many;
    vec3 h = normalize(uSunDir + eye); float al = r * r, a2 = al * al, nh = clamp(dot(n, h), 0., 1.), vh = clamp(dot(eye, h), 0., 1.), den = nh * nh * (a2 - 1.) + 1.;
    float vis = .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), 1e-6), f = exp2((-5.55473 * vh - 6.98316) * vh); f = .04 * (1. - f) + f;
    sun = uSunColor * nl * .3183099; shine = uSunColor * nl * (f * vis * .3183099 * a2 / (den * den));
  }\n`;
// The three covered stands, as seen from the pitch: how far back the roof starts and ends, and how high it is.
const WALK = 2.9, D = PITCH.halfW + PITCH.apron + WALK, E = PITCH.halfL + PITCH.apron + WALK, LONG = D - WALK + 2.4, WIDE = E - WALK + 2.4, g = (n) => n.toFixed(2);
// What a roof does to the light under it: x is whether the sun gets in, y how much of the sky does.
export const ROOF_GLSL = `vec2 underRoof(vec3 p) {
    vec3 r; vec2 way; float deep;
    if (-p.z > ${g(E - 0.3)} && abs(p.x) < ${g(LONG)}) { way = vec2(0., -1.); deep = -p.z - ${g(E)}; r = vec3(.2, 19.6, 17.9); }
    else if (-p.x > ${g(D - 0.3)} && abs(p.z) < ${g(WIDE)}) { way = vec2(-1., 0.); deep = -p.x - ${g(D)}; r = vec3(-.6, 19.8, 23.6); }
    else if (p.x > ${g(D - 0.3)} && abs(p.z) < ${g(WIDE)}) { way = vec2(1., 0.); deep = p.x - ${g(D)}; r = vec3(1.1, 13.9, 11.3); }
    else return vec2(1.);
    float gap = r.z - p.y; if (gap < .2 || deep > r.y) return vec2(1.);
    float hit = deep + gap * dot(uSunDir.xz, way) / max(uSunDir.y, .2); return vec2(1. - smoothstep(r.x - .4, r.x + .4, hit), 1. - .62 * smoothstep(0., 1.6, (deep - r.x) / gap));
  }\n`;
export const SHADE_GLSL = `uniform sampler2D uShadow; uniform mat4 uShadowAt; uniform float uShadowTexel;
  float inSun(vec3 p) { // four looks at the shadow map, blended by the corners of a blade
    vec4 s = uShadowAt * vec4(p, 1.); if (s.x < .002 || s.x > .998 || s.y < .002 || s.y > .998 || s.z > 1.) return 1.; float lit = 0.;
    for (int i = 0; i < 4; i++) { vec2 o = (vec2(i & 1, i >> 1) - .5) * 2. * uShadowTexel; lit += step(s.z - .0003, dot(textureLod(uShadow, s.xy + o, 0.), vec4(.99609375 / vec3(1., 256., 65536.), 1. / 16777216.))); } return lit * .25;
  }\n`;

export function skyLight(renderer) {
  const rt = new THREE.WebGLRenderTarget(SIZE * 2, SIZE, { type: THREE.HalfFloatType, depthBuffer: false }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: { envMap: { value: null } }, defines: { ENVMAP_TYPE_CUBE_UV: '' },
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `#include <common>
      uniform sampler2D envMap; varying vec2 v;
      #include <cube_uv_reflection_fragment>
      void main() { float gloss = step(.5, v.x), a = (fract(v.x * 2.) - .5) * 6.2831853, b = v.y * 3.14159265; vec3 d = vec3(sin(a) * sin(b), cos(b), cos(a) * sin(b)); gl_FragColor = vec4(textureCubeUV(envMap, d, mix(1., .62, gloss)).rgb, 1.); }`,
  }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad); SKY.uSky.value = rt.texture;
  return (env) => { // env: the sky as the renderer has already filtered it
    const h = env.image.height, m = Math.log2(h) - 2; Object.assign(mat.defines, { CUBEUV_TEXEL_WIDTH: 1 / (3 * Math.max(2 ** m, 112)), CUBEUV_TEXEL_HEIGHT: 1 / h, CUBEUV_MAX_MIP: `${m.toFixed(1)}` });
    mat.uniforms.envMap.value = env; mat.needsUpdate = true; const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was);
  };
}

// Soft shadows normally take sixteen looks at the shadow map for every pixel. Most pixels are nowhere
// near an edge, so look at the four corners and the middle first and stop there if they agree.
const soft = THREE.ShaderChunk.shadowmap_pars_fragment, head = 'uv -= f * texelSize;';
if (soft.includes(head)) {
  const at = soft.indexOf(head), open = soft.indexOf('shadow = (', at), close = soft.indexOf('( 1.0 / 9.0 );', open) + 14, look = (x, y) => `texture2DCompare( shadowMap, uv + vec2( ${x}, ${y} ), shadowCoord.z )`;
  THREE.ShaderChunk.shadowmap_pars_fragment = `${soft.slice(0, open)}shadow = ${look('-dx', '-dy')} + ${look('2. * dx', '-dy')} + ${look('-dx', '2. * dy')} + ${look('2. * dx', '2. * dy')} + ${look('0.', '0.')};
    if ( shadow < .5 || shadow > 4.5 ) shadow *= .2; else ${soft.slice(open, close)}${soft.slice(close)}`;
}

// The edge of a shadow for standard materials, in four looks and not the usual twenty-five. The shadow map is
// fine enough round the ball for that, and outside it nothing is looked up at all.
export const QUICK_SHADOW = `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float quickShadow() {
      vec3 s = vDirectionalShadowCoord[0].xyz; if (s.x < .002 || s.x > .998 || s.y < .002 || s.y > .998 || s.z > 1.) return 1.;
      s.z += directionalLightShadows[0].shadowBias; vec2 size = directionalLightShadows[0].shadowMapSize, p = s.xy * size - .5, c = (floor(p) + .5) / size, f = fract(p), px = 1. / size;
      #define LOOK(x, y) texture2DCompare(directionalShadowMap[0], c + vec2(x, y) * px, s.z)
      return mix(mix(LOOK(0., 0.), LOOK(1., 0.), f.x), mix(LOOK(0., 1.), LOOK(1., 1.), f.x), f.y);
    }
  #else
    float quickShadow() { return 1.; }
  #endif\n`;
const NO_LIGHTS = ['normal_fragment_begin', 'normal_fragment_maps', 'clearcoat_normal_fragment_begin', 'clearcoat_normal_fragment_maps', 'lights_physical_fragment', 'lights_fragment_begin', 'lights_fragment_maps', 'aomap_fragment'];
// Takes the standard lighting out of a shader and puts code in its place, which fills in reflectedLight.
export function relight(s, code) {
  for (const k of NO_LIGHTS) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, ''); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', code);
}
// The stands are big, plain and far off. Light hardly changes across any one piece of them, so it is worked out
// at the corners and only the picture, its bumps and the shadows are done for every pixel. The result is the
// same light the standard material gives. packed: the material has one of our own height-and-bump pictures.
// centroid: on a bar thinner than a pixel these would otherwise be read past its edge, and flash.
export function byCorners(m, packed = false, thin = false) {
  const old = packed ? () => {} : m.onBeforeCompile, key = 'corners' + packed + thin + (packed ? '' : m.onBeforeCompile.toString());
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); Object.assign(s.uniforms, SKY);
    s.vertexShader = `centroid varying vec3 vSoft, vMirror, vSunny, vSheen; centroid varying float vOpen; uniform float roughness, uPixel;\n${SKY_GLSL}${ROOF_GLSL}` + s.vertexShader
      // Rails and trusses are never thinner than about a pixel, or they break up into dots that crawl as you move.
      .replace('#include <begin_vertex>', `#include <begin_vertex>${thin ? '\ntransformed += objectNormal * max(0., distance(cameraPosition, (modelMatrix * vec4(position, 1.)).xyz) * uPixel * .55 - .035);' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec3 at = (modelMatrix * vec4(transformed, 1.)).xyz, n = normalize(mat3(modelMatrix) * objectNormal), eye = normalize(cameraPosition - at); if (dot(n, eye) < 0.) n = -n; // thin sheets are seen from either side
        float r = roughness, nv = clamp(dot(n, eye), 0., 1.), nl = dot(n, uSunDir); vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float k = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y;
        vec3 a = abs(n), along = a.x > .7 && a.y <= .7 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), up = a.y > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); vSunny = vec3(nl, dot(along, uSunDir), dot(up, uSunDir));
        vec2 roof = underRoof(at + n * .05); vOpen = roof.x; vSoft = skyLight(n, 0.) * mix(1., roof.y, clamp(n.y * .6 + .6, 0., 1.)); vMirror = r > .75 ? vSoft : skyLight(normalize(mix(reflect(-eye, n), n, r * r)), step(r, .8));
        vec3 h = normalize(uSunDir + eye); float al = max(r * r, .42), a2 = al * al, nh = clamp(dot(n, h), 0., 1.), l = clamp(nl, 0., 1.), den = nh * nh * (a2 - 1.) + 1.;
        // The sun's glint is kept broad, as one caught at the corner of a thin bar would light up the whole bar.
        vSheen = vec3(vec2(-1.04, 1.04) * k + q.zw, l * .3183099 * a2 / (den * den) * .5 / max(l * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * l * l), 1e-4)); }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `centroid varying vec3 vSoft, vMirror, vSunny, vSheen; centroid varying float vOpen; uniform vec3 uSunColor;\n${QUICK_SHADOW}\nvoid main() {`);
    relight(s, `float nl = ${thin ? 'min(vSunny.x, 1.)' : 'vSunny.x'}; vec3 soft = ${thin ? 'min(vSoft, vec3(1.5))' : 'vSoft'}, sheen = ${thin ? 'clamp(vSheen, 0., 1.)' : 'vSheen'}, mirror = ${thin ? 'min(vMirror, vec3(1.5))' : 'vMirror'};
      ${packed ? `#ifdef USE_NORMALMAP
        vec3 T = vec3(.5, .5, .722); float away = smoothstep(16., 30., length(vViewPosition)); if (away < 1.) T = mix(texture2D(normalMap, vNormalMapUv).xyz, T, away); /* further off the bumps are finer than a pixel */ vec2 tilt = (T.xy * 2. - 1.) * normalScale; diffuseColor.rgb *= .55 + .7 * T.b; nl += dot(tilt, vSunny.yz); soft *= 1. + .35 * tilt.y;
      #endif` : ''}
      float lit = nl > 0. ? quickShadow() * vOpen : 0.; vec3 base = mix(vec3(.04), diffuseColor.rgb, metalnessFactor), own = diffuseColor.rgb * (1. - metalnessFactor);
      reflectedLight.directDiffuse = own * uSunColor * (max(nl, 0.) * lit * .3183099); reflectedLight.indirectDiffuse = own * soft;
      reflectedLight.directSpecular = base * uSunColor * (sheen.z * lit); reflectedLight.indirectSpecular = mirror * (base * sheen.x + sheen.y);`);
  };
  m.customProgramCacheKey = () => key; return m;
}
