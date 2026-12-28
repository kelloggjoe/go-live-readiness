import * as THREE from 'three';
import { Sim, GOAL, PITCH, BALL, MAX_KICKS, SPELLS, POWERS, TD_LINE } from './sim.js';
import { LEVELS as SOCCER, LESSON, isBoss, arcadeRound } from './levels.js';
import { S, store, pick, save, starTotal, unlocked, myBall } from './saved.js';
import { SHELF } from './balls.js';
import { award, news, icon, watchMatch, watchRound, watch, saw, wonSeason } from './trophies.js';
import { createCoach } from './coach.js';
import { powerIcon } from './powers.js';
import { $, still, starRow, draw as drawScreen, home, options, ready, waiting } from './menu.js';
import { DETAIL } from './assets.js';
import { createStadium } from './stadium.js';
import { createFootballer, allShapes } from './footballer.js';
import { loadKit } from './people.js';
import { createLens } from './look.js';
import { SKY } from './light.js';
import { texturesReady, canvasTexture, sharpen } from './materials.js';
import { createGadgets } from './gadgets.js';
import { cutHoles } from './holes.js';
import { createBall, ballLook, paintLook } from './ball.js';
import { createStand } from './stand.js';
import { tally } from './tally.js';
import { createBetween } from './between.js';
import { createTape, pace as replayPace, FROM, TO } from './replay.js';
import { createInput, readInput, releaseAll, hopUsed } from './input.js';
import { change } from './motion.js';
import { startAudio, sound, step, rolling } from './audio.js';
import { length2 } from './gait.js';

let calm = still;
const tape = createTape(), again = { on: false, done: false, at: 0, rate: 1, shown: 0, cam: null, hit: false }; let intro = 0, tick = 0; // again: the goal being shown again. intro: seconds left of the look round the ground
const people = loadKit('soccer'); people.catch(() => {}); // on its way while the fonts load
try { await Promise.race([Promise.all(['Ruckus', 'Ruckus Small', 'Ruckus Text'].map((f) => document.fonts.load(`40px "${f}"`))), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fallback font */ }

let renderer;
try { // the engine would ask for a see-through canvas, which the browser then has to blend with the page behind it
  const canvas = $('view'), context = canvas.getContext('webgl2', { alpha: false, antialias: !DETAIL.effects, powerPreference: 'high-performance' }) ?? undefined; renderer = new THREE.WebGLRenderer({ canvas, context, antialias: !DETAIL.effects, powerPreference: 'high-performance' });
}
catch { throw Object.assign(new Error('WebGL is not available'), { shown: 'This game needs WebGL, which this browser has turned off.' }); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.debug.checkShaderErrors = location.search.includes('check'); // asking about errors makes every shader wait
await people;

const breathe = () => new Promise((r) => setTimeout(r)); // lets the menus have a turn
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 500);
const lens = createLens(renderer), stadium = await createStadium(scene, renderer, breathe); await breathe();
const gadgets = createGadgets(scene); ballLook('soccer', myBall()); // painted while the pictures are still on their way
await texturesReady(); await breathe();
let game = S.game, ball;
// Arcade: one more defender after every goal. S.far is the furthest round reached.
let goalSide = 1; // which way the camera swings to watch the net
let round = 1, newFar = false, plan;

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
bits.frustumCulled = false; bits.castShadow = true; bits.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); scene.add(bits); for (let i = 0; i < BITS; i++) bits.setColorAt(i, new THREE.Color(i % 3 ? '#4c7a22' : '#3d2816')); // grass and earth
const bit = Array.from({ length: BITS }, () => ({ x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0 })), dummy = new THREE.Object3D(); let nextBit = 0;
function turf(x, z, n, power = 1) {
  for (let i = 0; i < n; i++) Object.assign(bit[nextBit++ % BITS], { x, y: 0.05, z, vx: (Math.random() - 0.5) * 4 * power, vy: (1 + Math.random() * 2.5) * power, vz: (Math.random() - 0.5) * 4 * power });
}

let mode = 'menu'; // menu | game | paused | over
const gone = []; let lost = false, warming = 0, cardAt = 0, spare = 0, sim, players = [], yaw = 0, shake = 0, roll = 0, excitement = 0, clock = 0, bannerTimer = 0;
async function setGame(g) {
  if (g === 'football') await loadKit(g); // not in the menu for now, so only fetched when asked for
  game = g; if (S.game !== g) pick(g);
  setBall(); stadium.setGame(g); document.body.dataset.game = g;
  $('tagline').firstChild.textContent = g === 'football' ? 'You are the ball, and it is not round. Get over the goal line without getting booted.' : 'You are the ball. Get yourself into the goal before somebody boots you back up the pitch.';
}
// The ball you roll as. pickBall: a new one from the shelf, painted in the background, or by load() if a match starts first.
async function pickBall() { await paintLook(myBall()); if (mode === 'menu' && ball.id !== myBall()) setBall(); }
function setBall() {
  const id = myBall(); if (ball) { scene.remove(ball.mesh); ball.mesh.material.dispose(); } ball = createBall(game, id); ball.id = id; scene.add(ball.mesh);
}
const eye = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();

// Full-size pictures are swapped in where a slow frame does not show: behind the menus, or as a match is laid out.
const swaps = []; const sharper = () => { const s = swaps.shift(); if (s) { for (const t of s.swap()) renderer.initTexture(t); s.done(); } };
let plays = 0; // goes up with every match started
function load(i) {
  plays++; spare = 0; sharper(); if (game === 'soccer' && ball.id !== myBall()) setBall(); tape.clear(); again.on = again.done = false; intro = 0; delete document.body.dataset.film;
  S.level = i; plan = S.lesson ? LESSON : S.arcade ? arcadeRound(round, game) : S.levels[i]; sim = new Sim(plan, Math.random, game);
  // Anyone who looks the same as last time stays, so trying again starts at once. The rest are thrown away
  // after the next picture, so that new players can take over their shaders.
  const were = players; players = sim.defenders.map((d, n) => {
    const like = `${game} ${d.role} ${d.spell} ${!!d.sprint} ${d.boss} ${d.gk}`, old = were[n]; if (old?.like === like) { were[n] = null; old.view.reset(); old.ring.visible = false; return old; }
    const view = createFootballer(d, n, game), ring = new THREE.Group();
    ring.add(...(d.role === 'ref' ? [new THREE.Mesh(zoneGeo, zoneMats[d.spell][0]), new THREE.Mesh(discGeo, zoneMats[d.spell][1])] : [new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat)])); ring.position.y = 0.03; ring.visible = false;
    scene.add(view.group, ring); return { view, ring, like };
  });
  for (const p of were) if (p) { scene.remove(p.view.group, p.ring); gone.push(p.view); }
  stadium.setSky(plan.sky); stadium.holes.set(sim.holes); stadium.turf.setHoles(sim.holes.length > 0); gadgets.set(sim); roll = 0;
  $('slope').hidden = !sim.tilting; $('skipLesson').hidden = !S.lesson; $('kicks').hidden = !!S.lesson; coach.stop(); watchMatch(!S.arcade || round === 1); excitement = 0;
  snap(); ball.clean();
  $('levelName').textContent = plan.name; $('kicks').innerHTML = '<i></i>'.repeat(MAX_KICKS); $('stars').hidden = S.arcade && !S.lesson; $('stars').innerHTML = starRow(0); shownBoost = 1; charge = fill = hold = 0; $('sparks').replaceChildren(); freeze = 0; document.body.dataset.impact = ''; delete document.body.dataset.scored; gasped = 0; $('boost').classList.remove('fed'); $('boostBtn').classList.remove('fed');
}

// The first time you come to a match the camera sweeps down from the stand before the whistle. Never on a retry.
const INTRO = 2.5, seen = new Set(store.get('seen', []));
function firstLook() {
  if (S.lesson) return false; const key = S.arcade ? 'arcade' : plan.name; if (still || game === 'football' || (S.arcade ? round > 1 : S.best[S.level]) || seen.has(key)) return false;
  seen.add(key); store.set('seen', [...seen]); return true;
}
function kickOffNow() { intro = 0; giantLit(); delete document.body.dataset.film; sound('start'); }
// Any key or touch skips the sweep or the replay.
function skip() { if (intro > 0) { kickOffNow(); snap(); return true; } if (again.on && again.shown > 0.3) { endReplay(); return true; } return false; }

