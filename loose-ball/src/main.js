import * as THREE from 'three';
import { Sim, GOAL, PITCH, BALL, MAX_KICKS, SPELLS, REF_RANGE, TD_LINE } from './sim.js';
import { LEVELS as SOCCER, FOOTBALL } from './levels.js';
import { DETAIL } from './assets.js';
import { createStadium } from './stadium.js';
import { createFootballer } from './footballer.js';
import { loadKit } from './people.js';
import { createLens } from './look.js';
import { texturesReady, canvasTexture } from './materials.js';
import { createGadgets } from './gadgets.js';
import { cutHoles } from './holes.js';
import { createBall } from './ball.js';
import { createInput, readInput, releaseAll, hopUsed } from './input.js';
import { startAudio, setMuted, sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('loose-ball:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('loose-ball:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

try { await Promise.race([Promise.all(['Ruckus', 'Ruckus Small', 'Ruckus Text'].map((f) => document.fonts.load(`40px "${f}"`))), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fallback font */ }

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !DETAIL.effects, powerPreference: 'high-performance' }); }
catch { $('play').textContent = 'This game needs WebGL'; throw new Error('WebGL is not available'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
await Promise.all([loadKit('soccer'), loadKit('football')]).catch((e) => { $('play').textContent = 'Could not load. Try again'; $('play').disabled = false; $('play').onclick = () => location.reload(); throw e; });

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 500);
const stadium = createStadium(scene, renderer), gadgets = createGadgets(scene), lens = createLens(renderer);
await texturesReady();
let game = store.get('game', 'soccer') === 'football' ? 'football' : 'soccer', LEVELS, best, ball;

// Red ring: the reach of a kick that is about to land.
const ringGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const flat = (color, opacity) => cutHoles(new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }));
const ringMat = flat('#ff2a2a', 0.95);
const discMat = flat('#ff2a2a', 0.4);
// Referees show their range all the time, in the colour of their spell.
const zoneGeo = new THREE.RingGeometry(0.975, 1, 96).rotateX(-Math.PI / 2);
const zoneMats = Object.fromEntries(Object.entries(SPELLS).map(([k, s]) => [k, [flat(s.color, 0.85), flat(s.color, 0.22)]]));

// Turf thrown up by kicks and slides.
const BITS = 70, bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.022).scale(1, 0.5, 1.6), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1 }), BITS);
bits.frustumCulled = false; bits.castShadow = true; scene.add(bits); for (let i = 0; i < BITS; i++) bits.setColorAt(i, new THREE.Color(i % 3 ? '#4c7a22' : '#3d2816')); // grass and earth
const bit = Array.from({ length: BITS }, () => ({ x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0 })), dummy = new THREE.Object3D(); let nextBit = 0;
function turf(x, z, n, power = 1) {
  for (let i = 0; i < n; i++) Object.assign(bit[nextBit++ % BITS], { x, y: 0.05, z, vx: (Math.random() - 0.5) * 4 * power, vy: (1 + Math.random() * 2.5) * power, vz: (Math.random() - 0.5) * 4 * power });
}

let mode = 'menu'; // menu | game | paused | over
let level = 0, sim, players = [], yaw = 0, shake = 0, roll = 0, excitement = 0, clock = 0, bannerTimer = 0;
function setGame(g) {
  game = g; LEVELS = g === 'football' ? FOOTBALL : SOCCER; best = loadBest(); store.set('game', g);
  if (ball) scene.remove(ball.mesh); ball = createBall(g); scene.add(ball.mesh); stadium.setGame(g); document.body.dataset.game = g;
  for (const k of ['soccer', 'football']) $(k).setAttribute('aria-pressed', k === g);
  $('tagline').firstChild.textContent = g === 'football' ? 'You are the ball, and it is not round. Get over the goal line without getting booted.' : 'You are the ball. Get yourself into the goal before somebody boots you back up the pitch.';
}
const bestKey = () => (game === 'football' ? 'best-football-v2' : 'best-v3');
// Best times are kept by level number. Six levels (24 to 29) were taken out,
// so times saved before that move down to match.
function loadBest() {
  const now = store.get(bestKey(), null); if (now) return now;
  const old = store.get(game === 'football' ? 'best-football' : 'best-v2', {}), moved = {};
  for (const [i, t] of Object.entries(old)) if (i < 24) moved[i] = t; else if (i > 29) moved[i - 6] = t;
  store.set(bestKey(), moved); return moved;
}
const eye = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();

