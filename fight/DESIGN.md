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
| Cross | Hook | Chain Punches (4 hits) | Spinning Backfist |
| Chain Punches | Uppercut | — | Side Kick (wall splat) |
| Hook | Roundhouse | Clinch Knee | Twin Dragon Palm |
| Roundhouse | — | — | Spinning Heel Kick (knockdown) |
| Elbow | Knee | — | Axe Kick (face-down knockdown) |
| Knee | Uppercut | — | Axe Kick |
| Uppercut | Hook | — | Hammer Fist (face-down knockdown) |
| Backfist | Hook | — | Spinning Heel Kick |
| Push Kick | Stepping Straight | Side Kick | Crescent Kick |
| Low Kick | Cross | Switch Double Kick (low, then high) | Spinning Heel Kick |
| Double Kick | Cross | — | Side Kick |
| Crescent | Cross | — | Tornado Kick (airborne, knockdown) |
| Shoulder Charge | Stepping Straight | — | Flying Knee |

**Directional and situational starters**

| Input | Move |
|---|---|
| Forward + Light (far) | Stepping Straight (1.7 m lunge) |
| Forward + Heavy (far) | Flying Knee (airborne, lands in a crouch) |
| Forward + Heavy (close) | Shoulder Charge (2.3 m drive, crushes guard, wall splats) |
| Light or Heavy near a downed opponent | Ground Stomp (the only hit on a downed fighter; once per knockdown) |
| F (back + F) | **Focus strike**: Throat Strike (55 structure) or Knee Breaker (knockdown). Unblockable, unparryable, spends a focus bar |
| Back + Light | Low Kick |
| Back + Heavy | Low Sweep (knockdown) |
| Side + Heavy | Crescent Kick (wide arc) |
| Block + Light | **Grab** → Hip Throw. Beats blocking; loses to strikes (only grabs a recovering attacker). Press Light within 300 ms of being grabbed to **break** it |
| Light right after a parry | Riposte Palm |
| Heavy right after a parry | Reversal throw |
| Light out of a dodge | Uppercut (back-step or duck), Liver Hook (side-step), Slipping Elbow (slip), Hammer Fist (hop) |
| Heavy vs dazed | Takedown (cinematic three-hit finisher) |

**Named combos.** Landing a sequence cleanly with no gap over 0.9 s calls out its name and deals bonus structure damage: Four Winds, Whirlwind, Tiger Rush, Dragon Fang, Rising Storm, Crane Step, Mountain Breaker, Turning Tide, Shadow Step, Low Tide, Moon Arc, Hundred Fists, Iron Gate, Falling Star, Twin Serpents, Typhoon, Bull Rush and Open Palm. The full list is in the pause menu. Multi-hit moves (chain punches, double kick) count as one step of a combo and one hit toward the combo breaker.

**Focus.** A three-bar meter fills from clean hits (6% per light, 10% per heavy), parries (30%) and perfect dodges and avoids (45%). A focus strike spends one bar: a near-instant (100–120 ms startup), unblockable, gold-glowing strike with a brief slow-mo. It's the answer to a turtle and the way to finish a cracked structure bar.

**Avoids.** Hold block and press dodge to **duck** (invulnerable to *high* hits from 20 to 320 ms) or add forward to **hop** (invulnerable to *low* hits from 40 to 340 ms). They're stationary and only beat one height: a duck under a sweep, or a hop into a high kick, takes the hit as a counter. The opponent's hammer fist and double-hammer slam are high, and its sweep is low, so every unblockable has a height-matched avoid. A well-timed avoid counts as a perfect dodge.

**Walls.** A fighter knocked into the arena wall while in hitstun gets a wall-hit reaction, stays stunned longer (longer still from the side kick and shoulder charge) and is exposed to counters.

**Defense.** Hold block to guard (it fills structure and fails against unblockables). Tap block to parry: a 170 ms window that only reopens if the previous press was over 320 ms ago, so mashing fails. Dodge + direction does a back-step, a side-step (curving around the opponent) or a forward slip, with i-frames from 20 to 240 ms. A dodge late into an active attack is a **perfect dodge**: slow-mo, and the attacker is exposed for 1 s.

**Cancel rules.** Lights chain at the end of their active frames. Any attack can feint-cancel into dodge during the first half of startup, or into block during the first 45%. Recovery can be dodge-cancelled right after the active frames. Dodge can be cancelled into an attack after 160 ms. Parry recovers in 50 ms, which makes the counter-punish feel immediate.

**Lock-on movement.** You always face your opponent. Forward and back move along the line between you, and strafing orbits at a constant radius. Attacks have **magnetism**: a lunge that closes to about 72% of the move's reach, never past the opponent.