function startReplay() {
  again.on = true; again.at = FROM; again.shown = 0; again.hit = false; again.cam = pickCam(); document.body.dataset.film = 'replay'; rolling(0);
  for (const { view } of players) view.reset(); for (let i = 12; i > 0; i--) { tape.show(sim, FROM - i / 60); sim.defenders.forEach((d, n) => players[n].view.update(d, 1 / 60, camera, null, sim.ball, i > 1)); } // so that everyone is in full stride from the first picture
}
function endReplay() { again.on = false; again.done = true; tape.restore(sim); delete document.body.dataset.film; for (const { view } of players) view.reset(); snap(); }

function play(i) {
  if (tier > pace.lowest && !pace.fixed && !pace.before) setTier(tier - 1); pace.rest = 0.6; pace.n = pace.sum = pace.worst = pace.next = pace.quick = pace.before = 0;
  load(i); mode = 'game'; for (const p of pows.splice(0)) p.el.remove(); $('banner').classList.remove('on'); releaseAll(); startAudio(); if (firstLook()) { intro = INTRO; document.body.dataset.film = 'intro'; } else sound('start');
  document.body.dataset.mode = 'game'; $('view').focus(); resize();
}
// Arcade rounds follow straight on from each other, and your lives have to last the whole run.
function playRound(n, lives = MAX_KICKS) {
  if (n === 1) newFar = false; round = n; if (n > S.far) { S.far = n; newFar = true; store.set(`arcade-${game}`, S.far); }
  play(S.level); sim.kicksLeft = lives; watchRound(n);
}
// The first time anyone plays, a short warm-up comes first. next: what they had asked for.
const coach = createCoach($('coach'), { stick: $('stick'), hop: $('hop'), boostBtn: $('boostBtn') });
const green = () => game === 'soccer' && !store.get('taught', false) && !Object.keys(S.best).length && S.far <= 1;
function warmUpFirst(next) { S.lesson = next; store.set('taught', true); play(S.level); coach.start(); }
function lessonOver() { const next = S.lesson; S.lesson = null; coach.stop(); if (next) change('kick', next, still); }
const start = () => (S.lesson ? warmUpFirst(S.lesson) : green() ? warmUpFirst(start) : S.arcade ? playRound(1) : play(S.level));
function banner(title, sub = '', secs = 1.4) { $('bannerTitle').textContent = title; $('bannerSub').firstChild.textContent = sub; $('banner').classList.add('on'); bannerTimer = secs; }

// Back to the menus, with the chosen match laid out behind them.
function show(screen) { lay(); drawScreen(screen); resize(); }
function lay() { S.arcade = false; S.lesson = null; round = 1; load(S.level); mode = 'menu'; pose(); aimCamera(); eye.copy(want); look.copy(wantLook); }
// Title picture: the first few defenders bearing down on the ball.
function pose() {
  const refs = sim.defenders.filter((d) => d.role === 'ref'), cast = [...refs.slice(0, 1), ...sim.defenders.filter((d) => d.role === 'chase' || d.role === 'hold')];
  [[1.15, -2.7], [2.9, -5.6], [-1.6, -7.5], [5.5, -9]].forEach(([x, z], i) => {
    const d = cast[i]; if (!d) return;
    const c = Math.cos(yaw), s = Math.sin(yaw); d.x = sim.ball.x + x * c + z * s; d.z = sim.ball.z - x * s + z * c;
    d.heading = Math.atan2(sim.ball.x - d.x, sim.ball.z - d.z); d.vx = Math.sin(d.heading) * 3.4; d.vz = Math.cos(d.heading) * 3.4;
  });
}
function card(title, text, primary, action, got = -1, figures = []) {
  mode = 'over'; cardAt = clock; document.body.dataset.mode = 'over'; releaseAll();
  $('cardStars').hidden = got < 0; $('cardStars').innerHTML = got < 0 ? '' : starRow(got); $('cardTrophies').innerHTML = news().map((t) => `<div>${icon(t)}<b>${t.name}</b><span>${t.how}</span></div>`).join(''); $('cardTitle').textContent = title; $('cardText').textContent = text; $('primary').textContent = primary; $('primary').onclick = action;
  $('retry').hidden = action === retry; $('primary').focus({ preventScroll: true }); resize(); tally($('cardFigures'), figures, $('cardStars'), still);
}
const retry = () => (mode === 'menu' ? null : start());
const BOSS_AT = SOCCER.map((l, i) => (isBoss(l) ? i : -1)).filter((i) => i >= 0);
function finish() {
  if (S.lesson) { const next = S.lesson; card('Warmed up', '', next.label ?? 'Kick off', () => { S.lesson = null; next(); }, sim.starCount); return; }
  if (S.arcade) { if (sim.phase === 'goal') change('kick', () => { if (mode === 'game' && sim.phase === 'goal') playRound(round + 1, sim.kicksLeft); }, still); else card(`Round ${round}`, newFar ? 'The furthest you have ever got.' : `Your furthest is round ${S.far}.`, 'Go again', retry); return; }
  if (sim.phase === 'goal') {
    const t = sim.time, record = !S.best[S.level] || t < S.best[S.level]; if (record) { S.best[S.level] = t; save('best', S.best); }
    const got = sim.starCount, had = starTotal(); if (got > (S.stars[S.level] ?? 0)) { S.stars[S.level] = got; save('stars', S.stars); } if (game === 'soccer') wonSeason(BOSS_AT);
    const won = game === 'soccer' ? SHELF.filter((b) => unlocked(b) && !unlocked(b, had)).map((b) => b.name) : [];
    const last = S.level === S.levels.length - 1, lost1 = MAX_KICKS - sim.kicksLeft;
    card(last ? 'You did it' : game === 'football' ? 'Touchdown!' : 'Goal!', `${won.length ? `New ball unlocked: ${won.join(' and ')}. ` : ''}${last ? '' : `Up next: ${S.levels[S.level + 1].tip}`}`, last ? 'Back to menu' : `Next: ${S.levels[S.level + 1].name}`, last ? home : () => play(S.level + 1), got, [[t, record ? 'seconds, your best yet' : `seconds, best ${S.best[S.level].toFixed(1)}`, 1], [sim.nutmegs, sim.nutmegs === 1 ? 'nutmeg' : 'nutmegs'], [lost1, lost1 === 1 ? 'life lost' : 'lives lost']]);
  } else card('Out of lives', S.levels[S.level].tip, 'Try again', retry);
}
function pause(on) {
  if (on && mode === 'game') { mode = 'paused'; rolling(0); $('pauseRetry').textContent = S.lesson ? 'Skip warm-up' : S.arcade ? 'Start over' : 'Restart level'; document.body.dataset.mode = 'paused'; releaseAll(); $('resume').focus({ preventScroll: true }); }
  else if (!on && mode === 'paused') { mode = 'game'; document.body.dataset.mode = 'game'; $('view').focus(); }
}

$('retry').onclick = retry; $('resume').onclick = () => pause(false); $('pauseRetry').onclick = () => (S.lesson ? lessonOver() : retry()); $('skipLesson').onclick = lessonOver;
$('pause').onclick = () => pause(true);
for (const b of document.querySelectorAll('[data-menu]')) b.onclick = home;
addEventListener('pointerdown', (e) => { if (mode === 'game' && skip() && e.target === $('hop')) e.stopPropagation(); }, true);
addEventListener('keydown', (e) => {
  if (e.repeat) return; const film = again.on; if (mode === 'game' && e.code !== 'KeyR' && e.code !== 'KeyM' && skip() && (e.code === 'Space' || (film && (e.code === 'Escape' || e.code === 'KeyP')))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'game');
  if (e.code === 'KeyR' && mode !== 'menu') retry();
});
addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
createInput({ pad: $('pad'), stick: $('stick'), hop: $('hop'), boost: $('boostBtn') }, () => mode === 'game');

