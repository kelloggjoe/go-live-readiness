// Is there one trick that always wins, or a habit that ruins you? Plays the same person with different habits. node test/styles.mjs [matches] [level]
import { Match } from '../lib/sim.js'; import { Bot } from './bot.mjs'; import { pathToFileURL } from 'node:url';
export const STYLES = {
  mix: {}, 'no stick': { still: 1 }, 'holds a diagonal': { lean: 1 }, 'always deep': { ax: 1, az: 0 }, 'always up': { ax: 0, az: -1 }, 'always corner': { ax: .8, az: -.8 }, 'always bounces it': { ax: -1, az: 0 }, 'always short corner': { ax: -.75, az: .75 }, 'always tips': { tip: 1 }, 'tips a third': { tip: .33 }, 'dumps on two': { dump: 1 }, 'never jumps': { stay: 1 }, 'never blocks': { noblock: 1 }, 'safe serve': { soft: 1 }, 'mashes': { mash: 1 },
};
export class Styled extends Bot {
  constructor(m, tm, o) { super(m, tm, o); this.S = o; this.n = 0; }
  step(dt) {
    const S = this.S, m = this.m, I = m.input[this.tm], c = m.cue(this.tm); if (S.mash) { this.n += dt; for (const k in this.off) I[k] = Math.sin(this.n * 40 + (k === 'hit' ? 2 : k === 'dive' ? 4 : 0)) > 0; I.x = I.z = 0; return; } const jumping = c?.kind === 'jump', was = this.done;
    super.step(dt); if (!c) return; if (S.still && ['dig', 'block', 'wait'].includes(c.kind)) I.x = I.z = 0; if (S.lean && c.kind === 'dig') { I.x = I.z = .7; } if (S.ax !== undefined && c.kind === 'swing') { I.x = S.ax * -m.side(this.tm); I.z = S.az; }
    if (c.kind === 'swing' && this.done && !was && m.phase === 'play' && S.tip !== undefined) { this.off = { pass: 0, hit: 0, dive: 0 }; this.tap(this.r() < S.tip ? 'pass' : 'hit'); } if (S.dump && c.kind === 'set' && this.done && !was) { this.off.pass = this.off.dive = 0; this.tap('hit'); }
    if (S.stay && jumping && !was) { this.off.hit = this.off.dive = 0; I.hit = I.dive = false; } if (S.noblock && c.kind === 'block') { this.off.hit = 0; I.hit = false; } if (S.soft && c.kind === 'serve' && this.done && !was) { this.off.hit = 0; this.tap('pass'); }
  }
}
export function run(o, level, N, wide = { easy: 1.35, normal: 1.15, hard: 1.05, expert: 1, legend: 1 }[level]) { let w = 0, a = 0, b = 0, ace = 0, sv = 0, bad = 0; for (let s = 1; s <= N; s++) { const m = new Match({ seed: s * 31, level, wide }), B = new Styled(m, 0, { err: .065, react: .25, ...o, seed: s * 977 }); let n = 0, by = 0; while (m.phase !== 'end' && n++ < 120 * 1500) { B.step(1 / 120); m.step(1 / 120); for (const e of m.drain()) { if (e.type === 'serve') { by = e.p.team; if (!by) sv++; } if (e.type === 'point') { if (e.how === 'ace' && !e.team && !by) ace++; if (!by && e.team && e.rally < 2 && e.how !== 'kill') bad++; } } } w += m.score[0] > m.score[1]; a += m.score[0]; b += m.score[1]; } return { w, a: a / N, b: b / N, ace: ace / sv, bad: bad / sv }; }
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const N = +process.argv[2] || 16, L = process.argv[3] ? [process.argv[3]] : ['normal', 'hard']; for (const [k, o] of Object.entries(STYLES)) console.log(k.padEnd(18), L.map(l => { const r = run(o, l, N); return `${l} ${String(r.w).padStart(2)}/${N} ${r.a.toFixed(1)}-${r.b.toFixed(1)} aces ${(r.ace * 100).toFixed(0)}% missed ${(r.bad * 100).toFixed(0)}%`; }).join(' | ')); }
