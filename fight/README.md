# Open Palm

A browser-based 3D one-on-one kung fu combat tech demo. The focus is crisp, responsive combat: buffered inputs, a branching combo tree with named combos, throws, cancel windows, parries, perfect dodges, height-based ducks and hops, a focus meter with focus strikes, ground stomps, wall splats, a posture (structure) system, takedowns, hitstop and procedural animation with inertial blending, overlapping action and cloth.

## Exhibition mode

Pick **Exhibition** on the title screen (or press X) to watch two master AIs fight each other flat out with the full move set, at 1.25× speed (keys 1, 2 and 3 set 1×, 1.25× or 1.5×). It has a stylized look: a spotlight pool, afterimages, film grain, impact frames, ink-stamp callouts and a directed camera (C toggles it). Rounds loop with a running score; Esc or the on-screen buttons pause or exit.

## Run

The demo has no build step and no dependencies to install (three.js is vendored), but browsers block ES modules over `file://`, so serve the folder with any static server:

```sh
cd fight
python3 -m http.server 8000
# open http://localhost:8000
```

## Files

- `js/main.js`: game loop, camera, world, events, HUD
- `js/fighter.js`: fighter state machine, movement, hit resolution, animation layers
- `js/moves.js`: frame data and animation clips
- `js/poses.js`, `js/poses_ext.js`, `js/poses_ext3.js`, `js/poses_ext4.js`, `js/rig.js`, `js/anim.js`: procedural rig with cloth tails, pose library, inertial animator
- `js/ai.js`: opponent behavior and difficulty, plus the player kit for exhibition
- `js/style.js`: exhibition look (afterimages, spotlight, embers, lighting preset)
- `js/fx.js`, `js/audio.js`: particles, trails, rings; synthesized sound
- `tools/poses.html`: pose gallery for tuning poses
- `tools/tests/`: automated combat tests (Playwright)
- `tools/trailer/`: trailer shot list, capture, score and assembly

## Trailer

[`media/open-palm-trailer.mp4`](media/open-palm-trailer.mp4) is a 55-second, 1080p60 trailer built only from in-game footage. It covers the whole game: the intro bow, the combo tree and named combos, parries, perfect dodges, throws, the opponent's offense, guard break and takedown, the KO, and the title screen.

Every shot is a scripted fight played through the real game systems and filmed frame by frame on a virtual clock. On top sit trailer cameras, speed ramps, letterbox, captions and a logo card. The score is synthesized on a 100 BPM grid so cuts land on the beat, and is mixed with the game's own sound effects. To re-film it, run `tools/trailer/make.sh <workDir>`. That needs Node with Playwright and ffmpeg; it takes about 10 minutes on 4 cores.

See [DESIGN.md](DESIGN.md) for the combat design and frame data.
