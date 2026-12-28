import { draw, setStill, warm, clamp, mix, ease, TAU } from './sprite.js';
import { solve, figure, props, shadow, lerpPose } from './rig.js';
import { MOVES, WORKOUTS, HABITS, RAMP, at, minutes } from './moves.js';
import { stage, start, Crowd, lookFrom, pointer } from './stage.js';
import { state, save, on } from './store.js';
import * as snd from './sound.js';
import { openPlayer } from './player.js';
import { initWeek, todays } from './week.js';
import { initDesk } from './desk.js';

export const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)'); setStill(calm.matches); calm.addEventListener('change', () => setStill(calm.matches)); warm();
const work = () => RAMP[state.level], D = Math.PI / 180;

/* sound button and top bar */
const syncSound = () => $('sound').setAttribute('aria-pressed', state.sound);
$('pSound').innerHTML = $('sound').innerHTML;
for (const b of [$('sound'), $('pSound')]) b.addEventListener('click', () => { save({ sound: !state.sound }); snd.toggle(state.sound); });
const bar = () => $('bar').classList.toggle('down', scrollY > innerHeight * .55); addEventListener('scroll', bar, { passive: true }); bar();

/* the slider's handle is one of them */
const badge = (o, w = 148, h = 112, r = 30) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w / 2, h / 2 - 4, r, { kind: 'chest', t: 1, seed: 4, legs: 0, arms: 'down', ...o }); return c; };
const thumbs = ['droop', 'calm', 'happy'].map(m => `url(${badge({ mood: m }).toDataURL()})`);

