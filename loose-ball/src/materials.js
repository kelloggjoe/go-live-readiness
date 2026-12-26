import * as THREE from 'three';
import { ASSETS, file } from './assets.js';

const MAPS = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap'];
const loader = new THREE.TextureLoader(), waiting = [];
export const texturesReady = () => Promise.all(waiting);
const cache = new Map();

function load(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(file(url)));
  return cache.get(url);
}

// Height sits in the blue channel of our normal maps, so z has to be worked out, and
// deep gaps get a little less light.
export function unpack(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec3 T = texture2D(normalMap, vNormalMapUv).xyz; vec3 mapN; mapN.xy = (T.xy * 2. - 1.) * normalScale; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); diffuseColor.rgb *= .55 + .7 * T.b;`);
}

// Makes the PBR material for a slot: placeholder first, HD maps when they arrive.
export function surface(slot, { color = '#fff', map = null, tint = false, ...rest } = {}) {
  const spec = ASSETS[slot] || {};
  const mat = new THREE.MeshStandardMaterial({ color, map, roughness: spec.roughness ?? 0.85, metalness: spec.metalness ?? 0, ...rest });
  if (spec.normalScale) mat.normalScale.setScalar(spec.normalScale);
  for (const key of MAPS) {
    if (!spec[key]) continue;
    waiting.push(load(spec[key]).then((source) => {
      const t = source.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = spec.sharp ?? 8;
      if (key === 'map') { t.colorSpace = THREE.SRGBColorSpace; if (!tint) mat.color.set('#fff'); }
      if (key === 'roughnessMap') mat.roughness = 1;
      if (key === 'metalnessMap') mat.metalness = 1;
      if (spec.tile) t.repeat.setScalar(1 / spec.tile);
      mat[key] = t;
      mat.needsUpdate = true;
    }).catch(() => console.warn(`Texture not found for "${slot}": ${spec[key]}`)));
  }
  if (spec.packed) mat.onBeforeCompile = unpack;
  return mat;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Rescales a box or plane's UVs to metres, so tiled textures keep their size.
export function metreUVs(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (ny > 0.7) uv.setXY(i, p.getX(i), p.getZ(i));
    else if (nx > 0.7) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return geo;
}
