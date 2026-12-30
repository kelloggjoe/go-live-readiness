// How the menus move. Every screen change is a ball: discs that burst out from where you pressed, or the match ball itself on the way to kick-off.
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => calm.matches || !document.body.animate;
const OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.6,0,.9,.4)', BOTH = 'cubic-bezier(.7,0,.2,1)', SPRING = 'cubic-bezier(.3,1.7,.5,1)', going = new Map();
let at = { x: innerWidth / 2, y: innerHeight / 2, t: -9 }, box, discs, ball, sound = () => {};
export function init(play) {
  sound = play; box = $('wipe'); discs = [...box.querySelectorAll('b')]; ball = box.querySelector('svg');
  for (const h of document.querySelectorAll('h2')) title(h, h.textContent);
  for (const r of document.querySelectorAll('.row')) { for (const b of r.querySelectorAll('button')) b.innerHTML = `<span>${b.textContent}</span>`; r.append(Object.assign(document.createElement('i'), { className: 'blob' })); }
  for (const s of document.querySelectorAll('.menu')) [...s.children].forEach((e, i) => e.style.setProperty('--n', i));
  document.querySelectorAll('.how li').forEach((e, i) => e.style.setProperty('--n', Math.min(i, 9)));
  addEventListener('pointerdown', e => { at = { x: e.clientX, y: e.clientY, t: performance.now() }; const b = e.target.closest?.('.veil button, .sys button'); if (b) pop(e.clientX, e.clientY, b); }, true);
  let px = 0, py = 0, due = false; if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; if (!due && !document.body.classList.contains('live')) { due = true; requestAnimationFrame(() => { due = false; document.body.style.setProperty('--px', px.toFixed(3)); document.body.style.setProperty('--py', py.toFixed(3)); }); } });
  addEventListener('resize', () => blobs());
}
// Headings land one letter at a time.
export function title(h, text) { if (h.dataset.t === text) return; h.dataset.t = text; h.setAttribute('aria-label', text); let i = 0; h.innerHTML = text.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(c => `<i style="--i:${i++}">${c}</i>`).join('')}</span>`).join(' '); }
// Where a change of screen starts: the press that caused it, or the button that has focus.
function origin() { if (performance.now() - at.t < 700) return [at.x, at.y]; const r = document.activeElement?.getBoundingClientRect?.(); return r && r.width && r.width < innerWidth * .9 ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]; }
const run = (e, k, o) => { const a = e.animate(k, { fill: 'both', ...o }); return a; }, done = (e, ms) => setTimeout(() => { for (const a of e.getAnimations()) a.cancel(); }, ms);
let wiping = 0;
function clean() { clearTimeout(wiping); for (const e of [...discs, ball]) { for (const a of e.getAnimations()) a.cancel(); } box.hidden = false; wiping = setTimeout(() => { box.hidden = true; }, 1100); }
// Three discs burst over the screen, then roll up into the far corner and leave the next one behind them.
function burst(back) {
  clean(); const [x, y] = origin(), D = discs[0].offsetWidth || 1, big = Math.hypot(innerWidth, innerHeight) * 2.1 / D, to = back ? [-.04 * innerWidth, innerHeight * 1.04] : [innerWidth * 1.04, innerHeight * 1.04], pt = (p, s) => `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${s})`;
  discs.forEach((e, i) => run(e, [{ transform: pt([x, y], 0), easing: BOTH }, { transform: pt([x, y], big), offset: .4, easing: 'cubic-bezier(.6,0,.1,1)' }, { transform: pt(to, 0) }], { duration: 680, delay: i * 40 }));
  const S = .34 * Math.min(innerWidth, innerHeight) / (ball.clientWidth || D), sp = back ? -1 : 1, b = (p, s, r) => `${pt(p, s)} rotate(${r * sp}deg)`; // and the ball rides along in the middle of them
  run(ball, [{ transform: b([x, y], 0, 0), easing: OUT }, { transform: b([(x + innerWidth / 2) / 2, (y + innerHeight / 2) / 2], S, 260), offset: .5, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: b(to, S * .5, 760) }], { duration: 720, delay: 60 });
}
// The ball comes at you, fills the screen, and flies off into the match.
function kick() {
  clean(); const [x, y] = origin(), D = ball.clientWidth || 400, big = Math.hypot(innerWidth, innerHeight) * 1.12 / D, c = [innerWidth / 2, innerHeight / 2], f = (p, s, r) => `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`;
  run(ball, [{ transform: f([x, y], 0, -300), easing: 'cubic-bezier(.5,0,.85,.6)' }, { transform: f(c, big, 30), offset: .44 }, { transform: f(c, big * 1.06, 60), offset: .54, easing: 'cubic-bezier(.3,.1,.2,1)' }, { transform: f([innerWidth * .5, innerHeight * .46], 0, 620) }], { duration: 1050 });
  discs.forEach((e, i) => run(e, [{ transform: f(c, 0, 0), easing: OUT }, { transform: f(c, i ? 0 : 0, 0) }], { duration: 10 }));
}
export const reset = el => { const g = going.get(el); if (g) { clearTimeout(g); going.delete(el); el.classList.remove('bye'); el.inert = false; for (const a of el.getAnimations()) a.cancel(); } };
function leave(el, ms, k, o) { reset(el); el.classList.add('bye'); el.inert = true; el.hidden = false; if (k) run(el, k, { duration: ms, ...o }); going.set(el, setTimeout(() => { going.delete(el); el.hidden = true; el.classList.remove('bye'); el.inert = false; for (const a of el.getAnimations()) a.cancel(); }, ms)); }
// Called with the old and new screens once the new one is showing.
export function change(from, to, ids, back) {
  const a = ids.includes(from) && $(from), b = ids.includes(to) && $(to); if (still() || from === to) { if (a && a !== b) a.hidden = true; return; } if (b) reset(b);
  const iris = (r) => `circle(${r} at ${at2[0]}px ${at2[1]}px)`, q = $('pause').getBoundingClientRect(), at2 = q.width ? [q.left + q.width / 2, q.top + q.height / 2] : [innerWidth - 44, 42];
  const wait = s => { for (const e of [b, to === 'play' && $('hud')]) if (e) e.style.setProperty('--d', s); }; wait('0s'); // only what's arriving waits. Touching what's leaving would start it all over again.
  if (from === 'play' && to === 'paused') { sound('whoosh'); run(b, [{ clipPath: iris('0px') }, { clipPath: iris('150%') }], { duration: 480, easing: BOTH, fill: 'none' }); return; }
  if (from === 'paused' && to === 'play') { sound('whoosh'); leave(a, 380, [{ clipPath: iris('150%') }, { clipPath: iris('0px') }], { easing: BOTH }); return; }
  if (to === 'play') { sound('roll'); kick(); wait('.5s'); if (a) leave(a, 450); return; }
  if (!a && !b) return; sound('whoosh'); burst(back); wait('.32s'); if (a) leave(a, 280); else if (b) { run(b, [{ opacity: 0 }, { opacity: 0, offset: .99 }, { opacity: 1 }], { duration: 280, fill: 'none' }); }
}
// The coloured blob behind a choice slides to the next one, stretching on the way.
export function blobs() {
  for (const r of document.querySelectorAll('.row')) { const b = r.querySelector('button[aria-pressed=true]'), i = r.querySelector('.blob'); if (!i || !b || !b.offsetWidth) continue; const n = [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight], o = i.at; i.style.background = b.classList.contains('r') ? 'var(--red)' : 'var(--blue)'; Object.assign(i.style, { left: n[0] + 'px', top: n[1] + 'px', width: n[2] + 'px', height: n[3] + 'px' });
    if (o && !still() && (o[0] !== n[0] || o[1] !== n[1]) && o.v === r.offsetWidth) { const dx = o[0] - n[0], dy = o[1] - n[1], wide = Math.abs(dx) > 1; i.animate([{ transform: `translate(${dx}px,${dy}px) scale(1)`, width: o[2] + 'px' }, { transform: `translate(${dx * .45}px,${dy * .45}px) scale(${wide ? '1.16,.74' : '.8,1.1'})`, offset: .38 }, { transform: `translate(${-dx * .035}px,${-dy * .035}px) scale(.96,1.07)`, offset: .72 }, { transform: 'none', width: n[2] + 'px' }], { duration: 420, easing: 'ease-out' }); b.firstChild.animate([{ scale: 1 }, { scale: 1.14, offset: .55 }, { scale: 1 }], { duration: 420 }); }
    i.at = Object.assign(n, { v: r.offsetWidth }); }
}
// A ring and a few dots where you press.
function pop(x, y, b) { if (still()) return; const c = b.matches('.r,.go') ? '#fff' : '#00d8ff'; for (let i = 0; i < 8; i++) { const e = document.createElement('u'), r = i * .9 + Math.random() * .5, d = 46 + Math.random() * 34; e.style.cssText = i ? `left:${x}px;top:${y}px;background:${['#f52232', '#175cff', '#39d353', '#fff', '#00d8ff'][i % 5]}` : `left:${x}px;top:${y}px;border:5px solid ${c}`; document.body.append(e); (i ? e.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(calc(-50% + ${Math.cos(r) * d}px),calc(-50% + ${Math.sin(r) * d}px)) scale(0)` }], { duration: 430, easing: OUT }) : e.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(7)', opacity: 0 }], { duration: 420, easing: OUT })).onfinish = () => e.remove(); } }
// Full time: the numbers run up, and a win drops a shower of dots.
export function tally(won) {
  if (still()) return; const L = [...$('overT').querySelectorAll('td')].map((e, i) => ({ e, n: +e.textContent, at: 620 + (i >> 1) * 85 })), t0 = performance.now(); for (const c of L) c.e.textContent = 0;
  const f = () => { const t = performance.now() - t0; let more = false; for (const c of L) { const u = Math.max(0, Math.min(1, (t - c.at) / 520)); c.e.textContent = Math.round(c.n * (1 - (1 - u) ** 3)); if (u < 1) more = true; } if (more) requestAnimationFrame(f); }; f();
  if (won) for (let i = 0; i < 64; i++) { const e = document.createElement('u'), s = .7 + Math.random() * 1.8, x = Math.random() * innerWidth; e.style.cssText = `left:${x}px;top:-30px;background:${['#f52232', '#175cff', '#fff', '#39d353', '#00d8ff'][i % 5]}`; document.body.append(e); e.animate([{ transform: `translate(0,0) scale(${s})` }, { transform: `translate(${(Math.random() - .5) * 220}px,${innerHeight + 60}px) scale(${s})` }], { duration: 1300 + Math.random() * 1500, delay: 380 + Math.random() * 900, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'backwards' }).onfinish = () => e.remove(); }
}
