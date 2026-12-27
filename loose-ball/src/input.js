// Keyboard, touch and gamepad, all reduced to { x, y, boost, hop }.
// x is right and y is forward, as seen by the camera.
import { length2 } from './gait.js';
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'hop' };
const held = {}, stick = { x: 0, y: 0 };
let hopQueued = 0;

export function createInput(el, active) {
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code];
    if (!k || !active()) return;
    e.preventDefault();
    if (k === 'hop' && !e.repeat) hopQueued = 0.15;
    held[k] = true;
  });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) held[KEYS[e.code]] = false; });
  addEventListener('blur', releaseAll);

  let id = null, ox = 0, oy = 0;
  const R = 52, knob = el.stick.firstElementChild;
  el.pad.addEventListener('pointerdown', (e) => {
    if (id !== null || e.pointerType === 'mouse') return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; el.pad.setPointerCapture(id);
    el.stick.style.cssText = `left:${ox}px;top:${oy}px;bottom:auto`;
  });
  el.pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let x = e.clientX - ox, y = e.clientY - oy; const l = length2(x, y); if (l > R) { x *= R / l; y *= R / l; }
    knob.style.transform = `translate(${x}px,${y}px)`; stick.x = x / R; stick.y = -y / R;
  });
  const up = (e) => { if (e.pointerId === id) { id = null; stick.x = stick.y = 0; knob.style.transform = ''; el.stick.style.cssText = ''; } };
  el.pad.addEventListener('pointerup', up); el.pad.addEventListener('pointercancel', up);
  el.hop.addEventListener('pointerdown', (e) => { e.preventDefault(); hopQueued = 0.15; });
  el.boost.addEventListener('pointerdown', (e) => { e.preventDefault(); el.boost.setPointerCapture(e.pointerId); held.boost = true; });
  for (const t of ['pointerup', 'pointercancel']) el.boost.addEventListener(t, () => { held.boost = false; });
}

export function releaseAll() { for (const k in held) held[k] = false; stick.x = stick.y = 0; hopQueued = 0; }

let padHop = false;
export function readInput(dt) {
  let x = (held.right ? 1 : 0) - (held.left ? 1 : 0) + stick.x, y = (held.up ? 1 : 0) - (held.down ? 1 : 0) + stick.y, boost = !!held.boost;
  let pad = null; try { const all = navigator.getGamepads(); for (let i = 0; i < all.length && !pad; i++) pad = all[i]; } catch { /* blocked in some frames */ }
  if (pad) {
    if (length2(pad.axes[0], pad.axes[1]) > 0.18) { x += pad.axes[0]; y -= pad.axes[1]; }
    boost ||= pad.buttons[7]?.pressed || pad.buttons[2]?.pressed;
    if (pad.buttons[0]?.pressed && !padHop) hopQueued = 0.15;
    padHop = !!pad.buttons[0]?.pressed;
  }
  const l = length2(x, y); if (l > 1) { x /= l; y /= l; }
  // A press just before landing still counts.
  const hop = hopQueued > 0; hopQueued = Math.max(0, hopQueued - dt);
  return { x, y, boost, hop };
}
export function hopUsed() { hopQueued = 0; }
