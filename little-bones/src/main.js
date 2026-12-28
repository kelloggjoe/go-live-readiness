import { bone, setStill, clamp, LOOK } from './sprite.js';
import { MOVES, WORKOUTS, HABITS, RAMP, minutes } from './moves.js';
import { state, save, on, PLANS, daysOf, doneOn } from './store.js';
import * as snd from './sound.js';
import { show, go, start, small, view, scenes, poke, film } from './show.js';
import { reminders, fell } from './remind.js';
import { PICS, fetchPics } from './life.js';
import { S, DECK } from './scenes.js';
import { openPlayer, playing } from './player.js';

const $ = id => document.getElementById(id), TABS = ['home', 'posture', 'workouts', 'week', 'desk'];
const calm = matchMedia('(prefers-reduced-motion:reduce)'); setStill(calm.matches); calm.addEventListener('change', () => setStill(calm.matches));
const work = () => RAMP[state.level], press = (box, f) => [...box.children].forEach(b => b.setAttribute('aria-pressed', f(b)));

/* tabs */
const LABEL = { home: 'A tall spine of small ivory vertebra creatures in a summer meadow, while others carry a strawberry, fly a kite and nap, and a mossy giant looks over the mountains', posture: 'Someone moving between a slump and sitting or standing tall, while small creatures cheer from a woodland clearing and a giant sleeps among the trees', workouts: 'Someone demonstrating the chosen exercise in an old gym, with benches full of small creatures cheering', week: 'Small creatures in business dress waiting on a platform across a shallow sea, a train that stops at the chosen day, and a giant watching the sunset', desk: 'A desk at night: a tower of small creatures under a lamp, and others jumping on a laptop’s keys and playing with pencils' };
export function tab(id, focus) {
  if (!TABS.includes(id)) id = 'home'; for (const t of TABS) { $(t).hidden = t !== id; const b = $('t-' + t); b.setAttribute('aria-selected', t === id); b.tabIndex = t === id ? 0 : -1; } document.body.dataset.tab = id; tone(id); $('film').setAttribute('aria-label', LABEL[id]); if (focus) $('t-' + id).focus({ preventScroll: true });
  go(id); if (location.hash.slice(1) !== id) history.replaceState(null, '', id === 'home' ? location.pathname + location.search : '#' + id);
}
// the browser's own bars pick up the colour of the scene
const TONE = { home: '#2a5f4c', posture: '#2f4a3c', workouts: '#5b4030', week: '#2a3266', desk: '#33231f' }; function tone(id) { document.documentElement.style.backgroundColor = document.body.style.backgroundColor = TONE[id]; document.querySelector('meta[name=theme-color]').content = TONE[id]; }
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.tab !== show.tab) { tab(b.dataset.tab); snd.squeak(.3 + TABS.indexOf(b.dataset.tab) * .12); } });
$('nav').addEventListener('keydown', e => { const n = TABS.indexOf(show.tab), i = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: 4 }[e.key]; if (i == null) return; e.preventDefault(); tab(TABS[(i + 5) % 5], true); });
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => tab(b.dataset.go, true));
for (const b of document.querySelectorAll('[data-safe]')) b.addEventListener('click', () => $('safe').showModal());
addEventListener('hashchange', () => { if (!playing()) tab(location.hash.slice(1)); });
for (const b of [$('sound'), $('pSound')]) b.addEventListener('click', () => { save({ sound: !state.sound }); snd.toggle(state.sound); });
$('film').addEventListener('pointerdown', e => { const n = poke(e.clientX, e.clientY); for (let i = 0; i < Math.min(n, 4); i++) snd.squeak(Math.random(), .07, i * .07); if (show.tab === 'week') S.week.hop = 1.6; });