const bestLens = lens.on;
// How finely to draw. Each step down is quicker: size of the scene, smooth edges, share of the 3D grass, glow,
// and size of the finished picture. The lens enlarges one to the other far better than the browser would.
const STEPS = [[1, 4, 1, 1, 1], [0.85, 4, 1, 1, 1], [0.75, 2, 0.8, 1, 1], [0.62, 2, 0.6, 1, 0.9], [0.52, 2, 0.45, 1, 0.75], [0.5, 0, 0.3, 0, 0.5]], fast = () => options.picture === 'fast';
let tier = Math.min(STEPS.length - 1, store.get('tier', 0)), ratio = 1;
const quality = () => { const full = Math.min(devicePixelRatio, DETAIL.maxPixelRatio, Math.sqrt(DETAIL.maxPixels / (innerWidth * innerHeight))); return Math.max(0.4, (fast() ? Math.min(1, full) : full) * STEPS[tier][lens.on ? 4 : 0]); };
function setTier(n) { tier = n; store.set('tier', n); const [size, samples, grass, glow, canvas] = STEPS[n]; lens.samples = samples; lens.on = bestLens && !fast() && !!glow; shrink = size / canvas; stadium.turf.blades?.setShare(grass); resize(); }
let shrink = 1; const made = { w: 0, h: 0, ratio: 0 }; let settled = 0; // when to resize
let dirty = 0; // pictures still to draw while nothing is moving
function resize() {
  dirty = 3; settled = 0;
  const w = innerWidth, h = innerHeight; ratio = quality();
  if (made.w !== w || made.h !== h || made.ratio !== ratio) { renderer.setDrawingBufferSize(w, h, ratio); Object.assign(made, { w, h, ratio }); } // even setting the same size again throws the picture away
  lens.scale = Math.min(shrink, Math.sqrt(DETAIL.maxScene / (w * h * ratio * ratio))); lens.resize(); SKY.uPixel.value = 1.2 / (h * ratio * lens.scale);
  camera.aspect = w / h;
  // Centre the scene in the space above whichever panel is open.
  const panel = mode === 'menu' ? document.querySelector('.foot') : mode === 'over' ? $('over') : null, cover = panel ? Math.min(panel.offsetHeight, h * 0.8) : 0;
  if (cover) camera.setViewOffset(w, h, 0, cover / 2 + (mode === 'over' ? h * 0.07 : 0), w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
// Phones slide their address bar in and out, which is dozens of new heights in a row. The picture just
// stretches a little until that settles. A new width means the phone was turned, so that is done at once.
addEventListener('resize', () => { settled = innerWidth === made.w ? performance.now() + 140 : 1; });
// Dragged to a screen with finer or coarser pixels, which does not count as a resize.
(function watch() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener?.('change', () => { settled = 1; watch(); }, { once: true }); })();

// The browser can take the graphics card away, on phones after a while in the background. Hold the game,
// and when it is handed back paint again what only existed there.
$('view').addEventListener('webglcontextlost', () => { lost = true; pause(true); });
$('view').addEventListener('webglcontextrestored', () => { lost = false; stadium.forget(); stadium.setGame(game); stadium.setSky(plan.sky); resize(); warmUp(); });

// Watches how long pictures take. A slow machine steps down within half a second. If stepping down does not
// help, something else sets the pace (some phones hold every page to 30 a second to save power), so it goes back.
const pace = { quick: 0, good: 0, wait: 40, worst: 0, next: 0, n: 0, sum: 0, rest: 0, lowest: 0, before: 0, from: 0, fixed: false };
function keepPace(raw) {
  if (pace.fixed || raw > 0.25 || again.on || intro > 0) return; // the films do not decide how finely the match is drawn
  if (pace.rest > 0) { pace.rest -= raw; return; }
  pace.n++; pace.sum += raw; if (raw > pace.worst) { pace.next = pace.worst; pace.worst = raw; } else if (raw > pace.next) pace.next = raw;
  if (raw < 0.0105) pace.quick++;
  if (pace.n < 24) return; const fine = pace.quick > 5 && tier < 2; pace.quick = 0; const each = (pace.sum - pace.worst - pace.next) / 22; pace.n = pace.sum = pace.worst = pace.next = 0; // one or two hiccups are not a slow machine
  // After a good long smooth stretch, a finer picture gets another go at the next kick-off. If it does not last, wait twice as long.
  // On a 120 Hz screen or faster, a machine that nearly keeps up flickers between two speeds. Two steps at most are worth it to stop that.
  if (fine && each > 0.0098 && each < 1 / 52) { pace.lowest = tier + 1; pace.good = 0; pace.rest = 0.25; setTier(tier + 1); return; }
  if (each < 1 / 52) { pace.before = 0; if (tier && ++pace.good > pace.wait) { pace.good = 0; pace.wait *= 2; pace.lowest = tier - 1; } return; }
  pace.good = 0;
  if (!pace.before) { pace.before = each; pace.from = tier; } else if (tier >= pace.from + 2 && each > pace.before * 0.93) { pace.fixed = true; setTier(pace.from); return; }
  if (tier < STEPS.length - 1) { pace.lowest = tier + 1; pace.rest = 0.25; setTier(Math.min(STEPS.length - 1, tier + (each > 1 / 28 ? 2 : 1))); }
}

// again: chosen just now, and not only read back from last time.
function setOption(key, again = true) {
  if (key === 'shake') calm = still || options.shake === 'off';
  if (key === 'picture') { if (again) { pace.lowest = 0; tier = 0; } setTier(tier); } // choosing again starts over from the top
}
for (const k in options) setOption(k, false);

// A comic-book burst beside the legs you just rolled through. It is pinned to that spot on the
// pitch, and stays put on screen for its last moment once the camera has gone past.
const pows = [], POW_SECS = 0.95, spike = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, r = i % 2 ? 0.7 : 0.9 + 0.1 * Math.sin(i * 2.7); return `${(100 + Math.cos(a) * r * 98).toFixed(1)},${(60 + Math.sin(a) * r * 57).toFixed(1)}`; }).join(' ');
function pow(d) {
  const el = document.createElement('div'); el.className = 'pow'; el.innerHTML = `<svg viewBox="0 0 200 120"><polygon points="${spike}"/><text x="100" y="72">Nutmeg!</text></svg>`;
  $('pows').append(el); pows.push({ el, at: new THREE.Vector3(d.x - Math.cos(yaw) * 0.72, 0.62, d.z + Math.sin(yaw) * 0.72), t: 0 });
}
function drawPows(dt) {
  for (let i = pows.length; i--;) {
    const p = pows[i]; p.t += dt; if (p.t > POW_SECS) { p.el.remove(); pows.splice(i, 1); continue; }
    const far = local.copy(p.at).applyMatrix4(camera.matrixWorldInverse).z; if (far < -1.5) { local.applyMatrix4(camera.projectionMatrix); p.x = (local.x + 1) * 50; p.y = (1 - local.y) * 50; p.size = THREE.MathUtils.clamp(3.2 / -far, 0.8, 1.1); }
    if (p.x === undefined) continue; const pop = calm ? 1 : p.t < 0.09 ? 0.3 + p.t * 10.5 : 1 + 0.25 * Math.exp(-(p.t - 0.09) * 14); // jumps out, then settles
    p.el.style.transform = `translate(${THREE.MathUtils.clamp(p.x, 18, 82) / 100 * made.w}px,${THREE.MathUtils.clamp(p.y, 20, 78) / 100 * made.h}px) translate(-50%,-50%) rotate(-7deg) scale(${p.size * pop})`; p.el.style.opacity = Math.min(1, (POW_SECS - p.t) / 0.15);
  }
}

