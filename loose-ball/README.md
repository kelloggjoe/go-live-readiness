# Loose Ball

You are the soccer ball. Get into the goal before a defender boots you back up the pitch. Three kicks and the level is over.

A 3D browser game built on three.js, with no build step.

## Run it

Browsers block JavaScript modules opened straight from disk, so serve the folder:

    npx http-server -c-1 .

Then open http://localhost:8080. For itch.io, zip this folder and upload it as an HTML game.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Roll | WASD or arrows | Left thumb | Left stick |
| Burst | Shift | Burst | RT or X |
| Hop | Space | Hop | A |
| Pause, restart, mute | P, R, M | Pause button | |

- A red ring means a kick is coming, and its edge is the kick's reach. Change direction or get out.
- Hop over slide tackles.
- Rolling between a defender's legs is a nutmeg, which wins back a third of your burst. It only works along the ground and straight between the feet: otherwise you bounce off.

## Change it

- `src/levels.js`: levels as plain data (rows of defenders, how many press at once, speed, warning time, slides, sky). Add an entry and it appears in the menu.
- `src/assets.js`: HD texture slots. Put a PBR set in `textures/`, name the files in the slot, reload. Also holds grass density and shadow size.
- `src/footballer.js`: the placeholder players. To use rigged models, return the same `{ group, update, setGhost, dispose }` from `createFootballer()`.
- `src/sim.js`: all rules and physics, with no rendering.

`npm test` has two bots play every level: one rolls straight at goal, one dodges. It fails if the dodging bot almost never wins.
