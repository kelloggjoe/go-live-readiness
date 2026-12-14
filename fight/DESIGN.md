# Open Palm — combat design

A one-on-one, third-person kung fu combat tech demo. It's built to show off feel: snappy inputs, readable telegraphs, and impacts you can feel. Graphics are deliberately simple (a capsule mannequin rig). Mechanics, timing and animation got the effort.

## Pillars

1. **Instant response.** Every input does something on the frame it arrives, or it's buffered (200 ms) and fires at the next legal cancel point. Attacks start their wind-up on the press; nothing waits for a release.
2. **Readable danger.** Every opponent attack has a wind-up you can see. Unblockables glow red, play a warning chirp and throw a ground ring.
3. **Defense is offense.** Parries and perfect dodges don't just stop damage. They open a counter window (+25% damage, +60% structure damage).
4. **Impact.** Hitstop (45–160 ms), camera trauma shake, FOV kick, sparks, a shock-ring flash, limb trails, hit flash, additive spring reactions and synthesized sound all fire together on contact.

## Core loop

Health wins fights. **Structure** (posture) decides who gets to act. Blocking soaks damage but fills structure. When structure is full the fighter is **guard broken** (dazed). While the opponent is dazed, Heavy performs a three-hit **takedown**, which is lethal under 35% health. Structure drains after 1.3 s without new pressure, and drains faster the healthier you are.

## Player kit

| Input | Move | Startup | Notes |
|---|---|---|---|
| Light ×1–4 | Jab → Cross → Hook → Roundhouse | 90/100/120/160 ms | True combo when chained at the cancel point. Roundhouse ends the string with knockback |
| Heavy | Iron Palm | 220 ms | High structure damage |
| Light ×1 → Heavy | Push Kick | 170 ms | Creates space |
| Light ×2 → Heavy | Spinning Backfist | 240 ms | Full-spin animation, big structure damage |
| Light ×3 → Heavy | Twin Dragon Palm | 200 ms | Knockdown |
| Hold Heavy (≥0.42 s) | Charged Palm | 120 ms after release | Guard-crushing (+60 structure), knockdown |
| Back + Heavy | Low Sweep | 200 ms | Knockdown |
| Heavy vs dazed | Takedown | — | Cinematic three-hit finisher |
| Block (hold) | Block | instant | Fills your structure, and stops working against unblockables |
| Block (tap) | Parry | 170 ms window | A new parry window opens only if the previous press was over 320 ms ago, so mashing fails |
| Dodge + dir | Back-step / side-step / slip | i-frames 20–240 ms | A side-step curves around the opponent. A dodge late into an active attack is a **perfect dodge**: slow-mo, plus the attacker is exposed for 1 s |

**Cancel rules.** Lights chain at the end of their active frames. Any attack can feint-cancel into dodge during the first half of startup, or into block during the first 45%. Recovery can be dodge-cancelled right after the active frames. Dodge can be cancelled into an attack after 160 ms. Parry recovers in 50 ms, which makes the counter-punish feel immediate.

**Lock-on movement.** You always face your opponent. Forward and back move along the line between you, and strafing orbits at a constant radius. Attacks have **magnetism**: a lunge that closes to about 72% of the move's reach, never past the opponent.

## Opponent (Crimson Sash)

The opponent shares the same state machine, with a slower, more readable kit: jab, cross, hook, roundhouse, push kick, a rushing palm (2.4 m lunge), and two **unblockables** (hammer fist and low sweep).

Its brain lives in `js/ai.js`:
- **Spacing.** It hovers just outside your jab range, strafes, feints step-ins, and closes in as its attack cooldown runs out.
- **Strings with mixups.** These include delayed final hits (`jab … overhead`) and sweep enders. It favors mixups more against a turtling player.
- **Reactive defense.** It needs a reaction delay to notice your attack, then rolls parry, block, dodge or eat-it. While its guard is already up it reacts instantly. Its parry and block odds climb with every attack you've thrown in the last 2.5 s, so mashing gets read and punished.
- **Pressure release.** After blocking two hits it shoves back with a fast counter.
- **Punish.** It punishes whiffed recovery, stagger, dazed (with a takedown) and late get-ups.

| | React | Block | Parry | Health |
|---|---|---|---|---|
| Novice | 300 ms | 25% | 6% | 120 |
| Adept | 200 ms | 45% | 20% | 150 |
| Master | 130 ms | 55% | 38% | 180 |
| Training | passive | — | — | ∞ |

## Animation

- A 17-joint procedural rig with about 50 authored key poses (`js/poses.js`).
- Clips are keyframe lists with per-segment easing. Strikes use a `snap` ease (fast out, soft land) from wind-up to impact.
- A cross-fading animator wraps angles to the nearest equivalent, so spins stay continuous.
- Procedural layers on top:
  - a locomotion cycle blended by local velocity (forward/back/strafe)
  - stance bounce and breathing
  - a dazed sway
  - additive damped-spring hit reactions, signed by hit direction and height
- **Ground snap** keeps the lowest foot planted, so poses never float or sink.

## Feel parameters

These live in `js/fighter.js` (the `TUNE` object) and `js/moves.js`.
- The simulation runs at 120 Hz substeps, with variable render rate.
- Hitstop freezes the simulation while the camera and particles keep moving.
- Slow-mo is a time scale that eases back to 1, driven by real time.

## Controls

- **Keyboard and mouse:** WASD to move. J or left click for Light, K or right click for Heavy, L or Shift to block or parry, Space to dodge.
- **Gamepad:** X Light, Y Heavy, bumpers or triggers to block, A or B to dodge.
- **Other:** Esc pauses, M mutes, H hides the hints, and \` opens the debug overlay (states, timers, fps).
