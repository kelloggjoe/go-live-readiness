import * as THREE from 'three';
import { Sim, GOAL, PITCH, BALL, MAX_KICKS, SPELLS, REF_RANGE, TD_LINE } from './sim.js';
import { LEVELS as SOCCER, FOOTBALL, arcadeRound } from './levels.js';
import { DETAIL } from './assets.js';
import { createStadium } from './stadium.js';
import { createFootballer } from './footballer.js';
import { loadKit } from './people.js';
import { createLens } from './look.js';
import { texturesReady, canvasTexture } from './materials.js';
import { change } from './motion.js';
import { STAR, createGadgets } from './gadgets.js';
import { cutHoles } from './holes.js';
import { createBall, ballLook, ballPicture, BALLS } from './ball.js';
import { createBetween } from './between.js';
import { createInput, readInput, releaseAll, hopUsed } from './input.js';
import { startAudio, setMuted, sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let calm = still;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('loose-ball:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('loose-ball:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

const people = loadKit('soccer'); people.catch(() => {}); // on its way while the fonts load
try { await Promise.race([Promise.all(['Ruckus', 'Ruckus Small', 'Ruckus Text'].map((f) => document.fonts.load(`40px "${f}"`))), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fallback font */ }

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !DETAIL.effects, powerPreference: 'high-performance' }); }
catch { $('status').textContent = 'This game needs WebGL, which this browser has turned off.'; throw new Error('WebGL is not available'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.debug.checkShaderErrors = location.search.includes('check'); // asking about errors makes every shader wait
await people.catch((e) => { $('status').textContent = 'Could not load. Refresh the page to try again.'; throw e; });

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 500);
const stadium = createStadium(scene, renderer), gadgets = createGadgets(scene), lens = createLens(renderer);
const chosen = store.get('ball', 'classic'); ballLook('soccer', BALLS.some((b) => b.id === chosen) ? chosen : 'classic'); // painted while the pictures are still on their way
await texturesReady();
let game = 'soccer', LEVELS, best, stars, ball;
// Arcade: one more defender after every goal. far is the furthest round reached.
let goalSide = 1; // which way the camera swings to watch the net
let arcade = false, round = 1, far = 0, newFar = false, plan;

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
const gone = []; let lost = false, warming = 0, spare = 0, level = 0, sim, players = [], yaw = 0, shake = 0, roll = 0, excitement = 0, clock = 0, bannerTimer = 0;
async function setGame(g) {
  if (g === 'football') await loadKit(g); // not in the menu for now, so only fetched when asked for
  game = g; LEVELS = g === 'football' ? FOOTBALL : SOCCER; best = loadSaved('best'); stars = loadSaved('stars'); far = store.get(`arcade-${g}`, 0);
  setBall(); stadium.setGame(g); document.body.dataset.game = g;
  $('tagline').firstChild.textContent = g === 'football' ? 'You are the ball, and it is not round. Get over the goal line without getting booted.' : 'You are the ball. Get yourself into the goal before somebody boots you back up the pitch.';
}
// Times and stars are saved by match name, so adding matches never mixes them up. They used to be saved
// by number: OLD has those keys, newest first, and which matches had been added by then.
const OLD = {
  soccer: { best: [['best-v4', 1], ['best-v3', 0], ['best-v2', 0, true]], stars: [['stars-soccer-v2', 1], ['stars-soccer', 0]] },
  football: { best: [['best-football-v2', 0], ['best-football', 0, true]], stars: [['stars-football', 0]] },
};
function loadSaved(what) {
  const key = `${what}-by-name-${game}`; let named = store.get(key, null);
  if (!named) {
    const [old, by, cut] = OLD[game][what].find(([k]) => store.get(k, null)) ?? ['', 0], list = LEVELS.filter((l) => (l.added ?? 0) <= by); named = {};
    // The oldest times also count six matches (24 to 29) that were taken out.
    for (const [i, v] of Object.entries(store.get(old, {}))) { const l = cut && i > 23 ? (i > 29 ? list[i - 6] : null) : list[i]; if (l) named[l.name] = v; }
    // Later balls cost more stars now that there are more to find, so keep the ones already won.
    if (what === 'stars' && game === 'soccer') { const had = Object.values(named).reduce((n, v) => n + v, 0); store.set('balls-kept', BALLS.filter((q) => q.was <= had).map((q) => q.id)); }
    store.set(key, named);
  }
  return Object.fromEntries(LEVELS.map((l, i) => [i, named[l.name]]).filter(([, v]) => v));
}
const save = (what, all) => store.set(`${what}-by-name-${game}`, Object.fromEntries(Object.entries(all).map(([i, v]) => [LEVELS[i].name, v])));
// The ball you roll as. Collecting stars in the season unlocks more of them.
const starTotal = () => Object.values(stars).reduce((n, s) => n + s, 0), unlocked = (b, n = starTotal()) => n >= b.stars || store.get('balls-kept', []).includes(b.id);
function setBall() {
  const b = BALLS.find((q) => q.id === store.get('ball', 'classic')), id = b && (game === 'football' || unlocked(b)) ? b.id : 'classic';
  if (ball) { scene.remove(ball.mesh); ball.mesh.material.dispose(); } ball = createBall(game, id); ball.id = id; scene.add(ball.mesh);
}
const eye = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();

// Three star icons, the first n of them filled in.
const starPath = STAR.map(([x, y], i) => `${i ? 'L' : 'M'}${(12 + x * 9.5).toFixed(1)} ${(12.6 - y * 9.5).toFixed(1)}`).join('') + 'Z';
const starIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${starPath}"/></svg>`;
const starRow = (n) => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map((k) => `<svg viewBox="0 0 24 24" class="${k < n ? 'on' : ''}"><path d="${starPath}"/></svg>`).join('')}</span>`;

let plays = 0; // goes up with every level started
function load(i) {
  plays++; spare = 0;
  level = i; plan = arcade ? arcadeRound(round, game) : LEVELS[i]; sim = new Sim(plan, Math.random, game);
  // Anyone who looks the same as last time stays, so trying again starts at once. The rest are thrown away
  // after the next picture, so that new players can take over their shaders.
  const were = players; players = sim.defenders.map((d, n) => {
    const like = `${game} ${d.role} ${d.spell} ${!!d.sprint}`, old = were[n]; if (old?.like === like) { were[n] = null; old.view.reset(); old.ring.visible = false; return old; }
    const view = createFootballer(d, n, game), ring = new THREE.Group();
    ring.add(...(d.role === 'ref' ? [new THREE.Mesh(zoneGeo, zoneMats[d.spell][0]), new THREE.Mesh(discGeo, zoneMats[d.spell][1])] : [new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat)])); ring.position.y = 0.03; ring.visible = false;
    scene.add(view.group, ring); return { view, ring, like };
  });
  for (const p of were) if (p) { scene.remove(p.view.group, p.ring); gone.push(p.view); }
  stadium.setSky(plan.sky); stadium.holes.set(sim.holes); stadium.turf.setHoles(sim.holes.length > 0); gadgets.set(sim); roll = 0;
  $('slope').hidden = !sim.tilting; excitement = 0;
  snap();
  $('levelName').textContent = plan.name; $('kicks').innerHTML = '<i></i>'.repeat(MAX_KICKS); $('stars').hidden = arcade; $('stars').innerHTML = starRow(0); shownBoost = 1; charge = fill = 0; $('sparks').replaceChildren(); freeze = 0; document.body.dataset.impact = ''; $('boost').classList.remove('fed'); $('boostBtn').classList.remove('fed');
}

function play(i) {
  if (tier > pace.lowest && !pace.fixed && !pace.before) setTier(tier - 1); pace.rest = 0.6; pace.n = pace.sum = pace.worst = pace.next = pace.quick = pace.before = 0;
  load(i); mode = 'game'; for (const p of pows.splice(0)) p.el.remove(); $('banner').classList.remove('on'); releaseAll(); startAudio(); sound('start');
  document.body.dataset.mode = 'game'; $('view').focus(); resize();
}
// Arcade rounds follow straight on from each other, and your lives have to last the whole run.
function playRound(n, lives = MAX_KICKS) {
  if (n === 1) newFar = false; round = n; if (n > far) { far = n; newFar = true; store.set(`arcade-${game}`, far); }
  play(level); sim.kicksLeft = lives;
}
const start = () => (arcade ? playRound(1) : play(level));
function banner(title, sub = '', secs = 1.4) { $('bannerTitle').textContent = title; $('bannerSub').firstChild.textContent = sub; $('banner').classList.add('on'); bannerTimer = secs; }

// The three screens you see when not playing. Season is the fixture list.
function show(screen) {
  arcade = false; round = 1; load(level); mode = 'menu'; pose(); aimCamera(); eye.copy(want); look.copy(wantLook); document.body.dataset.mode = 'menu'; document.body.dataset.screen = screen;
  let keep = $('levels').scrollTop; $('levels').innerHTML = LEVELS.map((l, i) => `<button id="level${i}" data-i="${i}" aria-pressed="${i === level}" aria-label="${i + 1}. ${l.name}${best[i] ? ', won' : ''}, ${stars[i] ?? 0} of 3 stars"><i>${i + 1}</i><b>${l.name}</b>${starRow(stars[i] ?? 0)}</button>`).join('');
  const list = $('levels'), at = $('level' + level); if (screen === 'season') { const to = at.offsetTop - list.offsetTop; if (to < keep || to + at.offsetHeight > keep + list.clientHeight) keep = to - (list.clientHeight - at.offsetHeight) / 2; list.scrollTop = keep; }
  const l = LEVELS[level], facts = [`${l.defenders.length} players`, ...(best[level] ? [`your best ${best[level].toFixed(1)} s`] : [])], won = Object.keys(best).length;
  $('fixture').innerHTML = `<b>${level + 1}. ${l.name}</b> <span>${facts.join(', ')}. ${l.tip}</span>`;
  $('seasonLine').textContent = won ? `${won} of ${LEVELS.length} matches won` : `${LEVELS.length} matches, three stars in each`;
  const total = starTotal(), next = BALLS.find((b) => !unlocked(b, total)); $('shopLine').textContent = next ? `Next ball in ${next.stars - total} star${next.stars - total === 1 ? '' : 's'}` : 'Every ball unlocked';
  if (screen === 'shop') drawShop();
  $('arcadeLine').textContent = far > 1 ? `Your furthest: round ${far}` : 'One more defender every goal';
  resize();
}
const menu = () => show('season'), focusOn = { title: 'toSeason', season: 'play', options: 'optBack', shop: 'shopBack' };
let from = 'toSeason'; // the title button to go back to
function go(screen, back) { sound('whoosh'); change(back ? 'back' : 'on', () => { show(screen); $(screen === 'title' ? from : focusOn[screen]).focus({ preventScroll: true }); }, still); }
function drawShop() {
  const total = starTotal(); $('shopStars').innerHTML = `${starIcon}<b>${total}</b> of ${LEVELS.length * 3} stars`;
  $('balls').innerHTML = BALLS.map((b, i) => { const open = unlocked(b, total), on = ball.id === b.id; return `<button data-ball="${b.id}" style="--n:${i * 0.6 + 1}" class="${open ? '' : 'shut'}" aria-pressed="${on}" ${open ? '' : 'aria-disabled="true"'} aria-label="${b.name}, ${on ? 'in use' : open ? 'unlocked' : `needs ${b.stars} stars`}"><img src="${ballPicture(b.id)}" alt="" width="110" height="110"><b>${b.name}</b><span>${on ? 'In use' : open ? 'Use' : `${starIcon}${b.stars}`}</span></button>`; }).join('');
}
$('balls').addEventListener('click', (e) => {
  const el = e.target.closest('[data-ball]'); if (!el) return; startAudio(); const b = BALLS.find((q) => q.id === el.dataset.ball);
  if (!unlocked(b)) { if (!still) el.animate([0, -7, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260); return; }
  store.set('ball', b.id); setBall(); sound('hop'); for (const q of $('balls').children) { const on = q === el; q.setAttribute('aria-pressed', on); if (!q.classList.contains('shut')) { q.lastElementChild.textContent = on ? 'In use' : 'Use'; q.setAttribute('aria-label', `${q.children[1].textContent}, ${on ? 'in use' : 'unlocked'}`); } }
});
const home = () => go(arcade ? 'title' : 'season', true);
const kickOff = (fn) => { startAudio(); change('kick', fn, still); };
// Title picture: the first few defenders bearing down on the ball.
function pose() {
  const refs = sim.defenders.filter((d) => d.role === 'ref'), cast = [...refs.slice(0, 1), ...sim.defenders.filter((d) => d.role === 'chase' || d.role === 'hold')];
  [[1.15, -2.7], [2.9, -5.6], [-1.6, -7.5], [5.5, -9]].forEach(([x, z], i) => {
    const d = cast[i]; if (!d) return;
    const c = Math.cos(yaw), s = Math.sin(yaw); d.x = sim.ball.x + x * c + z * s; d.z = sim.ball.z - x * s + z * c;
    d.heading = Math.atan2(sim.ball.x - d.x, sim.ball.z - d.z); d.vx = Math.sin(d.heading) * 3.4; d.vz = Math.cos(d.heading) * 3.4;
  });
}
function card(title, text, primary, action, got = -1) {
  mode = 'over'; document.body.dataset.mode = 'over'; releaseAll();
  $('cardStars').hidden = got < 0; $('cardStars').innerHTML = got < 0 ? '' : starRow(got); $('cardTitle').textContent = title; $('cardText').textContent = text; $('primary').textContent = primary; $('primary').onclick = action;
  $('retry').hidden = action === retry; $('primary').focus({ preventScroll: true }); resize();
}
const retry = () => (mode === 'menu' ? null : start());
function finish() {
  if (arcade) { if (sim.phase === 'goal') playRound(round + 1, sim.kicksLeft); else card(`Round ${round}`, newFar ? 'The furthest you have ever got.' : `Your furthest is round ${far}.`, 'Go again', retry); return; }
  if (sim.phase === 'goal') {
    const t = sim.time, record = !best[level] || t < best[level]; if (record) { best[level] = t; save('best', best); }
    const got = sim.starCount, had = starTotal(); if (got > (stars[level] ?? 0)) { stars[level] = got; save('stars', stars); }
    const won = game === 'soccer' ? BALLS.filter((b) => unlocked(b) && !unlocked(b, had)).map((b) => b.name) : [];
    const last = level === LEVELS.length - 1;
    card(last ? 'You did it' : game === 'football' ? 'Touchdown!' : 'Goal!', `${won.length ? `New ball unlocked: ${won.join(' and ')}. ` : ''}${t.toFixed(1)} seconds${record ? ', your best yet' : `, best ${best[level].toFixed(1)}`}. Lives lost: ${MAX_KICKS - sim.kicksLeft}. Nutmegs: ${sim.nutmegs}.${last ? '' : ` Up next: ${LEVELS[level + 1].tip}`}`, last ? 'Back to menu' : `Next: ${LEVELS[level + 1].name}`, last ? home : () => play(level + 1), got);
  } else card('Out of lives', LEVELS[level].tip, 'Try again', retry);
}
function pause(on) {
  if (on && mode === 'game') { mode = 'paused'; $('pauseRetry').textContent = arcade ? 'Start over' : 'Restart level'; document.body.dataset.mode = 'paused'; releaseAll(); $('resume').focus({ preventScroll: true }); }
  else if (!on && mode === 'paused') { mode = 'game'; document.body.dataset.mode = 'game'; $('view').focus(); }
}

$('levels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { level = +b.dataset.i; menu(); $('level' + level).focus({ preventScroll: true }); } });
$('play').onclick = () => kickOff(start);
$('toSeason').onclick = () => { startAudio(); from = 'toSeason'; go('season'); }; $('toOptions').onclick = () => { startAudio(); from = 'toOptions'; go('options'); };
$('toArcade').onclick = () => { from = 'toArcade'; kickOff(() => { arcade = true; playRound(1); }); };
$('toShop').onclick = () => { startAudio(); from = 'toShop'; go('shop'); };
$('back').onclick = $('optBack').onclick = $('shopBack').onclick = () => go('title', true);
$('retry').onclick = retry; $('resume').onclick = () => pause(false); $('pauseRetry').onclick = retry;
$('pause').onclick = () => pause(true);
for (const b of document.querySelectorAll('[data-menu]')) b.onclick = home;
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && mode === 'menu' && document.body.dataset.screen !== 'title') { go('title', true); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'game');
  if (e.code === 'KeyM') mute();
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
function setTier(n) { tier = n; store.set('tier', n); const [size, samples, grass, glow, canvas] = STEPS[n]; lens.samples = samples; lens.on = bestLens && !fast() && !!glow; lens.scale = size / canvas; stadium.turf.blades?.setShare(grass); resize(); }
const made = { w: 0, h: 0, ratio: 0 }; let settled = 0; // when to resize
let dirty = 0; // pictures still to draw while nothing is moving
function resize() {
  dirty = 3; settled = 0;
  const w = innerWidth, h = innerHeight; ratio = quality();
  if (made.w !== w || made.h !== h || made.ratio !== ratio) { renderer.setDrawingBufferSize(w, h, ratio); Object.assign(made, { w, h, ratio }); } // even setting the same size again throws the picture away
  lens.resize();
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
  if (pace.fixed || raw > 0.25) return; if (pace.rest > 0) { pace.rest -= raw; return; }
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

// Options, kept between visits.
const options = { sound: store.get('muted', false) ? 'off' : 'on', shake: store.get('shake', 'on'), picture: store.get('picture', 'best') };
function setOption(key, v, again = true) {
  options[key] = v; if (key === 'sound') store.set('muted', v === 'off'); else store.set(key, v);
  if (key === 'sound') { setMuted(v === 'off'); }
  if (key === 'shake') calm = still || v === 'off';
  if (key === 'picture') { if (again) { pace.lowest = 0; tier = 0; } setTier(tier); } // choosing again starts over from the top
  for (const b of document.querySelectorAll(`[data-opt=${key}] button`)) b.setAttribute('aria-pressed', b.dataset.v === v);
}
for (const [k, v] of Object.entries(options)) setOption(k, v, false);
$('options').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { startAudio(); setOption(b.parentElement.dataset.opt, b.dataset.v); } });
const mute = () => setOption('sound', options.sound === 'on' ? 'off' : 'on');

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
const HANDLERS = {
  kicked(e) { shake = 1; turf(e.x, e.z, 26, 1.3); banner(e.by === 'keeper' ? 'Saved!' : e.by === 'mower' ? 'Mown down!' : e.drag ? 'Dragged back!' : game === 'football' ? 'Punted!' : 'Kicked away!', livesLeft(sim.kicksLeft)); },
  nutmeg(e) { pow(e.who); charge = 1; shownBoost = Math.min(shownBoost, sim.boost); feed(e.who); },
  goal() { excitement = 1; goalSide = sim.ball.x > 0 ? -1 : 1; }, net() { shake = 1.25; hitStop(); },
  star(e) { $('stars').innerHTML = starRow(sim.starCount); turf(e.x, e.z, 5, 0.6); },
  squash(e) { turf(e.x, e.z, 14); },
  post() { shake = 0.3; },
  hop() { hopUsed(); },
  fall() { if (sim.phase === 'play') banner('Down you go!', livesLeft(sim.kicksLeft - 1)); }, // after a kick, that life has been called already
  collapse(e) { shake = Math.max(shake, 0.55); turf(e.x, e.z, 20, 1.6); },

};

// Jump the camera straight to where it wants to be.
function snap() { yaw = wantYaw(); aimCamera(); eye.copy(want); look.copy(wantLook); }
// Football can score anywhere on the line, so its camera looks straight upfield.
const wantYaw = () => (game === 'football' ? THREE.MathUtils.clamp(sim.ball.x * 0.008, -0.3, 0.3) : THREE.MathUtils.clamp(Math.atan2(sim.ball.x, sim.ball.z - GOAL.z + 8), -1.25, 1.25));
const EDGE_X = PITCH.halfW + PITCH.apron - 0.3, EDGE_Z = PITCH.halfL + PITCH.apron - 0.3;
function aimCamera() {
  const b = sim.ball, y = Math.max(-0.4, b.y), menuView = mode === 'menu', scored = sim.phase === 'goal' && game === 'soccer', dist = menuView ? 2.1 : scored ? 4.6 : 3.3, a = yaw + (scored ? goalSide * 0.62 : menuView ? Math.sin(clock * 0.25) * 0.12 : 0);
  want.set(b.x + Math.sin(a) * dist, (menuView ? 0.5 : 1.25) + y * 0.55, b.z + Math.cos(a) * dist);
  if (scored) { want.x = THREE.MathUtils.clamp(b.x * 0.4 + goalSide * 2.6, -3, 3); want.z = Math.max(want.z, GOAL.z + 2.3); } // off to one side in front of the goal, to watch the net go
  want.x = THREE.MathUtils.clamp(want.x, -EDGE_X, EDGE_X); want.z = Math.min(want.z, EDGE_Z); // stay out of the stands
  wantLook.set(b.x - Math.sin(a) * 4, (menuView ? 0.7 : 0.55) + y * 0.5, b.z - Math.cos(a) * 4);
  if (scored) wantLook.set(b.x * 0.8, 0.5 + y * 0.5, b.z);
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

const arrows = Array.from({ length: 6 }, () => { const el = document.createElement('i'); el.hidden = true; $('arrows').append(el); return { el, kind: '', on: false }; }), local = new THREE.Vector3();
function warn() { // arrows for danger the camera cannot see: a defender about to reach you, or a sprinter
  const show = mode === 'game' && sim.phase === 'play'; let n = 0;
  if (show) for (const d of sim.defenders) {
    if (d.state === 'fallen' || n === arrows.length) continue;
    const dist = Math.hypot(d.x - sim.ball.x, d.z - sim.ball.z); if (dist > (d.dash > 0 ? 10 : 5)) continue;
    local.set(d.x, 1, d.z).project(camera); const inView = local.z < 1 && Math.abs(local.x) < 1.02; if (inView) continue;
    const rx = d.x - sim.ball.x, rz = d.z - sim.ball.z, x = rx * Math.cos(yaw) - rz * Math.sin(yaw), y = rx * Math.sin(yaw) + rz * Math.cos(yaw);
    const l = Math.hypot(x, y) || 1, a = Math.atan2(y, x);
    const q = arrows[n++], kind = d.dash > 0 ? 'fast' : 'near'; if (q.kind !== kind) q.el.className = q.kind = kind; if (!q.on) { q.on = true; q.el.hidden = false; }
    q.el.style.transform = `translate(${(0.5 + (x / l) * 0.44) * made.w}px,${(0.5 + (y / l) * 0.36) * made.h}px) rotate(${a}rad) scale(${1.5 - dist / 18})`;
  }
  for (; n < arrows.length; n++) if (arrows[n].on) { arrows[n].on = false; arrows[n].el.hidden = true; }
}

// Soft dark patches where feet and the ball meet the grass, which the sun's shadow alone does not give.
const spot = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), touch = new THREE.InstancedMesh(spot, cutHoles(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: '#000', opacity: 0.62, alphaMap: canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#999'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) })), 110); touch.frustumCulled = false; touch.renderOrder = 1; scene.add(touch);
const foot = new THREE.Vector3();
let marks = 0;
function put(x, y, z, size) { if (marks >= 110) return; const s = size * (1 + Math.max(0, y) * 1.6), k = Math.max(0.001, 1 - Math.max(0, y) * 2.2); dummy.position.set(x, 0.012 + marks * 0.00004, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(k < 0.05 ? 0.0001 : s); dummy.updateMatrix(); touch.setMatrixAt(marks++, dummy.matrix); }
function shadows() {
  marks = 0;
  if (!sim.falling) put(sim.ball.x, sim.ball.y - BALL.r, sim.ball.z, 0.4);
  for (const { view } of players) { if (view.group.position.distanceToSquared(camera.position) > 900 || view.group.position.y < -0.05) continue; if (!view.group.visible) continue; for (const b of view.feet) { foot.setFromMatrixPosition(b.matrixWorld); put(foot.x, foot.y - 0.1, foot.z, 0.46); } }
  dummy.scale.setScalar(1); touch.count = marks; touch.instanceMatrix.needsUpdate = true;
}

// Nutmegs fill the burst bar, and you should feel it without reading anything: green sparks fly from
// the player's legs into the bar, which swells and fills up green, while the ball itself glows.
let charge = 0, shownBoost = 1, fill = 0;
function feed(d) {
  const bar = $('boostFill').parentElement, box = bar.getBoundingClientRect(), wrap = $('boost'); local.set(d.x, 0.35, d.z).project(camera);
  const x0 = THREE.MathUtils.clamp((local.x + 1) / 2, 0.2, 0.8) * innerWidth, y0 = local.z < 1 ? THREE.MathUtils.clamp((1 - local.y) / 2, 0.3, 0.8) * innerHeight : innerHeight * 0.7;
  if (!still) for (let i = 0; i < 12; i++) {
    const el = document.createElement('i'), x1 = box.left + box.width * (0.08 + 0.84 * (i / 11)), y1 = box.top + box.height / 2, bend = (i % 2 ? 1 : -1) * (60 + i * 9), at = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`; $('sparks').append(el);
    el.animate([{ transform: at(x0, y0, 0.4), easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: at(x0 + bend, y0 - 30 - (i % 4) * 22, 1.5), offset: 0.38, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: at(x1, y1, 0.7) }], { duration: 430 + i * 22, fill: 'both' }).onfinish = () => el.remove();
  }
  fill = still ? 0 : 0.36; wrap.classList.remove('fed'); void wrap.offsetWidth; wrap.classList.add('fed'); $('boostBtn').classList.remove('fed'); void $('boostBtn').offsetWidth; $('boostBtn').classList.add('fed');
}
// The page is only touched when what it says has changed.
const said = new Map(), H = Object.fromEntries(['kicks', 'distance', 'unit', 'time', 'boostFill', 'boost', 'curse', 'curseName', 'curseFill'].map((k) => [k, $(k)])), say = (key, v, fn) => { if (said.get(key) !== v) { said.set(key, v); fn(v); } };
function hud(dt = 0) {
  charge = Math.max(0, charge - dt * 0.9); fill = Math.max(0, fill - dt); // the bar starts filling as the sparks land
  shownBoost = sim.boost < shownBoost ? sim.boost : fill > 0 ? shownBoost : shownBoost + (sim.boost - shownBoost) * (1 - Math.exp(-11 * dt));
  say('kicks', `${plays}/${sim.kicksLeft}`, () => { const pips = H.kicks.children; for (let i = 0; i < pips.length; i++) pips[i].className = i < sim.kicksLeft ? '' : 'gone'; });
  say('distance', Math.max(0, Math.round(game === 'football' ? (sim.ball.z - TD_LINE) / 0.87 : sim.ball.z - GOAL.z)), (v) => { H.distance.textContent = v; }); say('unit', game === 'football' ? 'yards to go' : 'm to goal', (v) => { H.unit.textContent = v; }); say('time', Math.round(sim.time * 10), (v) => { H.time.textContent = (v / 10).toFixed(1); });
  say('fill', Math.round(shownBoost * 500), (v) => { H.boostFill.style.transform = `scaleX(${v / 500})`; }); say('winded', !!(sim.winded || sim.spell?.kind === 'heavy'), (v) => H.boost.classList.toggle('winded', v));
  const s = sim.spell; say('curse', !s, (v) => { H.curse.hidden = v; });
  if (s) { say('spell', s.kind, (k) => { H.curse.style.setProperty('--c', SPELLS[k].color); H.curseName.textContent = SPELLS[k].name; }); H.curseFill.style.transform = `scaleX(${Math.max(0, s.t / s.secs)})`; }
  const m = ball.mesh.material; if (s) { m.emissive.set(SPELLS[s.kind].color); m.emissiveIntensity = 0.55; } else { m.emissive.set('#fff'); m.emissiveIntensity = ball.glow || (sim.dark ? 0.14 : 0); if (charge > 0) { m.emissive.set('#39d353'); m.emissiveIntensity = Math.max(ball.glow, charge * 1.1); } }
}