function load(i) {
  level = i; sim = new Sim(LEVELS[i], Math.random, game);
  for (const p of players) { scene.remove(p.view.group, p.ring); p.view.dispose(); }
  players = sim.defenders.map((d, n) => {
    const view = createFootballer(d, n, game), ring = new THREE.Group();
    ring.add(...(d.role === 'ref' ? [new THREE.Mesh(zoneGeo, zoneMats[d.spell][0]), new THREE.Mesh(discGeo, zoneMats[d.spell][1])] : [new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat)])); ring.position.y = 0.03; ring.visible = false;
    scene.add(view.group, ring); return { view, ring };
  });
  stadium.setSky(LEVELS[i].sky); stadium.holes.set(sim.holes); gadgets.set(sim); roll = 0;
  $('slope').hidden = !sim.tilting; excitement = 0;
  snap();
  $('levelName').textContent = LEVELS[i].name; $('kicks').innerHTML = '<i></i>'.repeat(MAX_KICKS);
}

function play(i) {
  load(i); mode = 'game'; releaseAll(); startAudio(); sound('start');
  document.body.dataset.mode = 'game'; $('view').focus(); resize();
  banner(LEVELS[i].name, LEVELS[i].tip, 3.2);
}
function banner(title, sub = '', secs = 1.4) { $('bannerTitle').textContent = title; $('bannerSub').firstChild.textContent = sub; $('banner').classList.add('on'); bannerTimer = secs; }

function menu() {
  load(level); mode = 'menu'; pose(); aimCamera(); eye.copy(want); look.copy(wantLook); document.body.dataset.mode = 'menu';
  $('levels').innerHTML = LEVELS.map((l, i) => `<button id="level${i}" data-i="${i}" aria-pressed="${i === level}" class="${best[i] ? 'won' : ''}" aria-label="${i + 1}. ${l.name}${best[i] ? ', won' : ''}"><i>${i + 1}</i><b>${l.name}</b>${best[i] ? `<u>${best[i].toFixed(1)}</u>` : ''}</button>`).join('');
  const l = LEVELS[level], facts = [`${l.defenders.length} players`, ...(best[level] ? [`your best ${best[level].toFixed(1)} s`] : [])]; $('fixture').innerHTML = `<b>${level + 1}. ${l.name}</b> <span>${facts.join(', ')}. ${l.tip}</span>`;
  resize();
}
// Title picture: the first few defenders bearing down on the ball.
function pose() {
  const refs = sim.defenders.filter((d) => d.role === 'ref'), cast = [...refs.slice(0, 1), ...sim.defenders.filter((d) => d.role === 'chase' || d.role === 'hold')];
  [[1.15, -2.7], [2.9, -5.6], [-1.6, -7.5], [5.5, -9]].forEach(([x, z], i) => {
    const d = cast[i]; if (!d) return;
    const c = Math.cos(yaw), s = Math.sin(yaw); d.x = sim.ball.x + x * c + z * s; d.z = sim.ball.z - x * s + z * c;
    d.heading = Math.atan2(sim.ball.x - d.x, sim.ball.z - d.z); d.vx = Math.sin(d.heading) * 3.4; d.vz = Math.cos(d.heading) * 3.4;
  });
}
function card(title, text, primary, action) {
  mode = 'over'; document.body.dataset.mode = 'over'; releaseAll();
  $('cardTitle').textContent = title; $('cardText').textContent = text; $('primary').textContent = primary; $('primary').onclick = action;
  $('retry').hidden = action === retry; $('primary').focus({ preventScroll: true }); resize();
}
const retry = () => play(level);
function finish() {
  if (sim.phase === 'goal') {
    const t = sim.time, record = !best[level] || t < best[level]; if (record) { best[level] = t; store.set(bestKey(), best); }
    const last = level === LEVELS.length - 1;
    card(last ? 'You did it' : game === 'football' ? 'Touchdown!' : 'Goal!', `${t.toFixed(1)} seconds${record ? ', your best yet' : `, best ${best[level].toFixed(1)}`}. Lives lost: ${MAX_KICKS - sim.kicksLeft}. Nutmegs: ${sim.nutmegs}.`, last ? 'Back to menu' : `Next: ${LEVELS[level + 1].name}`, last ? menu : () => play(level + 1));
  } else card('Out of lives', LEVELS[level].tip, 'Try again', retry);
}
function pause(on) {
  if (on && mode === 'game') { mode = 'paused'; document.body.dataset.mode = 'paused'; releaseAll(); $('resume').focus({ preventScroll: true }); }
  else if (!on && mode === 'paused') { mode = 'game'; document.body.dataset.mode = 'game'; $('view').focus(); }
}

let muted = store.get('muted', false);
function mute(m) { muted = m; setMuted(m); store.set('muted', m); $('mute').textContent = m ? 'Sound off' : 'Sound on'; }
mute(muted);