/* posture */
{
  const P = S.posture, draw = m => { const c = document.createElement('canvas'); c.width = 156; c.height = 174; const x = c.getContext('2d'); bone(x, 78, 162, 49, { stand: true, seed: 4, t: 1, sq: [.78, .92, 1.04][m], mouth: ['flat', 'line', 'dee'][m], eyes: m ? null : 'shut', l: [-50, -10, 55][m], r: [-50, -10, 55][m], bend: [.5, .1, 0][m], nubLen: .34 }); return `url(${c.toDataURL()})`; }, thumbs = [0, 1, 2].map(draw), inp = $('tall'); let skin = -1, tip = 0;
  $('habits').innerHTML = Object.entries(HABITS).map(([id, h]) => `<button data-id="${id}">${h.name}</button>`).join('');
  const cues = () => { press($('habits'), b => b.dataset.id === P.habit); $('cues').innerHTML = HABITS[P.habit].cues.map(([, k, s], i) => `<li data-k="${k}"${i ? '' : ' class="show"'}>${s}</li>`).join(''); tip = 0; }; cues();
  $('habits').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Object.assign(P, { habit: b.dataset.id, val: 0, auto: 0, wait: calm.matches ? 0 : 1.9, hot: null }); cues(); snd.squeak(.4); });
  $('cueNext').addEventListener('click', () => { const l = [...$('cues').children]; tip = (tip + 1) % l.length; l.forEach((e, i) => e.classList.toggle('show', i === tip)); P.hot = l[tip].dataset.k || null; snd.squeak(.6); });
  $('cues').addEventListener('pointerover', e => { P.hot = e.target.closest('li')?.dataset.k || null; }); $('cues').addEventListener('pointerleave', () => { P.hot = null; });
  inp.addEventListener('input', () => { const was = P.val; P.auto = null; P.val = inp.value / 100; if (was < .92 && P.val >= .92) { P.cheer = show.t; snd.chatter(6); } });
  setInterval(() => { if (show.tab !== 'posture') return; const v = Math.round(P.val * 100); if (+inp.value !== v) inp.value = v; const k = P.val < .35 ? 0 : P.val < .88 ? 1 : 2; if (k !== skin) inp.style.setProperty('--thumb', thumbs[skin = k]); }, 60);
}