const livesLeft = (n) => (n > 0 ? `${n} ${n === 1 ? 'life' : 'lives'} left` : '');
// The big lettering is kept for losing a life. Everything else speaks through the picture and the sound.
const viewOf = (d) => players[sim.defenders.indexOf(d)]?.view;
// Whoever was beaten curses, and somebody near throws up their hands at them.
function beaten(d, wait = 0) {
  viewOf(d)?.act('beaten', wait); let mate = null, near = 11; for (const o of sim.defenders) { const l = length2(o.x - d.x, o.z - d.z); if (o !== d && o.role === 'hold' && o.state === 'run' && l < near) { near = l; mate = o; } } if (mate) viewOf(mate)?.act('blame', 0.35);
}
let gasped = 0; const HANDLERS = {
  kicked(e) { shake = 1; if (!calm) hold = 0.07; turf(e.x, e.z, 26, 1.3); banner(e.by === 'keeper' ? 'Saved!' : e.by === 'mower' ? 'Mown down!' : e.drag ? 'Dragged back!' : game === 'football' ? 'Punted!' : 'Kicked away!', S.lesson ? '' : livesLeft(sim.kicksLeft)); },
  nutmeg(e) { pow(e.who); beaten(e.who, 0.4); charge = 1; shownBoost = Math.min(shownBoost, sim.boost); feed(e.who); },
  swing() { // beaten without a nutmeg: the crowd gasps, and turf flies where the kick should have landed
    if (sim.phase !== 'play' || clock - gasped < 0.8) return; const d = sim.defenders.find((d) => d.state === 'swing' && d.t < 0.03 && length2(d.x - sim.ball.x, d.z - sim.ball.z) < 1.7);
    if (d) { beaten(d); gasped = clock; jolt.v -= 0.45; turf(d.x + Math.sin(d.heading) * 0.5, d.z + Math.cos(d.heading) * 0.5, 9, 0.8); sound('missed', {}, side(d.x, d.z)); }
  },
  goal() { document.body.dataset.scored = 1; excitement = 1; goalSide = sim.ball.x > 0 ? -1 : 1; }, buried() { shake = 1.5; hitStop(); },
  star(e) { flyStar(e, sim.starCount - 1); turf(e.x, e.z, 5, 0.6); },
  squash(e) { turf(e.x, e.z, 14); }, stomp(e) { shake = Math.max(shake, 0.9); turf(e.x, e.z, 26, 1.5); jolt.v -= 1.1; },
  power(e) { charge = e.kind === 'turbo' ? 1 : 0; turf(e.x, e.z, 6, 0.6); popPower(e); }, flat(e) { shake = Math.max(shake, 0.6); turf(e.who.x, e.who.z, 16, 1.2); }, clang() { shake = Math.max(shake, 0.5); }, saved() { shake = Math.max(shake, 0.6); bubble.pop = 1; },
  post() { shake = 0.3; },
  hop() { hopUsed(); ball.squash(-0.16); turf(sim.ball.x, sim.ball.z, 3, 0.5); },
  bounce(e) { const p = Math.min(1, (e.power ?? 3) / 9); ball.squash(0.1 + p * 0.2); jolt.v -= p * 0.9; if (sim.ball.y < 0.3) turf(sim.ball.x, sim.ball.z, 2 + Math.round(p * 6), 0.4 + p * 0.5); },
  wall(e) { shake = Math.max(shake, Math.min(0.5, (e.power ?? 3) / 14)); ball.squash(0.14); }, bump() { shake = Math.max(shake, 0.3); ball.squash(0.14); }, boing() { ball.squash(-0.25); jolt.v -= 0.6; },
  fall() { if (sim.phase === 'play') banner('Down you go!', S.lesson ? '' : livesLeft(sim.kicksLeft - 1)); }, // after a kick, that life has been called already
  collapse(e) { shake = Math.max(shake, 0.55); turf(e.x, e.z, 20, 1.6); },

};

// Jump the camera straight to where it wants to be.
function snap() { jolt.y = jolt.v = 0; yaw = wantYaw(); aimCamera(); eye.copy(want); look.copy(wantLook); }
// Football can score anywhere on the line, so its camera looks straight upfield.
const jolt = { y: 0, v: 0 }; // the camera dips as the ball lands
const wantYaw = () => (game === 'football' ? THREE.MathUtils.clamp(sim.ball.x * 0.008, -0.3, 0.3) : THREE.MathUtils.clamp(Math.atan2(sim.ball.x, sim.ball.z - GOAL.z + 8), -1.25, 1.25));
const EDGE_X = PITCH.halfW + PITCH.apron - 0.3, EDGE_Z = PITCH.halfL + PITCH.apron - 0.3;
function aimCamera() {
  const b = sim.ball, y = Math.max(-0.4, b.y), menuView = mode === 'menu', scored = sim.phase === 'goal' && game === 'soccer', dist = menuView ? 2.1 : scored ? 3.7 : 3.3, a = yaw + (scored ? goalSide * 0.62 : menuView ? Math.sin(clock * 0.25) * 0.12 : 0);
  want.set(b.x + Math.sin(a) * dist, (menuView ? 0.5 : 1.25) + y * 0.55, b.z + Math.cos(a) * dist);
  if (scored) { want.x = THREE.MathUtils.clamp(b.x * 0.4 + goalSide * 2.6, -3, 3); want.z = Math.max(want.z, GOAL.z + 1.5); } // off to one side in front of the goal, to watch the net go
  want.x = THREE.MathUtils.clamp(want.x, -EDGE_X, EDGE_X); want.z = Math.min(want.z, EDGE_Z); // stay out of the stands
  wantLook.set(b.x - Math.sin(a) * 4, (menuView ? 0.7 : 0.55) + y * 0.5, b.z - Math.cos(a) * 4);
  if (scored) { want.y = 0.42; want.z -= Math.min(0.9, sim.phaseTime * 0.5); wantLook.set(b.x * 0.8, 1.15 + y * 0.35, b.z); } // low and slowly closing in, so the crowd going up is behind the net
}

// The giant with the lamp stays faintly lit by it, so you can always make him out.
function giantLit() { if (sim.dark) for (const d of sim.defenders) if (d.boss) viewOf(d)?.setFire(0.35); }
// Before a boss match: up from his boots to his face, then away back to the ball.
function meet(d) {
  const t = 1 - intro / INTRO, away = THREE.MathUtils.smootherstep(t, 0.56, 1), up = THREE.MathUtils.smoothstep(t, 0, 0.5), a = d.heading + 0.5 - t * 0.5, h = d.hunt ? 1.1 * d.size : 1.75 * d.size, far = d.hunt ? 6 : 1.75 * d.size;
  eye.set(d.x + Math.sin(a) * far, 0.35 + up * h * 0.3, d.z + Math.cos(a) * far).lerp(want, away); look.set(d.x, h * (0.12 + up * 0.72), d.z).lerp(wantLook, away); eye.y += Math.sin(away * Math.PI) * 4;
  if (sim.dark && !d.hunt) viewOf(d)?.setFire(2.8 - 2.45 * away);
  camera.position.copy(eye); camera.lookAt(look); camera.fov = 46 + 16 * away; camera.updateProjectionMatrix();
}
// From high up in front of the main stand, down and round to where you play from.
const high = new THREE.Vector3(), farOff = new THREE.Vector3();
function sweep() {
  const giant = sim.defenders.find((d) => d.boss) ?? sim.mowers.find((m) => m.hunt);
  if (giant) { meet(giant); return; }
  const t = 1 - intro / INTRO, p = t * t * t * (t * (t * 6 - 15) + 10), a = (1 - p) * 0.95; high.set(-22 * (1 - p), 15 * (1 - p) ** 1.4, 10 * (1 - p)); farOff.set(4, 2.5, GOAL.z + 6);
  eye.copy(want).add(high); look.copy(farOff).lerp(wantLook, 1 - Math.cos(p * Math.PI / 2)); camera.position.copy(eye); camera.lookAt(look); camera.rotateZ(-a * 0.05);
  const fov = 62 - 14 * Math.sin(p * Math.PI) * 0.6; camera.fov = fov; camera.updateProjectionMatrix();
}
// Replay cameras: either side of the goal, out by the corner, or behind the net. t runs from 0 to 1.
const CAMS = [[1, 0], [-1, 0], [1, 1], [-1, 1]], stand = (cam, t, b, to) => (cam[1] ? to.set(cam[0] * (2.2 - t * 0.6), 1.5, GOAL.z - GOAL.depth - 3.2) : to.set(cam[0] * (GOAL.halfW + 5.2 - t), 2.1 - t * 0.5, GOAL.z + 5.4 - t * 1.2));
// The one with the fewest players in the way. When it makes no odds, they take turns.
function pickCam() {
  const b = sim.ball, blocked = CAMS.map((cam, i) => ((i + plays) % 4) * 0.4 + cam[1] * 0.5);
  for (let at = FROM + 0.1; at < TO; at += 0.1) {
    tape.show(sim, at); CAMS.forEach((cam, i) => { stand(cam, (at - FROM) / (TO - FROM), b, eye); for (const d of sim.defenders) { const x = b.x - eye.x, z = b.z - eye.z, k = ((d.x - eye.x) * x + (d.z - eye.z) * z) / (x * x + z * z); if (k > -0.1 && k < 0.97 && length2(eye.x + x * k - d.x, eye.z + z * k - d.z) < 0.6 * d.size) blocked[i] += at > -0.4 ? 2 : 1; } });
  }
  return CAMS[blocked.indexOf(Math.min(...blocked))];
}
function filmGoal() {
  const b = sim.ball, t = (again.at - FROM) / (TO - FROM); stand(again.cam, t, b, eye);
  look.set(b.x * 0.92, Math.max(0.55, b.y * 0.75 + 0.3), b.z); camera.fov = again.cam[1] ? 46 - t * 5 : 38 - t * 8;
  camera.position.copy(eye); camera.lookAt(look); camera.updateProjectionMatrix();
}

