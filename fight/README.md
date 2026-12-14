# Open Palm

A browser-based 3D one-on-one kung fu combat tech demo. The focus is crisp, responsive combat: buffered inputs, cancel windows, parries, perfect dodges, a posture (structure) system, takedowns, hitstop and procedural animation.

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
- `js/poses.js`, `js/rig.js`, `js/anim.js`: procedural rig, pose library, animator
- `js/ai.js`: opponent behavior and difficulty
- `js/fx.js`, `js/audio.js`: particles, trails, rings; synthesized sound
- `tools/poses.html`: pose gallery for tuning poses
- `tools/tests/`: automated combat tests (Playwright)

See [DESIGN.md](DESIGN.md) for the combat design and frame data.