/* ---------- 1. the tower in the meadow ---------- */
{
  const bones = [...Array(5).fill(['low', 1.24]), ...Array(12).fill(['chest', .97]), ...Array(7).fill(['neck', .8])].map(([kind, g], i) => ({ kind, g, i, pop: 0, pv: 0, joy: 0 }));
  let u = 0, v = 0, goal = 0, clock = 0, sway = 0, lastY = scrollY, prev = 0, pts = [], geo = {};
  const crowd = new Crowd(22, { seed: 3, r: 17, span: [.02, .98], depth: [0, 1], avoid: [.62, .77], ground: (px, w, h, z) => { const k = geo.k || .6; return h - mix(335, 175, z) * k * (w < 760 ? .72 : 1); } });
  const c = $('heroC'), ripple = n => bones.forEach(b => setTimeout(() => { b.pv = 9; b.joy = 1.5; }, Math.abs(b.i - n) * 32));
  const s = stage(c, (x, w, h, t, dt, st) => {
    const k = Math.max(w / 2400, h / 1350), small = w < 760; geo = { k }; clock += dt;
    if (clock > .9 && clock < 13) goal = 1; if (clock > 13) { goal = .8; if (clock > 14.6) { goal = 1; clock = 1; crowd.wave(.7); } }
    if (calm.matches) { u = 1; v = 0; } else { v += ((goal - u) * 26 - v * 5.2) * dt; u += v * dt; }
    if (prev < .93 && u >= .93 && goal === 1 && clock < 5) { crowd.wave(1); ripple(0); } prev = u;
    const dy = scrollY - lastY; lastY = scrollY; sway += (clamp(dy * .25, -7, 7) - sway) * Math.min(1, dt * 7);
    crowd.energy = clamp(u) > .9 ? .32 : .05; crowd.update(dt, w, h); const look = (a, b) => lookFrom(st, a, b);
    const gy = h - (small ? 158 : 262 * k), bx = w * (small ? .74 : .7), H = small ? Math.min(h * .43, gy - 390) : gy - Math.max(96, h * .13), gap = Math.max(9, H / 25.6);
    const back = crowd.all, cut = .45; crowd.all = back.filter(q => q.z < cut); crowd.draw(x, w, h, st, look);
    x.fillStyle = 'rgba(16,52,30,.34)'; x.beginPath(); x.ellipse(bx + gap, gy + gap * .1, gap * 4.6, gap * .75, 0, 0, TAU); x.fill();
    let px = bx - gap * .3, py = gy - gap * 2.1, phi = 14; pts = [];
    const el = i => ease(clamp(u * 1.55 - i / 24 * .55)) + (u - clamp(u)) * .5;
    bones.forEach((b, i) => {
      const a = el(i), part = i < 5 ? 0 : i < 17 ? 1 : 2; phi += [mix(-1, -5.2, a), mix(6.6, 2.85, a), mix(1.5, -3.1, a)][part];
      const an = (phi + mix(-16, -5, a) + (part === 2 ? mix(16, 0, a) : 0) + Math.sin(t * .85 + i * .13) * (calm.matches ? 0 : 1.1) + sway * i * .11 + (small ? 0 : clamp((pointer.x - bx) / w, -.6, .6) * i * .12)) * D, g = b.g * gap * mix(.86, 1, a);
      b.pv += (-b.pop * 190 - b.pv * 11) * dt; b.pop += b.pv * dt; b.joy = Math.max(0, b.joy - dt);
      const nx = px + Math.sin(an) * g, ny = py - Math.cos(an) * g; pts.push({ x: (px + nx) / 2, y: (py + ny) / 2, an, b, g, a, jx: px, jy: py }); px = nx; py = ny;
    });
    pts.forEach(p => { x.save(); x.translate(p.jx, p.jy); x.rotate(p.an); x.fillStyle = '#ffc9a8'; x.strokeStyle = '#8c4a3a'; x.lineWidth = Math.max(1, gap * .07); x.beginPath(); x.ellipse(p.g * .14, 0, p.g * .82, p.g * .2, 0, 0, TAU); x.fill(); x.stroke(); x.restore(); });
    draw(x, bx - gap * .5, gy - gap * 1.05, gap * 1.12, { view: 'side', kind: 'sacrum', seed: 40, t, rot: .16, look: look(bx, gy), mood: u > .93 ? 'calm' : 'strain' });
    pts.forEach((p, i) => draw(x, p.x + Math.sin(i * 9) * gap * .02, p.y, p.g * .79 * (1 + p.b.pop * .12), { view: 'side', kind: p.b.kind, seed: i * 3 + 2, t, rot: p.an, sq: .73 + Math.sin(t * 2.6 + i * .5) * (calm.matches ? 0 : .018), look: look(p.x, p.y), mood: p.b.joy > 0 ? 'happy' : p.a < .4 ? 'droop' : p.a < .85 ? 'strain' : 'calm' }));
    { x.save(); x.translate(px, py - gap * .15); x.rotate(phi * D * .2 + Math.sin(t * 2) * .1); x.strokeStyle = '#3d5a2a'; x.lineWidth = gap * .13; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(gap * .15, -gap * .5, 0, -gap * .95); x.stroke(); for (const q of [-1, 1]) { x.save(); x.translate(0, -gap * .9); x.rotate(q * mix(1.5, .95, clamp(u))); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(gap * .6, -gap * .6, 0, -gap * 1.5); x.quadraticCurveTo(-gap * .6, -gap * .6, 0, 0); x.fillStyle = q > 0 ? '#9bd84f' : '#64b043'; x.fill(); x.lineWidth = gap * .08; x.stroke(); x.restore(); } x.restore(); }
    crowd.all = back.filter(q => q.z >= cut); crowd.draw(x, w, h, st, look); crowd.all = back;
  });
  c.addEventListener('pointerdown', e => { const b = c.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let n = -1, d = 70; pts.forEach((p, i) => { const q = Math.hypot(p.x - mx, p.y - my); if (q < d) { d = q; n = i; } }); if (n >= 0) { ripple(n); crowd.wave(.8); [0, 1, 2, 3].forEach(i => snd.squeak(i / 4, .07, i * .09)); } else poke(crowd, mx / b.width); });
  if (calm.matches) clock = 1;
}
function poke(crowd, u) { let n = 0; for (const c of crowd.all) if (Math.abs(c.u - u) < .07) { c.late = .01 + n * .05; c.big = 1.2; snd.squeak(Math.random(), .07, n * .06); n++; } }

