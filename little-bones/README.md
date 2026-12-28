# Posture Trainer

Workouts and posture tips, drawn like a hand-painted film. One troupe of small round vertebrae follows you down the page. On each screen they fly into a new shape: a spine, a person, a sun, a train, a clock.

- **Posture** compares slumped and tall for sitting, standing, phone use and picking things up.
- **Workouts** holds five timed routines built from 17 moves, each demonstrated by the figure. A full-screen player runs the timer.
- **Week** plans seven days, ramps the work over four weeks and saves reminders as an `.ics` file. A lantern lights for each day you finish.
- **Desk** is a sitting timer: a tower that sags as you sit and falls when it is time to stand.

## Run it

No build step. Browsers block JavaScript modules opened straight from disk, so serve the folder:

    npx http-server -c-1 .

## Where things are

| | |
|---|---|
| `src/sprite.js` | The sprites: shapes, colours, faces, limbs, sugar stars |
| `src/rig.js` | The jointed figure, its spine and the props |
| `src/moves.js` | Exercises as key poses, workouts, everyday postures |
| `src/troupe.js` | The troupe: who goes where, how they fly, and the line drawings they form |
| `src/stage.js` | One animation loop |
| `src/main.js`, `player.js`, `week.js`, `desk.js` | The scenes |
| `src/sound.js` | Every squeak and chime, synthesised |
| `src/store.js` | What is remembered, in the browser |
| `tools/` | The programs that paint `art/*.webp`; run `node tools/paint.mjs [name]` (needs Playwright) |

To add an exercise, give it two or more key poses in `MOVES` and list its id in a workout.

Progress stays in the browser's local storage. Fonts are Darumadrop One and Zen Maru Gothic, both under the SIL Open Font License.
