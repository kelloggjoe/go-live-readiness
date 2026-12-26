# Loose Ball

You are the soccer ball. Get into the goal before a defender boots you back up the pitch. You have three lives, and a kick or a fall costs one.

There are two games. In **soccer** you roll into the goal. In **football** you are an oval ball with rigid-body physics (`src/egg.js`), and you score anywhere on the goal line.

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
- The boards on the lines keep you in play. There is no way round the outside.
- Hop over slide tackles.
- You outrun most defenders, but not **sprinters** (lime boots). Once you are past one, they can beat your roll for about two seconds. Burst, hop, or cut sharply as they close in. A lime arrow shows one coming from behind.
- A tackle from behind drags you back rather than kicking you. It still costs a life.
- Rolling between a defender's legs is a nutmeg, which wins back a third of your burst. It only works along the ground and straight between the feet: otherwise you bounce off.

## The later chapters

- **Fallen pitch:** holes you can fall down or hop across (about 6 m). Defenders stop at the edge, but a slide tackle can carry one over it. Cracked, dark grass is about to go.
- **Bad referees:** stay inside a referee's circle until it fills and you are cursed. Purple reverses steering, orange makes you slow and unable to hop, blue takes your grip.
- **Tipping point:** the whole pitch tips every few seconds. The dial points downhill.

- **Trampolines:** throw you over heads and over gaps too wide to hop.
- **Mowers:** flatten you, and flatten defenders for a couple of seconds.
- **Lights out:** defenders patrol with torches and only chase what the beam finds. Bursting is loud.

## Football physics

The ball rolls smoothly side-on, and hops when it goes end over end, which is also slower. Turning means waiting for it to come round. Holding burst in the air tightens it into a spiral.

## Change it

- `src/levels.js`: levels as plain data (rows of defenders, how many press at once, sprinters, speed, warning time, slides, holes, referees, tilt, trampolines, mowers, dark, sky). Football reuses the same list with its own names and defence. Add an entry and it appears in the menu.
- `src/assets.js`: HD texture slots. Put a PBR set in `textures/`, name the files in the slot, reload. Also holds grass density and shadow size.
- `src/footballer.js`: the placeholder players. To use rigged models, return the same `{ group, update, setGhost, dispose }` from `createFootballer()`.
- `src/holes.js`: draws the holes. `cutHoles(material)` makes any ground material respect them.
- `src/gadgets.js`: draws trampolines, mowers and torch beams.
- `src/sim.js`: all rules and physics, with no rendering.

`npm test` has two bots play every level in both games: one rolls straight at goal, one dodges. It fails if the dodging bot almost never wins.