function follow(dt) {
  const b = sim.ball, target = wantYaw();
  if (again.on) { filmGoal(); return; }
  yaw += (target - yaw) * (1 - Math.exp(-3 * dt)); aimCamera(); if (intro > 0) { sweep(); return; }
  const k = 1 - Math.exp(-(sim.phase === 'kicked' ? 5 : 14) * dt); eye.lerp(want, k); look.lerp(wantLook, k);
  shake = Math.max(0, shake - dt * 2.4); jolt.v += (-jolt.y * 260 - jolt.v * 22) * Math.min(dt, 1 / 60); jolt.y += jolt.v * Math.min(dt, 1 / 60);
  // The shake is a few waves that never line up and not fresh dice for every picture, so it is the same shake at any frame rate.
  const s = calm ? 0 : shake * shake, wave = (a, b, c) => Math.sin(clock * a) * 0.5 + Math.sin(clock * b + 1.7) * 0.32 + Math.sin(clock * c + 4.1) * 0.18;
  camera.position.set(eye.x + wave(61, 97, 139) * s * 0.05, eye.y + wave(71, 89, 151) * s * 0.05 + (calm ? 0 : jolt.y), eye.z); camera.lookAt(look); if (s > 0) camera.rotateZ(wave(53, 83, 127) * s * 0.012);
  // Tipping the camera one way looks just like tipping the stadium the other.
  const sx = sim.slope.x, sz = sim.slope.z, side = sx * Math.cos(yaw) - sz * Math.sin(yaw), back = sx * Math.sin(yaw) + sz * Math.cos(yaw);
  if (sim.tilting) { roll += (side * 0.036 - roll) * (1 - Math.exp(-5 * dt)); if (!calm) { camera.rotateZ(roll); camera.rotateX(back * 0.012); }
    say('slope', `translate(${(side * 4.4).toFixed(1)}px,${(back * 4.4).toFixed(1)}px)`, (v) => { H.slopeDot.style.transform = v; }); }
  const fov = (camera.aspect < 0.8 ? 74 : 62) + (rushing() ? 15 : 0) - (mode !== 'menu' && sim.phase === 'goal' && game === 'soccer' ? 9 : 0);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-(rushing() ? 11 : 7) * dt)); camera.updateProjectionMatrix(); }
}

const arrows = Array.from({ length: 6 }, () => { const el = document.createElement('i'); el.hidden = true; $('arrows').append(el); return { el, kind: '', on: false }; }), local = new THREE.Vector3();
function warn() { // arrows for danger the camera cannot see: a defender about to reach you, or a sprinter
  const show = mode === 'game' && sim.phase === 'play'; let n = 0;
  if (show) for (const d of sim.defenders) {
    if (d.state === 'fallen' || n === arrows.length) continue;
    const dist = length2(d.x - sim.ball.x, d.z - sim.ball.z); if (dist > (d.dash > 0 ? 10 : 5)) continue;
    local.set(d.x, 1, d.z).project(camera); const inView = local.z < 1 && Math.abs(local.x) < 1.02; if (inView) continue;
    const rx = d.x - sim.ball.x, rz = d.z - sim.ball.z, x = rx * Math.cos(yaw) - rz * Math.sin(yaw), y = rx * Math.sin(yaw) + rz * Math.cos(yaw);
    const l = length2(x, y) || 1, a = Math.atan2(y, x);
    const q = arrows[n++], kind = d.dash > 0 ? 'fast' : 'near'; if (q.kind !== kind) q.el.className = q.kind = kind; if (!q.on) { q.on = true; q.el.hidden = false; }
    q.el.style.transform = `translate(${(0.5 + (x / l) * 0.44) * made.w}px,${(0.5 + (y / l) * 0.36) * made.h}px) rotate(${a}rad) scale(${1.5 - dist / 18})`;
  }
  for (; n < arrows.length; n++) if (arrows[n].on) { arrows[n].on = false; arrows[n].el.hidden = true; }
}

