// The sitting timer: a tower that sags for as long as you stay put, and the jar.
import { candy, CANDY, clamp, mix, ease, rng, TAU, isStill } from './sprite.js';
import { stage, lookFrom } from './stage.js';
import { state, save, on } from './store.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id);

export function initDesk(troupe) {
  const kinds = ['low', 'low', 'low', 'chest', 'chest', 'chest', 'chest', 'neck', 'neck'], rand = rng(4), title = document.title;
  const bones = kinds.map((kind, i) => ({ kind, i, down: 0, dv: 0, delay: 0, fx: (i - 3) * .92 + rand() * .4, joy: 0 }));
  let mode = 'idle', began = 0, frac = 0; const total = () => state.desk * 60000, go = $('sitGo').firstChild;
  const stop = document.createElement('button'); stop.className = 'btn plain'; stop.textContent = 'Stop'; stop.style.cssText = 'color:#fff7e6;border-color:#c08a50;min-height:48px'; stop.hidden = true; $('sitGo').after(stop);
  $('sitLen').innerHTML = [20, 30, 45].map(n => `<button data-n="${n}">${n} min</button>`).join('');
  const paint = () => { for (const b of $('sitLen').children) b.setAttribute('aria-pressed', +b.dataset.n === state.desk); $('jarNote').textContent = state.stars ? `${state.stars} sugar ${state.stars === 1 ? 'star' : 'stars'} in the jar, one for each move you finished.` : 'The jar fills with one sugar star for each move you finish.'; go.textContent = mode === 'idle' ? 'Start sitting' : mode === 'run' ? 'I stood up, reset' : 'I moved, stack up'; stop.hidden = mode === 'idle'; tick(); };
  const text = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
  function tick() { const left = mode === 'run' ? began + total() - Date.now() : mode === 'down' ? 0 : total(); $('sitTime').textContent = text(left); if (mode === 'run' && left <= 0) fall(); if (mode === 'run') document.title = `${text(left)} · ${title}`; }
  function fall() { mode = 'down'; document.title = `Time to stand · ${title}`; bones.forEach(b => { b.delay = (8 - b.i) * .07; }); for (let k = 0; k < 9; k++) snd.squeak(1 - k / 9, .09, .15 + k * .07); snd.rest(); paint(); }
  function stack() { bones.forEach(b => { b.delay = b.i * .13; b.joy = 2.8 + b.i * .1; }); snd.go(); setTimeout(() => snd.chatter(8), 900); }
  function run() { mode = 'run'; began = Date.now(); stack(); paint(); }
  $('sitGo').addEventListener('click', run); stop.addEventListener('click', () => { if (mode === 'down') stack(); mode = 'idle'; document.title = title; paint(); });
  $('sitLen').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { save({ desk: +b.dataset.n }); snd.squeak(.4); } });
  on(paint); paint(); setInterval(tick, 500);

  const q = rng(12), heap = Array.from({ length: 70 }, (_, i) => { const row = i / 8 | 0, n = i % 8; return { x: (n - 3.5) * .24 + (row % 2 ? .1 : -.06) + (q() - .5) * .09, y: row * .2 + q() * .05, a: q() * 6, c: CANDY[q() * CANDY.length | 0] }; });
  const act = troupe.act(), fell = []; const c = $('deskC'); stage(c, (x, w, h, t, dt, s) => {
    const still = isStill(), small = w <= 760, k = Math.max(w / 2400, h / 1350), ox = (w - 2400 * k) * (small ? .74 : .68), X = a => ox + a * k, gy = h - 225 * k, bx = small ? w * .4 : X(1575), look = (a, b) => lookFrom(s, a, b);
    const top = small ? document.querySelector('.deskbox').getBoundingClientRect().bottom - s.box.top + 20 : h * .27, gap = Math.min((gy - top) / 10.2, 54), f = mode === 'run' ? clamp((Date.now() - began) / total()) : 0; frac += (f - frac) * Math.min(1, dt * 3);
    // jar
    { const jx = small ? w * .83 : X(2165), jy = h - 180 * k, jw = (small ? 125 : 190) * k, jh = jw * 1.32, r = jw * .115; x.fillStyle = 'rgba(28,14,18,.4)'; x.beginPath(); x.ellipse(jx + jw * .1, jy, jw * .62, jw * .1, 0, 0, TAU); x.fill(); const n = Math.min(70, state.stars); for (let i = 0; i < n; i++) { const e = heap[i]; candy(x, jx + clamp(e.x, -.84, .84) * jw * .44, jy - r * 1.2 - e.y * jw * .5, r, e.c, e.a); }
      x.beginPath(); x.moveTo(jx - jw * .36, jy - jh); x.lineTo(jx - jw * .36, jy - jh * .9); x.bezierCurveTo(jx - jw * .56, jy - jh * .8, jx - jw * .5, jy - jh * .5, jx - jw * .5, jy - jh * .1); x.quadraticCurveTo(jx - jw * .5, jy, jx - jw * .38, jy); x.lineTo(jx + jw * .38, jy); x.quadraticCurveTo(jx + jw * .5, jy, jx + jw * .5, jy - jh * .1); x.bezierCurveTo(jx + jw * .5, jy - jh * .5, jx + jw * .56, jy - jh * .8, jx + jw * .36, jy - jh * .9); x.lineTo(jx + jw * .36, jy - jh); x.closePath(); x.fillStyle = 'rgba(205,232,230,.2)'; x.fill(); x.strokeStyle = 'rgba(240,250,240,.8)'; x.lineWidth = Math.max(2, 4 * k); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 7 * k; x.lineCap = 'round'; x.beginPath(); x.moveTo(jx - jw * .38, jy - jh * .7); x.lineTo(jx - jw * .39, jy - jh * .25); x.stroke();
      x.fillStyle = '#b5713f'; x.strokeStyle = '#4a2a1c'; x.lineWidth = Math.max(1.6, 3 * k); x.beginPath(); x.roundRect(jx - jw * .42, jy - jh * 1.12, jw * .84, jh * .14, 5 * k); x.fill(); x.stroke(); x.fillStyle = '#e2a468'; x.fillRect(jx - jw * .39, jy - jh * 1.105, jw * .78, jh * .035); }
    // a ring of them is the clock: one drops off for every slice of the time you have sat
    const left = small ? bx - 14 : bx - document.querySelector('.deskbox').getBoundingClientRect().right + s.box.left - 26, Rx = Math.min(left, w - bx - 14, (gy - top) * .56), Ry = Math.min((gy - top) / 2 + (small ? 4 : 14), Rx * 1.15), cy = gy - Ry - 8, dial = Math.min(small ? 26 : 38, Math.floor(Math.PI * (Rx + Ry) / (small ? 21 : 27))), rr = Math.PI * (Rx + Ry) / dial * .46;
    act.begin(s, `desk ${dial}`, small ? (top + gy) / 2 : h * .5, dt); const row = (k, n) => ({ x: small ? 18 + k * (w * .72 - 18) / n : bx - Rx + (k + .5) * 2 * Rx / n, y: gy + (small ? 40 : 58) + k % 2 * 12, r: small ? 10 : 14, front: true });
    // tower
    const sag = frac ** 1.4, wob = still ? 0 : Math.sin(t * mix(1, 5, frac)) * mix(.5, 3.2, frac ** 3); let px = bx, py = gy, an = 0; x.fillStyle = 'rgba(28,14,18,.42)'; x.beginPath(); x.ellipse(bx - gap * .5, gy, gap * mix(1.9, 5, bones[4].down), gap * .32, 0, 0, TAU); x.fill();
    const pos = bones.map((b, i) => { an += (sag * (i < 3 ? 1 : 11) + wob * .35) * Math.PI / 180; const g = gap * [1.12, 1.12, 1.12, 1, 1, 1, 1, .84, .84][i] * mix(1, .88, sag), jx = px, jy = py, ja = an, cx = px + Math.sin(an) * g * .5, cy = py - Math.cos(an) * g * .5; px += Math.sin(an) * g; py -= Math.cos(an) * g; return [cx, cy, an, jx, jy, ja]; });
    x.globalAlpha = act.pres; pos.forEach(([, , , jx, jy, ja], i) => { if (!i || Math.max(bones[i].down, bones[i - 1].down) > .02) return; x.save(); x.translate(jx, jy); x.rotate(ja); x.fillStyle = '#ffc9a8'; x.strokeStyle = '#7a3f30'; x.lineWidth = Math.max(1, gap * .045); x.beginPath(); x.ellipse(0, 0, gap * (i > 6 ? .46 : .62), gap * .15, 0, 0, TAU); x.fill(); x.stroke(); x.restore(); }); x.globalAlpha = 1;
    bones.forEach((b, i) => {
      const want = mode === 'down' ? 1 : 0; if (b.delay > 0) b.delay -= dt; else if (still) b.down = want; else b.down = clamp(b.down + Math.sign(want - b.down) * dt * (want ? 1.7 : 1.5) * (want === b.down ? 0 : 1));
      b.joy = Math.max(0, b.joy - dt); const e = want ? b.down * b.down : ease(b.down), [tx, ty, ta] = pos[i], r = gap * [.74, .74, .74, .68, .68, .68, .68, .58, .58][i], fx = bx + b.fx * gap * (small ? .62 : 1.05), fy = gy + (i % 2) * gap * .5 - r * .8, hop = Math.sin(b.down * Math.PI) * gap * (want ? .4 : 2.2) + (b.joy > 0 && b.down < .02 && !still ? Math.max(0, Math.sin(t * 8 - i * .5)) * gap * .16 * (i / 8) : 0);
      const cx = mix(tx, fx, e), cy = mix(ty, fy, e) - hop, lying = b.down > .97; b.at = [cx, cy]; if (lying) { x.fillStyle = 'rgba(28,14,18,.35)'; x.beginPath(); x.ellipse(cx, cy + r * .82, r * 1.1, r * .18, 0, 0, TAU); x.fill(); }
      act.put(x, cx, cy, r, { kind: b.kind, seed: i * 4 + 1, t, rot: mix(ta, (i % 3 - 1) * .3, e) + (b.down > 0 && b.down < 1 ? Math.sin(b.down * 9) * .5 : 0), sq: lying ? .84 + Math.sin(t * 2 + i) * .03 : .8 + Math.sin(t * 2.4 + i * .6) * .02 - sag * .1, look: look(cx, cy), mood: lying ? i % 3 ? 'worry' : 'strain' : b.joy > 0 ? 'happy' : b.down > 0 ? 'wow' : frac > .85 ? 'strain' : frac > .5 ? 'droop' : 'calm', arms: lying ? null : i === 8 ? b.joy > 0 ? 'up' : 'wave' : null });
    });
    for (let i = 0; i < dial; i++) {
      const gone = mode === 'down' || mode === 'run' && f * dial > i + .5, d = fell[i] = still ? +gone : clamp((fell[i] || 0) + (gone ? 1 : -1) * dt * 1.3), a = (i + .5) / dial * TAU, X0 = bx + Math.sin(a) * Rx, Y0 = cy - Math.cos(a) * Ry, X1 = bx + ((i * .618 + .3) % 1 - .5) * Rx * 2.05, Y1 = gy + 4 + i % 3 * 11, e = d * d, breathe = still ? 0 : Math.sin(t * 2 + i * .5) * 2, last = mode === 'run' && !gone && f * dial > i - .5;
      act.put(x, mix(X0 + Math.sin(a) * breathe, X1, d), mix(Y0 - Math.cos(a) * breathe, Y1, e) - Math.sin(d * Math.PI) * 20, rr, { kind: ['chest', 'neck', 'low'][i % 3], tint: ['sun', 'pink', 'sky', 'mint', 'lilac', 'cream'][i % 6], seed: i * 3 + 9, rot: Math.sin(d * Math.PI) * 1.2, look: look(X0, Y0), mood: d > .97 ? 'sleep' : d > .02 ? 'wow' : last ? 'worry' : 'calm' });
    }
    act.end(); act.onlookers(x, w, true, row, { energy: mode === 'idle' ? .12 : .06, mood: mode === 'down' ? 'worry' : null, look });
  });
  c.addEventListener('pointerdown', e => { const b = bones.find(b => b.at && Math.hypot(b.at[0] - e.offsetX, b.at[1] - e.offsetY) < 46); if (b) { for (const o of bones) o.joy = 1.4 + Math.abs(o.i - b.i) * .1; snd.chatter(5); } });
  // Lets a test jump ahead in the sitting time.
  initDesk.debug = { late: f => { began = Date.now() - total() * f; } };
}
