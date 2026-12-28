// The week as a railway: seven platforms in a shallow sea, one lantern for each day done.
import { clamp, TAU, isStill } from './sprite.js';
import { glyph } from './troupe.js';
import { WORKOUTS, RAMP, minutes } from './moves.js';
import { stage, lookFrom } from './stage.js';
import { state, save, on, PLANS, daysOf, doneOn } from './store.js';
import { openPlayer } from './player.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const todays = () => state.days[new Date().getDay()].w;
// The week runs Monday to Sunday; each stop knows its date.
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const dateOf = d => { const n = new Date(); n.setHours(12, 0, 0, 0); n.setDate(n.getDate() + ORDER.indexOf(d) - ORDER.indexOf(n.getDay())); return n; };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

export function initWeek(troupe) {
  let sel = new Date().getDay(), tx = null, tv = 0; const work = () => RAMP[state.level];
  $('tkW').innerHTML = '<option value="">Rest day</option>' + Object.entries(WORKOUTS).map(([id, w]) => `<option value="${id}">${w.name}</option>`).join('');
  $('stops').innerHTML = ORDER.map(d => `<button data-d="${d}"><b></b><span></span><small></small></button>`).join('');
  const same = id => JSON.stringify(daysOf(id)) === JSON.stringify(state.days);
  const paint = () => {
    const press = (box, f) => [...box.children].forEach(b => b.setAttribute('aria-pressed', f(b.dataset.id)));
    if (!$('plans').children.length) { $('plans').innerHTML = Object.entries(PLANS).map(([id, p]) => `<button data-id="${id}">${p.name}<small>${p.note}</small></button>`).join(''); $('ramp').innerHTML = RAMP.map((_, i) => `<button data-id="${i}">Week ${i + 1}</button>`).join(''); }
    press($('plans'), id => state.plan === id && same(id)); press($('ramp'), id => +id === state.level);
    $('rampNote').textContent = `${work()} seconds per move this week.` + (state.level < 3 ? ' Move up a week when this one feels easy.' : ' Hold here, then change the workouts to keep it fresh.');
    for (const b of $('stops').children) { const d = +b.dataset.d, q = state.days[d], w = WORKOUTS[q.w]; b.children[0].textContent = NAMES[d].slice(0, 3); b.children[1].textContent = w ? w.name : 'Rest'; b.children[2].textContent = w ? clock(q.t) : 'Easy walk'; b.classList.toggle('rest', !w); b.classList.toggle('today', d === new Date().getDay()); b.setAttribute('aria-pressed', d === sel); b.setAttribute('aria-label', `${NAMES[d]}: ${w ? `${w.name} at ${clock(q.t)}` : 'rest'}${doneOn(dateOf(d)) ? ', done' : ''}`); }
    const q = state.days[sel], w = WORKOUTS[q.w], isToday = sel === new Date().getDay(); $('tkDay').textContent = NAMES[sel]; $('tkState').textContent = doneOn(dateOf(sel)) ? 'Done. The lantern is lit.' : w ? `${w.moves.length} moves${isToday ? ', today' : ''}` : 'Rest day'; $('tkW').value = q.w; $('tkT').value = q.t; $('tkT').disabled = !w; $('tkGo').hidden = !w; $('tkLen').textContent = w ? `${minutes(q.w, work())} min` : '';
  };
  const edit = patch => { save({ days: state.days.map((q, i) => i === sel ? { ...q, ...patch } : q) }); };
  $('plans').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { save({ plan: b.dataset.id, days: daysOf(b.dataset.id) }); snd.chatter(4); hop = 1; } });
  $('ramp').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { save({ level: +b.dataset.id }); snd.squeak(.2 + b.dataset.id * .2); } });
  $('stops').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.d; paint(); snd.squeak(.5); } });
  $('tkW').addEventListener('change', e => edit({ w: e.target.value })); $('tkT').addEventListener('change', e => { if (e.target.value) edit({ t: e.target.value }); }); $('tkGo').addEventListener('click', () => openPlayer(state.days[sel].w));
  on(paint); paint(); calendar(work);
  { const tr = $('track'), b = $('stops').querySelector('.today'); requestAnimationFrame(() => { if (tr.scrollWidth > tr.clientWidth) tr.scrollLeft = b.offsetLeft - tr.clientWidth / 2 + b.offsetWidth / 2; }); }

  let hop = 0; const c = $('weekC'), act = troupe.act();
  const S = stage(c, (x, w, h, t, dt, s) => {
    const still = isStill(), stops = [...$('stops').children], rail = h - 58, mid = stops.map(b => b.offsetLeft + b.offsetWidth / 2), col = mid[1] - mid[0], look = (a, b) => lookFrom(s, a, b, 340); hop = Math.max(0, hop - dt);
    // rails, a hand's depth under the water
    for (let px = -20; px < w + 30; px += 27) { x.fillStyle = 'rgba(28,30,76,.5)'; x.beginPath(); x.moveTo(px, rail - 7); x.lineTo(px + 11, rail - 7); x.lineTo(px + 14, rail + 14); x.lineTo(px - 2, rail + 14); x.fill(); }
    for (const [y, lw] of [[rail - 3, 2.5], [rail + 9, 4]]) { x.fillStyle = 'rgba(26,26,62,.85)'; x.fillRect(0, y, w, lw); x.fillStyle = 'rgba(255,206,168,.75)'; x.fillRect(0, y - 1.4, w, 1.6); }
    // platforms
    stops.forEach((b, i) => {
      const d = +b.dataset.d, q = state.days[d], lit = doneOn(dateOf(d)), m = mid[i], pw = Math.min(col * .84, 160), top = rail - 46, by = b.offsetTop + b.offsetHeight;
      x.fillStyle = 'rgba(24,22,66,.42)'; x.beginPath(); x.ellipse(m, rail - 10, pw * .56, 8, 0, 0, TAU); x.fill();
      x.fillStyle = '#3b2c44'; for (const k of [-.42, -.14, .14, .42]) x.fillRect(m + pw * k - 3, top + 6, 6, 34);
      x.fillStyle = '#7d5148'; x.fillRect(m - pw / 2, top, pw, 11); x.fillStyle = '#e09a72'; x.fillRect(m - pw / 2, top, pw, 3.5); x.strokeStyle = '#2f2236'; x.lineWidth = 2; x.strokeRect(m - pw / 2, top, pw, 11);
      x.fillStyle = '#4a3440'; x.fillRect(m - 3.5, by, 7, top - by); x.fillStyle = 'rgba(255,190,140,.6)'; x.fillRect(m - 3.5, by, 2, top - by);
      const lx = m + pw * .3, ly = by + 34 + (still ? 0 : Math.sin(t * 1.4 + i) * 1.5); x.strokeStyle = '#4a3440'; x.lineWidth = 4; x.beginPath(); x.moveTo(m, by + 13); x.lineTo(lx + 4, by + 13); x.stroke(); x.lineWidth = 1.5; x.beginPath(); x.moveTo(lx, by + 13); x.lineTo(lx, ly - 13); x.stroke();
      if (lit) { const g = x.createRadialGradient(lx, ly, 2, lx, ly, 70); g.addColorStop(0, 'rgba(255,214,120,.85)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = g; x.fillRect(lx - 70, ly - 70, 140, 140); }
      x.fillStyle = lit ? '#ffe9a6' : '#b9a7b8'; x.strokeStyle = '#4a2a30'; x.lineWidth = 2; x.beginPath(); x.ellipse(lx, ly, 12, 14, 0, 0, TAU); x.fill(); x.stroke(); x.strokeStyle = lit ? '#e2743a' : '#86748c'; x.lineWidth = 1.2; for (const k of [-7, 0, 7]) { x.beginPath(); x.moveTo(lx - Math.sqrt(144 - k * k) * .96, ly + k); x.lineTo(lx + Math.sqrt(144 - k * k) * .96, ly + k); x.stroke(); } x.fillStyle = '#4a2a30'; x.fillRect(lx - 6, ly - 16, 12, 4); x.fillRect(lx - 6, ly + 12, 12, 4);
    });
    // the train
    const L = Math.min(col * 2, 300), goal = clamp(mid[stops.findIndex(b => +b.dataset.d === sel)], L / 2 + 14, w - L / 2 - 14); if (tx == null) tx = still ? goal : -260; const far = goal - tx; if (still) tx = goal; else { const want = Math.sign(far) * Math.min(Math.abs(far) * 1.5, 420); tv += clamp(want - tv, -520 * dt, 520 * dt); tx += tv * dt; }
    // the train is the troupe: they line up along its outline and ride it to the day you pick
    const g = glyph('train', L / 1.5, troupe.n - 10, 22), sp = Math.abs(tv), H = L / 1.5 * .86, jig = still ? 0 : Math.sin(t * 9) * Math.min(1.4, sp / 140); act.begin(s, g.key, rail - H, dt);
    const spots = k => { const i = [0, 6, 1, 5, 2, 4, 3][k % 7], pw = Math.min(col * .84, 160); return { x: mid[i] - pw * .24 + (k / 7 | 0) * 26, y: rail - 46, r: 12, up: true }; };
    act.onlookers(x, w, false, spots, { energy: hop ? .9 : .15, look });
    x.fillStyle = `rgba(20,18,58,${.35 * act.pres})`; x.beginPath(); x.ellipse(tx, rail + 9, L * .5, 8, 0, 0, TAU); x.fill();
    act.emblem(x, g, tx, rail + 6 - H / 2 + jig, L / 1.5, { fill: 1, look: () => [clamp(tv / 160, -1, 1), 0], mood: hop || sp > 60 ? 'happy' : null });
    for (const [i, u] of [28, 60, 92, 122].entries()) act.put(x, tx + (u - 75) * L / 150, rail - 9 + (i % 2 ? jig : 0), L * .056, { kind: 'limb', tint: 'cocoa', seed: i * 9 + 2, rot: still ? 0 : (tx - goal) / (L * .056), mood: sp > 40 ? 'wow' : 'calm', look: look(tx, rail) }); // the wheels roll
    act.end();
    if (!still) for (let k = 0; k < 4; k++) { const e = (t * .45 + k / 4) % 1; x.fillStyle = `rgba(255,248,236,${(1 - e) * .75 * act.pres})`; x.beginPath(); x.arc(tx + L * .257 - e * (22 + tv * .12), rail - H * .86 - e * 34, 5 + e * 11, 0, TAU); x.fill(); }
    // water folding over the rails
    for (let k = 0; k < 46; k++) { const sd = Math.sin(k * 91.7) * .5 + .5, y = rail + 6 + (k % 9) * 6, l = 24 + sd * 60, px = ((k * 137 + (still ? 0 : t * (6 + sd * 9))) % (w + 160)) - 80; x.strokeStyle = `rgba(255,${200 + sd * 40 | 0},${190 + sd * 50 | 0},${.16 + sd * .3})`; x.lineWidth = 1.2 + sd * 1.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + 2.5, px + l, y); x.stroke(); }
    if (sp > 14) for (let k = 0; k < 7; k++) { const e = (t * 1.3 + k / 7) % 1; x.strokeStyle = `rgba(255,246,226,${(1 - e) * Math.min(.7, sp / 260)})`; x.lineWidth = 2; x.beginPath(); x.ellipse(tx - Math.sign(tv) * (L / 2 + e * 50), rail + 8, 14 + e * 40, 3 + e * 5, 0, 0, TAU); x.stroke(); }
  });
  c.addEventListener('pointerdown', () => { hop = 1.6; snd.chatter(5); });
}