// Soft dark patches where feet and the ball meet the grass, which the sun's shadow alone does not give.
const spot = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), touch = new THREE.InstancedMesh(spot, cutHoles(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: '#000', opacity: 0.62, alphaMap: canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#999'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) })), 110); touch.frustumCulled = false; touch.renderOrder = 1; scene.add(touch);
const foot = new THREE.Vector3(), side = (x, z) => ((x - eye.x) * Math.cos(yaw) - (z - eye.z) * Math.sin(yaw)) / (3 + length2(x - eye.x, z - eye.z)); // side: how far to the left or right of the camera something is
let marks = 0;
// Lies flat at x and z, turned so that its length points along (sin, cos).
function mark(x, z, sin, cos, wide, long) { const a = touch.instanceMatrix.array, i = marks * 16; a[i] = cos * wide; a[i + 2] = -sin * wide; a[i + 8] = sin * long; a[i + 10] = cos * long; a[i + 12] = x; a[i + 13] = 0.012 + marks++ * 0.00004; a[i + 14] = z; a[i + 5] = a[i + 15] = 1; }
function put(x, y, z, size) { if (marks >= 110) return; const s = size * (1 + Math.max(0, y) * 1.6), k = Math.max(0.001, 1 - Math.max(0, y) * 2.2); mark(x, z, 0, 1, k < 0.05 ? 0.0001 : s, k < 0.05 ? 0.0001 : s); }
function shadows() {
  marks = 0;
  if (!sim.falling) put(sim.ball.x, sim.ball.y - BALL.r, sim.ball.z, 0.4);
  for (let i = 0; i < players.length; i++) { const { view } = players[i], d = sim.defenders[i]; if (!d) continue; const speedOf = length2(d.vx, d.vz); if (view.group.visible && view.group.position.y > -0.05) putLong(view.group.position.x, view.group.position.z, view.size); if (view.group.position.distanceToSquared(camera.position) > 900 || view.group.position.y < -0.05) continue; if (!view.group.visible) continue; for (const b of view.feet) { foot.setFromMatrixPosition(b.matrixWorld); const down = foot.y < 0.13 * view.size; if (down && b.lifted && mode === 'game' && !again.on) { const far = length2(foot.x - sim.ball.x, foot.z - sim.ball.z); if (far < 12 && speedOf > 1.5) step(side(foot.x, foot.z) * 0.8, (1 - far / 12) ** 2, Math.min(1, speedOf / 7)); } b.lifted = !down; put(foot.x, foot.y - 0.1 * view.size, foot.z, 0.46 * view.size); } }
  touch.count = marks; touch.instanceMatrix.clearUpdateRanges(); touch.instanceMatrix.addUpdateRange(0, marks * 16); touch.instanceMatrix.needsUpdate = true;
}

// A long soft shadow for players beyond the reach of the real ones, growing in as the real one ends.
function putLong(x, z, size = 1) {
  const away = length2(x - sim.ball.x, z - sim.ball.z + 5), k = THREE.MathUtils.smoothstep(away, 12, 16), s = SKY.uSunDir.value, flat = length2(s.x, s.z); if (k <= 0 || marks >= 110) return;
  const long = (Math.min(5, (1.7 * flat) / Math.max(0.1, s.y)) + 0.5) * size; mark(x - (s.x / flat) * long * 0.42, z - (s.z / flat) * long * 0.42, s.x / flat, s.z / flat, 0.95 * k * size, long * k * 1.25);
}

// Nutmegs fill the burst bar, and you should feel it without reading anything: green sparks fly from
// the player's legs into the bar, which swells and fills up green, while the ball itself glows.
let charge = 0, shownBoost = 1, fill = 0;
function feed(d) {
  const bar = $('boostFill').parentElement, box = bar.getBoundingClientRect(), wrap = $('boost'); local.set(d.x, 0.35, d.z).project(camera);
  const x0 = THREE.MathUtils.clamp((local.x + 1) / 2, 0.2, 0.8) * innerWidth, y0 = local.z < 1 ? THREE.MathUtils.clamp((1 - local.y) / 2, 0.3, 0.8) * innerHeight : innerHeight * 0.7;
  if (!still) for (let i = 0; i < 12; i++) {
    const el = document.createElement('i'), x1 = box.left + box.width * (0.08 + 0.84 * (i / 11)), y1 = box.top + box.height / 2, turn = (i + Math.random()) * 0.5236, burst = 45 + Math.random() * 110, at = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`; $('sparks').append(el);
    el.animate([{ transform: at(x0, y0, 0.4), easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: at(x0 + Math.cos(turn) * burst, y0 + Math.sin(turn) * burst * 0.7 - 30, 0.55 + Math.random() * 0.9), offset: 0.38, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: at(x1, y1, 0.7) }], { duration: 430 + i * 22, fill: 'both' }).onfinish = () => el.remove();
  }
  fill = still ? 0 : 0.36; wrap.classList.remove('fed'); void wrap.offsetWidth; wrap.classList.add('fed'); $('boostBtn').classList.remove('fed'); void $('boostBtn').offsetWidth; $('boostBtn').classList.add('fed');
}
// A star you collect flies up into its place at the top of the screen. The third sets off all of them.
const starShape = document.createElement('b'); starShape.innerHTML = starRow(0).match(/<svg.*?<\/svg>/)[0];
function flyStar(e, k) {
  const slot = $('stars').querySelectorAll('svg')[k], match = plays; if (!slot) return; if (still) { slot.classList.add('on'); return; }
  const box = slot.getBoundingClientRect(), x1 = box.left + box.width / 2, y1 = box.top + box.height / 2; local.set(e.x, 1, e.z).project(camera);
  const seenIt = local.z < 1, x0 = seenIt ? THREE.MathUtils.clamp((local.x + 1) / 2, 0.05, 0.95) * innerWidth : innerWidth / 2, y0 = seenIt ? THREE.MathUtils.clamp((1 - local.y) / 2, 0.1, 0.9) * innerHeight : innerHeight * 0.7, big = THREE.MathUtils.clamp(innerHeight * 0.75 / Math.max(2, length2(e.x - eye.x, e.z - eye.z)) / 24, 1.6, 6);
  const el = starShape.cloneNode(true), at = (x, y, s, r) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`; $('sparks').append(el);
  el.animate([{ transform: at(x0, y0, big, 0), easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: at(x0 + (x1 - x0) * 0.12, y0 - innerHeight * 0.16, big * 1.15, 200), offset: 0.36, easing: 'cubic-bezier(.55,0,.8,.5)' }, { transform: at(x1, y1, 0.95, 720) }], { duration: 620, fill: 'both' }).onfinish = () => {
    el.remove(); if (match !== plays) return; slot.classList.add('on'); sound('slot', { k }); burst(x1, y1, k === 2 ? 16 : 6, k === 2 ? 90 : 34);
    if (k === 2) $('stars').querySelectorAll('svg').forEach((s, i) => s.animate([{ transform: 'none' }, { transform: 'translateY(-55%) scale(1.45) rotate(24deg)', offset: 0.4 }, { transform: 'none' }], { duration: 420, delay: 60 + i * 70, easing: 'cubic-bezier(.3,.7,.3,1)' }));
  };
}
function burst(x, y, n, far) {
  for (let i = 0; i < n; i++) { const el = starShape.cloneNode(true), a = (i + Math.random()) / n * 6.283, r = far * (0.6 + Math.random() * 0.6); $('sparks').append(el); el.animate([{ transform: `translate(${x}px,${y}px) scale(.5)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) scale(.12) rotate(200deg)`, opacity: 1 }], { duration: 380 + Math.random() * 180, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).onfinish = () => el.remove(); }
}
// The page is only touched when what it says has changed.
const said = new Map(), H = Object.fromEntries(['kicks', 'distance', 'unit', 'time', 'boostFill', 'boost', 'curse', 'curseName', 'curseFill', 'power', 'powerFill', 'shield', 'slopeDot'].map((k) => [k, $(k)])), say = (key, v, fn) => { if (said.get(key) !== v) { said.set(key, v); fn(v); } };
function hud(dt = 0) {
  charge = Math.max(0, charge - dt * 0.9); fill = Math.max(0, fill - dt); // the bar starts filling as the sparks land
  shownBoost = sim.boost < shownBoost ? sim.boost : fill > 0 ? shownBoost : shownBoost + (sim.boost - shownBoost) * (1 - Math.exp(-11 * dt));
  say('kicks', `${plays}/${sim.kicksLeft}`, () => { const pips = H.kicks.children; for (let i = 0; i < pips.length; i++) pips[i].className = i < sim.kicksLeft ? '' : 'gone'; });
  say('distance', Math.max(0, Math.round(game === 'football' ? (sim.ball.z - TD_LINE) / 0.87 : sim.ball.z - GOAL.z)), (v) => { H.distance.textContent = v; }); say('unit', game === 'football' ? 'yards to go' : 'm to goal', (v) => { H.unit.textContent = v; }); say('time', Math.round(sim.time * 10), (v) => { H.time.textContent = (v / 10).toFixed(1); });
  say('fill', Math.round(shownBoost * 500), (v) => { H.boostFill.style.transform = `scaleX(${v / 500})`; }); say('winded', !!(sim.winded || sim.spell?.kind === 'heavy'), (v) => H.boost.classList.toggle('winded', v));
  const s = sim.spell; say('curse', !s, (v) => { H.curse.hidden = v; });
  if (s) { say('spell', s.kind, (k) => { H.curse.style.setProperty('--c', SPELLS[k].color); H.curseName.textContent = SPELLS[k].name; }); say('curseFill', Math.round(Math.max(0, s.t / s.secs) * 500), (v) => { H.curseFill.style.transform = `scaleX(${v / 500})`; }); }
  const w = sim.power; say('power', w?.kind ?? '', (k) => { H.power.hidden = !k; if (k) { H.power.firstElementChild.innerHTML = powerIcon(k); H.power.style.setProperty('--c', POWERS[k].color); } }); if (w) say('powerFill', Math.round(Math.max(0, w.t / w.secs) * 500), (v) => { H.powerFill.style.transform = `scaleX(${v / 500})`; }); say('shield', sim.shield, (v) => { H.shield.hidden = !v; });
  const iron = w?.kind === 'iron'; say('iron', `${iron} ${ball.id}`, () => { const q = ball.mesh.material; q.userData.was ??= { c: q.color.clone(), m: q.metalness, r: q.roughness }; const o = q.userData.was; if (iron) { q.color.set('#b4bdca'); q.metalness = 0.72; q.roughness = 0.3; } else { q.color.copy(o.c); q.metalness = o.m; q.roughness = o.r; } });
  const m = ball.mesh.material; if (w && !s) { m.emissive.set(POWERS[w.kind].color); m.emissiveIntensity = w.kind === 'iron' ? 0.03 : 0.5; } else if (s) { m.emissive.set(SPELLS[s.kind].color); m.emissiveIntensity = 0.55; } else { m.emissive.set('#fff'); m.emissiveIntensity = ball.glow || (sim.dark ? 0.2 : 0); if (charge > 0) { m.emissive.set('#39d353'); m.emissiveIntensity = Math.max(ball.glow, charge * 1.1); } }
}

// The shield is a thin bubble round the ball. pop: it has just taken a kick for you, and bursts.
const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color('#5f9bff') }, uK: { value: 1 } }, vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uColor; uniform float uK; varying vec3 vN, vV; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor * (1. + 2. * f), (.12 + .85 * pow(f, 2.2)) * uK); }' }));
bubble.pop = 0; bubble.renderOrder = 3; scene.add(bubble);
function showBubble(dt) {
  bubble.pop = Math.max(0, bubble.pop - dt * 3.2); bubble.visible = sim.shield || bubble.pop > 0 || plays < 2; if (!bubble.visible) return;
  const k = sim.shield ? 1 + Math.sin(clock * 5) * 0.03 : 1 + (1 - bubble.pop) * 2.4; bubble.position.set(sim.ball.x, plays < 2 && !sim.shield ? -3 : sim.ball.y, sim.ball.z); bubble.scale.setScalar(k); bubble.material.uniforms.uK.value = sim.shield ? 1 : bubble.pop;
}
// What you picked up jumps to its place under the lives.
function popPower(e) {
  if (still) return; const el = document.createElement('b'); el.innerHTML = powerIcon(e.kind); el.style.setProperty('--c', POWERS[e.kind].color); el.className = 'power'; $('sparks').append(el); local.set(e.x, 0.7, e.z).project(camera);
  const x = THREE.MathUtils.clamp((local.x + 1) / 2, 0.1, 0.9) * innerWidth, y = local.z < 1 ? THREE.MathUtils.clamp((1 - local.y) / 2, 0.2, 0.85) * innerHeight : innerHeight * 0.7;
  el.animate([{ transform: `translate(${x}px,${y}px) scale(2)`, opacity: 1 }, { transform: `translate(${x}px,${y - innerHeight * 0.14}px) scale(4.6)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x}px,${y - innerHeight * 0.2}px) scale(6)`, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'both' }).onfinish = () => el.remove();
}

// Impact frames: as the ball meets the net everything stops for a moment, and the picture is swapped for
// two hard black and white drawings of itself with speed lines bursting from the ball. Off with camera shake.
const FREEZE = 0.17; let freeze = 0, hold = 0; // hold: a kick stops everything too, but only for four pictures and with nothing drawn over it
function hitStop() {
  if (calm) return; freeze = FREEZE; local.set(sim.ball.x, sim.ball.y, sim.ball.z).project(camera);
  document.body.style.setProperty('--flash', plan.sky.sunPower > 2.6 && !plan.sky.night ? 1.15 : 2.1); const w = innerWidth, h = innerHeight, cx = (local.x + 1) / 2 * w, cy = (1 - local.y) / 2 * h, far = length2(w, h), near = Math.min(w, h) * 0.17, at = (a, r) => `${(cx + Math.cos(a) * r).toFixed(0)},${(cy + Math.sin(a) * r).toFixed(0)}`, lines = (seed) => { let d = ''; for (let i = 0; i < 64; i++) { const a = ((i + Math.random() * 0.8) / 64) * Math.PI * 2, wide = 0.008 + Math.random() * 0.026; d += `M${at(a, near * (1 + Math.random() * seed))}L${at(a - wide, far)} ${at(a + wide, far)}Z`; } return d; };
  $('impact').innerHTML = `<path d="${lines(1.3)}"/><path d="${lines(2.4)}"/><path d="${lines(3.2)}"/>`; drawImpact();
}
function drawImpact() { const k = freeze > FREEZE * 0.66 ? '1' : freeze > FREEZE * 0.3 ? '2' : freeze > 0 ? '3' : ''; if (document.body.dataset.impact !== k) document.body.dataset.impact = k; }

function advance(dt, raw = dt) {
  if (intro > 0) { intro -= raw; if (readInput(0).hop) intro = 0; if (intro <= 0) kickOffNow(); return; }
  if (again.on) {
    again.rate = replayPace(again.at); again.at += raw * again.rate; again.shown += raw; if (!again.hit && again.at > 0.05) { again.hit = true; sound('net', {}, 0, 0.55); }
    if (again.at < TO && !(again.shown > 0.3 && readInput(dt).hop)) return; endReplay();
  }
  const i = readInput(dt), c = Math.cos(yaw), s = Math.sin(yaw);
  const input = { x: i.x * c - i.y * s, z: -i.x * s - i.y * c, boost: i.boost, hop: i.hop && mode === 'game' };
  if (sim.phase === 'goal' && game === 'soccer' && !calm && sim.ball.buried && sim.phaseTime < 0.32) dt *= 0.3; // full speed into the net, then a beat of slow motion as it stretches
  if (hold > 0) { hold -= raw; if (hold > 0) return; }
  if (freeze > 0) { freeze -= raw; drawImpact(); if (freeze > 0) return; }
  // The rules run up to or just past the present, so the blend between the last two steps lands exactly on now.
  for (spare += dt; spare > 0; spare -= STEP) { if (spare <= STEP) between.before(sim); sim.step(STEP, input); if (mode === 'game' && game === 'soccer' && ++tick & 1) tape.keep(sim); }
  if (mode === 'game' && !S.lesson && game === 'soccer') { watch(sim); for (const e of sim.events) saw(e, sim); }
  for (const e of sim.events) { const at = e.who ?? e; if (at.x === undefined) sound(e.type, e); else { const far = length2(at.x - sim.ball.x, at.z - sim.ball.z); sound(e.type, e, side(at.x, at.z), 1 / (1 + far * 0.08)); } HANDLERS[e.type]?.(e); } sim.events.length = 0;
  if (mode === 'game' && sim.phase === 'goal' && sim.phaseTime > 1.35 && !again.done && !still && options.replay === 'on' && tape.ready) { startReplay(); return; }
  if (mode === 'game' && ((sim.phase === 'goal' && (again.done || sim.phaseTime > 1.9)) || (sim.phase === 'lost' && sim.phaseTime > 1))) finish();
}

// Bursting along the ground or through the air, as the picture should show it.
const rushing = () => mode === 'game' && !again.on && sim.bursting && !calm && sim.phase === 'play'; let beat = 0;
const plinth = createStand(renderer, scene, $('stand'), still);
const between = createBetween(), STEP = 1 / 120; let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if ((mode === 'menu' || (mode === 'over' && clock - cardAt > 1)) && now - last < 9.5) return; // the title and the result card do not need more than 90 pictures a second, and phones stay cooler
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  // Nothing to draw while paused or behind the solid menus.
  const screen = document.body.dataset.screen, idle = mode === 'paused' || (mode === 'menu' && (screen === 'shop' || screen === 'options' || screen === 'trophies'));
  if (settled && now >= settled) resize();
  if (mode === 'menu' && screen === 'shop' && !lost) plinth.frame(dt);
  if (lost || (idle && dirty <= 0)) return; dirty--;
  if (mode !== 'paused') { clock += dt; if (mode !== 'menu') advance(dt); draw(dt); }
  const tense = mode === 'game' && !S.lesson && !again.on && intro <= 0 && sim.kicksLeft === 1 && sim.phase === 'play'; lens.last += ((tense ? 1 : 0) - lens.last) * Math.min(1, dt * 2.5);
  if (tense && (beat -= dt) <= 0) { beat = 0.62 + 0.4 * Math.min(1, Math.max(0, (sim.ball.z - GOAL.z) / 60)); sound('heart'); } // quicker as you get near the goal
  lens.rush += ((rushing() ? 1 : 0) - lens.rush) * Math.min(1, dt * (rushing() ? 9 : 5));
  lens.hurt += ((mode === 'game' && sim.phase === 'kicked' ? 1 : 0) - lens.hurt) * Math.min(1, dt * 6); lens.render(scene, camera, clock); for (const v of gone.splice(0)) v.dispose();
  if (mode === 'game' || (mode === 'menu' && !idle)) keepPace(raw);
}

