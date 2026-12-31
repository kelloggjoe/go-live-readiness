import { Match, TEAMS } from './lib/sim.js';
import { View } from './lib/view.js';
import { Replay } from './lib/replay.js';
import { Practice, DRILLS } from './lib/practice.js';
import * as input from './lib/input.js';
import * as audio from './lib/audio.js';
import { CityMap } from './lib/map.js';
import { STOPS, LAST, sides, rival } from './lib/campaign.js';
import { LOOK } from './lib/kit.js';
import * as motion from './lib/motion.js';

// The court, shirts and sign are painted once, so the typeface has to be here first.
await Promise.race([Promise.all([document.fonts.load('40px Ruckus'), document.fonts.load('20px "Ruckus Small"')]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);

const $ = id => document.getElementById(id), KEY = 'rooftop-spike', STEP = 1 / 120, SCREENS = ['title', 'map', 'setup', 'how', 'settings', 'paused', 'over'];
const coarse = matchMedia('(pointer: coarse)').matches;
const opt = { mode: '0', level: 'normal', points: '11', roof: 'dusk', net0: 3, net1: 3, net6: 3, sound: true, music: '2', fx: '3', replays: 'on', hints: 'on', assist: 'on', shake: 'on', rumble: 'on', quality: 'auto', side: '0', camp: 0, at: 0, wins: 0, played: 0, taught: 0 };
try { Object.assign(opt, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage blocked, defaults are fine */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch { /* same */ } };
// Easier opponents come with a wider beat for you.
const WIDE = { easy: 1.35, normal: 1.15, hard: 1.05, expert: 1 };

let view, M, state = 'title', kind = 'match', acc = 0, last = performance.now(), startWas = false, backTo = 'title', drills = null, intro = 0, overT = 0, wasPress = false;
const tape = new Replay(), camp = () => kind === 'campaign', two = () => kind === 'match' && opt.mode === '2', me = () => +((camp() ? opt.side : opt.mode) === '1');
// Both teams for the next match, as places in the engine's list. Beating the champions lets you play as them.
const champ = () => opt.camp > LAST, pair = () => camp() ? sides(opt.at, me()) : opt.mode === '3' ? [6, 1] : [0, 1], plural = t => TEAMS[t].name.split(' ')[1];
let city = null, wait = false, fresh = false, said = '';
const demo = () => new Match({ level: 'normal', humans: [false, false], points: 15 });
const inGame = s => s === 'play' || s === 'paused' || (backTo === 'paused' && (s === 'how' || s === 'settings'));
// Who plays at the net, picked on the setup screen
const front = t => opt['net' + t] ?? 3;
// The team standing in a row, for the setup screen
const spot = p => -2.45 + p.idx * 1.62;
let row = null; function lineup(tm) { const T = pair(), key = tm + '/' + T; if (row?.key === key) return; enter = 0; view.cast(T); row = new Match({ humans: [false, false], seed: 3, teams: T }); row.phase = 'lineup'; row.show = tm; row.key = key; row.sv = null; row.ball.holder = null; Object.assign(row.ball, { x: tm ? -30 : 30, z: 60, y: 1 }); for (const p of row.players) { const on = p.team === tm; Object.assign(p, { x: on ? 6 : 80, z: on ? spot(p) : 60, face: 0, vx: 0, vz: 0, state: 'run' }); } }

let enter = 0; const DEPTH = { title: 0, map: 1, setup: 1.5, how: 2, settings: 2, paused: 1, over: 2, play: 3 };
function show(s) {
  const was = state; state = s; document.body.classList.toggle('live', s === 'play'); document.body.dataset.at = s; for (const id of SCREENS) if (id !== was || id === s) $(id).hidden = id !== s; if (s === 'setup') { enter = 0; row = null; }
  $('hud').hidden = !inGame(s); $('pause').hidden = s !== 'play'; $('pad').hidden = !(coarse && s === 'play');
  if (s === 'setup') setup(); if (s === 'map') openMap(); if (s === 'title') { view?.venue(opt.roof); $('campLine').textContent = champ() ? 'Won. Go back any time' : opt.camp ? `Rooftop ${opt.camp + 1} of ${STOPS.length} next` : 'Six rooftops, six teams'; $('pracLine').textContent = opt.played || opt.taught ? `${DRILLS.length} short drills` : 'New here? Two minutes, start with this'; }
  if (view) motion.change(was, s, SCREENS, DEPTH[s] < DEPTH[was]); motion.blobs(); wake(s === 'play'); audio.scene(s === 'play' ? 'match' : inGame(s) ? 'hold' : 'menu'); input.clear(); if (s === 'play') document.activeElement?.blur(); else $(s).querySelector('.go')?.focus({ preventScroll: true });
}
function setup() {
  const C = camp(), T = pair(), tm = C ? me() : me(), S = STOPS[opt.at], foe = T[1 - tm]; motion.title($('setupH'), C ? TEAMS[foe].name : kind === 'practice' ? 'Practice' : 'Match');
  $('setupP').textContent = C ? S.say : kind === 'practice' ? 'Ten short drills. Nobody plays against you.' : ''; $('setupP').hidden = kind === 'match';
  document.querySelector('[data-opt=mode]').hidden = C; document.querySelector('[data-opt=mode] [data-v="3"]').hidden = !champ(); if (opt.mode === '3' && !champ()) opt.mode = '0'; document.querySelector('[data-opt=mode] [data-v="2"]').hidden = coarse || kind !== 'match'; if ((coarse || kind !== 'match') && opt.mode === '2') opt.mode = '0';
  for (const k of ['level', 'points', 'roof']) document.querySelector(`#setup [data-opt=${k}]`).hidden = kind !== 'match' || (k === 'level' && two());
  const t = T[tm], sq = two() ? 'none' : t + '/' + front(t); if ($('squad').dataset.k !== sq) { const had = $('squad').dataset.k?.split('/')[0] === String(t); $('squad').dataset.k = sq; $('squad').classList.toggle('still', had); $('squad').innerHTML = two() ? '' : [0, 1, 2, 3].map(i => { const Q = TEAMS[t], s = Q.stats[i], up = i === front(t), bar = v => `<i style="--v:${Math.round(Math.max(.1, Math.min(1, v)) * 100)}%"></i>`; return `<tr><th><button data-net="${i}" aria-pressed="${up}" aria-label="Put ${Q.names[i]} at the net">${Q.names[i]}<small>${up ? 'at the net' : ''}</small></button></th><td>${bar((s.speed - 6) / 2.7)}</td><td>${bar((s.power - .65) / .45)}</td><td>${bar((s.jump - .88) / .3)}</td><td>${bar((s.touch - .7) / .6)}</td><td>${bar((s.block - .65) / .65)}</td></tr>`; }).join(''); } $('squadBox').hidden = two();
  view?.venue(C ? S.key : kind === 'practice' ? 'dawn' : opt.roof, T); lineup(tm); paint();
}
function begin() {
  audio.start(); volumes(); call(''); const prac = kind === 'practice', T = pair(), S = camp() ? STOPS[opt.at] : null, where = S ? S.key : prac ? 'dawn' : opt.roof, nets = [3, 3]; if (!two()) nets[me()] = front(T[me()]);
  const lv = S ? S.level : prac ? 'easy' : opt.level; M = new Match({ teams: T, nets, points: prac ? 99 : S ? (S.final ? 15 : 11) : +opt.points, level: lv, wide: two() ? 1.15 : S ? 1.35 - Math.min(1, opt.at / 5) * .3 : WIDE[prac ? 'easy' : opt.level], humans: two() ? [true, true] : [me() === 0, me() === 1], practice: prac, autorun: opt.assist === 'on' });
  view.cam3.side = two() ? 0 : me() ? -1 : 1; view.venue(where, T); audio.cast(T); for (const i of [0, 1]) { const Q = LOOK[T[i]], h = $('hud').style, k = 'ab'[i], light = Q.dark; $('n' + i).textContent = TEAMS[T[i]].short; h.setProperty('--' + k, '#' + Q.ui.toString(16).padStart(6, '0')); h.setProperty('--g' + k, '#' + (Q.glow || Q.ui).toString(16).padStart(6, '0')); h.setProperty('--t' + k, light ? 'var(--jet)' : '#fff'); } audio.rain(view.stage.wet); audio.place(view.stage.name); view.clear(); tape.clear(); $('tag').hidden = true; $('pad').style.opacity = ''; drills = prac ? new Practice(M, me()) : null; intro = prac ? 0 : 3.1; if (!prac) { M.phaseT = .4; M.posing = true; for (const p of M.players) { const s = M.side(p.team), L = M.players.filter(q => q.team === p.team).sort((a, b) => b.captain - a.captain), k = L.indexOf(p); p.x = s * [5, 7.6, 5.4, 8][k]; p.z = [.8, -2, -3.4, .6][k]; } }
  acc = 0; overT = 0; big = 0; for (const k in shown) delete shown[k]; $('drill').hidden = !prac; for (const t of [0, 1]) $('hint' + t).hidden = true; $('pops').innerHTML = ''; show('play'); mark();
}
let callT;
function call(text, small, tint = '') { const c = $('call'); c.className = 'call' + (small ? ' small' : ''); c.style.setProperty('--c', tint || 'var(--jet)'); c.style.setProperty('--w', Math.max(7, text.length * .53 + 2) + 'em'); c.textContent = text; if (text) { void c.offsetWidth; c.classList.add('on'); clearTimeout(callT); callT = setTimeout(() => c.classList.remove('on'), 1300); } }

const mine = tm => M.humans[tm], paintOf = t => LOOK[M.teams[t]].dark ? '#9fabc0' : '#' + LOOK[M.teams[t]].ui.toString(16).padStart(6, '0');
// A word over the player's head: how good that touch was
function pop(p, word, cls) { const [x, y, ok] = view.point(p.x, p.h + 2.55, p.z); if (!ok) return; $('pops').querySelector(`[data-t="${p.team}"]`)?.remove(); const e = document.createElement('b'); e.dataset.t = p.team; e.className = cls; e.textContent = word; e.style.left = x + 'px'; e.style.top = Math.max(110, y) + 'px'; $('pops').append(e); e.addEventListener('animationend', () => e.remove()); setTimeout(() => e.remove(), 1200); }
// How fast that serve was, over the server's head
function speed(e) { const r = $('board').getBoundingClientRect(); $('pops').querySelector('.kmh')?.remove(); const b = document.createElement('b'); b.className = 'kmh q' + e.q; b.innerHTML = `${Math.round(e.v * 5)}<small>km/h</small>`; b.style.left = r.left + r.width / 2 + 'px'; b.style.top = Math.max(60, r.bottom) + 62 + 'px'; $('pops').append(b); /* a speed gun under the scoreboard, clear of the play */ setTimeout(() => b.remove(), 1300); }
const HOW = { ace: 'Ace', block: 'Block', out: 'Out', kill: 'Kill', error: 'Dropped' };
function onEvent(e) {
  view.onEvent(e, M); if (state !== 'play') return; audio.play(e, M); const t = e.type;
  if (t === 'grade' && mine(e.p.team)) { if (e.serve && e.q) return; if (e.q === 2) pop(e.p, 'Perfect', 'q2'); else if (e.q === 0 || Math.abs(e.e) > .05) pop(e.p, e.e < 0 ? 'Early' : 'Late', 'q' + e.q); }
  if (t === 'far' && mine(e.p.team)) pop(e.p, 'Too far', 'q0');
  if (t === 'soon' && mine(e.p.team)) pop(e.p, 'Too soon', 'q0');
  if (t === 'point') { const s = $('s' + e.team); s.classList.remove('up'); void s.offsetWidth; s.classList.add('up'); if (!drills) { const word = e.pts > 1 ? '+2' : e.rally >= 12 && e.how === 'kill' ? `${e.rally} times over` : e.net && e.how !== 'block' ? 'Into the net' : HOW[e.how]; if (word) call(word, e.pts < 2, paintOf(e.team)); } if (mine(e.team)) input.rumble(e.pts > 1 ? 1 : .5, e.pts > 1 ? 380 : 160); }
  if (t === 'full' && mine(e.team) && !drills) call('Skyline Spike ready', 1, paintOf(e.team));
  if (t === 'super') input.rumble(1, 260);
  if ((t === 'spike' || t === 'stuff' || t === 'serve') && mine(e.p.team)) input.rumble(e.perfect || t === 'stuff' ? .9 : .4, 90); if (t === 'dig' && e.hard && mine(e.p.team)) input.rumble(.5, 80);
  if (t === 'serve' && !e.soft) speed(e); if (t === 'end') { overT = 1.9; }
}
function over() {
  overT = 0; const w = M.score[0] > M.score[1] ? 0 : 1, solo = !two(), won = mine(w); opt.played++; if (solo && won) opt.wins++;
  let h = `${solo ? (won ? 'You win' : 'You lose') : plural(M.teams[w]) + ' win'}, ${M.score[w]} to ${M.score[1 - w]}`, sub = '', again = 'Play again';
  const leave = $('toMenu'); leave.textContent = camp() ? 'Back to the map' : 'Main menu'; leave.hidden = camp() && won;
  if (camp()) { again = won ? 'Back to the map' : 'Try again'; if (won && opt.at === opt.camp) { opt.camp++; fresh = true; if (opt.at === LAST) { h = 'You beat the champions'; sub = `${M.score[w]} to ${M.score[1 - w]}. The ${TEAMS[6].name} will play for you now. Pick them in a match.`; audio.play({ type: 'cup' }); } else sub = `The road to ${STOPS[opt.at + 1].name} is open.`; } else if (!won) sub = `${plural(rival(opt.at, me()))} keep ${STOPS[opt.at].name} for now.`; }
  if (h !== 'You beat the champions') audio.play({ type: solo && !won ? 'lose' : 'win' });
  save(); motion.title($('overH'), h); $('overP').textContent = sub; $('overP').hidden = !sub; $('again').textContent = again;
  $('scorers').textContent = `Longest rally: ${M.longest} time${M.longest === 1 ? '' : 's'} over the net`;
  const rows = [['Kills', 'kills'], ['Blocks', 'blocks'], ['Aces', 'aces'], ['Hard digs', 'digs'], ['Perfect touches', 'perfect'], ['Skyline Spikes', 'supers']];
  $('overT').innerHTML = `<tr><th></th><th>${plural(M.teams[0])}</th><th>${plural(M.teams[1])}</th></tr>` + rows.map(([n, k]) => { const [a, b] = [M.stats[0][k], M.stats[1][k]]; return `<tr><th>${n}</th><td${a > b ? ' class="top"' : ''}>${a}</td><td${b > a ? ' class="top"' : ''}>${b}</td></tr>`; }).join(''); show('over'); motion.tally(solo && won);
}
const shown = {}, text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }, hide = (id, v) => { const k = id + "?"; if (shown[k] !== v) { shown[k] = v; $(id).toggleAttribute("hidden", v); } }, cls = (id, c, v) => { const k = id + '.' + c; if (shown[k] !== v) { shown[k] = v; $(id).classList.toggle(c, v); } };
const wide = {}; // prompt widths, so they stay on the screen
// The button to press next, floating by whoever should press it
const ASK = { dig: 'pass', set: 'pass', jump: 'hit', block: 'hit', serve: 'hit', swing: 'hit' }, SAYS = { dig: 'Pass', set: 'Set', jump: 'Jump', block: 'Block', serve: 'Throw it up', swing: 'Hit' };
// The softer choice, on the third button: float a set, drop it over the block, or a safe serve
const SOFT = { set: ['Quick', 'Lob'], swing: ['Hit', 'Tip'], serve: ['Throw it up', 'Safe serve'] };
function hints() {
  const [bx, by] = view.point(M.ball.x, M.ball.y, M.ball.z), seen = shown['board.see'] ? 14 : 0; cls('board', 'see', M.phase === 'play' && !tape.on && (by < 104 + seen && by > -30 && Math.abs(bx - innerWidth / 2) < 178 + seen || M.players.some(p => p.state === 'leap'))); // a high ball shows through the scoreboard
  for (const t of [0, 1]) { const c = mine(t) && opt.hints === 'on' && !tape.on && intro <= 0 ? M.cue(t) : null, k = c && !c.pressed && !(c.kind === 'block' && c.up) && ASK[c.kind], on = !!k && !(c.kind !== 'serve' && c.left > .75); hide('hint' + t, !on); if (!on) continue; const full = c.kind === 'jump' && c.full, b = full || c.dive ? 'dive' : k; text('hintK' + t, input.label(b, two(), t)); const alt = !c.out && !full && (c.kind !== 'swing' || c.tip) && SOFT[c.kind]; text('hintS' + t, c.out ? "Out, leave it" : full ? 'Skyline Spike' : c.dive ? 'Dive' : alt ? alt[0] : SAYS[c.kind]); hide('hintB' + t, !alt); if (alt) { text('hintJ' + t, input.label('dive', two(), t)); text('hintT' + t, alt[1]); } cls('hint' + t, 'ripe', c.left !== undefined && Math.abs(c.left) < .1); cls('hint' + t, 'no', !!c.out); cls('hint' + t, 'big', full); cls('hint' + t, 'dot', /[,.]/.test(input.label(b, two(), t))); cls('hint' + t, 'word', input.label(b, two(), t).length > 2);
    const p = c.p, [x, y] = view.point(p.x, p.h + 2.95 + (p.captain ? .35 : 0), p.z), e = $('hint' + t), back = c.kind === 'swing' ? (bx < x ? 1 : -1) * 62 * Math.min(1, p.h / .7) : 0, half = (wide[t + e.textContent] ||= e.firstElementChild.offsetWidth / 2) + 8; e.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, x + back)).toFixed(1)}px,${Math.max(96, y).toFixed(1)}px)`; }
}
function hud() {
  text('s0', M.score[0]); text('s1', M.score[1]); const live = M.phase === 'play', n = M.crossings, hot = !drills && (M.matchPoint ?? -1) >= 0; text('clock', drills ? `${drills.i + 1}/${DRILLS.length}` : live && n > 2 ? n : hot && !live ? 'Match point' : `to ${M.points}`); cls('clock', 'ot', hot && !live); cls('clock', 'rally', !drills && live && n > 2); if (shown.hot !== hot) { shown.hot = hot; audio.heat(hot); }
  for (const t of [0, 1]) { const v = Math.round(M.meter[t] * 100); if (shown['m' + t] !== v) { shown['m' + t] = v; $('m' + t).style.setProperty('--v', v / 100); $('m' + t).classList.toggle('full', v >= 100); } cls('b' + t, 'serve', !drills && M.serving === t); }
  if (coarse) { const c = M.cue(me()), k = c?.kind; text('padPass', k === 'set' ? 'Quick' : k === 'serve' ? 'Safe' : k === 'dig' || !k || k === 'wait' ? 'Pass' : ''); cls('padPass', 'off', !!k && !['set', 'serve', 'dig', 'wait'].includes(k)); cls('padDive', 'off', k === 'block' || k === 'swing' && !c.tip || k === 'jump' && !c.full); text('padHit', k === 'serve' ? 'Serve' : k === 'jump' ? 'Jump' : k === 'block' ? 'Block' : k === 'set' ? 'Dump' : 'Hit'); text('padDive', k === 'jump' && c.full ? 'Skyline' : k === 'set' ? 'Lob' : k === 'swing' && c.tip ? 'Tip' : k === 'serve' ? 'Safe' : k === 'dig' || !k || k === 'wait' ? 'Dive' : ''); cls('padDive', 'hot', k === 'jump' && !!c.full); const near = c && !c.pressed && c.left !== undefined && c.left < .3; cls('padPass', 'now', !!near && (k === 'dig' && !c.dive || k === 'set')); cls('padDive', 'now', !!near && !!c.dive); cls('padHit', 'now', k === 'serve' || !!near && (k === 'jump' || k === 'swing' || k === 'block')); }
  if (drills) { const D = drills.drill; text('drillN', D.name); text('drillS', drills.wait > 0 ? 'Got it' : D.say((b, w) => input.kindOf() === 'touch' && w || input.label(b))); text('drillC', D.need > 1 ? `${Math.min(drills.done, D.need)} of ${D.need}` : ''); }
}
// The engine runs at a fixed 120 steps a second. Drawing between the last two steps keeps motion even on any display.
const from = new Float32Array(36), real = new Float32Array(36);
const bodies = f => { M.players.forEach((p, i) => f(p, i * 4, 'h')); f(M.ball, 32, 'y'); };
function mark() { bodies((o, i, y) => { from[i] = o.x; from[i + 1] = o.z; from[i + 2] = o[y]; from[i + 3] = o.face || 0; }); from[35] = M.t; }
function between(u, draw) {
  const T = M.t; bodies((o, i, y) => { real[i] = o.x; real[i + 1] = o.z; real[i + 2] = o[y]; if (Math.abs(o.x - from[i]) + Math.abs(o.z - from[i + 1]) < 1.5) { o.x = from[i] + (o.x - from[i]) * u; o.z = from[i + 1] + (o.z - from[i + 1]) * u; o[y] = from[i + 2] + (o[y] - from[i + 2]) * u; } }); if (T - from[35] < .05) M.t = from[35] + (T - from[35]) * u;
  draw(); bodies((o, i, y) => { o.x = real[i]; o.z = real[i + 1]; o[y] = real[i + 2]; }); M.t = T;
}
let big = 0; function endIntro() { intro = 0; M.posing = false; view.cut(); input.used(); }
function endReplay() { tape.on = false; tape.n = 0; big = 0; hide('tag', true); $('pad').style.opacity = ''; view.cut(); }
// Add ?fps to the address to see how the game runs on this device.
const meterOn = new URLSearchParams(location.search).has('fps'), ms = []; let box = null, boxT = 0;
function readout(now, gap) {
  if (gap < 500) ms.push(gap); if (now - boxT < 1000 || !ms.length) return; boxT = now; ms.sort((a, b) => a - b); const avg = ms.reduce((a, b) => a + b) / ms.length;
  box ||= document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:8px;bottom:8px;z-index:99;background:#000c;color:#fff;font:14px/1.3 monospace;padding:4px 8px;border-radius:4px;pointer-events:none' }));
  box.textContent = `${Math.round(1000 / avg)} fps, slowest ${ms[ms.length * .98 | 0].toFixed(0)} ms, ${view.r.domElement.width}x${view.r.domElement.height}, quality ${view.auto.toFixed(2)}`; ms.length = 0;
}
// Checks drive time by hand: with spike.manual set, only spike.tick(dt) moves anything.
let manual = false, bot = null;
function frame(now) { requestAnimationFrame(frame); if (manual) { last = now; return; } if (meterOn) readout(now, now - last); view.pace(now - last); const dt = Math.min(.05, (now - last) / 1000); last = now; advance(dt, now / 1000); }
function advance(dt, t) {
  const st = input.startPressed(); if (st && !startWas) state === 'play' ? pause() : state === 'paused' ? resume() : 0; startWas = st; if (state !== 'play') for (const k of input.menuPad()) nav(k);
  if (state === 'map') { roam(dt, t); return; }
  if (state === 'setup') { walkUp(dt); view.render(row, dt, false, t, 'lineup'); return; }
  const live = state === 'play', idle = state === 'title' || state === 'over' || (!inGame(state) && backTo !== 'paused');
  if (live) { const [a, b] = input.read(two()), press = a.pass || a.hit || a.dive || b.pass || b.hit || b.dive, tap = press && !wasPress; wasPress = press; if (two()) { M.input[0] = a; M.input[1] = b; } else { if (view.cam3.upright) { const e = view.cam3.side; [a.x, a.z] = [-a.z * e, a.x * e]; } M.input[me()] = a; }
    if (tap && intro > 0 && intro < 2.7) endIntro(); if (M.posing && intro <= 0) M.posing = false;
    if (tape.on) { tape.step(dt * .62); for (const e of tape.drain()) { if (e.p) view.onEvent(e, tape.M); else if (e.type === 'floor' || e.type === 'bounce') view.onEvent(e, tape.M); audio.play(e, tape.M); } if (tap || !tape.on) { endReplay(); input.used(); } else { hud(); hints(); view.render(tape.M, dt * .62, false, t, 'replay'); return; } }
  }
  if (state === 'over' && M.phase === 'end') { M.t += dt; for (const p of M.players) { p.vx = p.vz = 0; if (p.team === M.wonBy) p.face += (Math.PI / 2 - (p.face > Math.PI * 1.5 ? p.face - Math.PI * 2 : p.face)) * (1 - Math.exp(-dt * 5)); } view.render(M, dt, false, t, 'win'); return; }
  if (!live && tape.on && inGame(state)) { view.render(tape.M, 0, false, t, 'replay'); return; } // paused in the middle of a replay
  if (live || idle) {
    acc += dt; const ran = acc >= STEP; while (acc >= STEP) { if (acc < STEP * 2) mark(); if (bot && live) bot.step(STEP); M.step(STEP); acc -= STEP; } if (ran) input.used();
    const ev = M.drain(); if (live && !drills && opt.replays === 'on') { if (M.phase === 'play' || M.phase === 'serve' || M.phase === 'point') tape.add(M, dt, ev); for (const e of ev) if (e.type === 'point' && (e.pts > 1 || e.end && e.how !== 'out' || e.rally >= 12 && e.how === 'kill')) big = 1; if (M.phase === 'ready' && !big) tape.n = 0; }
    for (const e of ev) onEvent(e);
    if (live && drills) { const r = drills.events(ev); if (r === 'done') audio.play({ type: 'award' }); if (drills.step(dt)) { call(''); finishPractice(); } }
    if (live) { if (intro > 0) intro -= dt; if (overT > 0 && (overT -= dt) <= 0) { over(); return; } }
    if (live && big && M.phase === 'point' && M.phaseT < .35) { if (tape.n && tape.start(M, 1.8)) { hide('tag', false); $('pad').style.opacity = 0; view.clear(); } big = 0; }
    if (state === 'title' && M.phase === 'end') M = demo();
  }
  if (live) { hud(); audio.crowdAt(M.heat, M.phase === 'play'); } const go = live || idle; between(go ? acc / STEP : 1, () => { view.render(M, go ? dt : 0, !live && idle && state !== 'over', t, intro > 0 && live ? 'intro' : null); if (live) hints(); }); // after drawing, so the hint sits exactly where the player was drawn
}
// ---------- the campaign map ----------
function openMap() {
  if (!view) return; kind = 'campaign'; if (!city) { city = new CityMap(view); city.size(innerWidth, innerHeight); } opt.at = Math.min(opt.at, LAST, opt.camp); city.enter(me(), opt.camp, opt.at, fresh); wait = false; said = ''; dots = 0; card(opt.at); paint();
}
let dots = 0;
function card(i) {
  const S = STOPS[i], t = rival(i, me()), won = i < opt.camp && !(fresh && i === opt.camp - 1 && city.reveal), done = i < opt.camp, L = LOOK[me()]; $('stopN').textContent = i + 1; $('spot').style.setProperty('--c', won ? '#' + L.ui.toString(16) : 'var(--navy)'); $('stopH').textContent = S.name;
  $('stopP').textContent = i === LAST && done ? `The ${TEAMS[6].name} play for you now. Pick them in a match.` : `${TEAMS[t].name}. ${done ? 'You won here.' : S.say}`; $('enter').textContent = done ? 'Play again' : 'Play'; $('prev').disabled = i === 0; $('next').disabled = i >= Math.min(LAST, opt.camp); $('next').classList.toggle('hot', done && i < LAST);
}
function walkTo(j) { if (!city || !city.travel(j)) return; opt.at = j; save(); card(j); }
function roam(dt, t) {
  const e = city.render(dt, t); if (!e) return; if (e === 'dot') audio.play({ type: 'dot', n: dots++ }); if (e === 'pass' || e === 'stop') audio.play({ type: 'hop' }); if (e === 'won') audio.play({ type: 'award' });
  if (e === 'open' || e === 'final' || e === 'champion') { fresh = false; card(opt.at); audio.play({ type: e === 'open' ? 'award' : 'cup' }); $('next').disabled || $('next').focus({ preventScroll: true }); }
  if (e === 'stop' && wait) { wait = false; meet(); }
}
function meet() { if (city.reveal) return; if (city.go) { wait = true; return; } backTo = 'map'; show('setup'); }
$('campBtn').onclick = () => { fresh = false; backTo = 'title'; show('map'); }; $('leave').onclick = () => quit(); $('enter').onclick = meet; $('prev').onclick = () => walkTo(opt.at - 1); $('next').onclick = () => walkTo(opt.at + 1);
const toMap = () => { audio.pause(false); if (tape.on) endReplay(); M = demo(); audio.rain(false); view.clear(); backTo = 'title'; show('map'); };
$('view').addEventListener('pointerdown', e => { if (state === 'map') { const i = city.pick(e.clientX / innerWidth, e.clientY / innerHeight); if (i === city.at && !city.busy) meet(); else if (i >= 0) walkTo(i); } });
// The players jog on and turn to face you, one after another.
function walkUp(dt) { enter += dt; for (const p of row.players) if (p.team === row.show) { const z = spot(p), T = .3 + p.idx * .09, u = view.calm ? 1 : Math.max(0, Math.min(1, (enter - T) / .75)), go = u < 1; p.z = z + 13 * (1 - u) ** 1.6; p.vz = go && dt ? (p.z - (p.pz ?? p.z)) / dt : 0; p.pz = p.z; p.face = go ? -Math.PI / 2 : p.face + (0 - p.face) * (1 - Math.exp(-dt * 11)); } }
function finishPractice() { drills = null; opt.taught = 1; save(); $('toMenu').hidden = false; $('toMenu').textContent = 'Main menu'; $('drill').hidden = true; motion.title($('overH'), 'Practice done'); $('overP').textContent = "That's every move in the game."; $('overP').hidden = false; $('scorers').textContent = ''; $('overT').innerHTML = ''; $('again').textContent = 'Go again'; show('over'); }
function pause() { if (state === 'play') { show('paused'); audio.pause(true); } }
function resume() { audio.pause(false); show('play'); }
const open = (s, from) => { backTo = from; show(s); }, quit = () => { audio.pause(false); if (tape.on) endReplay(); drills = null; $('drill').hidden = true; M = demo(); audio.rain(false); view.clear(); backTo = 'title'; show('title'); };
// arrow keys and gamepads move between buttons
function nav(k) {
  const box = $(state); if (!box) return; if (state === 'map') { if (k === 'back') return quit(); if (k !== 'ok') { const i = city.at; if (city.step(k)) { opt.at = city.go.to; save(); card(opt.at); $('enter').focus({ preventScroll: true }); } return i; } if (!box.contains(document.activeElement)) return meet(); } if (k === 'back') return state === 'paused' ? resume() : state === 'title' ? 0 : state === 'over' ? (camp() ? toMap() : quit()) : show(backTo); const all = [...box.querySelectorAll('button,a')].filter(b => b.offsetParent), a = document.activeElement, i = all.indexOf(a); if (k === 'ok') { all[Math.max(0, i)]?.click(); return; } if (i < 0) return all[0]?.focus();
  const R = a.getBoundingClientRect(), v = k === 'up' || k === 'down', s = k === 'down' || k === 'right' ? 1 : -1; let best = null, bd = 1e9; for (const b of all) if (b !== a) { const q = b.getBoundingClientRect(), dx = q.left - R.left, dy = q.top - R.top, m = (v ? dy : dx) * s, o = Math.abs(v ? dx : dy); if (m > 6 && (v || o < 20) && m + o * (v ? .4 : 3) < bd) { bd = m + o * (v ? .4 : 3); best = b; } } best?.focus();
}
const touchKeys = [['Stick', 'Move, and aim when you hit or serve'], ['Pass', 'Pass, and quick set'], ['Hit', 'Jump, then again to hit. Also blocks and serves'], ['Dive', 'Lob set, tip in the air, or dive. Skyline Spike when the meter is full']];
const keyRows = [['', 'Keyboard', 'Gamepad', '2P left', '2P right'], ['Move and aim', 'WASD', 'Stick', 'WASD', 'Arrows'], ['Pass, or quick set', 'J', 'A', 'F', ','], ['Jump, hit, block, serve', 'K', 'X', 'G', '.'], ['Dive, lob set, or tip', 'L', 'B', 'H', '/']];
$('keys').innerHTML = coarse ? touchKeys.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('') : keyRows.map((r, i) => `<tr>${r.map((c, j) => i && j ? `<td><kbd>${c}</kbd></td>` : `<th>${c}</th>`).join('')}</tr>`).join('');

const volumes = () => { audio.volume(+opt.music, +opt.fx); audio.mute(!opt.sound); };
function paint() { for (const f of document.querySelectorAll('[data-opt]')) for (const b of f.querySelectorAll('button')) b.setAttribute('aria-pressed', opt[f.dataset.opt] === b.dataset.v); motion.blobs(); $('mute').setAttribute('aria-pressed', opt.sound); $('waves').style.display = opt.sound ? '' : 'none'; }
function apply(k) { volumes(); input.setRumble(opt.rumble === 'on'); if (!view) return; view.noShake = opt.shake !== 'on'; if (view.quality !== opt.quality) { view.quality = opt.quality; view.auto = 1; view.size(); } if (k === 'rumble') input.rumble(.8, 200); if (state === 'setup') setup(); if (k === 'side' && state === 'map') openMap(); }
document.addEventListener('click', e => { const o = e.target.closest('[data-net]'); if (o) { opt['net' + pair()[me()]] = +o.dataset.net; save(); setup(); document.querySelector(`[data-net="${o.dataset.net}"]`)?.focus({ preventScroll: true }); } const b = e.target.closest('[data-opt] button'); if (b) { opt[b.parentElement.dataset.opt] = b.dataset.v; save(); paint(); apply(b.parentElement.dataset.opt); } if (e.target.closest('button,a')) { audio.start(); audio.play({ type: 'ui' }); } });
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { fresh = false; kind = b.dataset.go; backTo = 'title'; show('setup'); };
$('play').onclick = begin; $('again').onclick = () => camp() ? (opt.at < opt.camp && M.score[me()] > M.score[1 - me()] ? toMap() : begin()) : begin(); $('howBtn').onclick = () => open('how', 'title'); $('setBtn').onclick = () => open('settings', 'title'); $('pauseHow').onclick = () => open('how', 'paused'); $('pauseSet').onclick = () => open('settings', 'paused');
for (const b of document.querySelectorAll('.close')) b.onclick = () => show(backTo); $('pause').onclick = pause; $('resume').onclick = resume; $('quit').onclick = $('toMenu').onclick = () => camp() ? toMap() : quit();
$('mute').onclick = () => { opt.sound = !opt.sound; save(); paint(); audio.mute(!opt.sound); $('mute').blur(); };
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) state === 'play' ? pause() : nav('back'); else if (state !== 'play' && /^Arrow/.test(e.code)) { nav(e.code.slice(5).toLowerCase()); e.preventDefault(); } });
// Phones: keep the screen awake during play, bring sound back after a call or alarm, and survive the graphics chip being taken away.
let awake = null; const wake = async on => { try { if (on && !awake) { awake = await navigator.wakeLock?.request('screen'); awake?.addEventListener('release', () => { awake = null; }); } else if (!on && awake) { await awake.release(); awake = null; } } catch { /* not allowed, the screen just dims as usual */ } };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else audio.wake(); }); addEventListener('pointerdown', () => audio.wake(), true);
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); }); $('view').addEventListener('webglcontextrestored', () => view?.size()); addEventListener('blur', () => { if (!navigator.webdriver) pause(); });

// Safari on iPhone zooms on fast repeated taps unless the touch itself is cancelled. Buttons keep working because they use pointer events.
document.addEventListener('touchstart', e => { if (state === 'play' && !e.target.closest('.sys')) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
$('view').addEventListener('pointerdown', () => { if (tape.on) endReplay(); else if (intro > 0 && intro < 2.7) endIntro(); });

paint(); M = demo();
try { view = new View($('view'), opt.quality); } catch (e) { console.error(e); }
if (!view) { $('title').hidden = true; $('nogl').hidden = false; }
else { addEventListener('resize', () => { view.size(); city?.size(innerWidth, innerHeight); }); motion.init(type => audio.play({ type })); input.init(() => state === 'play', $('pad')); apply(); show('title'); window.spike = { get match() { return M; }, get view() { return view; }, get city() { return city; }, get state() { return state; }, opt, tape, show, begin, set manual(v) { manual = v; }, set bot(v) { bot = v; }, set intro(v) { intro = v; }, get drills() { return drills; }, tick: (dt = 1 / 60) => advance(dt, spike.clock = (spike.clock || 10) + dt) }; const spike = window.spike; requestAnimationFrame(frame); }
