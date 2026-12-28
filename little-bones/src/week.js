// The week as a railway: seven platforms in a shallow sea, one lantern for each day done.
import { draw, clamp, TAU, isStill } from './sprite.js';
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

export function initWeek() {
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

  let hop = 0; const c = $('weekC');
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
      const n = q.w ? 3 : 1; for (let k = 0; k < n; k++) { const r = 12 + (k + i) % 2 * 2.5, up = lit || (hop && q.w) ? Math.abs(Math.sin(t * 5 + k * 1.1 + i)) * 13 * (still ? 0 : 1) : 0, px = m + (n > 1 ? (k - 1.35) * pw * .24 : -pw * .2); draw(x, px, top - r * (q.w ? 1.34 : .74) - up, r, { kind: ['chest', 'neck', 'low'][(k + i) % 3], seed: i * 5 + k, t, mood: !q.w ? 'sleep' : lit || hop ? 'happy' : 'calm', look: look(px, top), arms: q.w ? lit || hop ? 'up' : k === 1 && i % 2 ? 'wave' : 'down' : null, legs: q.w ? 0 : null, rot: q.w ? 0 : .08 }); }
    });
    // the train
    const goal = mid[stops.findIndex(b => +b.dataset.d === sel)]; if (tx == null) tx = still ? goal : -260; const far = goal - tx; if (still) tx = goal; else { const want = Math.sign(far) * Math.min(Math.abs(far) * 1.5, 420); tv += clamp(want - tv, -520 * dt, 520 * dt); tx += tv * dt; }
    const L = Math.min(col * 1.22, 226), sp = Math.abs(tv);
    x.save(); x.beginPath(); x.rect(0, rail + 3, w, h); x.clip(); x.globalAlpha = .26; x.translate(tx, rail + 4); x.scale(1, -.62); train(x, L, t, sp, null); x.restore();
    x.save(); x.translate(tx, rail + 4 + (still ? 0 : Math.sin(t * 9) * Math.min(1.2, sp / 160))); train(x, L, t, sp, look, tx, rail); x.restore();
    // water folding over the rails
    for (let k = 0; k < 46; k++) { const sd = Math.sin(k * 91.7) * .5 + .5, y = rail + 6 + (k % 9) * 6, l = 24 + sd * 60, px = ((k * 137 + (still ? 0 : t * (6 + sd * 9))) % (w + 160)) - 80; x.strokeStyle = `rgba(255,${200 + sd * 40 | 0},${190 + sd * 50 | 0},${.16 + sd * .3})`; x.lineWidth = 1.2 + sd * 1.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + l / 2, y + 2.5, px + l, y); x.stroke(); }
    if (sp > 14) for (let k = 0; k < 7; k++) { const e = (t * 1.3 + k / 7) % 1; x.strokeStyle = `rgba(255,246,226,${(1 - e) * Math.min(.7, sp / 260)})`; x.lineWidth = 2; x.beginPath(); x.ellipse(tx - Math.sign(tv) * (L / 2 + e * 70), rail + 8, 14 + e * 40, 3 + e * 5, 0, 0, TAU); x.stroke(); }
  });
  c.addEventListener('pointerdown', () => { hop = 1.6; snd.chatter(5); });
}
function train(x, L, t, sp, look, tx = 0, rail = 0) {
  const H = 74, l = -L / 2, INK = '#2c2233', rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  x.lineWidth = 2.4; x.strokeStyle = INK; x.fillStyle = '#3a3044'; rr(l + 10, -14, L - 20, 12, 3); x.fill(); for (const k of [.17, .29, .71, .83]) { x.fillStyle = '#4b4058'; x.beginPath(); x.arc(l + L * k, -6, 8.5, 0, TAU); x.fill(); x.stroke(); }
  x.fillStyle = '#c14a3a'; rr(l, -H + 6, L, H - 18, [10, 10, 5, 5]); x.fill(); x.save(); x.clip(); x.fillStyle = '#f6e3bd'; x.fillRect(l, -H + 6, L, 34); x.fillStyle = '#8f2f2a'; x.fillRect(l, -19, L, 8); x.fillStyle = '#ffd98a'; x.fillRect(l, -H + 39, L, 3); x.fillStyle = 'rgba(70,40,90,.18)'; x.fillRect(l + L * .8, -H, L * .2, H); x.restore(); rr(l, -H + 6, L, H - 18, [10, 10, 5, 5]); x.stroke();
  x.fillStyle = '#5a6f7c'; x.beginPath(); x.moveTo(l - 5, -H + 9); x.quadraticCurveTo(l + 6, -H - 7, l + 26, -H - 7); x.lineTo(-l - 26, -H - 7); x.quadraticCurveTo(-l - 6, -H - 7, -l + 5, -H + 9); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#8fa9ae'; x.fillRect(l + 22, -H - 5, L - 44, 3); x.fillStyle = '#5a6f7c'; for (const k of [-.24, .24]) { rr(L * k - 12, -H - 13, 24, 7, 3); x.fill(); x.stroke(); }
  const n = Math.max(3, Math.round(L / 42)), ww = (L - 22) / n; for (let i = 0; i < n; i++) { const a = l + 11 + i * ww + 3; x.fillStyle = '#ffe08c'; rr(a, -H + 13, ww - 6, 24, 4); x.fill(); x.save(); x.clip(); { const j = Math.sin(t * 6 + i * 2) * Math.min(1.5, sp / 120), r = 10.5; draw(x, a + ww / 2 - 3, -H + 30 + j, r, { kind: ['chest', 'neck', 'low', 'limb'][i % 4], seed: i * 11 + 3, t, mood: i % 3 === 1 && sp > 40 ? 'happy' : 'calm', look: look ? look(tx + a, rail - H) : [0, 0] }); } x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.moveTo(a, -H + 13); x.lineTo(a + 9, -H + 13); x.lineTo(a - 1, -H + 37); x.lineTo(a - 9, -H + 37); x.fill(); x.restore(); rr(a, -H + 13, ww - 6, 24, 4); x.stroke(); }
  for (const s of [-1, 1]) { x.fillStyle = '#fff3c0'; x.beginPath(); x.arc(s * (L / 2 - 6), -25, 4.5, 0, TAU); x.fill(); x.stroke(); }
}

