# Open Palm

A browser-based 3D one-on-one kung fu combat tech demo. The focus is crisp, responsive combat: buffered inputs, a branching combo tree with named combos, throws, cancel windows, parries, perfect dodges, a posture (structure) system, takedowns, hitstop and procedural animation with inertial blending, overlapping action and cloth.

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
- `js/poses.js`, `js/poses_ext.js`, `js/poses_ext3.js`, `js/rig.js`, `js/anim.js`: procedural rig with cloth tails, pose library, inertial animator
- `js/ai.js`: opponent behavior and difficulty
- `js/fx.js`, `js/audio.js`: particles, trails, rings; synthesized sound
- `tools/poses.html`: pose gallery for tuning poses
- `tools/tests/`: automated combat tests (Playwright)

## Showcase

[`media/open-palm-showcase.mp4`](media/open-palm-showcase.mp4) is a 34-second, 1080p60 cut made only of in-game footage. It was filmed before iterations 2 and 3, so it shows the original move set. It was rendered frame by frame from a scripted match and uses the game's own synthesized sound. `tools/showcase/` re-films it.

See [DESIGN.md](DESIGN.md) for the combat design and frame data.