// Impact frames: as the ball meets the net everything stops for a moment, and the picture is swapped for
// two hard black and white drawings of itself with speed lines bursting from the ball. Off with camera shake.
const FREEZE = 0.17; let freeze = 0;
function hitStop() {
  if (calm) return; freeze = FREEZE; local.set(sim.ball.x, sim.ball.y, sim.ball.z).project(camera);
  const w = innerWidth, h = innerHeight, cx = (local.x + 1) / 2 * w, cy = (1 - local.y) / 2 * h, far = Math.hypot(w, h), near = Math.min(w, h) * 0.17, at = (a, r) => `${(cx + Math.cos(a) * r).toFixed(0)},${(cy + Math.sin(a) * r).toFixed(0)}`, lines = (seed) => { let d = ''; for (let i = 0; i < 64; i++) { const a = ((i + Math.random() * 0.8) / 64) * Math.PI * 2, wide = 0.008 + Math.random() * 0.026; d += `M${at(a, near * (1 + Math.random() * seed))}L${at(a - wide, far)} ${at(a + wide, far)}Z`; } return d; };
  $('impact').innerHTML = `<path d="${lines(1.3)}"/><path d="${lines(2.4)}"/><path d="${lines(3.2)}"/>`; drawImpact();
}
function drawImpact() { const k = freeze > FREEZE * 0.66 ? '1' : freeze > FREEZE * 0.3 ? '2' : freeze > 0 ? '3' : ''; if (document.body.dataset.impact !== k) document.body.dataset.impact = k; }