/* four weeks of reminders as an .ics file */
function calendar(work) {
  const btn = $('ics'), msg = $('icsMsg'), hosted = !!window.claude?.use; let dl = null;
  if (hosted) { btn.hidden = true; claude.use('downloads').then(d => { dl = d; if (d) btn.hidden = false; }).catch(() => {}); }
  btn.addEventListener('click', async () => {
    const p = n => String(n).padStart(2, '0'), stamp = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`, now = new Date(), ev = [];
    state.days.forEach((q, d) => { if (!q.w) return; const [h, m] = q.t.split(':').map(Number), s = new Date(); s.setHours(h, m, 0, 0); s.setDate(s.getDate() + (d - s.getDay() + 7) % 7); if (s < now) s.setDate(s.getDate() + 7); const w = WORKOUTS[q.w]; ev.push(['BEGIN:VEVENT', `UID:little-bones-${d}-${now.getTime()}@local`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(s)}`, `DURATION:PT${minutes(q.w, RAMP[3])}M`, 'RRULE:FREQ=WEEKLY;COUNT=4', `SUMMARY:Little Bones: ${w.name}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Little Bones', 'TRIGGER:-PT5M', 'END:VALARM', 'END:VEVENT'].join('\r\n')); });
    if (!ev.length) { msg.textContent = 'Every day is a rest day. Choose a workout first.'; return; }
    const data = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Little Bones//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n'), filename = 'little-bones.ics';
    try { if (dl) await dl.save({ filename, data }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/calendar' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } msg.textContent = `Saved ${filename}. Open it to add ${ev.length} weekly ${ev.length === 1 ? 'reminder' : 'reminders'} for four weeks.`; } catch { msg.textContent = 'The file was not saved. Try again when you are ready.'; }
  });
}
