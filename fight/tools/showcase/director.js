// In-page director for the showcase capture: drives both fighters through scripted beats
// using the real game systems (inputs go through the normal Fighter state machine).
window.setupShow = () => {
  const g = window.GAME;
  const P = { fwd: 0, side: 0, block: false, heavyHeld: false }; let Pon = {};
  const E = { fwd: 0, side: 0, block: false }; let Eon = {};
  const log = [];
  window.showLog = log;
  g.input.sample = function () {
    this.pollPad();
    if (gen) { const r = gen.next(); if (r.done) gen = null; }
    const o = { fwd: P.fwd, side: P.side, block: P.block, heavyHeld: P.heavyHeld, light: !!Pon.light, heavy: !!Pon.heavy, dodge: !!Pon.dodge, blockPressed: !!Pon.blockPressed };
    Pon = {};
    return o;
  };
  g.ai.input = function () {
    const o = { fwd: E.fwd, side: E.side, block: E.block, light: false, heavy: false, heavyHeld: false, blockPressed: !!Eon.blockPressed, dodge: !!Eon.dodge, moveId: Eon.moveId || null };
    Eon = {};
    return o;
  };
  const en = () => g.enemy, pl = () => g.player;
  const D = () => pl().dirTo(en()).d;
  const free = (f) => f.state === 'idle' || f.state === 'block';
  function* frames(n) { for (let i = 0; i < n; i++) yield; }
  function* until(c, max = 600) { for (let i = 0; i < max && !c(); i++) yield; }
  function* approach(d, who = 'p', max = 240) {
    for (let i = 0; i < max && D() > d; i++) { if (who === 'p') P.fwd = 1; else E.fwd = 1; yield; }
    P.fwd = 0; E.fwd = 0;
  }
  function* string(keys, gap = 10) { for (const k of keys) { Pon[k] = true; yield* frames(gap); } }
  function* hitIn(f, s) { yield* until(() => f.state === 'attack' && f.move.hits[0].t0 - f.t <= s, 300); }
  function* parry() { yield* hitIn(en(), 0.07); P.block = true; Pon.blockPressed = true; yield* frames(5); P.block = false; }
  function* dodge(side, fwd = 0) { yield* hitIn(en(), 0.09); Pon.dodge = true; P.side = side; P.fwd = fwd; yield* frames(3); P.side = 0; P.fwd = 0; }
  function* eString(ids) {
    for (const id of ids) {
      yield* until(() => free(en()) || (en().state === 'attack' && en().t >= en().move.chainAt), 120);
      Eon.moveId = id; yield* frames(2);
    }
  }
  function* beat(name) { log.push(`${g.time.toFixed(2)} ${name} | P ${pl().hp.toFixed(0)} E ${en().hp.toFixed(0)} st ${en().struct.toFixed(0)}`); }
  function* circle(s, n) { P.side = s; E.side = s * 0.6; yield* frames(n); P.side = 0; E.side = 0; }

  function* show() {
    P.side = -0.7; E.side = -0.5;
    yield* until(() => g.mode === 'fight', 200);
    yield* frames(24); P.side = 0; E.side = 0;
    yield* beat('string');
    yield* approach(1.7);
    yield* string(['light', 'light', 'light', 'light'], 10);
    yield* frames(45);
    yield* beat('block');
    P.block = true; P.fwd = 0;
    yield* approach(1.9, 'e');
    yield* eString(['e_jab', 'e_cross', 'e_hook']);
    yield* until(() => free(en()), 90); yield* frames(8); P.block = false;
    yield* circle(0.8, 40);
    yield* beat('parry');
    yield* approach(1.9, 'e');
    Eon.moveId = 'e_cross'; yield;
    yield* parry();
    yield* frames(3);
    yield* string(['light', 'light', 'heavy'], 10);
    yield* frames(55);
    yield* circle(-0.8, 35);
    yield* beat('perfect dodge');
    yield* approach(2.3, 'e');
    yield* until(() => free(en()), 60); Eon.moveId = 'e_over'; yield;
    yield* dodge(1);
    yield* frames(10);
    yield* approach(1.6);
    yield* string(['light', 'light', 'light', 'heavy'], 10);
    yield* frames(100);
    yield* beat('enemy combo');
    yield* until(() => free(en()), 120);
    yield* approach(1.9, 'e');
    yield* eString(['e_jab', 'e_cross', 'e_round']);
    yield* until(() => free(pl()) && free(en()), 150);
    yield* frames(25);
    yield* beat('charge');
    yield* approach(2.1);
    Pon.heavy = true; P.heavyHeld = true; yield* frames(38); P.heavyHeld = false;
    yield* frames(105);
    yield* beat('sweep exchange');
    yield* until(() => free(en()), 120);
    yield* approach(2.1, 'e');
    Eon.moveId = 'e_sweep'; yield;
    yield* dodge(0, -1);
    yield* frames(12);
    yield* approach(1.7);
    P.fwd = -1; Pon.heavy = true; yield; P.fwd = 0;
    yield* frames(105);
    yield* beat('rush palm parry');
    yield* until(() => free(en()), 120);
    Eon.moveId = 'e_palm'; yield;
    yield* parry();
    yield* frames(3);
    yield* string(['light', 'light', 'light', 'light'], 10);
    yield* frames(50);
    yield* beat('guard break');
    E.block = true;
    for (let k = 0; k < 8 && en().state !== 'dazed'; k++) {
      yield* approach(1.6);
      for (const key of ['light', 'light', 'light', 'heavy']) { if (en().state === 'dazed') break; Pon[key] = true; yield* frames(11); }
      yield* frames(10);
    }
    E.block = false;
    yield* until(() => en().state === 'dazed', 90);
    yield* frames(16);
    yield* beat('takedown');
    Pon.heavy = true; yield;
    yield* until(() => g.mode !== 'fight', 400);
    yield* beat('end');
  }
  let gen = show();
};
