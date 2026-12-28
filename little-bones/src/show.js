// Shoots the film: one screen, twenty-four frames a second, characters on twos.
import { Film } from './film.js';
import { bone, clamp, mix, ease, hash, isStill, LOOK, TAU } from './sprite.js';
import { Table, pokes, PICS, fetchPics } from './life.js';

export const film = new Film(document.getElementById('film'));
export const small = () => innerWidth <= 760;
// The painting fills the screen. On a phone the action keeps to the upper part, and the
// ground runs on beneath it, so that the controls have somewhere quiet to stand.
export const sheetH = sc => small() ? Math.min(sc.foot || 280, innerHeight * .52) : 0;
export const pointer = { x: .5, y: .5 };
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { pointer.x = e.clientX / innerWidth; pointer.y = e.clientY / innerHeight; } }, { passive: true });

// The named cast: whoever makes up the spine, the pyramids or the clock.
// When the scene changes they look round, scramble over, and take up their new places.
class Cast {
  constructor() { this.last = []; this.slots = []; this.seen = []; this.key = ''; this.t0 = -9; this.now = 0; this.on = true; }
  begin(k, now) { if (!this.on) return; this.now = this.shown = now; if (k !== this.key) { this.from = this.flight() && this.seen.length ? this.seen : this.last; this.key = k; this.t0 = this.from.length ? now : -99; } this.slots = []; }
  p(i, now = this.now) { if (isStill()) return 1; const late = hash(i * 3.3) > .92 ? .5 : 0; return clamp((now - this.t0 - .02 - late - hash(i) * .22) / (.95 + hash(i + 50) * .5)); }
  since(i) { return this.now - this.t0 - .02 - (hash(i * 3.3) > .92 ? .5 : 0) - hash(i) * .22 - (.95 + hash(i + 50) * .5); }
  flight() { return !isStill() && this.now - this.t0 < 3.4; }
  put(x, px, py, r, o, alpha = 1) {
    if (!this.on) return; const i = this.slots.length, m = x.getTransform(), d = x.dpr || 1, q = m.transformPoint({ x: px, y: py }), flip = m.a < 0; this.slots.push({ x: q.x / d, y: q.y / d, r, o: flip ? { ...o, rot: -(o.rot || 0), flip: true } : o });
    if (this.p(i) < 1) return; const e = this.since(i); if (e < .5 && this.t0 > 0) o = { ...o, sq: (o.sq || 1) * (1 - .2 * Math.exp(-e * 8) * Math.cos(e * 24)), mouth: 'dee' }; bone(x, px, py, r, o);
  }
  end() { this.last = this.slots; }
  arrived() { const m = this.slots.length || this.last.length; let n = 0; for (let i = 0; i < m; i++) n += this.p(i) >= 1; return m ? n / m : 1; }
  fly(x, w, h) {
    const F = this.from || [], n = Math.max(F.length, this.slots.length), t = this.now; this.seen = [];
    for (let i = 0; i < n; i++) {
      const p = this.p(i), a0 = F.length ? F[i % F.length] : null, edge = w > 760 && show.tab !== 'week' && a0 && a0.x < w * .33, a = edge ? { ...a0, x: mix(a0.x, w * .32 + a0.x * .12, ease(clamp((t - this.t0) / .22))) } : a0, b = this.slots[i]; if (p >= 1) { if (b) { this.seen[i] = b; if (this.p(i, this.shown) < 1) bone(x, b.x, b.y, b.r, b.o); } continue; } if (!a) continue; const seed = b?.o.seed ?? a.o.seed;
      if (!b) { const g = this.now - this.t0 - .02 - hash(i) * .22, dir = a.x > w / 2 ? 1 : -1; if (g < 0) bone(x, a.x, a.y, a.r, a.o); else if (g < 2) bone(x, a.x + dir * g * 260, a.y - Math.abs(Math.sin(g * 9)) * 40 + g * g * 420, a.r, { seed, t, yaw: dir * .8, l: 70, r: 70, fl: Math.sin(g * 24) * 34, fr: -Math.sin(g * 24) * 34, mouth: 'gape' }); continue; }
      const e = mix(ease(p), 1 - (1 - p) ** 2.4, .6), d = Math.hypot(b.x - a.x, b.y - a.y), X = mix(a.x, b.x, e), Y = mix(a.y, b.y, e) - Math.sin(p * Math.PI) * (50 + d * .28) * (.6 + hash(i + 9) * .7), dir = Math.sign(b.x - a.x) || 1, spin = hash(i + 4) < .38 ? dir * TAU * e : 0, wild = Math.sin(clamp(p * 1.1) * Math.PI), r = mix(a.r, b.r, e);
      if (i >= F.length && p <= 0) continue; const o = p <= 0 ? { ...a.o, yaw: dir * .8, mouth: 'o' } : { seed, t, rot: mix(a.o.rot || 0, b.o.rot || 0, e) + spin + wild * dir * .25, sq: mix(a.o.sq || 1, b.o.sq || 1, e) + wild * .22, l: 40 + Math.sin(t * 22 + i) * 40, r: 40 - Math.sin(t * 22 + i) * 40, fl: Math.sin(t * 20 + i) * 30, fr: -Math.sin(t * 20 + i) * 30, yaw: dir * .5, mouth: ['gape', 'o', 'dee', 'line'][i % 4], wear: p > .5 ? b.o.wear : a.o.wear };
      this.seen[i] = { x: X, y: Y, r, o }; bone(x, X, Y, r, o);
    }
    this.seen = this.seen.filter(Boolean);
  }
}
export const cast = new Cast();

