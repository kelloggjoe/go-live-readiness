// Computer matches at each level: prints how rallies go. Used while tuning.
import { Match } from '../lib/sim.js';
const DT = 1 / 120, [, , N = 20, ...L] = process.argv;
for (const lv of L.length ? L : ['easy', 'normal', 'hard']) {
  const S = { pts: 0, cross: 0, how: {}, secs: 0, ev: {}, w: [0, 0], g: [0, 0, 0], long: 0, rs: [] };
  for (let s = 1; s <= +N; s++) { const m = new Match({ seed: s, level: lv, humans: [false, false] }); let n = 0; while (m.phase !== 'end' && n++ < 120 * 1500) { m.step(DT); for (const e of m.drain()) { S.ev[e.type] = (S.ev[e.type] || 0) + 1; if (e.type === 'point') { S.pts++; S.cross += e.rally; S.rs.push(e.rally); S.how[e.how] = (S.how[e.how] || 0) + 1; } } for (const p of [m.ball, ...m.players]) if (!Number.isFinite(p.x + p.z)) throw Error('NaN'); } if (m.phase !== 'end') console.log('no end', s, m.phase, m.score); S.secs += n * DT; S.w[m.score[0] > m.score[1] ? 0 : 1]++; }
  S.rs.sort((a, b) => a - b); console.log(lv, 'pts/match', S.pts / N, 'cross/rally', (S.cross / S.pts).toFixed(2), 'median', S.rs[S.rs.length >> 1], 'p90', S.rs[S.rs.length * .9 | 0], 'mins', (S.secs / N / 60).toFixed(1), 'wins', S.w.join(':'), JSON.stringify(S.how), JSON.stringify(S.ev));
}