/* ---------- 2. slumped to tall ---------- */
{
  let habit = 'sit', val = 0, auto = null, hot = null, touched = false;
  $('habits').innerHTML = Object.entries(HABITS).map(([id, h]) => `<button data-id="${id}" aria-pressed="${id === habit}">${h.name}</button>`).join('');
  const cues = () => { $('cues').innerHTML = HABITS[habit].cues.map(([a, k, s]) => `<li data-k="${k}">${s}</li>`).join(''); }; cues();
  const play = () => { auto = -.5; val = 0; };
  $('habits').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; habit = b.dataset.id; for (const q of $('habits').children) q.setAttribute('aria-pressed', q === b); hot = null; cues(); play(); snd.squeak(.4); });
  $('tall').addEventListener('input', e => { auto = null; touched = true; const was = val; val = e.target.value / 100; if ((was < .92) !== (val < .92) && val > .5) { crowd.wave(.6); snd.chatter(6); } });
  $('cues').addEventListener('pointerover', e => { hot = e.target.closest('li')?.dataset.k || null; }); $('cues').addEventListener('pointerleave', () => { hot = null; });
  const crowd = new Crowd(13, { seed: 11, r: 16, span: [.03, .97], avoid: [.36, .66], ground: (px, w, h, z) => ground.y + mix(-6, 46, z) }), ground = { y: 700 }; let first = true, skin = -1;
  const c = $('tallC');
  const st = stage(c, (x, w, h, t, dt, s) => {
    if (first && s.box.top < innerHeight * .55 && s.box.bottom > innerHeight * .4) { first = false; if (!touched) play(); }
    if (auto != null) { auto += dt * (calm.matches ? 9 : .5); val = ease(clamp(auto)); if (auto >= 1) { auto = null; val = 1; crowd.wave(.7); } }
    const inp = $('tall'); if (auto != null || inp.value / 100 !== val) inp.value = Math.round(val * 100); const sk = val < .35 ? 0 : val < .88 ? 1 : 2; if (sk !== skin) { skin = sk; inp.style.setProperty('--thumb', thumbs[sk]); }
    const H = HABITS[habit], wide = w > 1020, lis = [...$('cues').children], hb = document.querySelector('.head').getBoundingClientRect(), k = Math.max(w / 2400, h / 1350);
    let oy, sc, ox = w * .5; if (wide) { oy = h - 215 * k; sc = Math.min((oy - 110) / 122, w / 200); if (habit === 'sit') ox -= sc * 14; if (habit === 'lift') ox += sc * 4; } else { oy = $('cues').getBoundingClientRect().top - s.box.top - 62; const top = hb.bottom - s.box.top; sc = Math.min((oy - top - 24) / 122, w / (habit === 'sit' ? 112 : 78)); if (habit === 'sit') ox -= sc * 18; if (habit === 'lift') ox -= sc * 4; }
    ground.y = oy; crowd.energy = val > .9 ? .85 : .08; crowd.mood = val < .22 ? 'droop' : null; crowd.update(dt, w, h);
    const all = crowd.all, look = (a, b) => [clamp((ox - a) / 220, -1, 1), -.45]; crowd.all = all.filter(q => q.z < .5); crowd.draw(x, w, h, s, look);
    const br = Math.sin(t * 1.5) * .5, p = lerpPose(H.bad, H.good, val), j = solve({ ...p, chest: p.chest + br }), o = { ox, oy, s: sc, t, glow: hot, tilt: mix(1.6, .1, val), moodOf: (kind, i) => val > .9 ? (kind === 'limb' ? 'calm' : (i + (t * .8 | 0)) % 5 ? 'calm' : 'happy') : val < .4 && kind !== 'limb' ? (kind === 'neck' || kind === 'head' ? 'strain' : 'droop') : 'calm' };
    const P = q => [ox + q[0] * sc, oy - q[1] * sc];
    if (wide) lis.forEach((li, i) => { const b = li.getBoundingClientRect(), [ax, ay] = P(j[H.cues[i][0]]), ex = b.left - s.box.left, ey = b.top + b.height / 2 - s.box.top; x.strokeStyle = hot && li.dataset.k === hot ? '#ffd75e' : '#fffaf0'; x.lineWidth = 3; x.setLineDash([1, 8]); x.lineCap = 'round'; x.beginPath(); x.moveTo(ax + 12, ay); x.bezierCurveTo(mix(ax, ex, .5), ay, mix(ax, ex, .5), ey, ex - 5, ey); x.stroke(); x.setLineDash([]); });
    shadow(x, j, o); props(x, H.props, j, o, 'back'); figure(x, j, '', o); props(x, H.props, j, o, 'front');
    if (H.line.length) { const q = H.line.map(n => P(j[n])); x.lineCap = x.lineJoin = 'round'; for (const [cl, lw] of [['#4a1610', 6], ['#ff6a4d', 3]]) { x.strokeStyle = cl; x.lineWidth = lw; x.beginPath(); q.forEach((a, i) => i ? x.lineTo(...a) : x.moveTo(...a)); x.stroke(); } q.forEach(a => { x.fillStyle = '#4a1610'; x.beginPath(); x.arc(...a, 8, 0, TAU); x.fill(); x.fillStyle = val > .9 ? '#ffd75e' : '#ff6a4d'; x.beginPath(); x.arc(...a, 5, 0, TAU); x.fill(); }); }
    crowd.all = all.filter(q => q.z >= .5); crowd.draw(x, w, h, s, look); crowd.all = all;
  });
  c.addEventListener('pointerdown', e => poke(crowd, (e.clientX - st.box.left) / st.w));
}