export const scenes = {};
export const show = { tab: '', prev: null, m: 1, dir: 1, t: 0, onsize: new Set(), dim: 0 };
export function go(name) { if (!scenes[name] || show.tab === name) return; const order = Object.keys(scenes); show.dir = order.indexOf(name) >= order.indexOf(show.tab) ? -1 : 1; show.prev = show.tab && !isStill() ? show.tab : null; film.cels.unshift(film.cels.splice(1, 1)[0]); gone = 0; turn = 0; clock = 1; show.m = show.prev ? 0 : 1; show.tab = name; show.at = show.t; for (const l of scenes[name].layers) if (!l.when || l.when()) film.load(l.img); fetchPics(PICS[name] || []); scenes[name].enter?.(); }

// Fit the painting so its foot rests on the bottom of the picture area
export function view(sc, w, h) { const H = h - sheetH(sc), k = Math.max(w / 2400, H / 1350) * 1.03, fx = sc.fx?.(small()) ?? .5; return { k, x: (w - 2400 * k) * fx, y: H - 1350 * k * .985 }; }
export const plate = sc => (w, h) => { const V = view(sc, w, h); return { x: V.x, y: V.y, w: 2400 * V.k, h: 1350 * V.k }; };

function shoot(name, cel, dt, live) {
  const sc = scenes[name], x = film.cel(cel), w = film.w, h = film.h, V = view(sc, w, h); Object.assign(LOOK, { lx: -.6, ly: -.8, ink: '#3a3532', mouth: '#b5606a', shade: '#cfc6b6', long: null }, sc.look);
  V.x -= film.cam[0]; V.y -= film.cam[1] * .5; const c = new Table(x, V, w, h, show.t, name); cast.on = live; sc.draw(c, dt, live); if (live) { cast.end(); show.table = c; } return c;
}
// Shade falls where the controls are: down the left side or along the foot of the frame
const side0 = v => v.side !== 0;
function veilOf(sc) { const w = film.w, h = film.h, v = sc.veil || {}, col = small() || !side0(v) ? v.col || [.36, .42, .4] : v.col.map(n => .5 + n * .5); if (small()) { const y = h - sheetH(sc); return { box: [-2, -1, (y - 50) / h, Math.min(1.02, (y + 90) / h)], col, top: [.2, .8] }; } const side = v.side === undefined ? 400 : v.side, gut = Math.min(52, Math.max(16, w * .034)); return { box: [side ? (gut + 60) / w : -2, side ? (gut + side + (h < 520 ? 60 : 230)) / w : -1, v.foot ? 1 - (v.foot + 110) / h : 2, v.foot ? 1 - v.foot * .6 / h : 3], col, top: [Math.min(.22, 130 / h), .8] }; }
const look = [0, 0]; let last = 0, acc = 0, sizeKey = '', owed = 0, gone = 0, turn = 0, wait = 0, stir = 0;
for (const e of ['pointerdown', 'click', 'keydown', 'input', 'resize']) addEventListener(e, () => { stir = performance.now(); }, { passive: true });
let since = 0, drawn = 0, clock = 1, tried = 0, bad = 0; const open = () => { show.open = true; film.eager = false; film.c.classList.add('on'); show.onopen?.(); };
// Twenty-four frames a second is film. But a change of scene, a hand on a control or a moving camera is shown at sixty, wherever the machine proves it can.
const lively = now => film.g && !isStill() && film.brisk !== false && (film.brisk === undefined || show.m < 1 || cast.flight() || now - stir < 500 || Math.hypot((pointer.x - .5) * 18 - look[0], (pointer.y - .5) * 12 - look[1]) > .4);
function prove(raf) { if (++tried <= 8) return; bad += raf > .024; if (tried < 48) return; film.brisk = bad < 10; tried = bad = 0; }
function tick(now) {
  requestAnimationFrame(tick); if (!show.open) { since ||= now; last = drawn = now; if (!film.ready(scenes[show.tab]) && now - since < 6000) return; acc = 1; } // nothing moves until there is a picture to show
  const raf = Math.min(.2, (now - last) / 1000 || 0), quick = lively(now), step = quick ? 1 / 60 : 1 / 24; last = now; film.pace(raf); if (quick) prove(raf); acc += raf;
  if (acc < (isStill() && now - stir > 1200 ? .24 : step - .004)) return; // with motion off, a picture that is not changing is hardly redrawn
  acc = acc > .1 ? 0 : Math.max(0, acc - step); const dt = Math.min(isStill() ? .25 : .1, (now - drawn) / 1000); drawn = now; if (!quick) clock = 1; render(dt);
}
export function render(dt) {
  if (!show.open) open();
  film.size(); const k = `${film.W} ${film.H} ${film.w} ${film.h} ${small()}`; let fresh = k !== sizeKey; if (fresh) { sizeKey = k; show.onsize.forEach(f => f()); }
  if (!show.tab) return; show.t += dt; const e = isStill() ? 1 : 1 - Math.exp(-dt * 2.4); // the camera: it breathes, it follows the pointer a little, and a change of scene is a pan that settles
  film.t = isStill() ? 30 : show.t; const T = show.t, since = (T - (show.at || 0)) * 2.1, whip = since < 9 && show.at > 1 ? since * Math.exp(1 - since) : 0; look[0] += ((pointer.x - .5) * 18 - look[0]) * e; look[1] += ((pointer.y - .5) * 12 - look[1]) * e;
  film.cam = isStill() ? [0, 0] : [look[0] + Math.sin(T * .13) * 6 - whip * show.dir * 12, look[1] + Math.sin(T * .17 + 1) * 4]; film.zoom = isStill() ? 1 : .99 + Math.sin(T * .1) * .006 - whip * .03;
  if (show.m === 0 && !film.ready(scenes[show.tab]) && (wait += dt) < 2) dt = 0; else wait = 0; // the wipe waits for its painting
  if (show.m < 1) { show.m = Math.min(1, show.m + dt / 1.05); if (show.m >= 1) show.prev = null; }
  const V = veilOf(scenes[show.tab]), Z = show.prev && veilOf(scenes[show.prev]), e2 = ease(show.m), veil = Z ? { box: V.box.map((v, i) => mix(Z.box[i], v, e2)), col: V.col.map((v, i) => mix(Z.col[i], v, e2)), top: V.top.map((v, i) => mix(Z.top[i], v, e2)) } : V;
  // Characters are drawn on twos, and the painting behind them is only repainted as often as it needs. Frames in between reuse both.
  // While two scenes are up they take turns.
  const sc = scenes[show.tab], was = show.prev, due = (clock += dt) >= 1 / 24 - .004; if (due) clock = clock > .1 ? 0 : Math.max(0, clock - 1 / 24); owed += dt; gone += dt; const mine = due && turn++ % 2 === 0;
  fresh ||= !film.g || isStill(); const gap = c => c ? Math.hypot(film.cam[0] - c[0], film.cam[1] - c[1]) : 99, held = performance.now() - stir < 400;
  const inkA = fresh || mine || (due && (gap(film.cels[0].cam) > 8 || (!was && (held || sc.ones?.() || pokes.some(p => show.t - p.t < 1))))), inkB = !!was && (fresh || (due && !mine));
  if (inkA) { shoot(show.tab, 0, owed, true); owed = 0; } if (inkB) { shoot(was, 1, gone, false); gone = 0; }
  const fly = cast.flight(); if (fly && (due || fresh)) { cast.now = show.t; Object.assign(LOOK, sc.look); cast.fly(film.cel(2), film.w, film.h); }
  film.frame(dt, sc, was && scenes[was], ease(show.m), show.dir, fly, show.dim, veil, [inkA || (due && !was && (film.brisk || gap(film.at) > 1.5)), inkB]);
}
export const start = () => requestAnimationFrame(tick);
// Give the nearest one a prod. Returns how many noticed.
export function poke(px, py) { const hs = show.table?.hits || []; let n = 0; for (const [x, y, r, id] of hs) if (Math.hypot(x - px, y - py) < Math.max(26, r * 1.6)) { pokes.push({ id, t: show.t }); n++; } while (pokes.length > 40) pokes.shift(); return n; }
