// What the page remembers. On the open web this lives in the browser; when the
// host offers private storage (window.claude) the same record follows the person.
import { RAMP } from './moves.js';
const KEY = 'little-bones';
export const PLANS = {
  gentle: { name: 'Gentle', note: '3 days', days: ['', 'desk', '', 'upper', '', 'evening', ''] },
  steady: { name: 'Steady', note: '5 days', days: ['', 'morning', 'upper', 'desk', 'core', 'evening', ''] },
  daily: { name: 'Every day', note: '7 days', days: ['evening', 'core', 'morning', 'upper', 'desk', 'core', 'morning'] },
};
const TIMES = { desk: '12:30', morning: '07:15', upper: '17:30', core: '17:30', evening: '21:00' };
export const daysOf = id => PLANS[id].days.map(w => ({ w, t: TIMES[w] || '17:30' }));
const fresh = () => ({ v: 1, plan: 'steady', level: 0, days: daysOf('steady'), log: [], stars: 0, sound: true, desk: 30, at: 0 });
export const state = fresh();
const subs = new Set(); export const on = f => { subs.add(f); };
const ok = d => d && d.v === 1 && Array.isArray(d.days) && d.days.length === 7 && Array.isArray(d.log);
const take = d => { for (const k of Object.keys(fresh())) if (d[k] !== undefined) state[k] = d[k]; state.level = Math.min(RAMP.length - 1, Math.max(0, state.level | 0)); };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (ok(d)) take(d); } catch { /* private window: carry on without */ }

let doc = null, timer, busy = false, dirty = false;
const plain = () => JSON.parse(JSON.stringify(state));
async function push() { if (!doc) return; if (busy) { dirty = true; return; } busy = true; try { await doc.set(plain()); } catch { /* keeps the local copy */ } busy = false; if (dirty) { dirty = false; push(); } }
export function save(patch = {}) {
  Object.assign(state, patch, { at: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* fine */ }
  clearTimeout(timer); timer = setTimeout(push, 700); subs.forEach(f => f(state));
}
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const doneOn = d => state.log.some(e => e.d === day(d));
export function finish(w, stars) { save({ log: [...state.log, { d: day(), w, at: Date.now() }].slice(-500), stars: state.stars + stars }); }

(async () => { // merge with the synced copy, never overwriting it before it has been read
  try {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return; const ref = db.doc(`data/users/${id}/main`), snap = await ref.get(); if (snap.metadata?.fromCache) return;
    if (snap.exists) { const d = snap.data(); if (ok(d)) { const log = [...new Map([...d.log, ...state.log].map(e => [e.at, { ...e }])).values()].sort((a, b) => a.at - b.at).slice(-500), stars = Math.max(d.stars || 0, state.stars || 0); if ((d.at || 0) > state.at) take(JSON.parse(JSON.stringify(d))); state.log = log; state.stars = stars; subs.forEach(f => f(state)); } }
    doc = ref; if (state.at) push();
  } catch { /* offline or not allowed: local copy is enough */ }
})();