function advance(dt, raw = dt) {
  const i = readInput(dt), c = Math.cos(yaw), s = Math.sin(yaw);
  const input = { x: i.x * c - i.y * s, z: -i.x * s - i.y * c, boost: i.boost, hop: i.hop && mode === 'game' };
  if (sim.phase === 'goal' && game === 'soccer' && !calm && sim.ball.netted && sim.phaseTime < 0.3) dt *= 0.3; // full speed into the net, then a beat of slow motion as it stretches
  if (freeze > 0) { freeze -= raw; drawImpact(); if (freeze > 0) return; }
  // The rules run up to or just past the present, so the blend between the last two steps lands exactly on now.
  for (spare += dt; spare > 0; spare -= STEP) { if (spare <= STEP) between.before(sim); sim.step(STEP, input); }
  for (const e of sim.events) { sound(e.type); HANDLERS[e.type]?.(e); } sim.events.length = 0;
  if (mode === 'game' && ((sim.phase === 'goal' && sim.phaseTime > 1.9) || (sim.phase === 'lost' && sim.phaseTime > 1))) finish();
}

const between = createBetween(), STEP = 1 / 120; let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (mode === 'menu' && now - last < 9.5) return; // the title does not need more than 90 pictures a second, and phones stay cooler
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  // Nothing to draw while paused or behind the solid menus.
  const screen = document.body.dataset.screen, idle = mode === 'paused' || (mode === 'menu' && (screen === 'shop' || screen === 'options'));
  if (settled && now >= settled) resize();
  if (lost || (idle && dirty <= 0)) return; dirty--;
  if (mode !== 'paused') { clock += dt; if (mode !== 'menu') advance(dt); draw(dt); }
  lens.hurt += ((mode === 'game' && sim.phase === 'kicked' ? 1 : 0) - lens.hurt) * Math.min(1, dt * 6); lens.render(scene, camera, clock); for (const v of gone.splice(0)) v.dispose();
  if (mode === 'game' || (mode === 'menu' && !idle)) keepPace(raw);
}

