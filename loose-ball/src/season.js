import { S, myBall } from './saved.js';
import { ballPicture } from './balls.js';
import { LEVELS, CHAPTER_ENDS } from './levels.js';

// The season as a road you roll along: a dot for every match, and a goal to get through at the end of each chapter,
// with its boss in it. The road is drawn once and after that only what has changed is touched.
const STEP = 76, GAP = 104, LEAD = 64;
// A name for each chapter, and a picture of what is new in it.
const CHAPTERS = [
  ['Grassroots', 'M22 84V44M78 84V44M8 84h84M50 84a11 11 0 1 0-.1 0'], ['Open play', 'M50 14a36 36 0 1 0 .1 0M50 36l14 10-5 16H41l-5-16z'], ['Missing pitch', 'M14 58c4-20 26-28 40-24s34 6 32 24-22 24-38 22S10 76 14 58zM30 56c8-10 30-14 42-2'],
  ['The officials', 'M34 14h34v46H34zM52 60v28'], ['On the tilt', 'M12 70 88 34M50 52v34M34 86h32'],
  ['The grounds crew', 'M50 88V52M36 88h28M50 46c0-14-12-20-26-16M50 46c0-14 12-20 26-16M50 40V14'],  ['The big stage', 'M30 14h40v22a20 20 0 0 1-40 0zM30 20H16c0 14 6 20 16 22M70 20h14c0 14-6 20-16 22M50 56v18M34 84h32M40 74h20'],
  ['Trampolines', 'M14 74h72M24 74v14M76 74v14M50 62V16M36 30l14-14 14 14'], ['Lights out', 'M38 88h24M50 88V60M34 60h32l8-34H26zM38 14l4 6M62 14l-4 6'],
];
let list, ball, xs = [], ys = [], chapters = [], built = null, at = 0, run = 0;

// Where the road goes. It winds twice in every chapter and is always at its lowest going into the goal.
const spot = (t) => { const i = Math.max(0, Math.min(xs.length - 1, Math.floor(t))), f = t - i, x = f ? xs[i] + (xs[i + 1] - xs[i]) * f : xs[i], a = f ? turn(i) + (turn(i + 1) - turn(i)) * f : turn(i); return [x, 34 + 17 * Math.cos(a)]; };
const turn = (i) => ys[i];

function build() {
  const { levels } = S; chapters = []; let from = 0; levels.forEach((l, i) => { if (levels === LEVELS ? CHAPTER_ENDS.includes(i) : i === levels.length - 1) { chapters.push([from, i]); from = i + 1; } });
  xs = []; ys = []; let x = LEAD, a = 0; for (const [p, q] of chapters) { const n = q - p + 1, winds = Math.max(1, Math.round(n / 7)) * Math.PI * 2; for (let i = p; i <= q; i++) { xs[i] = x; ys[i] = a + (winds * (i - p + 1)) / n; x += STEP; } x += GAP - STEP; x += STEP; a += winds; }
  const wide = xs.at(-1) + LEAD + 20, named = chapters.length === CHAPTERS.length; let line = ''; for (let k = 0; k <= (xs.length - 1) * 6; k++) { const [px, py] = spot(k / 6); line += `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(2)}`; }
  list.innerHTML = `<div class="road" style="width:${wide}px">${chapters.map(([p, q], c) => `<div class="part" style="left:${p ? (xs[p] + xs[p - 1]) / 2 : 0}px;width:${(q + 1 < xs.length ? (xs[q] + xs[q + 1]) / 2 : wide) - (p ? (xs[p] + xs[p - 1]) / 2 : 0)}px">${named ? `<h3><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${CHAPTERS[c][1]}"/></svg>${CHAPTERS[c][0]}</h3>` : ''}</div>`).join('')}`
    + `<svg class="way" viewBox="0 0 ${wide} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/><path class="done" d="${line}"/></svg>`
    + levels.map((l, i) => `<button id="level${i}" class="${l.added === 3 ? 'boss' : ''}" data-i="${i}" style="left:${xs[i]}px;top:${spot(i)[1]}%"><i>${i + 1}</i><b>${l.name}</b><span></span></button>`).join('') + '<img alt="" width="34" height="34"></div>';
  ball = list.querySelector('img'); built = levels;
}
function place(t) {
  at = t; const [x, y] = spot(t), h = list.clientHeight, wide = list.clientWidth, turned = (x / 17) % (Math.PI * 2);
  ball.style.transform = `translate(${x - 17}px,${(y / 100) * h - 17}px) rotate(${turned}rad)`; list.scrollLeft = x - wide / 2;
}
// Brings the road up to date and rolls the ball to the chosen match. row: draws the stars somebody has at a match.
export function drawRoad(el, row, still) {
  list = el; const { levels, level, best, stars } = S; if (built !== levels) { build(); at = level; }
  const next = levels.findIndex((_, i) => !best[i]), far = next < 0 ? levels.length - 1 : next; list.querySelector('.done').style.clipPath = `inset(-20px ${xs.at(-1) + LEAD + 20 - xs[far]}px -20px -20px)`;
  for (const [i, l] of levels.entries()) {
    const b = list.firstChild.children[chapters.length + 1 + i], got = stars[i] ?? 0, key = `${i === level}${got}${!!best[i]}`; if (b.dataset.key === key) continue; b.dataset.key = key;
    b.setAttribute('aria-pressed', i === level); b.classList.toggle('won', !!best[i]); b.lastChild.innerHTML = row(got); b.setAttribute('aria-label', `${i + 1}. ${l.name}${l.added === 3 ? ', boss match' : ''}${best[i] ? ', won' : ''}, ${got} of 3 stars`);
  }
  const src = ballPicture(myBall()); if (ball.getAttribute('src') !== src) ball.src = src;
  cancelAnimationFrame(run); if (!list.clientWidth) { at = level; return; }
  const from = at, d = Math.abs(level - from); if (still || d < 0.01) { place(level); return; }
  const long = Math.min(1300, 260 + 190 * Math.sqrt(d)); let t0 = 0;
  const roll = (now) => { t0 ||= now; const k = Math.min(1, (now - t0) / long); place(from + (level - from) * (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)); if (k < 1) run = requestAnimationFrame(roll); }; run = requestAnimationFrame(roll);
}
// Drag it or spin the wheel to look along the road.
export function lookAlong(el) {
  let down = null, moved = false;
  el.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { cancelAnimationFrame(run); el.scrollLeft += e.deltaY * (e.deltaMode ? 30 : 1); e.preventDefault(); } }, { passive: false });
  el.addEventListener('pointerdown', (e) => { cancelAnimationFrame(run); moved = false; if (e.pointerType === 'mouse' && !e.button) down = [e.clientX, el.scrollLeft]; });
  addEventListener('pointermove', (e) => { if (!down) return; const d = e.clientX - down[0]; if (Math.abs(d) > 5) { moved = true; el.classList.add('drag'); } if (moved) el.scrollLeft = down[1] - d; });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { down = null; el.classList.remove('drag'); });
  el.addEventListener('click', (e) => { if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, true);
}