const eyes = new THREE.Frustum(), eyesAt = new THREE.Matrix4(), sight = { x: 0, z: 0, sees: (s) => eyes.intersectsSphere(s) };
function draw(dt) {
  if (again.on) { tape.show(sim, again.at); picture(dt * again.rate); return; }
  between.show(sim, mode === 'menu' ? 1 : 1 + spare / STEP); picture(dt); between.restore();
}
function picture(dt) {
  if (mode === 'game' && !again.on) ball.soil(sim.ball, dt, plan.sky.wet ?? 0.1); ball.update(sim.ball, dt); follow(dt); camera.updateMatrixWorld(); eyes.setFromProjectionMatrix(eyesAt.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); sight.x = sim.ball.x; sight.z = sim.ball.z; stadium.holes.update(sim.holes); gadgets.update(sim, dt, clock, renderer.domElement.height * (lens.on ? lens.scale : 1));
  sim.defenders.forEach((d, i) => {
    const { view, ring } = players[i], iced = sim.power?.kind === 'freeze'; view.setFrost(iced ? Math.min(1, (sim.power.secs - sim.power.t) * 8, sim.power.t * 3) * 0.85 : 0); view.update(d, iced ? 0 : dt, camera, sight, sim.ball);
    const winding = d.state === 'windup' || d.state === 'crouch'; ring.visible = winding;
    if (winding) { ring.position.set(d.x, 0.03, d.z); ring.scale.setScalar(d.reach); ring.children[1].scale.setScalar(Math.min(1, d.t / (d.state === 'crouch' ? 0.34 : d.windup))); }
    if (d.role === 'ref') {
      const casting = d.state === 'cast'; ring.visible = d.state !== 'fallen'; ring.position.set(d.x, 0.025, d.z); ring.scale.setScalar(d.range); if (d.boss) { ring.children[0].material = zoneMats[d.spell][0]; ring.children[1].material = zoneMats[d.spell][1]; }
      ring.children[1].visible = casting; ring.children[1].scale.setScalar(Math.min(1, d.t / 1.1) || 0.01);
    }
    if (d.dash > 0 && Math.random() < 15 * dt) turf(d.x, d.z, 1, 0.6);
    if (d.state === 'slide' && Math.random() < 30 * dt) turf(d.x, d.z, 1, 0.8);
    // Does this player stand between the camera and the ball?
    const bx = sim.ball.x - eye.x, bz = sim.ball.z - eye.z, t = ((d.x - eye.x) * bx + (d.z - eye.z) * bz) / (bx * bx + bz * bz);
    view.setGhost(mode !== 'menu' && !again.on && intro <= 0 && t > -0.25 && t < 0.93 && length2(eye.x + bx * t - d.x, eye.z + bz * t - d.z) < 0.55 * view.size);
  });
  if (mode === 'game' && sim.bursting && sim.ball.y < 0.2 && Math.random() < 34 * dt) turf(sim.ball.x, sim.ball.z, 1, 0.55);
  let flying = plays < 2; // drawn once behind the title, so the first kick does not wait for its shader
  for (let i = 0; i < BITS; i++) { const p = bit[i]; if (p.y <= -5) continue; flying = true; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.y * 9, i, p.x * 5); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); }
  bits.visible = flying; if (flying) bits.instanceMatrix.needsUpdate = true;
  stadium.film = intro > 0; stadium.tall = sim.defenders.some((d) => d.boss === 'wall'); stadium.update(sim.ball, clock, calm ? 0 : Math.max(excitement, 0.04), dt, camera); shadows();
  if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').classList.remove('on');
  if (S.lesson && mode === 'game' && !again.on) { coach.update(sim, dt); } showBubble(dt); hud(dt); warn(); drawPows(dt); rolling(mode === 'game' && !again.on && sim.ball.y < BALL.r + 0.03 && !sim.falling ? length2(sim.ball.vx, sim.ball.vz) : 0);
}