/* four weeks of reminders as an .ics file */
function calendar(work) {
  const btn = $('ics'), msg = $('icsMsg'), hosted = !!window.claude?.use; let dl = null;
  if (hosted) { btn.hidden = true; claude.use('downloads').then(d => { dl = d; if (d) btn.hidden = false; }).catch(() => {}); }
  btn.addEventListener('click', async () => {
    const p = n => String(n).padStart(2, '0'), stamp = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`, now = new Date(), ev = [];
    state.days.forEach((q, d) => { if (!q.w) return; const [h, m] = q.t.split(':').map(Number), s = new Date(); s.setHours(h, m, 0, 0); s.setDate(s.getDate() + (d - s.getDay() + 7) % 7); if (s < now) s.setDate(s.getDate() + 7); const w = WORKOUTS[q.w]; ev.push(['BEGIN:VEVENT', `UID:little-bones-${d}-${now.getTime()}@local`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(s)}`, `DURATION:PT${minutes(q.w, RAMP[3])}M`, 'RRULE:FREQ=WEEKLY;COUNT=4', `SUMMARY:Posture Trainer: ${w.name}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Posture Trainer', 'TRIGGER:-PT5M', 'END:VALARM', 'END:VEVENT'].join('\r\n')); });
    if (!ev.length) { msg.textContent = 'Every day is a rest day. Choose a workout first.'; return; }
    const data = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Posture Trainer//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n'), filename = 'posture-trainer.ics';
    try { if (dl) await dl.save({ filename, data }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/calendar' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } msg.textContent = `Saved ${filename}. Open it to add ${ev.length} weekly ${ev.length === 1 ? 'reminder' : 'reminders'} for four weeks.`; } catch { msg.textContent = 'The file was not saved. Try again when you are ready.'; }
  });
}