/* workouts */
export const todays = () => state.days[new Date().getDay()].w;
{
  const W = S.work; let pick = todays() || 'desk', idx = 0; const moves = () => WORKOUTS[pick].moves;
  const paint = () => { $('list').innerHTML = Object.entries(WORKOUTS).map(([id, w]) => `<button data-id="${id}" aria-pressed="${id === pick}"><b>${w.name}</b><span>${w.when}</span><em>${minutes(id, work())} min</em></button>`).join(''); tell(); };
  const tell = () => { const m = MOVES[moves()[idx]]; W.move = m.id; W.time = 0; $('mvName').textContent = m.name; $('mvCue').textContent = m.cue; $('mvFeel').textContent = m.feel[0].toLowerCase() + m.feel.slice(1); $('mvAt').textContent = `${idx + 1} of ${moves().length}`; $('pickNote').textContent = `${WORKOUTS[pick].name}, ${minutes(pick, work())} min`; };
  const step = d => { idx = (idx + d + moves().length) % moves().length; tell(); }; W.next = () => step(1); const hand = d => { step(d); W.next = null; snd.squeak(.3); };
  $('mvBack').addEventListener('click', () => hand(-1)); $('mvNext').addEventListener('click', () => hand(1));
  $('list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick = b.dataset.id; idx = 0; W.next = () => step(1); paint(); $('list').querySelector(`[data-id=${pick}]`).focus({ preventScroll: true }); snd.squeak(.7); });
  $('startPick').addEventListener('click', () => openPlayer(pick)); paint(); let lv = state.level; on(() => { if (lv !== state.level) { lv = state.level; paint(); } });
}

/* week */
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ORDER = [1, 2, 3, 4, 5, 6, 0];
{
  const dateOf = d => { const n = new Date(); n.setHours(12, 0, 0, 0); n.setDate(n.getDate() + ORDER.indexOf(d) - ORDER.indexOf(n.getDay())); return n; }, clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  let sel = new Date().getDay(); const same = id => JSON.stringify(daysOf(id)) === JSON.stringify(state.days);
  $('tkW').innerHTML = '<option value="">Rest day</option>' + Object.entries(WORKOUTS).map(([id, w]) => `<option value="${id}">${w.name}</option>`).join(''); $('stops').innerHTML = ORDER.map(d => `<button data-d="${d}"><b></b><span></span><small></small></button>`).join('');
  $('plans').innerHTML = Object.entries(PLANS).map(([id, p]) => `<option value="${id}">${p.name}, ${p.note}</option>`).join('') + '<option value="own" disabled hidden>Your own plan</option>'; $('ramp').innerHTML = RAMP.map((s, i) => `<option value="${i}">Week ${i + 1}, ${s} sec</option>`).join('');
  const paint = () => {
    $('plans').value = same(state.plan) ? state.plan : 'own'; $('ramp').value = state.level; S.week.sel = ORDER.indexOf(sel); S.week.stops = ORDER.map(d => ({ lit: doneOn(dateOf(d)), rest: !state.days[d].w }));
    for (const b of $('stops').children) { const d = +b.dataset.d, q = state.days[d], w = WORKOUTS[q.w]; b.children[0].textContent = NAMES[d].slice(0, 3); b.children[1].textContent = w ? w.name : 'Rest'; b.children[2].textContent = w ? clock(q.t) : 'Easy walk'; b.classList.toggle('today', d === new Date().getDay()); b.setAttribute('aria-pressed', d === sel); b.setAttribute('aria-label', `${NAMES[d]}: ${w ? `${w.name} at ${clock(q.t)}` : 'rest'}${doneOn(dateOf(d)) ? ', done' : ''}`); }
    const q = state.days[sel], w = WORKOUTS[q.w]; $('tkDay').textContent = NAMES[sel]; $('tkState').textContent = doneOn(dateOf(sel)) ? 'Done. The lantern is lit.' : w ? `${w.moves.length} moves${sel === new Date().getDay() ? ', today' : ''}` : 'Rest day'; $('tkW').value = q.w; $('tkT').value = q.t; $('tkT').disabled = !w; $('tkGo').hidden = !w; $('tkLen').textContent = w ? `${minutes(q.w, work())} min` : '';
  };
  const edit = patch => save({ days: state.days.map((q, i) => i === sel ? { ...q, ...patch } : q) });
  $('plans').addEventListener('change', e => { save({ plan: e.target.value, days: daysOf(e.target.value) }); S.week.hop = 1.4; snd.chatter(4); }); $('ramp').addEventListener('change', e => { save({ level: +e.target.value }); snd.squeak(.5); });
  $('stops').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.d; paint(); snd.squeak(.5); } });
  $('tkW').addEventListener('change', e => edit({ w: e.target.value })); $('tkT').addEventListener('change', e => { if (e.target.value) edit({ t: e.target.value }); }); $('tkGo').addEventListener('click', () => openPlayer(state.days[sel].w)); on(paint); paint(); calendar();
  show.onsize.add(() => { const V = view(scenes.week, innerWidth, innerHeight); $('week').style.setProperty('--rail', `${V.y + (DECK + 44) * V.k}px`); });
}
function calendar() { // four weeks of reminders as an .ics file
  const btn = $('ics'), msg = $('icsMsg'); let dl = null; if (window.claude?.use) { btn.hidden = true; claude.use('downloads').then(d => { dl = d; if (d) btn.hidden = false; }).catch(() => {}); }
  btn.addEventListener('click', async () => {
    const p = n => String(n).padStart(2, '0'), stamp = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`, now = new Date(), ev = [];
    state.days.forEach((q, d) => { if (!q.w) return; const [h, m] = q.t.split(':').map(Number), s = new Date(); s.setHours(h, m, 0, 0); s.setDate(s.getDate() + (d - s.getDay() + 7) % 7); if (s < now) s.setDate(s.getDate() + 7); ev.push(['BEGIN:VEVENT', `UID:little-bones-${d}-${now.getTime()}@local`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(s)}`, `DURATION:PT${minutes(q.w, RAMP[3])}M`, 'RRULE:FREQ=WEEKLY;COUNT=4', `SUMMARY:Joe’s Posture Trainer: ${WORKOUTS[q.w].name}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Joe’s Posture Trainer', 'TRIGGER:-PT5M', 'END:VALARM', 'END:VEVENT'].join('\r\n')); });
    if (!ev.length) { msg.textContent = 'Every day is a rest day. Choose a workout first.'; return; }
    const data = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Posture Trainer//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n'), filename = 'posture-trainer.ics';
    try { if (dl) await dl.save({ filename, data }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/calendar' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } msg.textContent = `Saved ${filename}. Open it to add ${ev.length} weekly ${ev.length === 1 ? 'reminder' : 'reminders'} for four weeks.`; } catch { msg.textContent = 'The file was not saved. Try again when you are ready.'; }
  });
}

/* desk: the tower sags for as long as you stay put */
export const debug = {};
{
  const A = S.desk, title = document.title, total = () => state.desk * 60000, text = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }; let began = 0;
  $('sitLen').innerHTML = [20, 30, 45].map(n => `<button data-n="${n}">${n} min</button>`).join('');
  const tick = () => { const left = A.mode === 'run' ? began + total() - Date.now() : A.mode === 'down' ? 0 : total(); $('sitTime').textContent = text(left); A.frac = A.mode === 'run' ? clamp(1 - left / total()) : 0; if (A.mode === 'run' && left <= 0) { A.mode = 'down'; A.since = show.t; document.title = `Time to stand · ${title}`; for (let k = 0; k < 9; k++) snd.squeak(1 - k / 9, .09, .15 + k * .07); snd.rest(); fell(); paint(); } else if (A.mode === 'run') document.title = `${text(left)} · ${title}`; };
  const paint = () => { A.stars = state.stars; press($('sitLen'), b => +b.dataset.n === state.desk); $('jarNote').textContent = state.stars ? `${state.stars} sugar ${state.stars === 1 ? 'star' : 'stars'} in the jar, one for each move you finished.` : 'The jar fills with one sugar star for each move you finish.'; $('sitGo').firstChild.textContent = A.mode === 'idle' ? 'Start sitting' : A.mode === 'run' ? 'I stood up, reset' : 'I moved, stack up'; $('sitStop').hidden = A.mode === 'idle'; tick(); };
  $('sitGo').addEventListener('click', () => { const fell = A.mode === 'down'; A.mode = 'run'; began = Date.now(); A.since = fell ? show.t : 0; snd.go(); setTimeout(() => snd.chatter(8), 900); paint(); }); $('sitStop').addEventListener('click', () => { A.since = A.mode === 'down' ? show.t : 0; A.mode = 'idle'; document.title = title; paint(); });
  $('sitLen').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { save({ desk: +b.dataset.n }); snd.squeak(.4); } }); on(paint); paint(); setInterval(tick, 500);
  debug.late = f => { began = Date.now() - total() * f; };
}

const note = () => { const id = todays() || 'desk'; $('todayNote').textContent = `${WORKOUTS[id].name}, ${minutes(id, work())} min`; for (const b of [$('sound'), $('pSound')]) b.setAttribute('aria-pressed', state.sound); }; note(); on(note);
$('startToday').addEventListener('click', () => openPlayer(todays() || 'desk')); $('pWeek').addEventListener('click', () => tab('week'));
reminders(openPlayer); const asked = /^#go-(\w+)$/.exec(location.hash)?.[1]; if (asked) history.replaceState(null, '', location.pathname + location.search); // opened from a reminder
tab(location.hash.slice(1) || 'home'); if (asked && Object.hasOwn(WORKOUTS, asked)) openPlayer(asked); show.onopen = () => setTimeout(async () => { const near = Object.values(scenes).flatMap(s => s.layers.filter(l => !l.when || l.when()).map(l => l.img)); if (navigator.connection?.saveData) return; await film.warm(new Set(near)); await fetchPics(Object.values(PICS).flat()); }, 500); start();
Object.assign(debug, { S, show });