## Exhibition mode

Exhibition (title screen, or X) is two AIs fighting each other flat out. Both use the player's full kit, including the combo tree routes, named combos, focus strikes, throws and ground stomps, plus the hammer-fist and sweep unblockables as mixups. They run an `exhibition` profile: 50 ms reactions, 50% parry, 26% block, timed dodges and height-matched avoids, focus use, tech rolls, near-zero attack cooldowns and 260 health. Two extra rules make it read as a duel rather than a slugfest. Neither fighter starts a string into the other's startup, and a fighter mid-string drops it to defend. The combo breaker also triggers after three hits, so exchanges flip constantly.

It runs at 1.25× game speed by default (keys 1, 2 and 3 select 1×, 1.25× or 1.5×). Rounds loop automatically, alternating sides and intros, with a running score. Esc (or the on-screen Pause and Exit buttons) pauses or leaves it at any time. Parry slow-mo is shortened to a stutter so the pace never drops.

**Look** (`js/style.js` and the `body.exhibition` CSS):
- a spotlight pool that follows the fight in a darkened dojo, with a strong cool rim light and drifting embers
- additive **afterimages** of each fighter in their sash color during strikes, dodges and takedowns
- letterbox bars, animated film grain, a heavier vignette and a contrast grade
- a two-frame inverted **impact frame** on guard breaks, takedowns, focus hits and KOs
- ink-stamp callouts on each fighter's side (parries, evades, counters, named combos)
- a directed camera that cuts between seven framings every 3–6 s (low hero, profile, reverse, high wide, tight) with a slow orbit drift. C switches to the follow camera.

## Opponent (Crimson Sash)

The opponent shares the same state machine, with a slower, more readable kit. It has jab, cross, hook, uppercut, elbow, knee, low kick, lunging jab, roundhouse, push kick, spinning backfist, spinning back kick, spinning heel kick and a rushing palm (2.4 m lunge). It also has chain punches, a side kick, a shoulder charge and a (blockable) hammer fist. It also has three **unblockables**: hammer fist and double-hammer slam (high: duck them) and a low sweep (low: hop it). Finally there is a **grab** (blue glow) that beats blocking. Break it with Light, or answer it with a strike or dodge.

Its brain lives in `js/ai.js`:
- **Spacing.** It hovers just outside your jab range, strafes, feints step-ins, and closes in as its attack cooldown runs out.
- **Evasion.** Dodges and avoids are timed so the hit lands inside the i-frames, and unblockables get a height-matched duck or hop when it can. It ground-stomps you when you stay down and tech-rolls out of its own knockdowns (Adept and Master).
- **Strings with mixups.** There are 28 strings, including delayed final hits (`jab … overhead`, `jab, cross … slam`), sweep enders and grab setups. It favors mixups, and especially grabs, against a turtling player. It breaks throws at a rate that scales with its parry skill, and sometimes taunts while you're on the floor.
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

- A 17-joint procedural rig with about 145 authored key poses (`js/poses.js`, `poses_ext.js`, `poses_ext3.js`, `poses_ext4.js`).
- Clips are keyframe lists with per-segment easing. Strikes go from coil to impact with a `snap` ease, then a small **overshoot** key past the impact pose before settling, so blows have follow-through.
- **Inertial blending.** On a clip switch, the animator records the offset from the old pose and the old pose's velocity relative to the new clip. It then decays that offset with a critically damped spring. Transitions keep momentum and never pop, and the new clip starts at full rate. Angles wrap to the nearest equivalent, so spins stay continuous.
- **Reactions.** There are directional hit reactions (left, right, spin, low, body, doubled-over gut, stagger-back), a wall hit, a ground bounce under a stomp, a kip-up get-up, heavy block, alternating parry animations, face-up and face-down knockdowns with matching get-ups, a crumple KO and a paired throw.
- **Idle life.** Fighters have an intro salute and bow or a crane-stance intro, random fidgets after 2–4 s standing still (weight shift, guard reset, shoulder roll, neck stretch, low guard, wrist shake-out, boxer bounce), tired breathing and a hurt stance at low health, taunts, and four victory poses.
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

- **Keyboard and mouse:** WASD to move. J or left click for Light, K or right click for Heavy, L or Shift to block or parry, Space to dodge, block + Space to duck (add W to hop), F for a focus strike.
- **Gamepad:** X Light, Y Heavy, bumpers or triggers to block, A or B to dodge, a stick click for focus.
- **Exhibition:** 1, 2 and 3 set the speed, C toggles the directed camera, Esc opens the menu.
- **Other:** Esc pauses, M mutes, H hides the hints, and \` opens the debug overlay (states, timers, fps).
