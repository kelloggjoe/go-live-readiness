#!/usr/bin/env node
// Automated combat test harness for the fight demo.
// Drives GAME.simulate() directly (dt = 1/60) from inside the page, with a seeded Math.random,
// a paused rAF loop and a no-op renderer, so runs are deterministic-ish and fast.
//
// Usage:  node fight/tools/tests/run.js [--url http://localhost:8765/] [--only 1,2,7] [--fights 3] [--seed 1234] [-v]
// Requires a static server serving fight/ (cd fight && python3 -m http.server 8765).
'use strict';
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const URL = arg('--url', 'http://localhost:8765/');
const ONLY = arg('--only', null)?.split(',').map((s) => s.trim());
const FIGHTS = +arg('--fights', 3);
const SEED = +arg('--seed', 1234);
const VERBOSE = args.includes('-v');

// ---------------------------------------------------------------------------------------------
// In-page harness (serialised into the page). Everything here runs in the browser.
function installHarness() {
  const G = window.GAME;
  const N = { fwd: 0, side: 0, light: false, heavy: false, heavyHeld: false, block: false, blockPressed: false, dodge: false };
  const DT = 1 / 60;
  const H = (window.H = { DT, N, log: [], errors: [] });

  // freeze the real-time loop: it must never call simulate() between our steps
  G.paused = true;
  G.render = () => {};
  G.callout = () => {}; G.subcallout = () => {};

  const P = G.player, E = G.enemy;
  const proto = Object.getPrototypeOf(P);
  const ev = (type, o = {}) => H.log.push({ type, time: +G.time.toFixed(4), ...o });
  for (const f of [P, E]) {
    const who = f.isPlayer ? 'P' : 'E';
    f.startAttack = function (id, to, t0) {
      ev('start', { who, id, oppState: this.opponent.state, oppHp: this.opponent.hp, t0: t0 ?? 0 });
      return proto.startAttack.call(this, id, to, t0);
    };
    f.guardBreak = function () { ev('break', { who }); return proto.guardBreak.call(this); };
  }
  const wrap = (name, fn) => { const o = G[name].bind(G); G[name] = (...a) => { try { fn(...a); } catch (e) { H.errors.push('wrap ' + e); } return o(...a); }; };
  const W = (f) => (f.isPlayer ? 'P' : 'E');
  wrap('onHit', (att, def, m, info) => ev('hit', { att: W(att), id: m.id, aid: att.attackId, dmg: info.dmg, defState: def.state, defHp: def.hp, counter: !!info.counter, fin: !!info.finisher, nh: m.hits?.length ?? 1 }));
  wrap('onBlock', (att, def, m) => ev('block', { att: W(att), id: m.id, aid: att.attackId, defState: def.state }));
  wrap('onParry', (def, att, m) => ev('parry', { def: W(def), id: m.id }));
  wrap('onPerfectDodge', (d, att) => ev('perfect', { who: W(d), vs: att.move?.id }));
  wrap('onKO', (loser, winner) => ev('ko', { loser: W(loser) }));
  wrap('onFinisherStart', (att, def) => ev('finStart', { att: W(att), defHp: def.hp }));
  wrap('onFinisherEnd', () => ev('finEnd'));

  // ---- scripted enemy
  const aiInput = G.ai.input.bind(G.ai);
  H.enemyAI = () => { G.ai.input = aiInput; };
  H.enemyScript = (fn) => { let k = 0; G.ai.input = (h) => ({ ...N, moveId: null, ...(fn(k++, h) || {}) }); };

  // ---- setup
  H.setup = (diff, o = {}) => {
    window.__seed(o.seed ?? 1);
    H.enemyAI();
    G.startFight(diff);
    G.skipIntro();
    H.log = [];
    if (o.dist != null) { // place fighters facing each other on the z axis
      P.pos.x = 0; P.pos.z = -o.dist / 2; P.facing = 0;
      E.pos.x = 0; E.pos.z = o.dist / 2; E.facing = Math.PI;
      P.vel.x = P.vel.z = E.vel.x = E.vel.z = 0;
    }
  };
  H.snap = () => ({ time: G.time, mode: G.mode, p: H.f(P), e: H.f(E) });
  H.f = (f) => ({ state: f.state, t: f.t, move: f.state === 'attack' ? f.move?.id : null, hp: f.hp, struct: f.struct, x: f.pos.x, z: f.pos.z });
  H.step = (inp) => { G.simulate(DT, { ...N, ...(inp || {}) }, DT); };
  // run n steps; inpFn(i) returns player input; each(i) called after each step (return true to stop)
  H.run = (n, inpFn, each) => {
    for (let i = 0; i < n; i++) {
      H.step(inpFn ? inpFn(i) : null);
      if (each && each(i)) return i;
    }
    return n;
  };
  H.inFin = (f) => !!(f.move?.finisher && (f.state === 'attack' || f.state === 'finisher'));
  H.events = (type) => H.log.filter((e) => e.type === type);

  // ================================================================ scenarios
  H.S = {};

  // 1. light string vs dummy
  H.S.s1 = () => {
    H.setup('dummy', { dist: 1.3 });
    const presses = [0, 12, 24, 36];
    const trace = [];
    H.run(120, (i) => ({ light: presses.includes(i) }), () => { trace.push([+G.time.toFixed(3), E.state]); });
    const hits = H.events('hit').filter((h) => h.att === 'P');
    const starts = H.events('start').filter((s) => s.who === 'P').map((s) => s.id);
    const ids = hits.map((h) => h.id);
    const res = { starts, hits: ids, maxCombo: G.stats.maxCombo };
    // true combo: enemy must remain in hitstun between hit1 and hit3 (and report for hit4)
    const gap = (a, b) => {
      if (!hits[a] || !hits[b]) return 'n/a';
      const t0 = hits[a].time, t1 = hits[b].time;
      const out = trace.filter(([t, s]) => t > t0 && t < t1 && s !== 'hitstun');
      return out.length ? `left hitstun at ${out[0][0]} (${out[0][1]})` : 'ok';
    };
    res.true13 = gap(0, 2); res.true14 = gap(0, 3);
    res.pass = ids.join(',') === 'jab,cross,hook,roundhouse' && res.true13 === 'ok' && G.stats.maxCombo >= 4;
    return res;
  };

  // helper: enemy throws `move` at frame 0, player does `pf(i)`; returns log + state trace
  const D0 = 60; // enemy attack is issued on step D0 (1s in), so early/mash presses fit before it
  const enemyAttack = (move, pf, dist = 1.5, n = 150) => {
    H.setup('master', { dist });
    const base = G.time;
    H.enemyScript((k) => (k === D0 ? { moveId: move } : {}));
    const trace = [];
    H.run(n, pf, () => { trace.push({ time: G.time, p: P.state, e: E.state, et: E.t, emove: E.move?.id }); });
    return { trace, log: H.log.slice(), base };
  };
  // calibrate: time at which the enemy's move first connects (hit or block) when the player idles/holds block
  const calib = (move, hold = false) => {
    const r = enemyAttack(move, () => ({ block: hold }));
    const c = r.log.find((e) => (e.type === 'hit' || e.type === 'block') && e.att === 'E');
    const start = r.log.find((e) => e.type === 'start' && e.who === 'E');
    return { tHit: c && +(c.time - r.base).toFixed(4), tStart: start && +(start.time - r.base).toFixed(4), kind: c?.type };
  };
  const frameAt = (base, rel) => Math.max(0, Math.round(rel / DT) - 1); // step index whose sim time ends at base+rel

  // 2. parry timing
  H.S.s2 = () => {
    const c = calib('e_jab', true);
        const res = { calib: c };
    const tryPress = (before, mash = false) => {
      H.setup('master', { dist: 1.5 });
      const base = G.time;
      H.enemyScript((k) => (k === D0 ? { moveId: 'e_jab' } : {}));
      const pressF = frameAt(base, c.tHit - before);
      let pState = []; let eStates = new Set();
      H.run(130, (i) => {
        if (mash) { const ph = (i - pressF) % 6; return i >= pressF ? { block: ph < 3, blockPressed: ph === 0 } : {}; }
        return i === pressF ? { block: true, blockPressed: true } : i > pressF ? { block: true } : {};
      }, () => { pState.push(P.state); eStates.add(E.state); });
      return { parries: G.stats.parries, enemyStates: [...eStates], playerStates: [...new Set(pState)], pHp: P.hp, ev: H.log.filter((e) => e.type !== 'start').map((e) => e.type) };
    };
    // calib run was a 'block' starting at frame 0 with held block; hit time is independent of the player's block
    res.parry = tryPress(0.08);
    res.early = tryPress(0.4);
    res.mash = tryPress(1.0, true);
    res.passParry = res.parry.parries === 1 && res.parry.enemyStates.includes('stagger');
    res.passEarly = res.early.parries === 0 && res.early.playerStates.includes('blockstun');
    res.passMash = res.mash.parries === 0;
    res.pass = res.passParry && res.passEarly && res.passMash;
    return res;
  };

  // 3. unblockable + perfect dodge
  H.S.s3 = () => {
    const c = calib('e_over', true);
    const res = { calib: c };
    // hold block the whole time
    let r = enemyAttack('e_over', () => ({ block: true }));
    res.blockHeld = { pHp: P.hp, ev: r.log.filter((e) => e.type !== 'start').map((e) => e.type + ':' + (e.id || '')) };
    // block press timed as a parry vs unblockable
    H.setup('master', { dist: 1.5 }); const base0 = G.time;
    H.enemyScript((k) => (k === D0 ? { moveId: 'e_over' } : {}));
    const pf0 = frameAt(base0, c.tHit - 0.08);
    H.run(150, (i) => (i === pf0 ? { block: true, blockPressed: true } : i > pf0 ? { block: true } : {}));
    res.parryAttempt = { pHp: P.hp, parries: G.stats.parries };
    // dodge ~0.1s before active frames (active start = tStart + startup)
    const activeAt = c.tStart + 0.52;
    const dodgeVariants = { back: { fwd: -1 }, side: { side: 1 } };
    res.dodge = {};
    for (const [k, d] of Object.entries(dodgeVariants)) {
      H.setup('master', { dist: 1.5 }); const base = G.time;
      H.enemyScript((kk) => (kk === D0 ? { moveId: 'e_over' } : {}));
      const df = frameAt(base, activeAt - 0.1);
      H.run(150, (i) => (i === df ? { dodge: true, ...d } : {}));
      res.dodge[k] = { perfect: G.stats.perfect, pHp: P.hp, enemyExposedLeft: +E.exposed.toFixed(2) };
    }
    res.passUnblockable = res.blockHeld.pHp < 100 && res.parryAttempt.parries === 0 && res.parryAttempt.pHp < 100;
    res.passDodge = Object.values(res.dodge).every((d) => d.perfect === 1 && d.pHp === 100);
    res.pass = res.passUnblockable && res.passDodge;
    return res;
  };

  // 4. guard break + finisher
  const breakGuard = () => {
    H.setup('dummy', { dist: 1.3 });
    H.enemyScript(() => ({ block: true }));
    let k = 0;
    const brokeAt = H.run(60 * 15, () => {
      k++;
      if (P.state !== 'attack' && P.state !== 'idle') return {};
      return { light: k % 12 === 0, fwd: P.dirTo(E).d > 1.4 ? 1 : 0 };
    }, () => E.state === 'dazed');
    return { brokeAt: brokeAt * DT, dazed: E.state === 'dazed' };
  };
  H.S.s4 = () => {
    const res = {};
    const b = breakGuard();
    res.guardBreak = { ...b, blocks: H.events('block').length, breaks: G.stats.breaks };
    if (!b.dazed) { res.pass = false; return res; }
    // heavy -> finisher. press heavy on next frames until it starts (buffered while still in attack)
    const finTrace = [];
    let maxSep = 0, minSep = 99;
    H.run(60 * 4, (i) => (i === 0 ? { heavy: true, heavyHeld: true } : {}), () => {
      finTrace.push(E.state);
      if (H.inFin(P)) { const d = P.dirTo(E).d; maxSep = Math.max(maxSep, d); minSep = Math.min(minSep, d); }
    });
    const started = H.events('start').filter((s) => s.who === 'P').map((s) => s.id);
    const finStates = [...new Set(finTrace)];
    res.finisher = { startedFinisher: started.includes('finisher'), enemyStates: finStates, endState: E.state, enemyHp: E.hp, takedowns: G.stats.takedowns,
      victimDistDuringFinisher: [+minSep.toFixed(2), +maxSep.toFixed(2)], camCineAfter: G.cam.cine?.kind ?? null, finEndEvents: H.events('finEnd').length };
    res.pass = res.finisher.startedFinisher && finStates.includes('finished') && (finStates.includes('knockdown') || finStates.includes('ko'));
    return res;
  };

  // 5. charge / tap / sweep
  H.S.s5 = () => {
    const res = {};
    const run = (pf, n = 80) => { H.setup('dummy', { dist: 1.4 }); const st = []; H.run(n, pf, () => { st.push(P.state); }); return { starts: H.events('start').filter((s) => s.who === 'P').map((s) => s.id), states: [...new Set(st)] }; };
    res.hold = run((i) => ({ heavy: i === 0, heavyHeld: i < 36 }));
    res.tap = run((i) => ({ heavy: i === 0, heavyHeld: i === 0 }));
    res.halfHold = run((i) => ({ heavy: i === 0, heavyHeld: i < 18 }));
    res.sweep = run((i) => ({ heavy: i === 0, heavyHeld: i === 0, fwd: i < 2 ? -1 : 0 }));
    res.pass = res.hold.starts.at(-1) === 'chargedpalm' && res.hold.states.includes('charge')
      && res.tap.starts.join() === 'palm' && !res.tap.states.includes('charge')
      && res.sweep.starts.join() === 'sweep';
    return res;
  };

  // 6. soak test with a plausible random player bot vs master AI
  H.S.s6 = (fightIdx, maxSec = 180, style = 'mixed') => {
    H.setup('master', { seed: 1000 + fightIdx });
    G.introT = 0;
    const R = Math.random;
    const bot = { cd: 0.5, str: 0, strafe: 1, strafeT: 1, hold: 0, wantBlockT: 0, seen: 0, dodgeAt: -1, dodgeDir: null, pressAt: -1 };
    const issues = [];
    const add = (s) => { if (issues.length < 40) issues.push(s); };
    const stDur = { P: { s: '', since: 0, id: 0 }, E: { s: '', since: 0, id: 0 } };
    const limits = { idle: Infinity, block: Infinity, ko: Infinity, victory: Infinity, finished: 1.7 };
    const maxStateDur = {};
    let lastEnemyAttack = G.time, maxEnemyIdleGap = 0, enemyStillT = 0, lastEPos = { x: E.pos.x, z: E.pos.z }, maxEnemyStill = 0;
    let koTime = null, ended = false;
    const hpPrev = { P: P.hp, E: E.hp };
    const botInput = () => {
      const inp = { ...N };
      const to = P.dirTo(E), d = to.d, h = DT;
      bot.cd -= h; bot.strafeT -= h;
      if (bot.strafeT <= 0) { bot.strafe = [-1, 0, 1][Math.floor(R() * 3)]; bot.strafeT = 0.5 + R() * 1.5; }
      // defense: react to enemy attacks
      if (E.state === 'attack' && E.attackId !== bot.seen) {
        bot.seen = E.attackId;
        const m = E.move; const tLeft = m.startup - E.t; const rr = R();
        if (m.unblockable) { if (rr < 0.6) { bot.dodgeAt = G.time + Math.max(0, tLeft - 0.12 + (R() - 0.5) * 0.1); bot.dodgeDir = R() < 0.5 ? { side: R() < 0.5 ? 1 : -1 } : { fwd: -1 }; } }
        else if (rr < 0.25) { bot.pressAt = G.time + Math.max(0, tLeft - 0.08 + (R() - 0.5) * 0.08); bot.hold = tLeft + 0.3; }
        else if (rr < 0.6) { bot.hold = tLeft + 0.3 + R() * 0.3; inp.blockPressed = true; }
        else if (rr < 0.7) { inp.dodge = true; inp.fwd = -1; }
      }
      if (bot.dodgeAt > 0 && G.time >= bot.dodgeAt) { bot.dodgeAt = -1; inp.dodge = true; Object.assign(inp, bot.dodgeDir); return inp; }
      if (bot.pressAt > 0 && G.time >= bot.pressAt) { bot.pressAt = -1; inp.blockPressed = true; }
      if (bot.hold > 0) { bot.hold -= h; inp.block = true; return inp; }
      // finisher on a dazed enemy
      if (E.state === 'dazed' && d < 2.5) { inp.heavy = true; inp.heavyHeld = true; return inp; }
      // spacing
      if (d > 1.6) inp.fwd = 1; else if (d < 1.0) inp.fwd = -0.6;
      inp.side = d < 2.5 ? bot.strafe * 0.6 : 0;
      if (style !== 'passive' && d < 1.9 && bot.cd <= 0 && (P.state === 'idle' || P.state === 'block' || P.state === 'attack')) {
        const r = R();
        if (bot.str > 0) { inp.light = true; bot.str--; bot.cd = 0.17 + R() * 0.06; if (bot.str === 0 && R() < 0.3) bot.ender = true; }
        else if (bot.ender) { bot.ender = false; inp.heavy = true; inp.heavyHeld = true; bot.cd = 0.8; }
        else if (r < 0.55) { bot.str = 1 + Math.floor(R() * 4) - 1; inp.light = true; bot.cd = 0.18; }
        else if (r < 0.7) { inp.heavy = true; inp.heavyHeld = true; bot.chargeHold = R() < 0.4 ? 0.7 : 0; bot.cd = 1.0; }
        else if (r < 0.78) { inp.heavy = true; inp.heavyHeld = true; inp.fwd = -1; bot.cd = 1.0; }
        else bot.cd = 0.3 + R() * 0.8;
      }
      if (bot.chargeHold > 0) { bot.chargeHold -= h; inp.heavyHeld = true; }
      return inp;
    };
    const enemyMoves = {};
    const finite = (v) => typeof v === 'number' && Number.isFinite(v);
    let i = 0;
    const maxSteps = Math.round(maxSec / DT);
    let post = 0;
    for (; i < maxSteps + 400; i++) {
      try { H.step(botInput()); } catch (e) { add('EXCEPTION ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
      const tt = G.time;
      for (const [k, f] of [['P', P], ['E', E]]) {
        if (![f.pos.x, f.pos.z, f.vel.x, f.vel.z, f.hp, f.struct, f.t, f.facing].every(finite)) add(`${k} NaN at ${tt.toFixed(2)} ${JSON.stringify(H.f(f))}`);
        const r = Math.hypot(f.pos.x, f.pos.z); if (r > 7.5) add(`${k} outside arena r=${r.toFixed(2)} at ${tt.toFixed(2)}`);
        if (f.hp < 0) add(`${k} hp negative ${f.hp}`);
        if (f.hp > hpPrev[k] + 1e-9) add(`${k} hp increased ${hpPrev[k]}->${f.hp} at ${tt.toFixed(2)}`);
        hpPrev[k] = f.hp;
        const sd = stDur[k]; const key = f.state + (f.state === 'attack' ? '#' + f.attackId : '');
        if (key !== sd.s) { sd.s = key; sd.since = tt; sd.flag = false; }
        const dur = tt - sd.since;
        maxStateDur[f.state] = Math.max(maxStateDur[f.state] ?? 0, dur);
        const lim = limits[f.state] ?? 3;
        if (dur > lim && !sd.flag) { sd.flag = true; add(`${k} stuck in '${f.state}' > ${lim}s at ${tt.toFixed(2)} (move=${f.move?.id})`); }
      }
      if (E.state === 'attack' && E.attackId !== stDur.E.lastAid) { stDur.E.lastAid = E.attackId; const id = E.move.id; enemyMoves[id] = (enemyMoves[id] || 0) + 1; maxEnemyIdleGap = Math.max(maxEnemyIdleGap, tt - lastEnemyAttack); lastEnemyAttack = tt; }
      const mv = Math.hypot(E.pos.x - lastEPos.x, E.pos.z - lastEPos.z); lastEPos = { x: E.pos.x, z: E.pos.z };
      if (mv < 1e-4 && G.mode === 'fight') { enemyStillT += DT; maxEnemyStill = Math.max(maxEnemyStill, enemyStillT); } else enemyStillT = 0;
      if (G.mode === 'ko' && koTime == null) koTime = G.stats.time;
      if (G.mode === 'end') { ended = true; break; }
      if (koTime == null && i >= maxSteps) break;
    }
    if (G.mode === 'fight') maxEnemyIdleGap = Math.max(maxEnemyIdleGap, G.time - lastEnemyAttack);
    // double hits per attack id (finisher legitimately has 3; multi-hit moves have one per listed hit)
    const perAid = {}, maxHits = {};
    for (const h of H.events('hit')) { perAid[h.att + h.aid] = (perAid[h.att + h.aid] || 0) + (h.fin ? 0 : 1); maxHits[h.att + h.aid] = h.nh; }
    for (const [k, v] of Object.entries(perAid)) if (v > maxHits[k]) add(`double hit from one attack ${k} (${v} hits)`);
    // finisher on a dead fighter / hits after KO
    for (const s of H.events('start')) if (s.id === 'finisher' && s.oppHp <= 0) add(`finisher started on dead fighter (${s.who})`);
    const ko = H.events('ko');
    if (ko.length > 1) add(`multiple KOs: ${ko.length}`);
    const hitsAfterKo = ko.length ? H.events('hit').filter((h) => h.time > ko[0].time && !h.fin).length : 0;
    if (hitsAfterKo) add(`${hitsAfterKo} hits landed after KO`);
    if (maxEnemyStill > 5) add(`enemy stood still for ${maxEnemyStill.toFixed(1)}s`);
    if (maxEnemyIdleGap > 10) add(`enemy didn't attack for ${maxEnemyIdleGap.toFixed(1)}s`);
    const winner = ko.length ? (ko[0].loser === 'E' ? 'player' : 'enemy') : null;
    return {
      fight: fightIdx, style, winner, koTime: koTime && +koTime.toFixed(1), reachedEndScreen: ended, simSeconds: +(i * DT).toFixed(1),
      finalHp: { P: +P.hp.toFixed(1), E: +E.hp.toFixed(1) }, finalStates: { P: P.state, E: E.state }, victoryPose: G.winner?.state,
      stats: { ...G.stats, time: +G.stats.time.toFixed(1) }, enemyMoves, maxEnemyIdleGap: +maxEnemyIdleGap.toFixed(2), maxEnemyStill: +maxEnemyStill.toFixed(2),
      maxStateDur: Object.fromEntries(Object.entries(maxStateDur).map(([k, v]) => [k, +v.toFixed(2)])), issues,
      pass: !!ko.length && issues.length === 0 && ended,
    };
  };

  // 7. targeted probes
  H.S.s7 = () => {
    const out = {};
    // 7a: player cancels own finisher with dodge / block -> victim left in 'finished'
    for (const [name, pf] of [['dodge', () => (H.inFin(P) && P.t > 0.45 && P.t < 0.5 ? { dodge: true, fwd: -1 } : {})], ['block', () => ({ block: !!(P.move?.finisher && P.t > 0.3) || P.state === 'block' })], ['light', () => (H.inFin(P) && P.t > 0.45 && P.t < 0.5 ? { light: true } : {})]]) {
      const b = breakGuard();
      if (!b.dazed) { out['finCancel_' + name] = 'could not break guard'; continue; }
      H.enemyScript(() => ({}));
      const st = new Set(); let fin = 0;
      H.run(60 * 5, (i) => (i === 0 ? { heavy: true, heavyHeld: true } : pf(i)), () => { st.add(P.state + (P.move && (P.state === 'attack' || P.state === 'finisher') ? ':' + P.move.id : '')); if (E.state === 'finished') fin += DT; });
      out['finCancel_' + name] = { playerStates: [...st], enemyEndState: E.state, enemyInFinishedFor: +fin.toFixed(2), enemyInvulnerable: E.invulnerable(), bug: E.state === 'finished' };
    }
    // 7b: AI finisher on a dazed player while the AI still has guard time queued -> AI block-cancels finisher
    {
      H.setup('master', { dist: 1.4, seed: 7 });
      P.guardBreak();
      G.ai.guardT = 3; G.ai.holdBlock = 0;
      const st = new Set(); let fin = 0;
      H.run(60 * 5, () => ({}), () => { st.add(E.state + (E.state === 'attack' ? ':' + E.move.id : '')); if (P.state === 'finished') fin += DT; });
      out.aiFinisherWithGuardT = { enemyStates: [...st], playerEndState: P.state, playerInFinishedFor: +fin.toFixed(2), bug: P.state === 'finished' };
    }
    // 7c: camera cinematic left on after a non-lethal takedown (onFinisherEnd never called)
    {
      const b = breakGuard();
      H.enemyScript(() => ({}));
      H.run(60 * 4, (i) => (i === 0 ? { heavy: true, heavyHeld: true } : {}));
      out.camAfterTakedown = { cine: G.cam.cine?.kind ?? null, finEndCalls: H.events('finEnd').length, playerState: P.state, bug: G.cam.cine?.kind === 'finisher' };
    }
    // 7d: separation push during finisher (lock checks state==='finisher', which is never set)
    {
      const b = breakGuard();
      H.enemyScript(() => ({}));
      let states = new Set(), d = [];
      H.run(60 * 1.5, (i) => (i === 0 ? { heavy: true, heavyHeld: true } : {}), () => { states.add(P.state); if (H.inFin(P)) d.push(P.dirTo(E).d); });
      out.finisherState = { playerStatesSeen: [...states], everFinisherState: states.has('finisher'), victimDist: d.length ? [+Math.min(...d).toFixed(2), +Math.max(...d).toFixed(2)] : null };
    }
    // 7e: buffered light during hitstun comes out on recovery (input buffer probe)
    {
      H.setup('master', { dist: 1.5 });
      H.enemyScript((k) => (k === 0 ? { moveId: 'e_jab' } : {}));
      let hitAt = -1, pressed = false;
      H.run(90, (i) => { if (P.state === 'hitstun' && hitAt < 0) hitAt = i; if (hitAt >= 0 && !pressed && P.t > P.stateDur - 0.15) { pressed = true; return { light: true }; } return {}; });
      out.bufferedOutOfHitstun = { playerStarts: H.events('start').filter((s) => s.who === 'P').map((s) => s.id) };
    }
    // 7f: AI parry rate vs a player mashing jab every 0.1s
    {
      H.setup('master', { dist: 1.4, seed: 3 });
      let run = 0, longest = 0;
      H.run(60 * 10, (i) => ({ light: i % 6 === 0, fwd: P.dirTo(E).d > 1.5 ? 1 : 0 }), () => {
        if (E.state === 'hitstun') { run += DT; longest = Math.max(longest, run); } else run = 0;
        return G.mode !== 'fight';
      });
      out.mashVsMaster = { longestHitstunChain: +longest.toFixed(2), simTime: +G.stats.time.toFixed(2), bug: longest > 3, warn: P.hp === 100 && E.hp <= 0 ? 'jab-mash KOs master AI without taking damage' : null, pHp: +P.hp.toFixed(0), eHp: +E.hp.toFixed(0), enemyParries: H.events('parry').filter((p) => p.def === 'E').length, playerHits: H.events('hit').filter((h) => h.att === 'P').length, enemyBlocks: H.events('block').filter((b) => b.att === 'P').length };
    }
    return out;
  };

  // 8. iteration-4 mechanics: avoids, focus strikes, ground stomp, multi-hit flurry, new tree routes
  H.S.s8 = () => {
    const out = {};
    // avoid: block + dodge at the right moment vs an enemy unblockable
    const avoidCase = (move, inp) => {
      H.setup('dummy', { dist: 1.6 });
      H.enemyScript((k) => (k === 0 ? { moveId: move } : {}));
      let pressed = false;
      const hp0 = P.hp;
      H.run(90, () => {
        if (!pressed && E.state === 'attack' && E.move.id === move && E.t >= E.move.startup - 0.12) { pressed = true; return inp; }
        return pressed && P.state === 'dodge' ? { block: true } : {};
      });
      return { pressed, dmg: +(hp0 - P.hp).toFixed(1), perfect: H.events('perfect').length, clip: P.dodgeClip };
    };
    out.duckOver = avoidCase('e_over', { block: true, dodge: true });
    out.duckSweep = avoidCase('e_sweep', { block: true, dodge: true });
    out.hopSweep = avoidCase('e_sweep', { block: true, dodge: true, fwd: 1 });
    out.duckOver.bug = out.duckOver.dmg > 0 || out.duckOver.clip !== 'duck';
    out.duckSweep.bug = out.duckSweep.dmg <= 0; // a sweep must catch a duck
    out.hopSweep.bug = out.hopSweep.dmg > 0 || out.hopSweep.clip !== 'hop';

    // focus strike: unblockable, spends a bar; nothing happens without one
    const focusCase = (bars, inp) => {
      H.setup('dummy', { dist: 1.5 });
      H.enemyScript(() => ({ block: true }));
      H.run(10);
      P.focus = bars;
      const hp0 = E.hp;
      H.run(50, (i) => (i === 0 ? { focus: true, ...inp } : {}));
      return { started: H.events('start').filter((e) => e.who === 'P').map((e) => e.id), dmg: +(hp0 - E.hp).toFixed(1), focusLeft: +P.focus.toFixed(2), blocked: H.events('block').length };
    };
    out.focusThroat = focusCase(1, {});
    out.focusThroat.bug = !(out.focusThroat.started[0] === 'f_throat' && out.focusThroat.dmg > 0 && out.focusThroat.focusLeft < 0.01 && out.focusThroat.blocked === 0);
    out.focusLegs = focusCase(1.5, { fwd: -1 });
    out.focusLegs.bug = !(out.focusLegs.started[0] === 'f_legs' && E.state === 'knockdown' || out.focusLegs.started[0] === 'f_legs' && out.focusLegs.dmg > 0);
    out.focusEmpty = focusCase(0.5, {});
    out.focusEmpty.bug = out.focusEmpty.started.length > 0;

    // ground stomp: hits a downed fighter exactly once per knockdown
    H.setup('dummy', { dist: 1.4 });
    E.setState('knockdown', 'knockdown', 0.04, 1.05);
    const hp0 = E.hp;
    H.run(70, (i) => (i === 15 || i === 50 ? { heavy: true } : {}));
    const groundHits = H.events('hit').filter((h) => h.att === 'P').length;
    out.stomp = { started: H.events('start').filter((e) => e.who === 'P').map((e) => e.id), groundHits, dmg: +(hp0 - E.hp).toFixed(1) };
    out.stomp.bug = out.stomp.started[0] !== 'stomp' || groundHits !== 1;

    // chain punches: J, J, pause, J -> jab, cross, flurry (4 hits, one combo step) -> 'Hundred Fists'
    H.setup('dummy', { dist: 1.3 });
    let named = 0; const on = G.onNamedCombo; G.onNamedCombo = (a, d, c) => { if (c.name === 'Hundred Fists') named++; return on.call(G, a, d, c); };
    H.run(110, (i) => (i === 0 || i === 12 || i === 46 ? { light: true } : {}));
    G.onNamedCombo = on;
    const fl = H.events('hit').filter((h) => h.att === 'P');
    out.flurry = { started: H.events('start').filter((e) => e.who === 'P').map((e) => e.id), hits: fl.map((h) => h.id).join(','), named };
    out.flurry.bug = out.flurry.started.join(',') !== 'jab,cross,flurry' || fl.filter((h) => h.id === 'flurry').length !== 4 || named !== 1;

    // new tree routes
    H.setup('dummy', { dist: 1.5 });
    const to = P.dirTo(E), route = (from, b) => { if (from) P.startAttack(from, to); else P.setState('idle', 'guard'); const r = P.resolveMove(b, to); P.setState('idle', 'guard'); return r; };
    out.routes = {
      upperH: route('upper', { a: 'heavy', f: 0, s: 0 }), crescentH: route('crescent', { a: 'heavy', f: 0, s: 0 }),
      flurryH: route('flurry', { a: 'heavy', f: 0, s: 0 }), fwdHclose: route(null, { a: 'heavy', f: 1, s: 0 }),
    };
    out.routes.bug = JSON.stringify(out.routes) !== JSON.stringify({ upperH: 'hammer', crescentH: 'tornado', flurryH: 'sidekick', fwdHclose: 'shoulder' });
    const bugs = Object.entries(out).filter(([, v]) => v.bug).map(([k]) => k);
    return { ...out, bugsFound: bugs, pass: bugs.length === 0 };
  };

  // 9. exhibition: two AIs flat out for a long soak
  H.S.s9 = (secs = 100) => {
    window.__seed(77);
    G.startExhibition(); G.skipIntro();
    H.log = [];
    const F = [P, E], stuck = [], dur = [{ s: '', t: 0 }, { s: '', t: 0 }], moves = [{}, {}], lastAid = [0, 0];
    const lim = { idle: 3, block: 3, attack: 2, hitstun: 2.2, knockdown: 2.5, getup: 1, stagger: 1.2, dazed: 2.5, finished: 2.5, finisher: 2, ko: 4, victory: 3, emote: 2.2, blockstun: 1.2, parry: 0.6, dodge: 1.0, charge: 1.5 }; // back-to-back dodges are legal
    let rounds = 0, r0 = G.ex.round, ended = false;
    for (let i = 0; i < secs * 60; i++) {
      H.step();
      if (G.mode === 'intro') G.skipIntro();
      if (G.mode === 'end') ended = true;
      if (G.ex.round !== r0) { rounds++; r0 = G.ex.round; }
      F.forEach((f, k) => {
        const d = dur[k];
        if (f.state !== d.s) { d.s = f.state; d.t = 0; } else d.t += DT;
        if (d.t > (lim[f.state] ?? 3) && !d.flag) { d.flag = true; stuck.push(`${k ? 'E' : 'P'} ${f.state} ${d.t.toFixed(1)}s`); }
        if (f.state !== d.s) d.flag = false;
        if ((f.state === 'attack' || f.state === 'finisher') && f.attackId !== lastAid[k]) { lastAid[k] = f.attackId; moves[k][f.move.id] = (moves[k][f.move.id] || 0) + 1; }
      });
      for (const d of dur) if (d.t === 0) d.flag = false;
    }
    const t = JSON.parse(JSON.stringify(G.ex.tally)), score = G.ex.score.slice();
    const blocks = H.events('block').length, perfect = H.events('perfect').length;
    const distinct = moves.map((m) => Object.keys(m).length);
    G.toMenu();
    const pass = !ended && rounds >= 2 && stuck.length === 0 && t.parries[0] + t.parries[1] >= 15 && blocks >= 10
      && t.hits[0] > 20 && t.hits[1] > 20 && distinct[0] >= 15 && distinct[1] >= 15 && !G.exhibition && P.maxHp === 100;
    return { rounds, score, tally: t, blocks, perfect, distinctMoves: distinct, stuck, pass };
  };
  return true;
}

// seeded Math.random (mulberry32), reseedable via window.__seed(n)
function seedScript() {
  let s = 1;
  window.__seed = (n) => { s = n >>> 0; };
  Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------------------------------------
module.exports = { installHarness, seedScript };
if (require.main === module) (async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()); });
  await page.addInitScript(seedScript);
  await page.goto(URL);
  await page.waitForFunction(() => window.GAME && window.GAME.player, null, { timeout: 30000 });
  await page.evaluate(installHarness);

  const results = [];
  const want = (k) => !ONLY || ONLY.includes(String(k));
  const report = (n, title, r) => {
    results.push({ n, pass: r.pass });
    console.log(`\n[${r.pass ? 'PASS' : 'FAIL'}] ${n}. ${title}`);
    const { pass, ...rest } = r;
    console.log(JSON.stringify(rest, null, VERBOSE ? 2 : 0).replace(/^/gm, '    '));
  };

  if (want(1)) report(1, 'Light string J,J,J,J vs dummy (true combo)', await page.evaluate(() => H.S.s1()));
  if (want(2)) report(2, 'Parry timing / early block / mash', await page.evaluate(() => H.S.s2()));
  if (want(3)) report(3, 'Unblockable e_over + perfect dodge', await page.evaluate(() => H.S.s3()));
  if (want(4)) report(4, 'Guard break -> finisher', await page.evaluate(() => H.S.s4()));
  if (want(5)) report(5, 'Charge / tap / sweep', await page.evaluate(() => H.S.s5()));
  if (want(6)) {
    const fights = [];
    for (let f = 0; f < FIGHTS; f++) {
      const r = await page.evaluate((i) => H.S.s6(i), f + SEED);
      fights.push(r);
      report(`6.${f + 1}`, `Soak fight vs master (seed ${f + SEED})`, r);
    }
    const moves = {};
    for (const r of fights) for (const [k, v] of Object.entries(r.enemyMoves)) moves[k] = (moves[k] || 0) + v;
    const pr = await page.evaluate((i) => H.S.s6(i, 180, 'passive'), SEED + 999);
    report('6.P', 'Soak fight vs master, defensive-only bot (AI must be able to win)', { ...pr, pass: pr.pass && pr.winner === 'enemy' });
    console.log(`    summary: ${fights.map((r) => `${r.winner ?? 'none'}@${r.koTime ?? '-'}s`).join(', ')}; enemy moves: ${JSON.stringify(moves)}`);
  }
  if (want(7)) {
    const r = await page.evaluate(() => H.S.s7());
    const bugs = Object.entries(r).filter(([, v]) => v && v.bug).map(([k]) => k);
    const warns = Object.entries(r).filter(([, v]) => v && v.warn).map(([k, v]) => `${k}: ${v.warn}`);
    report(7, 'Probes (finisher cancel, AI finisher, camera, buffer, mash)', { ...r, bugsFound: bugs, warnings: warns, pass: bugs.length === 0 });
    for (const w of warns) console.log('    WARN ' + w);
  }
  if (want(8)) report(8, 'Iteration 4: avoids, focus, ground stomp, chain punches, tree routes', await page.evaluate(() => H.S.s8()));
  if (want(9)) report(9, 'Exhibition: AI vs AI soak', await page.evaluate(() => H.S.s9()));
  const errs = [...pageErrors, ...(await page.evaluate(() => H.errors))];
  console.log(`\nJS errors: ${errs.length ? '\n  ' + errs.slice(0, 20).join('\n  ') : 'none'}`);
  const failed = results.filter((r) => !r.pass).map((r) => r.n);
  console.log(`\n${results.length - failed.length}/${results.length} passed${failed.length ? ' — failed: ' + failed.join(', ') : ''}`);
  await browser.close();
  process.exit(failed.length || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
