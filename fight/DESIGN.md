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

Attacks follow a **combo tree** (`TREE` in `js/moves.js`). Each node is the move you just threw. Light and Heavy pick the next branch. A light thrown after a deliberate beat (≥100 ms after the move ends, within the 500 ms chain grace) takes the node's **pause** branch.

| From | Light | Pause + Light | Heavy |
|---|---|---|---|
| neutral | Jab | — | Iron Palm (hold: Charged Palm) |
| Jab | Cross | Rising Elbow | Push Kick |
| Cross | Hook | Rising Elbow | Spinning Backfist |
| Hook | Roundhouse | Clinch Knee | Twin Dragon Palm |
| Roundhouse | — | — | Spinning Heel Kick (knockdown) |
| Elbow | Knee | — | Axe Kick (face-down knockdown) |
| Knee | Uppercut | — | Axe Kick |
| Uppercut | Hook | — | Twin Dragon Palm |
| Backfist | Hook | — | Spinning Heel Kick |
| Push Kick | Stepping Straight | — | Crescent Kick |
| Low Kick / Crescent | Cross | — | Spinning Heel Kick / Backfist |

**Directional and situational starters**

| Input | Move |
|---|---|
| Forward + Light (far) | Stepping Straight (1.7 m lunge) |
| Forward + Heavy (far) | Flying Knee (airborne, lands in a crouch) |
| Back + Light | Low Kick |
| Back + Heavy | Low Sweep (knockdown) |
| Side + Heavy | Crescent Kick (wide arc) |
| Block + Light | **Grab** → Hip Throw. Beats blocking; loses to strikes (only grabs a recovering attacker). Press Light within 300 ms of being grabbed to **break** it |
| Light right after a parry | Riposte Palm |
| Heavy right after a parry | Reversal throw |
| Light out of a dodge | Uppercut (back-step), Liver Hook (side-step), Slipping Elbow (slip) |
| Heavy vs dazed | Takedown (cinematic three-hit finisher) |

**Named combos.** Landing a sequence cleanly with no gap over 0.9 s calls out its name and deals bonus structure damage: Four Winds, Whirlwind, Tiger Rush, Dragon Fang, Rising Storm, Crane Step, Mountain Breaker, Turning Tide, Shadow Step, Low Tide and Moon Arc. The full list is in the pause menu.

**Defense.** Hold block to guard (it fills structure and fails against unblockables). Tap block to parry: a 170 ms window that only reopens if the previous press was over 320 ms ago, so mashing fails. Dodge + direction does a back-step, a side-step (curving around the opponent) or a forward slip, with i-frames from 20 to 240 ms. A dodge late into an active attack is a **perfect dodge**: slow-mo, and the attacker is exposed for 1 s.

**Cancel rules.** Lights chain at the end of their active frames. Any attack can feint-cancel into dodge during the first half of startup, or into block during the first 45%. Recovery can be dodge-cancelled right after the active frames. Dodge can be cancelled into an attack after 160 ms. Parry recovers in 50 ms, which makes the counter-punish feel immediate.

**Lock-on movement.** You always face your opponent. Forward and back move along the line between you, and strafing orbits at a constant radius. Attacks have **magnetism**: a lunge that closes to about 72% of the move's reach, never past the opponent.

## Opponent (Crimson Sash)

The opponent shares the same state machine, with a slower, more readable kit. It has jab, cross, hook, uppercut, elbow, knee, low kick, lunging jab, roundhouse, push kick, spinning backfist, spinning back kick, spinning heel kick and a rushing palm (2.4 m lunge). It also has three **unblockables**: hammer fist, low sweep and a double-hammer slam. Finally there is a **grab** (blue glow) that beats blocking. Break it with Light, or answer it with a strike or dodge.

Its brain lives in `js/ai.js`:
- **Spacing.** It hovers just outside your jab range, strafes, feints step-ins, and closes in as its attack cooldown runs out.
- **Strings with mixups.** There are 20 strings, including delayed final hits (`jab … overhead`, `jab, cross … slam`), sweep enders and grab setups. It favors mixups, and especially grabs, against a turtling player. It breaks throws at a rate that scales with its parry skill, and sometimes taunts while you're on the floor.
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

- A 17-joint procedural rig with about 110 authored key poses (`js/poses.js`, `poses_ext.js`, `poses_ext3.js`).
- Clips are keyframe lists with per-segment easing. Strikes go from coil to impact with a `snap` ease, then a small **overshoot** key past the impact pose before settling, so blows have follow-through.
- **Inertial blending.** On a clip switch, the animator records the offset from the old pose and the old pose's velocity relative to the new clip. It then decays that offset with a critically damped spring. Transitions keep momentum and never pop, and the new clip starts at full rate. Angles wrap to the nearest equivalent, so spins stay continuous.
- **Reactions.** There are directional hit reactions (left, right, spin, low, body, stagger-back), heavy block, alternating parry animations, face-up and face-down knockdowns with matching get-ups, a crumple KO and a paired throw.
- **Idle life.** Fighters have an intro salute and bow, random fidgets after 2–4 s standing still (weight shift, guard reset, shoulder roll, neck stretch, low guard), a hurt stance below 30% health, taunts, and three victory poses.
- Procedural layers on top:
  - a locomotion cycle blended by local velocity, with arm counter-swing
  - a forward/sideways lean into acceleration
  - stance bounce and breathing
  - a dazed sway
  - **overlapping action**: the head and arms lag behind fast body turns and vertical moves
  - additive damped-spring hit reactions, signed by hit direction and height
- **Cloth.** Sash and headband tails are chains of hinged segments, sprung against gravity and the fighter's world motion.
- **Ground snap** keeps the lowest foot planted, except during airborne moves and throws.
- **Camera.** It orbits in arcs (angle, radius and height eased separately), so it never cuts through fighters on its way to a cinematic angle. It catches up faster after sidesteps, and gives an impact punch-in, FOV kick and a slight roll on counters and knockdowns. There are cinematic angles for throws, takedowns and KOs.

## Feel parameters

These live in `js/fighter.js` (the `TUNE` object) and `js/moves.js`.
- The simulation runs at 120 Hz substeps, with variable render rate.
- Hitstop freezes the simulation while the camera and particles keep moving.
- Slow-mo is a time scale that eases back to 1, driven by real time.

## Controls

- **Keyboard and mouse:** WASD to move. J or left click for Light, K or right click for Heavy, L or Shift to block or parry, Space to dodge.
- **Gamepad:** X Light, Y Heavy, bumpers or triggers to block, A or B to dodge.
- **Other:** Esc pauses, M mutes, H hides the hints, and \` opens the debug overlay (states, timers, fps).
