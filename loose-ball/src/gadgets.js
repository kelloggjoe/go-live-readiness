import * as THREE from 'three';
import { PAD, PORTAL_R, TORCH } from './sim.js';
import { cutHoles } from './holes.js';
import { surface } from './materials.js';

// Draws the extras a level can have: trampolines, decoys, portals, mowers, torches.
const PORTAL_COLORS = ['#ff4fd0', '#35e0ff', '#ffd21f', '#7dff5a', '#ff8a2b', '#a58bff', '#ffffff'];
const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide });

function beam() { // a torch beam on the grass, bright near the player and fading out
  const pos = [0, 0, 0], col = [1, 1, 1, 0.75], idx = [], N = 14, R = 5;
  for (let r = 1; r <= R; r++) for (let i = 0; i <= N; i++) {
    const a = (i / N * 2 - 1) * TORCH.half, d = (r / R) * TORCH.range;
    pos.push(Math.sin(a) * d, 0, Math.cos(a) * d); col.push(1, 1, 1, 0.75 * (1 - (r / R) * 0.75) * (Math.abs(i / N * 2 - 1) > 0.95 ? 0.6 : 1));
    const n = 1 + (r - 1) * (N + 1) + i; if (i === N) continue;
    if (r === 1) idx.push(0, n, n + 1); else idx.push(n - N - 1, n, n + 1, n - N - 1, n + 1, n - N);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

export function createGadgets(scene) {
  const root = new THREE.Group(); scene.add(root);
  const box = new THREE.BoxGeometry(1, 1, 1), tyre = new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2), beamGeo = beam();
  const M = {
    mat: new THREE.MeshStandardMaterial({ color: '#15171d', roughness: 0.7 }), rim: new THREE.MeshStandardMaterial({ color: '#1f6bff', roughness: 0.4, emissive: '#1f6bff', emissiveIntensity: 0.35 }), arrow: lit('#ffd21f'),
    paint: surface('mower', { color: '#ffb81f', roughness: 0.4 }), dark: new THREE.MeshStandardMaterial({ color: '#1b1d22' }), shirt: new THREE.MeshStandardMaterial({ color: '#2d6b46' }), skin: new THREE.MeshStandardMaterial({ color: '#c98f68' }), steel: new THREE.MeshStandardMaterial({ color: '#c5ccd6', roughness: 0.3 }),
    lane: cutHoles(new THREE.MeshBasicMaterial({ color: '#d8ff9a', transparent: true, opacity: 0.2, depthWrite: false })), lamp: lit('#fff6c8'),
    beam: cutHoles(new THREE.MeshBasicMaterial({ color: '#ffe9a0', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    alarm: cutHoles(new THREE.MeshBasicMaterial({ color: '#ff3b2b', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
  };
  const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = !mat.transparent; parent.add(o); return o; };
  let pads = [], portals = [], mowers = [], decoys = [], beams = [], made = [];
  const own = (geo) => { made.push(geo); return geo; };

  function mower() {
    const g = new THREE.Group(), body = 0.42;
    add(g, box, M.steel, 0, 0.18, 0.75, 1.9, 0.22, 0.75); add(g, tyre, M.dark, 0, 0.16, 1.1, 0.8, 0.13, 0.13); // the cutters
    add(g, box, M.paint, 0, body + 0.12, 0.35, 0.8, 0.42, 1.0); add(g, box, M.paint, 0, body, -0.5, 1.0, 0.3, 0.9); add(g, box, M.dark, 0, body + 0.32, -0.55, 0.6, 0.12, 0.5); add(g, box, M.dark, 0, body + 0.6, -0.82, 0.6, 0.55, 0.1);
    for (const s of [-1, 1]) { add(g, tyre, M.dark, s * 0.56, 0.36, -0.55, 0.24, 0.36, 0.36); add(g, tyre, M.dark, s * 0.46, 0.22, 0.3, 0.16, 0.22, 0.22); add(g, own(new THREE.SphereGeometry(0.07, 10, 8)), M.lamp, s * 0.25, 0.62, 0.86); }
    add(g, own(new THREE.CapsuleGeometry(0.2, 0.32, 4, 12)), M.shirt, 0, 1.2, -0.5); add(g, own(new THREE.SphereGeometry(0.14, 16, 12)), M.skin, 0, 1.68, -0.48);
    add(g, own(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16)), M.shirt, 0, 1.79, -0.48); add(g, box, M.shirt, 0, 1.75, -0.32, 0.24, 0.02, 0.2);
    const wheel = add(g, own(new THREE.TorusGeometry(0.17, 0.025, 8, 20)), M.dark, 0, 1.05, 0.02); wheel.rotation.x = -0.9;
    for (const s of [-1, 1]) { const arm = add(g, own(new THREE.CapsuleGeometry(0.05, 0.4, 3, 8)), M.shirt, s * 0.2, 1.2, -0.24); arm.rotation.x = 1.2; }
    return g;
  }

  return {
    set(sim, decoyMesh) {
      root.clear(); for (const g of made) g.dispose(); made = [];
      pads = sim.pads.map((p) => {
        const g = new THREE.Group(); g.position.set(p.x, 0, p.z); root.add(g);
        const bed = add(g, own(new THREE.CylinderGeometry(PAD.r * 0.86, PAD.r * 0.86, 0.02, 32)), M.mat, 0, 0.05, 0); const rim = add(g, own(new THREE.TorusGeometry(PAD.r * 0.93, 0.1, 10, 40)), M.rim, 0, 0.07, 0); rim.rotation.x = Math.PI / 2;
        const arrow = new THREE.Group(); g.add(arrow); for (const y of [0, 0.32]) { const c = add(arrow, own(new THREE.ConeGeometry(0.2, 0.22, 4)), M.arrow, 0, y, 0); c.castShadow = false; }
        return { p, bed, rim, arrow };
      });
      portals = sim.portals.map((p) => {
        const color = PORTAL_COLORS[p.pair % PORTAL_COLORS.length], g = new THREE.Group(); g.position.set(p.x, PORTAL_R, p.z); root.add(g);
        add(g, own(new THREE.TorusGeometry(PORTAL_R, 0.09, 12, 48)), lit(color), 0, 0, 0);
        const swirl = add(g, own(new THREE.RingGeometry(0.02, PORTAL_R, 40, 5)), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 } },
          vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform vec3 c; uniform float t; varying vec2 p; void main(){ float r = length(p) / ${PORTAL_R}, a = atan(p.y, p.x); float s = .5 + .5 * sin(a * 3. + r * 9. - t * 5.); gl_FragColor = vec4(mix(c * .25, c + .25, s * r), .55 + .4 * s);\n#include <colorspace_fragment>\n}`,
        }), 0, 0, 0);
        swirl.castShadow = false;
        const pool = add(g, own(new THREE.CircleGeometry(1.5, 32)), lit(color, 0.25), 0, 0.03 - PORTAL_R, 0); pool.rotation.x = -Math.PI / 2; return { g, swirl };
      });
      mowers = sim.mowers.map((m) => {
        const lane = add(root, own(new THREE.PlaneGeometry(2.1, m.len + 2.4).rotateX(-Math.PI / 2)), M.lane, (m.x0 + m.x1) / 2, 0.012, (m.z0 + m.z1) / 2); lane.rotation.y = Math.atan2(m.x1 - m.x0, m.z1 - m.z0);
        const g = mower(); root.add(g); return g;
      });
      decoys = sim.decoys.map(() => { const o = decoyMesh(); root.add(o.mesh); return o; });
      beams = sim.dark ? sim.defenders.filter((d) => d.role !== 'keeper' && d.role !== 'ref').map((d) => { const o = add(root, beamGeo, M.beam, 0, 0.035, 0), lamp = add(root, own(new THREE.SphereGeometry(0.07, 10, 8)), M.lamp, 0, 1, 0); return { d, o, lamp }; }) : [];
    },
    update(sim, dt, time, cam) {
      for (const { p, bed, rim, arrow } of pads) {
        p.hit += dt; const k = Math.exp(-p.hit * 5) * Math.cos(p.hit * 26); bed.position.y = 0.05 + k * 0.22; rim.scale.setScalar(1 + k * 0.05);
        arrow.position.y = 0.75 + ((time * 0.9) % 1) * 0.5; arrow.rotation.y = time * 1.5;
      }
      for (const { g, swirl } of portals) { swirl.material.uniforms.t.value = time; g.rotation.y = Math.atan2(cam.x - g.position.x, cam.z - g.position.z); }
      sim.mowers.forEach((m, i) => { mowers[i].position.set(m.x, Math.abs(Math.sin(time * 30)) * 0.012, m.z); mowers[i].rotation.y = m.heading; });
      sim.decoys.forEach((o, i) => { decoys[i].mesh.visible = !o.gone; decoys[i].update(o, dt); });
      for (const { d, o, lamp } of beams) {
        const s = Math.sin(d.heading), c = Math.cos(d.heading), up = d.state !== 'fallen' && d.state !== 'getup' && d.state !== 'slide'; o.visible = lamp.visible = up;
        o.position.set(d.x + s * 0.3, 0.035, d.z + c * 0.3); o.rotation.y = d.heading; o.material = d.alert > 0 ? M.alarm : M.beam;
        lamp.position.set(d.x + s * 0.32 - c * 0.2, 1.05, d.z + c * 0.32 + s * 0.2);
      }
    },
  };
}
