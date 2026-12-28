// A nudge when a planned workout is due: a notification if the page is in the background,
// or one of the creatures leaning in to wave if you are already here.
// With the sender running (PUSH, a small Cloudflare Worker) reminders arrive with everything closed.
// Without it they run on this page's own clock, so the page has to be open in a tab, and the calendar file covers the rest.
const PUSH = 'https://posture-push.joeferber.com';
import { bone, isStill, LOOK } from './sprite.js';
import { WORKOUTS, minutes, RAMP } from './moves.js';
import { state, on, day, doneOn } from './store.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), KEY = 'lb-remind', LATE = 3 * 3600e3, LATER = 10 * 60e3;
let me = { on: false, told: '', again: 0, push: false, sent: '' }; const read = () => { try { me = { ...me, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* starts off */ } }, keep = patch => { Object.assign(me, patch); try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* this visit only */ } };
read(); let begin = () => {}, reg = null, waving = 0;
const can = 'Notification' in self && 'serviceWorker' in navigator && !window.claude?.use, apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = navigator.userAgentData?.mobile ?? (apple || /Android/.test(navigator.userAgent));
const setup = async () => { await navigator.serviceWorker.register('sw.js'); return reg = await navigator.serviceWorker.ready; };
// What the service worker needs to know to word a reminder when no page is open
const brief = async () => { try { await (await caches.open('lb')).put(abs('plan'), new Response(JSON.stringify({ done: doneOn(new Date()) ? day() : '', days: state.days.map(q => q.w ? { w: q.w, name: WORKOUTS[q.w].name, min: minutes(q.w, RAMP[state.level]) } : { w: '' }) }))); } catch { /* it has a general line to fall back on */ } };
const ask = (path, body) => fetch(PUSH + path, { signal: AbortSignal.timeout(6000), ...(body && { method: 'POST', body: JSON.stringify(body) }) }).then(r => { if (!r.ok) throw 0; return r; });
// Tells the sender which times to send at. It is given the times and an address to push to, and nothing else.
async function enlist() {
  if (!me.on || !can || !('PushManager' in self) || Notification.permission !== 'granted') return false; await brief();
  try {
    const r = reg || await setup(), times = state.days.map(q => q.w ? q.t : ''), tz = Intl.DateTimeFormat().resolvedOptions().timeZone; let sub = await r.pushManager.getSubscription();
    const now = JSON.stringify([times, tz, sub?.endpoint, day().slice(0, 7)]); if (sub && me.push && me.sent === now) return true;
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await (await ask('/key')).text() });
    await ask('/on', { endpoint: sub.endpoint, times, tz }); keep({ push: true, sent: JSON.stringify([times, tz, sub.endpoint, day().slice(0, 7)]) }); return true;
  } catch { keep({ push: false }); return false; }
}
async function leave() { try { const sub = await (reg || await setup()).pushManager?.getSubscription(); if (sub) { ask('/off', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch { /* nothing to undo */ } }
const abs = p => new URL(p, document.baseURI).href;

async function notify(title, body, w, actions = []) {
  if (!me.on || !can || Notification.permission !== 'granted') return false;
  try { await (reg || await setup()).showNotification(title, { body, icon: abs('art/wave.png'), image: abs('art/wave-big.jpg'), tag: 'posture', renotify: true, data: { w }, actions }); return true; } catch { return false; }
}
export const due = (now = new Date()) => { // which workout, if any, should be asked for at this moment
  const q = state.days[now.getDay()]; if (!me.on || !q.w || doneOn(now)) return ''; const [h, m] = q.t.split(':').map(Number), at = new Date(now); at.setHours(h, m, 0, 0); const late = now - at;
  if (me.again) return +now >= me.again && late < LATE + LATER * 6 ? q.w : ''; return late >= 0 && late < LATE && me.told !== `${day(now)} ${q.t}` ? q.w : '';
};
function check() {
  read(); if (!$('player').hidden) return; const now = new Date(), w = due(now); if (!w) return; keep({ told: `${day(now)} ${state.days[now.getDay()].t}`, again: 0 });
  const title = `Time for ${WORKOUTS[w].name}`, body = `${minutes(w, RAMP[state.level])} min. Your vertebrae are ready when you are.`;
  if (document.visibilityState === 'visible') wave(title, body, w); else if (!me.push) notify(title, body, w, [{ action: 'go', title: 'Start' }, { action: 'later', title: 'In 10 minutes' }]);
}
const later = () => { keep({ again: Date.now() + LATER }); hide(); };
function hide() { $('nudge').hidden = true; clearInterval(waving); }
function wave(title, body, w) {
  $('nudgeT').textContent = title; $('nudgeB').textContent = body; $('nudgeGo').hidden = $('nudgeLater').hidden = !w; $('nudgeGo').onclick = () => { hide(); begin(w); }; $('nudge').hidden = false; snd.squeak(.7);
  const e = $('nudgeC'), x = e.getContext('2d'), d = Math.min(2, devicePixelRatio || 1); e.width = 130 * d; e.height = 140 * d; clearInterval(waving); let n = 0;
  const draw = () => { const t = n++ / 12, s = isStill() ? 0 : 1; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, 130, 140); greet(x, 62, 132, 40, t * s); }; draw(); if (!isStill()) waving = setInterval(draw, 1000 / 12);
}
// one arm up and swinging, a small hop now and then
export function greet(x, a, b, r, t) { const hop = Math.max(0, Math.sin(t * 5.2)) * (Math.sin(t * .9) > .3 ? r * .22 : 0); Object.assign(LOOK, { lx: -.6, ly: -.8, ink: '#3a3532', mouth: '#b5606a', shade: '#cfc6b6' }); bone(x, a, b - hop, r, { stand: true, even: true, seed: 12, t, rot: Math.sin(t * 5) * .07, l: 4 + Math.sin(t * 5) * 6, r: 62 + Math.sin(t * 13) * 24, reach: 1.15, mouth: 'dee', yaw: .12, fl: 4, fr: -4, curl: 0 }); }

export const fell = () => { if (document.visibilityState !== 'visible') notify('Time to stand', 'The tower on your desk fell over. Move for a minute and they will climb back.', ''); };
export function reminders(start) {
  begin = start; const b = $('remind'), msg = $('icsMsg'); if (window.claude?.use) { b.hidden = true; return; }
  const paint = () => { const live = me.on && can && Notification.permission === 'granted'; b.setAttribute('aria-pressed', live); $('remindT').textContent = live ? 'Reminders on' : 'Remind me'; };
  b.addEventListener('click', async () => {
    if (b.getAttribute('aria-pressed') === 'true') { keep({ on: false, again: 0, push: false, sent: '' }); leave(); hide(); msg.textContent = 'Reminders are off.'; return paint(); }
    if (!can && apple) { msg.textContent = 'On iPhone, tap Share, then Add to Home Screen. Open it from there and tap Remind me again.'; return; }
    if (!can) { msg.textContent = 'This browser cannot show reminders from a page. Add 4 weeks to calendar works here instead.'; return; }
    if (await Notification.requestPermission() !== 'granted') { msg.textContent = 'Notifications are blocked for this site. Allow them in your browser settings, then try again.'; return paint(); }
    keep({ on: true, again: 0 }); paint(); await notify('Reminders are on', 'You will get a wave like this when a workout is due.', '');
    msg.textContent = await enlist() ? 'Reminders are on, even with this closed.' : phone ? 'Reminders are on, but phones pause pages you are not looking at. For this phone, add the 4 weeks to your calendar too.' : 'Reminders are on. Keep this page open in a tab, and add the 4 weeks to your calendar for days when it is closed.';
  });
  $('nudgeX').addEventListener('click', hide); $('nudgeLater').addEventListener('click', later);
  if (can) navigator.serviceWorker.addEventListener('message', e => { const { remind, w } = e.data || {}; if (remind === 'later') later(); else if (remind === 'go' && WORKOUTS[w]) { hide(); begin(w); } });
  if (me.on && can && Notification.permission === 'granted') setup().then(enlist).catch(() => {}); let soon = 0; on(() => { paint(); if (me.on) { clearTimeout(soon); soon = setTimeout(enlist, 1500); } }); paint(); setInterval(check, 15000); setTimeout(check, 2500); document.addEventListener('visibilitychange', check);
}