const eyes = new THREE.Frustum(), eyesAt = new THREE.Matrix4(), sight = { x: 0, z: 0, sees: (s) => eyes.intersectsSphere(s) };
function draw(dt) {
  between.show(sim, mode === 'menu' ? 1 : 1 + spare / STEP); picture(dt); between.restore();
}
function picture(dt) {
  ball.update(sim.ball, dt); follow(dt); camera.updateMatrixWorld(); eyes.setFromProjectionMatrix(eyesAt.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); sight.x = sim.ball.x; sight.z = sim.ball.z; stadium.holes.update(sim.holes); gadgets.update(sim, dt, clock);
  sim.defenders.forEach((d, i) => {
    const { view, ring } = players[i]; view.update(d, dt, camera, sight);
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
  let flying = plays < 2; // drawn once behind the title, so the first kick does not wait for its shader
  for (let i = 0; i < BITS; i++) { const p = bit[i]; if (p.y <= -5) continue; flying = true; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.y * 9, i, p.x * 5); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); }
  bits.visible = flying; if (flying) bits.instanceMatrix.needsUpdate = true;
  stadium.update(sim.ball, clock, calm ? 0 : Math.max(excitement, 0.04), dt, camera); shadows();
  if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').classList.remove('on');
  hud(dt); warn(); drawPows(dt);
}