$('levels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { level = +b.dataset.i; menu(); $('level' + level).focus(); } });
for (const g of ['soccer', 'football']) $(g).onclick = () => { setGame(g); menu(); $(g).focus(); };
$('play').onclick = () => play(level); $('retry').onclick = retry; $('resume').onclick = () => pause(false); $('pauseRetry').onclick = retry;
$('pause').onclick = () => pause(true); $('mute').onclick = () => mute(!muted);
for (const b of document.querySelectorAll('[data-menu]')) b.onclick = menu;
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'game');
  if (e.code === 'KeyM') mute(!muted);
  if (e.code === 'KeyR' && mode !== 'menu') retry();
});
addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
createInput({ pad: $('pad'), stick: $('stick'), hop: $('hop'), boost: $('boostBtn') }, () => mode === 'game');

let ratio = Math.min(devicePixelRatio, DETAIL.maxPixelRatio);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); lens.resize();
  camera.aspect = w / h;
  // Centre the scene in the space above whichever panel is open.
  const panel = mode === 'menu' ? document.querySelector('.foot') : mode === 'over' ? $('over') : null, cover = panel ? Math.min(panel.offsetHeight, h * 0.8) : 0;
  if (cover) camera.setViewOffset(w, h, 0, cover / 2 + (mode === 'over' ? h * 0.07 : 0), w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const HANDLERS = {
  kicked(e) { shake = 1; turf(e.x, e.z, 26, 1.3); banner(e.by === 'keeper' ? 'Saved!' : e.by === 'mower' ? 'Mown down!' : e.drag ? 'Dragged back!' : game === 'football' ? 'Punted!' : 'Kicked away!', sim.kicksLeft ? `${sim.kicksLeft} ${sim.kicksLeft === 1 ? 'life' : 'lives'} left` : ''); },
  nutmeg() { banner('Nutmeg!', 'Burst refilled', 1); },
  goal() { excitement = 1; banner(game === 'football' ? 'Touchdown!' : 'Goal!', '', 1.8); },
  squash(e) { turf(e.x, e.z, 14); },
  sprint() { if (bannerTimer <= 0) banner('Sprinter!', '', 0.7); },
  spotted() { if (bannerTimer <= 0) banner('Spotted!', '', 0.7); },
  post() { shake = 0.3; banner('Off the post!', '', 0.9); },
  hop() { hopUsed(); },
  fall() { banner('Down you go!', '', 1.2); },
  respawn() { banner('Back on the pitch', `${sim.kicksLeft} ${sim.kicksLeft === 1 ? 'life' : 'lives'} left`, 1.2); },
  dropped() { banner('Man down!', 'One fewer to dodge', 1); },
  collapse(e) { shake = Math.max(shake, 0.55); turf(e.x, e.z, 20, 1.6); },
  spell(e) { banner(SPELLS[e.kind].name, SPELLS[e.kind].hint, 1.4); },

};

// Jump the camera straight to where it wants to be.
function snap() { yaw = wantYaw(); aimCamera(); eye.copy(want); look.copy(wantLook); }
// Football can score anywhere on the line, so its camera looks straight upfield.
const wantYaw = () => (game === 'football' ? THREE.MathUtils.clamp(sim.ball.x * 0.008, -0.3, 0.3) : THREE.MathUtils.clamp(Math.atan2(sim.ball.x, sim.ball.z - GOAL.z + 8), -1.25, 1.25));
const EDGE_X = PITCH.halfW + PITCH.apron - 0.3, EDGE_Z = PITCH.halfL + PITCH.apron - 0.3;
function aimCamera() {
  const b = sim.ball, y = Math.max(-0.4, b.y), menuView = mode === 'menu', dist = menuView ? 2.1 : 3.3, a = yaw + (menuView ? Math.sin(clock * 0.25) * 0.12 : 0);
  want.set(b.x + Math.sin(a) * dist, (menuView ? 0.5 : 1.25) + y * 0.55, b.z + Math.cos(a) * dist);
  want.x = THREE.MathUtils.clamp(want.x, -EDGE_X, EDGE_X); want.z = Math.min(want.z, EDGE_Z); // stay out of the stands
  wantLook.set(b.x - Math.sin(a) * 4, (menuView ? 0.7 : 0.55) + y * 0.5, b.z - Math.cos(a) * 4);
}

function follow(dt) {
  const b = sim.ball, target = wantYaw();
  yaw += (target - yaw) * (1 - Math.exp(-3 * dt)); aimCamera();
  const k = 1 - Math.exp(-(sim.phase === 'kicked' ? 5 : 14) * dt); eye.lerp(want, k); look.lerp(wantLook, k);
  shake = Math.max(0, shake - dt * 2.4); const s = calm ? 0 : shake * shake * 0.12;
  camera.position.set(eye.x + (Math.random() - 0.5) * s, eye.y + (Math.random() - 0.5) * s, eye.z); camera.lookAt(look);
  // Tipping the camera one way looks just like tipping the stadium the other.
  const sx = sim.slope.x, sz = sim.slope.z, side = sx * Math.cos(yaw) - sz * Math.sin(yaw), back = sx * Math.sin(yaw) + sz * Math.cos(yaw);
  if (sim.tilting) { roll += (side * 0.036 - roll) * (1 - Math.exp(-5 * dt)); if (!calm) { camera.rotateZ(roll); camera.rotateX(back * 0.012); }
    $('slopeDot').style.transform = `translate(${side * 4.4}px,${back * 4.4}px)`; }
  const fov = (camera.aspect < 0.8 ? 74 : 62) + (sim.bursting && !calm ? 9 : 0);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-8 * dt)); camera.updateProjectionMatrix(); }
}