const plain = new THREE.Mesh(spot); plain.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // stands in for everything without one of its own
// One of each kind of thing that throws a shadow, dressed as the renderer will draw it into the shadow map.
function shades() {
  const kinds = new Map(); scene.traverse((o) => { if (o.isMesh && o.castShadow && o.customDepthMaterial) kinds.set(`${o.isSkinnedMesh} ${o.isInstancedMesh} ${o.customDepthMaterial.uuid}`, o); });
  kinds.set('plain', plain); return [...kinds.values()].map((o) => { const s = new THREE.Scene(), c = o.clone(false); c.material = o.customDepthMaterial; c.material.side = THREE.BackSide; s.add(c); return s; }); // the side is what the shadow map will ask for, or it would be built twice
}
// Some matches need shaders and textures that others do not. Get them all ready while the title is up, a bit at
// a time, and not on the way into a match. One match of each kind is laid out for as long as it takes to ask.
async function warmUp() {
  const mine = ++warming, kinds = [(l) => l.holes?.length, (l) => l.pads?.length, (l) => l.mowers?.length, (l) => l.sprinklers?.length, (l) => l.dark, (l) => l.defenders.some((d) => d.role === 'ref')].map((has) => SOCCER.find(has)).filter(Boolean);
  await stadium.holes.ready(); lens.warm(scene, camera);
  for (const l of kinds) {
    await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60)));
    if (mode !== 'menu' || mine !== warming || lost) return; // playing already, so stay out of the way
    const other = new Sim(l); other.warmPowers = l === kinds[0]; const people = l.defenders.some((d) => d.role === 'ref') ? createFootballer(l.defenders.find((d) => d.role === 'ref'), 0) : null; if (people) scene.add(people.group);
    gadgets.set(other); stadium.holes.set(other.holes); stadium.turf.setHoles(other.holes.length > 0); lens.warm(scene, camera);
    if (people) { scene.remove(people.group); gone.push(people); } gadgets.set(sim); stadium.holes.set(sim.holes); stadium.turf.setHoles(sim.holes.length > 0);
  }
  // Last, one picture with nothing left out for being out of sight. It sends every shape to the graphics card and
  // builds the shadow shaders, which otherwise happens when you first get near the goal.
  await new Promise((r) => setTimeout(r, 700)); if (mode !== 'menu' || mine !== warming || lost) return;
  // Everybody close up and far off as well, as nobody has been either yet. A shape is sent whole however little of it is drawn.
  const model = players[0]?.view.mesh, others = !model ? [] : allShapes(game).map((g) => { const m = model.clone(false); m.geometry = g; m.customDepthMaterial = model.customDepthMaterial; g.setDrawRange(0, 3); model.parent.add(m); return m; }); if (model) for (const m of [new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat)]) { m.scale.setScalar(0.001); scene.add(m); others.push(m); }
  const out = []; scene.traverse((o) => { if (o.frustumCulled) { out.push(o); o.frustumCulled = false; } });
  try { lens.render(scene, camera, clock); } finally { for (const o of out) o.frustumCulled = true; for (const m of others) { m.removeFromParent(); m.geometry.setDrawRange(0, Infinity); } }
  lens.render(scene, camera, clock); pace.rest = Math.max(pace.rest, 0.5);
}
const idle = setInterval(() => { if (mode !== 'game' && !lost) sharper(); }, 250);

setGame(S.game); await breathe(); lay(); resize(); await breathe(); await lens.prepare(scene, camera, breathe);
await breathe(); await lens.built(shades(), scene); await lens.rehearse(scene, camera, () => !lost, waiting);
requestAnimationFrame((t) => { frame(t); ready({ show, start: () => start(), arcade: () => { S.arcade = true; start(); }, lesson: () => { S.arcade = false; warmUpFirst(Object.assign(() => show('options'), { label: 'Back' })); }, ball: pickBall, stand: (id, drop) => plinth.set(id, drop), option: setOption }); warmUp(); });
sharpen((swap) => new Promise((done) => swaps.push({ swap, done }))).then(() => clearInterval(idle));

// Handy in the browser console: looseBall.sim, looseBall.play(2).
// skipTo(test) runs the game without drawing until test(sim) is true.
const skipTo = (test, limit = 20) => { for (let t = 0; t < limit; t += 1 / 60) { if (test(sim) || mode !== 'game') return true; clock += 1 / 60; advance(1 / 60); draw(1 / 60); } return false; };
window.looseBall = { lens, stage: scene, get sim() { return sim; }, get mode() { return mode; }, play: (i, look) => { S.arcade = false; S.lesson = null; play(i); if (!look && intro > 0) kickOffNow(); }, lesson: () => warmUpFirst(() => play(0)), playRound: (n) => { S.arcade = true; S.lesson = null; playRound(n); if (intro > 0) kickOffNow(); }, show, menu: () => show('season'), skipTo, setGame, camera, renderer, players: () => players, ball: () => ball };
