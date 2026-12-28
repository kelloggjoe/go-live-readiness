import * as THREE from 'three';
import { ballLook, paintLook } from './ball.js';
import { BALL } from './sim.js';
import { canvasTexture } from './materials.js';
import { sound } from './audio.js';
import { length2 } from './gait.js';

// The ball you are using, on show in the shop. Drag it to turn it, and it drops in and bounces when you pick it.
// It is drawn into a corner of the game's own canvas, which is out of sight then, and copied across, so there is
// no second connection to the graphics card.
const R = BALL.r, G = 9;
export function createStand(renderer, stage, box, still) {
  const canvas = box.querySelector('canvas'), ink = canvas.getContext('2d'), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 6), hold = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R * 5, R * 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(128, 128, (c) => { const f = c.createRadialGradient(64, 64, 4, 64, 64, 60); f.addColorStop(0, '#000e'); f.addColorStop(0.35, '#0008'); f.addColorStop(1, '#0000'); c.fillStyle = f; c.fillRect(0, 0, 128, 128); }) }));
  scene.background = new THREE.Color('#101d45'); scene.environmentIntensity = 0.95; const sun = new THREE.DirectionalLight('#fff3e0', 2.6); sun.position.set(-1, 1.7, 1.4); hold.add(mesh); scene.add(sun, hold, floor); cam.position.set(0, R * 2.6, R * 8.4); cam.lookAt(0, R * 1.25, 0);
  let id = '', want = 0, y = 0, v = 0, flat = 0, give = 0, idle = 0, grab = null, dirty = true; const spin = { x: 0, y: 0.7 }, turn = new THREE.Quaternion(), axis = new THREE.Vector3(), was = new THREE.Vector4(), size = new THREE.Vector2();
  mesh.rotation.set(0.45, -0.5, 0.2);
  box.addEventListener('pointerdown', (e) => { if (!id) return; grab = [e.clientX, e.clientY, performance.now()]; box.setPointerCapture(e.pointerId); spin.x = spin.y = 0; });
  box.addEventListener('pointermove', (e) => {
    if (!grab) return; const now = performance.now(), dt = Math.max(0.008, (now - grab[2]) / 1000), k = 5.2 / box.clientWidth, dx = (e.clientX - grab[0]) * k, dy = (e.clientY - grab[1]) * k; rotate(dy, dx); spin.x += (dy / dt - spin.x) * 0.5; spin.y += (dx / dt - spin.y) * 0.5; grab = [e.clientX, e.clientY, now]; dirty = true;
  });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { if (grab && performance.now() - grab[2] > 90) spin.x = spin.y = 0; grab = null; idle = 0; }); // held still before letting go
  function rotate(x, z) { const a = length2(x, z); if (a > 1e-5) mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(x / a, z / a, 0), a)); }
  return {
    // Puts a ball on show. drop: it was just picked.
    async set(next, drop) {
      const mine = ++want; if (next !== id) {
        await paintLook(next, 1024); if (mine !== want) return;
        const look = ballLook('soccer', next, 1024), mat = look.material.clone(); mat.onBeforeCompile = look.material.onBeforeCompile; if (mat.emissiveMap) { mat.emissive.set('#fff'); mat.emissiveIntensity = next === 'lava' ? 1.3 : 0.12; }
        scene.environment = stage.environment; const shown = mesh.material; mesh.geometry = look.geometry; mesh.material = mat; const ready = renderer.compileAsync(scene, cam); if (id) mesh.material = shown;
        await Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); if (mine !== want) { mat.dispose(); return; } mesh.material = mat; id = next; shown.dispose();
      }
      if (drop && !still) { y = R * 5; v = 0; spin.x = 5; spin.y = 2; idle = 0; } dirty = true;
    },
    frame(dt) {
      if (!id) return; const free = !grab;
      if (free) { idle += dt; const slow = Math.exp(-1.5 * dt); spin.x *= slow; spin.y *= slow; if (!still && idle > 0.6) spin.y += (0.7 - spin.y) * Math.min(1, dt * 1.6); if (length2(spin.x, spin.y) > 0.01) { rotate(spin.x * dt, spin.y * dt); dirty = true; } }
      if (y > 0 || v) { v -= G * dt; y += v * dt; dirty = true; if (y <= 0) { y = 0; const hit = -v; if (hit > 0.35) { v = hit * 0.6; give = -Math.min(5.5, hit * 2.2); sound('bounce', { power: hit * 2.6 }); } else v = 0; } }
      if (Math.abs(flat) + Math.abs(give) > 1e-3) { give += (-flat * 620 - give * 17) * Math.min(dt, 0.02); flat += give * Math.min(dt, 0.02); dirty = true; }
      if (!dirty) return; dirty = false;
      const s = 1 + Math.max(-0.24, flat), w = 1 / Math.sqrt(s); hold.scale.set(w, s, w); hold.position.y = y + R * s; const far = 1 + y / R * 0.35; floor.scale.setScalar(far); floor.material.opacity = 1 / far ** 1.6;
      const pr = renderer.getPixelRatio(), big = renderer.getDrawingBufferSize(size), to = Math.round(box.clientWidth * Math.min(2, devicePixelRatio)), px = Math.floor(Math.min(to * 2, big.x, big.y)); if (px < 8) return; // twice the size it is shown at, for smooth edges
      if (canvas.width !== to) { canvas.width = canvas.height = to; ink.imageSmoothingQuality = 'high'; }
      renderer.getViewport(was); renderer.setRenderTarget(null); renderer.setViewport(0, 0, px / pr, px / pr); renderer.setScissor(0, 0, px / pr, px / pr); renderer.setScissorTest(true); renderer.render(scene, cam); renderer.setScissorTest(false); renderer.setViewport(was);
      ink.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, to, to); box.classList.add('live');
    },
    wake() { dirty = true; },
  };
}
