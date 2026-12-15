// Trailer shot list. Each shot: len (output frames at 60 fps, multiples of a 100 BPM beat = 36 frames),
// setup (dist, diff, hp...), script (generator over output frames, driving inputs), cam (null = the
// game's own gameplay/cinematic camera), overlay (bars, caps, card, flashes, fades) and speed ramps.
window.SHOT_ORDER = ['open', 'closeP', 'closeE', 'clash', 'logo', 'combo', 'branch', 'parry', 'dodge', 'throw',
  'enemy', 'slam', 'fknee', 'charge', 'rapid', 'break', 'ko', 'title', 'endcard'];
window.BEAT = 36;

window.defineShots = ({ H, C, ease, lerp, V }) => {
  const { P, E } = H;
  const B = 36;
  const ramp = (ids, r) => (att, def, m) => (ids.includes(m.id) ? r : null);

  // 1. establishing: slow dolly in on the intro bow
  TR.def('open', {
    len: 8 * B, intro: true, dist: 4.4, speed: 0.7, fadeIn: 1.1, seed: 3,
    caps: [{ at: 2.3, d: 2.3, big: 'ONE DOJO' }],
    *script(h) {
      yield* h.until(() => h.g.mode === 'fight', 400);
      P.side = -0.35; E.side = -0.35;
    },
    cam(t) {
      const x = ease(t / 4.8);
      const c = C.mid(1.0);
      return { pos: C.orbit(c, lerp(-1.05, -0.42, x), lerp(8.2, 5.0, x), lerp(0.55, 1.2, x)), look: V(c.x, lerp(1.35, 1.05, x), c.z), fov: 34, ease: 30 };
    },
  });

  // 2. close on the player: idle fidget, cloth tails
  TR.def('closeP', {
    len: 4 * B, dist: 3.2, speed: 0.75, seed: 5,
    caps: [{ at: 0.45, d: 1.85, big: 'TWO FIGHTERS' }],
    *script(h) {
      const p = h.pl();
      p.anim.play(h.M.CLIPS.fidget_neck, 0.3, { name: 'fidget_neck' }); p.fidgeting = true; p.idleT = 0; p.idleNext = 99;
      P.side = 0.18;
    },
    cam(t) {
      const ax = C.axis(), sd = C.side(), hd = C.joint(H.pl(), 'head', 0.02);
      const r = lerp(2.0, 1.6, ease(t / 2.4));
      return { pos: hd.clone().addScaledVector(ax, r).addScaledVector(sd, 0.75).add(V(0, -0.1, 0)), look: hd.clone().add(V(0, -0.22, 0)), fov: 30, ease: 14 };
    },
  });

  // 3. close on the opponent: knuckle taunt, low angle
  TR.def('closeE', {
    len: 4 * B, dist: 3.2, speed: 0.8, seed: 9,
    caps: [{ at: 0.45, d: 1.85, big: 'ONE STANDS' }],
    *script(h) { h.en().emote('taunt2'); E.side = -0.15; },
    cam(t) {
      const ax = C.axis(), sd = C.side(), hd = C.joint(H.en(), 'head', 0);
      const r = lerp(2.2, 1.8, ease(t / 2.4));
      return { pos: hd.clone().addScaledVector(ax, -r).addScaledVector(sd, -0.7).add(V(0, -0.45, 0)), look: hd.clone().add(V(0, -0.28, 0)), fov: 31, ease: 14 };
    },
  });

  // 4. first exchange: both rush, parry flash
  TR.def('clash', {
    len: 4 * B, dist: 4.0, seed: 11, flash: [[2.25, 1]],
    onParry: () => [0.16, 0.6, 0.04, 0.3],
    *script(h) {
      P.fwd = 1; E.fwd = 1;
      yield* h.until(() => h.D() < 2.5, 120);
      P.fwd = 0; E.fwd = 0;
      // opponent cross, player parries and answers
      yield* h.eStr(['e_cross']);
      yield* h.parry();
      yield* h.frames(2);
      yield* h.str(['light', 'light']);
    },
    cam(t) {
      const c = C.mid(0.9);
      return { pos: C.orbit(c, lerp(0.42, 0.28, t / 2.4), 3.1, 0.72), look: C.mid(1.18), fov: 38, ease: 6 };
    },
  });

  // 5. logo over blurred circling
  TR.def('logo', {
    len: 4 * B, dist: 2.8, seed: 13, flashIn: true,
    blur: () => 9,
    card: { at: 0, fade: 0.06 },
    *script() { P.side = 0.5; E.side = 0.5; },
    cam(t) { const c = C.mid(1.0); return { pos: C.orbit(c, 0.25 + t * 0.12, 4.0, 1.25), look: c, fov: 40, ease: 20 }; },
  });

  // 6. gameplay: the full light string into the spinning heel kick (Four Winds → Whirlwind)
  TR.def('combo', {
    len: 6 * B, dist: 2.4, hud: true, callouts: true, bars: false, seed: 17,
    onHit: ramp(['spinheel'], [0.25, 0.4]),
    caps: [{ at: 0.15, d: 1.9, big: 'FLOW', sub: 'a branching combo tree', y: '68%' }],
    *script(h) { yield* h.wait(0.25); yield* h.approach(1.7); yield* h.str(['light', 'light', 'light', 'light', 0.06, 'heavy']); },
  });

  // 7. pause branch: jab … elbow, knee, axe kick (Dragon Fang)
  TR.def('branch', {
    len: 5 * B, dist: 2.1, seed: 19, callouts: false,
    onHit: ramp(['axe'], [0.22, 0.55]),
    caps: [{ at: 0.2, d: 1.8, big: 'ADAPT', sub: 'pause mid-string to branch' }],
    *script(h) { yield* h.wait(0.1); yield* h.approach(1.6); yield* h.str(['light', 0.32, 'light', 'light', 'heavy']); },
    cam(t) { const c = C.mid(1); return { pos: C.orbit(c, lerp(0.38, 0.12, t / 3), 3.4, 1.05), look: C.mid(1.0), fov: 40, ease: 7 }; },
  });

  // 8. parry the rushing palm, riposte → uppercut → twin palm (Turning Tide)
  TR.def('parry', {
    len: 4 * B, dist: 4.4, seed: 23,
    onParry: () => [0.15, 0.45],
    caps: [{ at: 0.1, d: 1.5, big: 'READ', sub: 'parry — then punish' }],
    *script(h) { yield* h.wait(0.08); yield* h.eStr(['e_palm']); yield* h.parry(); yield* h.frames(2); yield* h.str(['light', 'light', 'heavy']); },
    cam() {
      const ax = C.axis(), sd = C.side(), ch = C.joint(H.pl(), 'chest');
      return { pos: ch.clone().addScaledVector(ax, -2.3).addScaledVector(sd, 1.35).add(V(0, 0.35, 0)), look: C.mid(1.05).lerp(C.joint(H.en(), 'chest', -0.1), 0.55), fov: 40, ease: 8 };
    },
  });

  // 9. perfect dodge an unblockable, liver hook counter
  TR.def('dodge', {
    len: 4 * B, dist: 2.7, seed: 29,
    onPerfect: () => [0.22, 0.45],
    caps: [{ at: 0.1, d: 1.5, big: 'EVADE', sub: 'perfect dodges open a counter' }],
    *script(h) { yield* h.wait(0.06); yield* h.eStr(['e_over']); yield* h.dodge(1); yield* h.wait(0.05); yield* h.str(['light', 'light', 'heavy']); },
    cam(t) { const c = C.mid(0.95); return { pos: C.orbit(c, lerp(-0.55, -0.75, t / 2.4), 3.7, 0.95), look: C.mid(1.05), fov: 38, ease: 7 }; },
  });

  // 10. gameplay: throw a turtling opponent
  TR.def('throw', {
    len: 4 * B, dist: 2.4, hud: true, callouts: true, bars: false, seed: 31,
    caps: [{ at: 0.1, d: 1.6, big: 'OVERPOWER', sub: 'throws crack a closed guard', y: '68%' }],
    *script(h) { E.block = true; yield* h.wait(0.12); yield* h.approach(1.45); P.block = true; yield* h.frames(4); yield* h.press('light'); yield* h.wait(0.3); P.block = false; },
  });

  // 11. the opponent's offense: blocked jab-cross, then hook-uppercut land, spinning back kick
  TR.def('enemy', {
    len: 6 * B, dist: 3.0, seed: 37, callouts: false,
    onHit: ramp(['e_sbk'], [0.25, 0.4]),
    caps: [{ at: 0.2, d: 2.1, big: 'IT FIGHTS BACK', size: 60, sub: 'an AI that reads, adapts and punishes' }],
    *script(h) {
      P.block = true;
      yield* h.approach(1.85, 'e');
      yield* h.eStr(['e_jab', 'e_cross']);
      yield* h.wait(0.12); P.block = false;
      yield* h.eStr(['e_hook', 'e_upper']);
      yield* h.until(() => h.free(h.en()), 120);
      yield* h.wait(0.1);
      yield* h.eStr(['e_sbk']);
    },
    cam() {
      const ax = C.axis(), sd = C.side(), ch = C.joint(H.pl(), 'chest');
      return { pos: ch.clone().addScaledVector(ax, -2.3).addScaledVector(sd, -1.4).add(V(0, 0.2, 0)), look: C.mid(1.05).lerp(C.joint(H.en(), 'chest', 0.05), 0.6), fov: 38, ease: 8 };
    },
  });

  // 12. unblockable double-hammer slam, ground-level camera
  TR.def('slam', {
    len: 3 * B, dist: 2.3, seed: 41,
    onHit: ramp(['e_slam'], [0.2, 0.5, 0.03, 0.3]),
    *script(h) { yield* h.wait(0.02); yield* h.eStr(['e_slam']); },
    cam() { const c = C.mid(0.6); return { pos: C.orbit(c, 0.18, 2.9, 0.32), look: C.mid(0.95), fov: 42, ease: 10 }; },
  });

  // 13. flying knee from range, tracking side camera
  TR.def('fknee', {
    len: 3 * B, dist: 3.5, seed: 43,
    onHit: ramp(['fknee'], [0.2, 0.45]),
    *script(h) { yield* h.wait(0.12); P.fwd = 1; yield* h.press('heavy'); yield* h.frames(6); P.fwd = 0; },
    cam(t) { const c = C.mid(0.95); return { pos: C.orbit(c, lerp(-0.1, 0.15, t / 1.8), 3.8, 0.85), look: C.mid(1.1), fov: 40, ease: 9 }; },
  });

  // 14. charged palm
  TR.def('charge', {
    len: 3 * B, dist: 2.3, seed: 47,
    onHit: ramp(['chargedpalm'], [0.2, 0.45]),
    *script(h) { yield* h.wait(0.02); h.P.heavyHeld = true; yield* h.press('heavy'); yield* h.wait(0.52); h.P.heavyHeld = false; },
    cam(t) { const c = C.mid(1); return { pos: C.orbit(c, lerp(0.75, 0.6, t / 1.8), 3.3, 0.9), look: C.mid(1.1), fov: 38, ease: 9 }; },
  });

  // 15. multi-cam rapid fire: a long string, a new angle every beat
  const angles = [[0.45, 2.9, 0.8, 40], [-0.5, 3.1, 1.45, 38], [0.15, 3.0, 0.45, 42], [-0.2, 2.7, 0.5, 44], [0.6, 3.4, 1.25, 40], [0.05, 4.6, 2.4, 36]];
  TR.def('rapid', {
    len: 5 * B, dist: 2.0, seed: 53, flash: [[1.2, 0.45], [2.4, 0.45]],
    *script(h) { yield* h.approach(1.6); yield* h.str(['light', 'light', 'heavy', 0.08, 'light', 'light', 0.08, 'heavy']); },
    cam(t) {
      const i = Math.min(angles.length - 1, Math.floor(t / 0.6)), a = angles[i];
      const c = C.mid(1);
      return { pos: C.orbit(c, a[0] + (t % 0.6) * 0.15, a[1], a[2]), look: C.mid(1.05), fov: a[3], ease: 14, cut: (t % 0.6) < 1 / 60 };
    },
  });

  // 16. gameplay: guard break → takedown cinematic
  TR.def('break', {
    len: 8 * B, dist: 2.0, hud: true, callouts: true, bars: false, eStruct: 62, seed: 59,
    onHit: (att, def, m, info) => (info.finisher && m.heavy ? [0.2, 0.55] : null),
    caps: [{ at: 0.15, d: 1.7, big: 'BREAK', sub: 'shatter their structure', y: '68%' }],
    *script(h) {
      E.block = true;
      for (let k = 0; k < 6 && h.en().state !== 'dazed'; k++) {
        yield* h.approach(1.6);
        for (const key of ['light', 'light', 'light', 'heavy']) { if (h.en().state === 'dazed') break; yield* h.press(key); yield* h.wait(0.18); }
        yield* h.wait(0.15);
      }
      E.block = false;
      yield* h.until(() => h.en().state === 'dazed', 120);
      yield* h.wait(0.2);
      yield* h.press('heavy');
    },
  });

  // 17. the KO: light string into the spinning heel kick, slow motion, victory
  TR.def('ko', {
    len: 8 * B, dist: 2.0, eHpNow: 30, seed: 61, callouts: true,
    onHit: (att, def, m, info) => (info.ko ? [0.12, 0.8, 0.03, 0.7] : null),
    *script(h) { yield* h.approach(1.7); yield* h.str(['light', 'light', 'light', 'light', 0.06, 'heavy']); },
  });

  // 18. the real title screen
  TR.def('title', { len: 3 * B, title: true, bars: false, seed: 67 });

  // 19. end card
  TR.def('endcard', {
    len: 6 * B, dist: 2.8, bars: true, seed: 71, fadeOut: 0.9, flashIn: true,
    blur: () => 10,
    *script() { P.side = -0.45; E.side = -0.45; },
    cam(t) { const c = C.mid(1.0); return { pos: C.orbit(c, -0.3 - t * 0.1, 4.2, 1.3), look: c, fov: 40, ease: 20 }; },
    card: { at: 0.1, fade: 0.25, tag: 'a one-on-one combat tech demo', foot: 'playable now in your browser' },
  });
};
