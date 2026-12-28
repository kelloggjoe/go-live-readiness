# Joe’s Posture Trainer

Workouts and posture tips in a painted, animated picture that fills one screen. The tabs change the picture, and nothing scrolls. A drawn person shows each exercise and a crowd of small ivory vertebrae cheers. Each tab has its own scene: a meadow, a forest, a school gym, a train platform and a desk at night.

- **Posture** compares slumped and tall for sitting, standing, phone use and picking things up.
- **Workouts** holds five timed routines built from 17 moves, each demonstrated by the person. The player runs the timer.
- **Week** plans seven days, ramps the work over four weeks and saves reminders as an `.ics` file. A lantern lights for each day you finish.
- **Desk** is a sitting timer: a tower that sags as you sit and falls when it is time to stand.

## Run it

No build step. Browsers block JavaScript modules opened straight from disk, so serve the folder:

    npx http-server -c-1 .

## Where things are

| | |
|---|---|
| `src/sprite.js` | One creature: body, face, limbs, light and shade |
| `src/life.js` | What the crowd gets up to in the background, each a small loop |
| `src/wonder.js` | Weather, wings and very large neighbours: the kite, the snail bus, curtains, boats, whoever is at the window |
| `src/rig.js` | The person, their spine and the props |
| `src/wear.js` | What the creatures wear and carry |
| `src/moves.js` | Exercises as key poses, workouts, everyday postures |
| `src/scenes.js` | The six pictures: who stands where, and how each is lit |
| `src/show.js` | The loop (24 frames a second, characters on twos), the change between tabs, and the cast that flies from one shape to the next |
| `src/film.js` | WebGL2: paintings, wind, petals, water, light, haze and grade, with a plain canvas fallback. Drops resolution by itself on a slow machine |
| `src/main.js`, `player.js` | The controls |
| `src/sound.js` | Every squeak and chime, synthesised |
| `src/store.js` | What is remembered, in the browser |
| `tools/` | The programs that paint `art/*.webp`; run `node tools/paint.mjs [name]` (needs Playwright) |

To add an exercise, give it two or more key poses in `MOVES` and list its id in a workout.

Progress stays in the browser's local storage. Fonts are Darumadrop One and Zen Maru Gothic, both under the SIL Open Font License.

## Reminders

`src/remind.js` and `sw.js`. With the sender in `_posture-push/` of the portfolio repo deployed, reminders arrive with the page closed. Without it, they fire while the page is open in a tab.
