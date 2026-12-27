import * as THREE from 'three';

// Everybody's bones, worked out with plain sums and kept in one table that goes to the graphics card once per
// picture. The usual way sends one table for each player in the middle of drawing, and on a phone every one
// of those makes the graphics chip put down the picture and pick it up again.
// A row of the table is one player: three texels a bone, which place it straight from the model as built.
const ROWS = 128, WIDE = 64, data = new Float32Array(ROWS * WIDE * 4), table = new THREE.DataTexture(data, WIDE, ROWS, THREE.RGBAFormat, THREE.FloatType), free = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i);
table.needsUpdate = true; let from = ROWS, to = -1; // the rows that changed since they were last sent
Object.assign(THREE.ShaderChunk, {
  skinning_pars_vertex: `#ifdef USE_SKINNING
    uniform mat4 bindMatrix; uniform highp sampler2D boneTexture; // bindMatrix only carries the number of the row
    vec4 bone(int k) { int row = int(bindMatrix[0][0] + .5); ivec4 at = ivec4(skinIndex + .5) * 3 + k; return texelFetch(boneTexture, ivec2(at.x, row), 0) * skinWeight.x + texelFetch(boneTexture, ivec2(at.y, row), 0) * skinWeight.y + (skinWeight.z > 0. ? texelFetch(boneTexture, ivec2(at.z, row), 0) * skinWeight.z + texelFetch(boneTexture, ivec2(at.w, row), 0) * skinWeight.w : vec4(0.)); }
  #endif`,
  skinbase_vertex: '#ifdef USE_SKINNING\n vec4 boneX = bone(0), boneY = bone(1), boneZ = bone(2);\n#endif',
  skinnormal_vertex: '#ifdef USE_SKINNING\n objectNormal = vec3(dot(boneX.xyz, objectNormal), dot(boneY.xyz, objectNormal), dot(boneZ.xyz, objectNormal));\n#endif',
  skinning_vertex: '#ifdef USE_SKINNING\n { vec4 q = vec4(transformed, 1.); transformed = vec3(dot(boneX, q), dot(boneY, q), dot(boneZ, q)); }\n#endif',
});

// Sends what has changed, before a picture is drawn. Three.js can only send a whole table, most of which is empty.
export function sendBones(renderer) {
  if (to < 0) return; const gl = renderer.getContext(), mine = renderer.properties.get(table);
  if (mine.__webglTexture === undefined || mine.__version !== table.version) renderer.initTexture(table);
  else {
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, mine.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, WIDE, to - from + 1, gl.RGBA, gl.FLOAT, data, from * WIDE * 4);
  }
  from = ROWS; to = -1;
}

class Turn { constructor() { this.x = this.y = this.z = 0; this.order = 'XYZ'; } set(x, y, z) { this.x = x; this.y = y; this.z = z; } }

// names, parents (by number, always earlier in the list than their children), where each joint sits in its parent,
// and the inverse of how the model was built.
export function rig(names, parent, at, inverse, order) {
  const n = names.length, M = new Float64Array(n * 12), row = free.pop(); if (row === undefined) throw new Error('Too many players');
  const list = names.map((_, i) => ({ rotation: new Turn(), position: new THREE.Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]), matrixWorld: new THREE.Matrix4() }));
  const skeleton = { frame: -1, boneTexture: table, bones: [], boneInverses: [], update() {}, dispose() { if (!this.gone) { this.gone = true; free.push(row); } } };
  const solve = () => {
    for (let q = 0; q < n; q++) {
      const i = order[q], r = list[i].rotation, p = list[i].position, a = Math.cos(r.x), b = Math.sin(r.x), c = Math.cos(r.y), d = Math.sin(r.y), e = Math.cos(r.z), f = Math.sin(r.z); let A, B, C, D, E, F, G, H, I;
      if (r.order === 'XYZ') { A = c * e; B = -c * f; C = d; D = a * f + b * e * d; E = a * e - b * f * d; F = -b * c; G = b * f - a * e * d; H = b * e + a * f * d; I = a * c; }
      else { A = c * e + d * f * b; B = d * e * b - c * f; C = a * d; D = a * f; E = a * e; F = -b; G = c * f * b - d * e; H = d * f + c * e * b; I = a * c; } // YXZ
      const o = i * 12, u = parent[i] * 12;
      if (u < 0) { M[o] = A; M[o + 1] = B; M[o + 2] = C; M[o + 3] = p.x; M[o + 4] = D; M[o + 5] = E; M[o + 6] = F; M[o + 7] = p.y; M[o + 8] = G; M[o + 9] = H; M[o + 10] = I; M[o + 11] = p.z; }
      else for (let k = 0; k < 12; k += 4) { const x = M[u + k], y = M[u + k + 1], z = M[u + k + 2]; M[o + k] = x * A + y * D + z * G; M[o + k + 1] = x * B + y * E + z * H; M[o + k + 2] = x * C + y * F + z * I; M[o + k + 3] = x * p.x + y * p.y + z * p.z + M[u + k + 3]; }
    }
    let t = row * WIDE * 4;
    for (let i = 0; i < n; i++) for (let k = 0, o = i * 12; k < 12; k += 4) { const x = M[o + k], y = M[o + k + 1], z = M[o + k + 2], v = i * 12; data[t++] = x * inverse[v] + y * inverse[v + 4] + z * inverse[v + 8]; data[t++] = x * inverse[v + 1] + y * inverse[v + 5] + z * inverse[v + 9]; data[t++] = x * inverse[v + 2] + y * inverse[v + 6] + z * inverse[v + 10]; data[t++] = x * inverse[v + 3] + y * inverse[v + 7] + z * inverse[v + 11] + M[o + k + 3]; }
    if (row < from) from = row; if (row > to) to = row;
  };
  return {
    bones: Object.fromEntries(names.map((k, i) => [k, list[i]])), skeleton, solve,
    // Where one joint is in the world, for a player whose own matrix is up to date.
    place(name, world) { const i = names.indexOf(name), o = i * 12, e = list[i].matrixWorld.elements, w = world.elements, x = M[o + 3], y = M[o + 7], z = M[o + 11]; e[12] = w[0] * x + w[4] * y + w[8] * z + w[12]; e[13] = w[1] * x + w[5] * y + w[9] * z + w[13]; e[14] = w[2] * x + w[6] * y + w[10] * z + w[14]; },
    attach(mesh) { mesh.skeleton = skeleton; mesh.bindMatrix.identity().elements[0] = row; mesh.updateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld; mesh.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9); },
  };
}