/* ---------- 3. workouts ---------- */
{
  let pick = todays() || 'desk', idx = 0, mt = 0, held = false; const box = $('previewBox');
  const list = () => { $('list').innerHTML = Object.entries(WORKOUTS).map(([id, w]) => `<button data-id="${id}" aria-pressed="${id === pick}"><b>${w.name}</b><span>${w.when}</span><em>${minutes(id, work())}<small>min</small></em></button>`).join(''); };
  const fit = (m, w, h) => { const flat = m.props?.includes('mat'); return flat ? Math.min(w / 128, h / 98) : Math.min(h / 128, w / 88); };
  const still = (c, m) => { const d = Math.min(2, devicePixelRatio || 1), b = c.getBoundingClientRect(); if (!b.width) return; c.width = b.width * d; c.height = b.height * d; const x = c.getContext('2d'); x.dpr = d; x.scale(d, d); const j = solve(m.keys[Math.min(1, m.keys.length - 1)][0]), s = fit(m, b.width, b.height), o = { ox: b.width / 2 + (m.id === 'cobra' || m.id === 'plank' ? s * 6 : m.id === 'bridge' || m.id === 'bug' ? s * 4 : 0), oy: b.height - s * 9, s, t: 1 }; props(x, m.props, j, o, 'back'); figure(x, j, '', o); props(x, m.props, j, o, 'front'); };
  const reel = () => { const n = work(); $('reel').innerHTML = WORKOUTS[pick].moves.map((id, i) => `<button data-i="${i}" aria-pressed="${i === idx}"><canvas aria-hidden="true"></canvas>${MOVES[id].name}<small>${MOVES[id].sides ? `${n} sec each side` : `${n} sec`}</small></button>`).join(''); [...$('reel').children].forEach((b, i) => still(b.firstChild, MOVES[WORKOUTS[pick].moves[i]])); };
  const tell = () => { const m = MOVES[WORKOUTS[pick].moves[idx]]; $('mvName').textContent = m.name; $('mvCue').textContent = m.cue; $('mvFeel').textContent = m.feel[0].toLowerCase() + m.feel.slice(1); $('pickNote').textContent = `${WORKOUTS[pick].name}, ${minutes(pick, work())} min`; [...$('reel').children].forEach((b, i) => b.setAttribute('aria-pressed', i === idx)); };
  const all = () => { list(); reel(); tell(); box.className = 'stagebox ' + ({ dusk: 'dusk', morning: 'morning' }[WORKOUTS[pick].time] || ''); };
  all(); let lv = state.level; on(() => { if (lv !== state.level) { lv = state.level; all(); } }); let rw = 0; const ro = new ResizeObserver(() => { const w = $('reel').clientWidth; if (Math.abs(w - rw) > 4) { rw = w; reel(); tell(); } }); ro.observe($('reel'));
  $('list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick = b.dataset.id; idx = 0; mt = 0; held = false; all(); crowd.wave(.5); snd.squeak(.7); document.querySelector(`#list [data-id=${pick}]`).focus({ preventScroll: true }); });
  $('reel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; idx = +b.dataset.i; mt = 0; held = true; tell(); snd.squeak(.3); });
  $('startPick').addEventListener('click', () => openPlayer(pick));
  const crowd = new Crowd(10, { seed: 21, r: 13, span: [.03, .97], avoid: [.27, .73], ground: (px, w, h, z) => h * mix(.885, .985, z) });
  const c = $('previewC'); stage(c, (x, w, h, t, dt, s) => {
    const moves = WORKOUTS[pick].moves, m = MOVES[moves[idx]]; mt += dt; if (!held && !calm.matches && mt > m.cycle * (m.cycle > 9 ? 1 : 2)) { mt = 0; idx = (idx + 1) % moves.length; tell(); return; }
    const a = at(m, calm.matches ? m.keys[0][1] + m.keys[0][2] + m.keys[1][1] : mt), j = solve(a.pose), sc = Math.min(m.props?.includes('mat') ? w / 158 : 9, h * .83 / 118), o = { ox: w / 2, oy: h * .885, s: sc, t, moodOf: (kind, i) => a.key % 2 && a.hold > .1 && kind !== 'limb' && i % 3 !== (t | 0) % 3 ? 'happy' : 'calm' };
    crowd.energy = a.key % 2 ? .45 : .1; crowd.update(dt, w, h); const cr = crowd.all, look = (p, q) => [clamp((w / 2 - p) / 160, -1, 1), -.5]; crowd.all = cr.filter(q => q.z < .4); crowd.draw(x, w, h, s, look);
    shadow(x, j, o); props(x, m.props, j, o, 'back'); figure(x, j, '', o); props(x, m.props, j, o, 'front'); crowd.all = cr.filter(q => q.z >= .4); crowd.draw(x, w, h, s, look); crowd.all = cr;
  }); c.addEventListener('pointerdown', e => poke(crowd, e.offsetX / c.clientWidth));
}

/* today's button */
const note = () => { const id = todays() || 'desk'; $('todayNote').textContent = `${WORKOUTS[id].name}, ${minutes(id, work())} min`; syncSound(); $('pSound').setAttribute('aria-pressed', state.sound); };
note(); on(note); $('startToday').addEventListener('click', () => openPlayer(todays() || 'desk'));

initWeek(); initDesk(); start();
