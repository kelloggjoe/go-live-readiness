// The warm-up's teacher. It shows one key and one word at a time, and only for as long as you need it.
import { length2 } from './gait.js';
const cap = (t, wide) => `<kbd${wide ? ' class="wide"' : ''}>${t}</kbd>`;
const STEPS = {
  roll: { word: 'Roll', keys: `<span class="wasd">${cap('W')}<br>${cap('A')}${cap('S')}${cap('D')}</span>`, touch: 'stick' },
  burst: { word: 'Burst', keys: cap('Shift', true), touch: 'boostBtn' },
  hop: { word: 'Hop', keys: cap('Space', true), touch: 'hop' },
  legs: { word: 'Nutmeg', art: '<svg viewBox="0 0 64 48"><path d="M20 4l-5 40M44 4l5 40M20 4h24" /><circle cx="32" cy="36" r="6"/><path class="go" d="M32 24V11M26 16l6-6 6 6"/></svg>' },
  dodge: { word: 'Swerve', art: '<svg viewBox="0 0 64 48"><ellipse class="ring" cx="32" cy="17" rx="24" ry="11"/><circle cx="16" cy="40" r="5"/><path class="go" d="M24 41c16 2 32-2 31-22M49 24l6-6 6 7"/></svg>' },
};
export function createCoach(el, buttons) {
  let shown = null, burst = 0, moved = 0;
  const say = (key) => {
    if (shown === key) return; shown = key; const s = STEPS[key]; el.hidden = !s; for (const id in buttons) buttons[id].classList.toggle('hint', s?.touch === id);
    if (s) el.innerHTML = `${s.keys ? `<span class="byKey">${s.keys}</span>` : s.art}<b>${s.word}</b>`;
  };
  return {
    start() { shown = undefined; burst = moved = 0; say(null); }, stop() { say(null); },
    update(sim, dt) {
      const b = sim.ball, d = sim.defenders; if (sim.phase !== 'play') { say(null); return; }
      moved += length2(b.vx, b.vz) * dt; if (sim.bursting) burst += dt;
      say(moved < 5 ? 'roll' : b.z > 9 ? (b.z < 25 && burst < 0.35 ? 'burst' : null) : b.z > 0.8 ? 'hop' : b.z > d[0].z && b.z < -4 && !sim.nutmegs ? 'legs' : b.z < -23.5 && b.z > d[1].z - 0.5 ? 'dodge' : null);
    },
  };
}
