// Keyboard, gamepad and touch, all turned into the engine's plain input object.
import { blankInput } from './sim.js';
// hits holds presses the engine hasn't seen yet, so a tap that starts and ends between two frames still counts.
const hits = new Set(), down = new Set(), touch = { x: 0, z: 0 };
const SOLO = { up: ['KeyW', 'ArrowUp'], dn: ['KeyS', 'ArrowDown'], lt: ['KeyA', 'ArrowLeft'], rt: ['KeyD', 'ArrowRight'], pass: ['KeyJ', 'KeyZ'], hit: ['KeyK', 'KeyX', 'Space'], dive: ['KeyL', 'KeyC'] };
const LEFT = { up: ['KeyW'], dn: ['KeyS'], lt: ['KeyA'], rt: ['KeyD'], pass: ['KeyF'], hit: ['KeyG'], dive: ['KeyH'] };
const RIGHT = { up: ['ArrowUp'], dn: ['ArrowDown'], lt: ['ArrowLeft'], rt: ['ArrowRight'], pass: ['Comma'], hit: ['Period'], dive: ['Slash'] };
const USED = new Set([...Object.values(SOLO), ...Object.values(LEFT), ...Object.values(RIGHT)].flat());
let release = () => {}, playing = () => false, device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys', shake = true;
const NAMES = { keys: { pass: 'J', hit: 'K', dive: 'L' }, pad: { pass: 'A', hit: 'X', dive: 'B' }, touch: { pass: 'Pass', hit: 'Hit', dive: 'Dive' } }, TWO = [{ pass: 'F', hit: 'G', dive: 'H' }, { pass: ',', hit: '.', dive: '/' }];
export const label = (k, two = false, tm = 0) => two ? (pads().length > 1 || pads().length && tm ? NAMES.pad : TWO[tm])[k] : NAMES[device][k];
export const kindOf = () => device;
export const setRumble = v => { shake = v; };
export function rumble(strong, ms) {
  if (!shake) return; if (device === 'touch') { try { navigator.vibrate?.(Math.min(60, ms * strong)); } catch { /* not allowed yet */ } }
  else if (device === 'pad') for (const p of pads()) p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .6 }).catch?.(() => {});
}
export function init(isPlaying, padEl) {
  playing = isPlaying;
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !playing()) return; if (USED.has(e.code)) { device = 'keys'; if (!e.repeat) hits.add(e.code); down.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', clear);
  // The stick starts wherever the left thumb lands and follows it if it strays too far.
  const stick = padEl.querySelector('.stick'), nub = stick.firstElementChild, left = padEl.querySelector('.zl'), right = padEl.querySelector('.zr'), R = 52; let id = null, ox = 0, oy = 0;
  const place = () => { const h = padEl.getBoundingClientRect(); stick.style.left = ox - h.left - stick.offsetWidth / 2 + 'px'; stick.style.bottom = h.bottom - oy - stick.offsetHeight / 2 + 'px'; };
  const move = e => { device = 'touch'; let dx = e.clientX - ox, dy = e.clientY - oy, m = Math.hypot(dx, dy); const far = R * 1.7; if (m > far) { ox += dx * (1 - far / m); oy += dy * (1 - far / m); dx *= far / m; dy *= far / m; m = far; place(); }
    const k = m > R ? 1 / m : m < 7 ? 0 : 1 / R; touch.x = dx * k; touch.z = dy * k; const q = m > R ? R / m : 1; nub.style.transform = `translate(${dx * q}px,${dy * q}px)`; };
  left.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; left.setPointerCapture(id); const r = left.getBoundingClientRect(); ox = Math.max(r.left + 62, e.clientX); oy = Math.min(r.bottom - 62, e.clientY); place(); stick.classList.add('on'); move(e); });
  left.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const up = e => { if (e.pointerId !== id) return; id = null; touch.x = touch.z = 0; nub.style.transform = stick.style.left = stick.style.bottom = ''; stick.classList.remove('on'); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) left.addEventListener(n, up);
  // Buttons take the nearest touch, so a near miss counts and a thumb can roll from one to the next.
  const keys = [...right.querySelectorAll('[data-k]')], held = new Map(), near = e => { let r = null, bd = 1e9; for (const b of keys) { const q = b.getBoundingClientRect(), d = Math.hypot(e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2) - q.width / 2; if (d < bd) { bd = d; r = b; } } return bd < 20 ? r : null; };
  const sync = () => { for (const b of keys) { const on = [...held.values()].some(h => h.b === b); touch[b.dataset.k] = on; b.classList.toggle('on', on); } };
  const press = (e, b) => { held.set(e.pointerId, { b, t: e.timeStamp, solo: ![...held.values()].some(h => h.b) }); if (b) { hits.add('t:' + b.dataset.k); for (const h of held.values()) h.solo = false; } sync(); };
  right.addEventListener('pointerdown', e => { e.preventDefault(); device = 'touch'; right.setPointerCapture(e.pointerId); press(e, near(e)); });
  right.addEventListener('pointermove', e => { const h = held.get(e.pointerId); if (!h) return; const b = near(e); if (b && b !== h.b) press(e, b); });
  const off = e => { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); sync(); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) right.addEventListener(n, off);
  padEl.addEventListener('contextmenu', e => e.preventDefault()); release = () => { id = null; held.clear(); sync(); nub.style.transform = stick.style.left = stick.style.bottom = ''; };
}
export const used = () => hits.clear(); // called once the engine has stepped
export function clear() { down.clear(); hits.clear(); release(); for (const k in touch) touch[k] = typeof touch[k] === 'number' ? 0 : false; }
const pads = () => [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected);
function keys(map, I) { const on = k => map[k].some(c => down.has(c) || hits.has(c)); I.x += on('rt') - on('lt'); I.z += on('dn') - on('up'); for (const k of ['pass', 'hit', 'dive']) I[k] ||= on(k); }
function pad(p, I) {
  const a = p.axes, b = i => !!p.buttons[i]?.pressed; if (Math.hypot(a[0], a[1]) > .2) { I.x += a[0]; I.z += a[1]; } I.x += b(15) - b(14); I.z += b(13) - b(12);
  if (p.buttons.some(q => q.pressed) || Math.hypot(a[0], a[1]) > .5) device = 'pad';
  I.pass ||= b(0); I.hit ||= b(2) || b(7); I.dive ||= b(1) || b(3) || b(5);
}
// With one gamepad in a two-player game, the pad is player 2 and player 1 keeps the keyboard.
export function read(two) {
  const A = blankInput(), B = blankInput(), P = pads();
  if (two) { keys(LEFT, A); keys(RIGHT, B); if (P.length > 1) { pad(P[0], A); pad(P[1], B); } else if (P[0]) pad(P[0], B); }
  else { keys(SOLO, A); if (P[0]) pad(P[0], A); }
  A.x += touch.x; A.z += touch.z; for (const k of ['pass', 'hit', 'dive']) A[k] ||= !!touch[k] || hits.has('t:' + k);
  return [A, B];
}
export const startPressed = () => pads().some(p => p.buttons[9]?.pressed);
// Menus with a gamepad: up, down, left, right, press, back, one event per push.
const held = {}; export function menuPad() { const p = pads()[0], ev = []; if (!p) return ev; const a = p.axes, b = i => !!p.buttons[i]?.pressed, now = { up: b(12) || a[1] < -.6, down: b(13) || a[1] > .6, left: b(14) || a[0] < -.6, right: b(15) || a[0] > .6, ok: b(0), back: b(1) }; for (const k in now) { if (now[k] && !held[k]) ev.push(k); held[k] = now[k]; } return ev; }
