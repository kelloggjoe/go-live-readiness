// How the menus move, as in Rooftop Ruckus: every change of screen is a ball. Three discs burst
// out from where you pressed and roll away into a corner, or the match ball fills the screen on
// the way to kick-off. The new screen is swapped in while the old one is covered.
const $ = (id) => document.getElementById(id), box = $('wipe'), discs = [...box.querySelectorAll('b')], ball = box.querySelector('svg');
let at = [innerWidth / 2, innerHeight / 2], when = -1e4, busy = false, end = 0;
addEventListener('pointerdown', (e) => { at = [e.clientX, e.clientY]; when = performance.now(); }, true);
if (matchMedia('(hover:hover)').matches) { // the title and its poster lean a little towards the mouse
  let x = '', y = '', due = 0; const lean = [...document.querySelectorAll('.stack,.poster')], shown = () => { due = 0; for (const el of lean) { el.style.setProperty('--px', x); el.style.setProperty('--py', y); } };
  addEventListener('pointermove', (e) => { if (document.body.dataset.mode !== 'menu' || document.body.dataset.screen === 'season') return; const px = (e.clientX / innerWidth * 2 - 1).toFixed(2), py = (e.clientY / innerHeight * 2 - 1).toFixed(2); if (px === x && py === y) return; x = px; y = py; due ||= requestAnimationFrame(shown); });
}

function origin() {
  if (performance.now() - when < 700) return at;
  const r = document.activeElement?.getBoundingClientRect(); return r?.width && r.width < innerWidth * 0.9 ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
}
const put = ([x, y], size, turn = 0) => `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn}deg) scale(${size})`;
const run = (el, frames, opts) => el.animate(frames, { fill: 'both', ...opts });

// kind: 'on', 'back' or 'kick'. swap() is called once the screen is covered.
export function change(kind, swap, still) {
  if (busy) return; if (still || !box.animate) { swap(); return; }
  busy = true; clearTimeout(end); for (const el of [...discs, ball]) for (const a of el.getAnimations()) a.cancel(); box.hidden = false;
  const from = origin(), w = innerWidth, h = innerHeight, D = discs[0].offsetWidth || 1, mid = [w / 2, h / 2], full = Math.hypot(w, h) / D; let cover, total;
  if (kind === 'kick') {
    run(ball, [{ transform: put(from, 0, -300), easing: 'cubic-bezier(.5,0,.85,.6)' }, { transform: put(mid, full * 1.12, 30), offset: 0.44 }, { transform: put(mid, full * 1.18, 60), offset: 0.54, easing: 'cubic-bezier(.3,.1,.2,1)' }, { transform: put([w / 2, h * 0.46], 0, 620) }], { duration: 520 }); cover = 235; total = 530;
  } else {
    const back = kind === 'back', to = back ? [-0.04 * w, h * 1.04] : [w * 1.04, h * 1.04], spin = back ? -1 : 1, s = 0.34 * Math.min(w, h) / D;
    discs.forEach((el, i) => run(el, [{ transform: put(from, 0), easing: 'cubic-bezier(.7,0,.2,1)' }, { transform: put(from, full * 2.1), offset: 0.4, easing: 'cubic-bezier(.6,0,.1,1)' }, { transform: put(to, 0) }], { duration: 380, delay: i * 22 }));
    run(ball, [{ transform: put(from, 0), easing: 'cubic-bezier(.16,1,.3,1)' }, { transform: put([(from[0] + mid[0]) / 2, (from[1] + mid[1]) / 2], s, 260 * spin), offset: 0.5, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: put(to, s / 2, 760 * spin) }], { duration: 400, delay: 30 }); cover = 155; total = 440;
  }
  setTimeout(() => { busy = false; swap(); }, cover); end = setTimeout(() => { box.hidden = true; }, total + 120);
}