const arrows = $('arrows'), local = new THREE.Vector3();
function warn() { // arrows for defenders the camera cannot see
  const show = mode === 'game' && sim.phase === 'play'; let html = '';
  if (show) for (const d of sim.defenders) {
    if (d.state === 'fallen') continue;
    const dist = Math.hypot(d.x - sim.ball.x, d.z - sim.ball.z); if (dist > 10) continue;
    local.set(d.x, 1, d.z).project(camera); const inView = local.z < 1 && Math.abs(local.x) < 1.02; if (inView) continue;
    const rx = d.x - sim.ball.x, rz = d.z - sim.ball.z, x = rx * Math.cos(yaw) - rz * Math.sin(yaw), y = rx * Math.sin(yaw) + rz * Math.cos(yaw);
    const l = Math.hypot(x, y) || 1, a = Math.atan2(y, x);
    html += `<i class="${d.dash > 0 ? 'fast' : dist < 5 ? 'near' : ''}" style="left:${50 + (x / l) * 44}%;top:${50 + (y / l) * 36}%;transform:rotate(${a}rad) scale(${1.5 - dist / 18})"></i>`;
  }
  if (arrows.innerHTML !== html) arrows.innerHTML = html;
}

// Soft dark patches where feet and the ball meet the grass, which the sun's shadow alone does not give.
const spot = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), touch = new THREE.InstancedMesh(spot, cutHoles(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: '#000', opacity: 0.62, alphaMap: canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#999'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) })), 110); touch.frustumCulled = false; touch.renderOrder = 1; scene.add(touch);
const foot = new THREE.Vector3();
function shadows() {
  let n = 0; const put = (x, y, z, size) => { if (n >= 110) return; const s = size * (1 + Math.max(0, y) * 1.6), k = Math.max(0.001, 1 - Math.max(0, y) * 2.2); dummy.position.set(x, 0.012 + n * 0.00004, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(k < 0.05 ? 0.0001 : s); dummy.updateMatrix(); touch.setMatrixAt(n++, dummy.matrix); };
  if (!sim.falling) put(sim.ball.x, sim.ball.y - BALL.r, sim.ball.z, 0.4);
  for (const { view } of players) { if (view.group.position.distanceToSquared(camera.position) > 900 || view.group.position.y < -0.05) continue; for (const b of view.feet) { b.getWorldPosition(foot); put(foot.x, foot.y - 0.1, foot.z, 0.46); } }
  dummy.scale.setScalar(1); touch.count = n; touch.instanceMatrix.needsUpdate = true;
}

function hud() {
  const pips = $('kicks').children; for (let i = 0; i < pips.length; i++) pips[i].className = i < sim.kicksLeft ? '' : 'gone';
  $('distance').textContent = Math.max(0, game === 'football' ? (sim.ball.z - TD_LINE) / 0.87 : sim.ball.z - GOAL.z).toFixed(0); $('unit').textContent = game === 'football' ? 'yards to go' : 'm to goal'; $('time').textContent = sim.time.toFixed(1);
  $('boostFill').style.transform = `scaleX(${sim.boost})`; $('boost').classList.toggle('winded', sim.winded || sim.spell?.kind === 'heavy');
  const s = sim.spell; $('curse').hidden = !s;
  if (s) { $('curse').style.setProperty('--c', SPELLS[s.kind].color); $('curseName').textContent = SPELLS[s.kind].name; $('curseFill').style.transform = `scaleX(${Math.max(0, s.t / s.secs)})`; }
  const m = ball.mesh.material; if (s) { m.emissive.set(SPELLS[s.kind].color); m.emissiveIntensity = 0.55; } else { m.emissive.set('#fff'); m.emissiveIntensity = sim.dark ? 0.14 : 0; }
}

function advance(dt) {
  const i = readInput(dt), c = Math.cos(yaw), s = Math.sin(yaw);
  const input = { x: i.x * c - i.y * s, z: -i.x * s - i.y * c, boost: i.boost, hop: i.hop && mode === 'game' };
  for (spare += dt; spare >= STEP; spare -= STEP) sim.step(STEP, input);
  for (const e of sim.events) { sound(e.type); HANDLERS[e.type]?.(e); } sim.events.length = 0;
  if (mode === 'game' && ((sim.phase === 'goal' && sim.phaseTime > 1.8) || (sim.phase === 'lost' && sim.phaseTime > 1))) finish();
}

const STEP = 1 / 120; let last = performance.now(), spare = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (mode !== 'paused') {
    clock += dt;
    if (mode !== 'menu') {
      advance(dt);
    }
    draw(dt);
  }
  lens.hurt += ((mode === 'game' && sim.phase === 'kicked' ? 1 : 0) - lens.hurt) * Math.min(1, dt * 6); lens.render(scene, camera, clock);
  // Drop the resolution a step if the machine cannot keep up.
  if (mode === 'game' && raw < 0.25) { frames++; slow += raw; if (frames === 90) { if (slow / 90 > 1 / 42) { if (ratio > 1) { ratio = Math.max(1, ratio * 0.8); resize(); } else if (lens.on && slow / 90 > 1 / 30) { lens.on = false; resize(); } else if (ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.85); resize(); } } frames = slow = 0; } }
}

function draw(dt) {
  ball.update(sim.ball, dt); follow(dt); stadium.holes.update(sim.holes); gadgets.update(sim, dt, clock);
  sim.defenders.forEach((d, i) => {
    const { view, ring } = players[i]; view.update(d, dt, camera);
    const winding = d.state === 'windup' || d.state === 'crouch'; ring.visible = winding;
    if (winding) { ring.position.set(d.x, 0.03, d.z); ring.scale.setScalar(d.reach); ring.children[1].scale.setScalar(Math.min(1, d.t / (d.state === 'crouch' ? 0.34 : d.windup))); }
    if (d.role === 'ref') {
      const casting = d.state === 'cast'; ring.visible = d.state !== 'fallen'; ring.position.set(d.x, 0.025, d.z); ring.scale.setScalar(REF_RANGE);
      ring.children[1].visible = casting; ring.children[1].scale.setScalar(Math.min(1, d.t / 1.1) || 0.01);
    }
    if (d.dash > 0 && Math.random() < 0.25) turf(d.x, d.z, 1, 0.6);
    if (d.state === 'slide' && Math.random() < 0.5) turf(d.x, d.z, 1, 0.8);
    // Does this player stand between the camera and the ball?
    const bx = sim.ball.x - eye.x, bz = sim.ball.z - eye.z, t = ((d.x - eye.x) * bx + (d.z - eye.z) * bz) / (bx * bx + bz * bz);
    view.setGhost(mode !== 'menu' && t > -0.25 && t < 0.93 && Math.hypot(eye.x + bx * t - d.x, eye.z + bz * t - d.z) < 0.55);
  });
  bit.forEach((p, i) => { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.y * 9, i, p.x * 5); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); });
  bits.instanceMatrix.needsUpdate = true;
  stadium.update(sim.ball, clock, calm ? 0 : Math.max(excitement, 0.04), dt); shadows();
  if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').classList.remove('on');
  hud(); warn();
}

// Keep the chosen level when a new version of the page is published.
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ level, game }));
const begin = (d) => { setGame(d?.game ?? game); level = LEVELS[d?.level] ? d.level : Math.min(LEVELS.length - 1, Object.keys(best).length); menu(); $('play').disabled = false; $('play').textContent = 'Kick off'; requestAnimationFrame(frame); };
if (hot?.ready) hot.ready(begin); else begin();

// Handy in the browser console: looseBall.sim, looseBall.play(2).
// skipTo(test) runs the game without drawing until test(sim) is true.
const skipTo = (test, limit = 20) => { for (let t = 0; t < limit; t += 1 / 60) { if (test(sim) || mode !== 'game') return true; clock += 1 / 60; advance(1 / 60); draw(1 / 60); } return false; };
window.looseBall = { lens, stage: scene, get sim() { return sim; }, get mode() { return mode; }, play, skipTo, setGame, camera, renderer, players: () => players };
