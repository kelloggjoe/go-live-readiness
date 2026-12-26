import * as THREE from 'three';

// Light from the sky, boiled down to one small picture. Grass and crowd are so fine that working
// out full lighting for every pixel is wasted, so they look it up here once per corner instead.
// Left half: soft light by direction. Right half: the glossier light the grass picks up.

const SIZE = 32;
export const SKY = {
  uSky: { value: null }, uSkyPower: { value: 1 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
  uShadow: { value: null }, uShadowAt: { value: new THREE.Matrix4() }, uShadowTexel: { value: 1 / 2048 },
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
