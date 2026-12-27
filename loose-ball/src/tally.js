import { sound } from './audio.js';

// The figures on the result card come in one after another: each counts up, then the stars land.
let run = 0;
export function tally(box, rows, stars, still) {
  cancelAnimationFrame(run); box.innerHTML = rows.map(([value, label, places = 0]) => `<div aria-label="${value.toFixed(places)} ${label}"><b aria-hidden="true">${value.toFixed(places)}</b><span aria-hidden="true">${label}</span></div>`).join(''); if (still || !rows.length) return;
  const cells = [...box.children], on = [...stars.querySelectorAll('.on')]; for (const c of cells) c.classList.add('wait'); for (const s of on) s.classList.remove('on');
  // Each step: when it starts, how long it takes, and what it does as it goes from 0 to 1.
  let at = 0.15, t0 = 0, i = 0, said = -1; const steps = [];
  rows.forEach(([value, , places = 0], k) => { const long = value ? (k ? 0.08 + 0.06 * Math.min(5, value) : 0.6) : 0; steps.push([at, long, (p) => {
    cells[k].classList.remove('wait'); const n = value * (1 - (1 - p) ** 2), tick = Math.floor(p * (k ? value : 12)); cells[k].firstChild.textContent = (p < 1 ? n : value).toFixed(places); if (p < 1 && tick !== said) { said = tick; sound('count', { k: tick }); } if (p === 1) { said = -1; cells[k].classList.add('in'); sound('tally'); }
  }]); at += long + 0.16; });
  on.forEach((s, k) => { steps.push([at, 0, () => { s.classList.add('on'); sound('slot', { k }); }]); at += 0.24; });
  const go = (now) => { t0 ||= now; const t = (now - t0) / 1000; while (i < steps.length && t >= steps[i][0]) { const [from, long, fn] = steps[i], p = long ? Math.min(1, (t - from) / long) : 1; fn(p); if (p < 1) break; i++; } if (i < steps.length && box.isConnected && document.body.dataset.mode === 'over') run = requestAnimationFrame(go); }; run = requestAnimationFrame(go);
}