// Keep the chosen level when a new version of the page is published.
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ level, screen: document.body.dataset.screen }));
const begin = (d) => { setGame('soccer'); level = LEVELS[d?.level] ? d.level : Math.max(0, LEVELS.findIndex((_, i) => !best[i])); show(focusOn[d?.screen] ? d.screen : 'title'); $('play').disabled = false; $('play').textContent = 'Kick off'; $('status').hidden = true; for (const b of document.querySelectorAll('#title .big')) b.disabled = false; requestAnimationFrame(frame); warmUp(); };
// Some matches need shaders and textures that others do not. Get them all ready while the title is up, a bit at
// a time, and not on the way into a match. One match of each kind is laid out for as long as it takes to ask.
async function warmUp() {
  const mine = ++warming, kinds = [(l) => l.holes?.length, (l) => l.pads?.length, (l) => l.mowers?.length, (l) => l.dark, (l) => l.defenders.some((d) => d.role === 'ref')].map((has) => SOCCER.find(has)).filter(Boolean);
  await stadium.holes.ready(); lens.warm(scene, camera);
  for (const l of kinds) {
    await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60)));
    if (mode !== 'menu' || mine !== warming || lost) return; // playing already, so stay out of the way
    const other = new Sim(l), people = l.defenders.some((d) => d.role === 'ref') ? createFootballer(l.defenders.find((d) => d.role === 'ref'), 0) : null; if (people) scene.add(people.group);
    gadgets.set(other); stadium.holes.set(other.holes); stadium.turf.setHoles(other.holes.length > 0); lens.warm(scene, camera);
    if (people) { scene.remove(people.group); gone.push(people); } gadgets.set(sim); stadium.holes.set(sim.holes); stadium.turf.setHoles(sim.holes.length > 0);
  }
  // Last, one picture with nothing left out for being out of sight. It sends every shape to the graphics card and
  // builds the shadow shaders, which otherwise happens when you first get near the goal.
  await new Promise((r) => setTimeout(r, 700)); if (mode !== 'menu' || mine !== warming || lost) return;
  const out = []; scene.traverse((o) => { if (o.frustumCulled) { out.push(o); o.frustumCulled = false; } });
  lens.render(scene, camera, clock); for (const o of out) o.frustumCulled = true; pace.rest = Math.max(pace.rest, 0.5);
}
if (hot?.ready) hot.ready(begin); else begin();

// Handy in the browser console: looseBall.sim, looseBall.play(2).
// skipTo(test) runs the game without drawing until test(sim) is true.
const skipTo = (test, limit = 20) => { for (let t = 0; t < limit; t += 1 / 60) { if (test(sim) || mode !== 'game') return true; clock += 1 / 60; advance(1 / 60); draw(1 / 60); } return false; };
window.looseBall = { lens, stage: scene, get sim() { return sim; }, get mode() { return mode; }, play: (i) => { arcade = false; play(i); }, playRound: (n) => { arcade = true; playRound(n); }, show, menu, skipTo, setGame, camera, renderer, players: () => players };
