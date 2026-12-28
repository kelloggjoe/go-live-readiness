# Loose Ball

You are the soccer ball. Get into the goal before a defender boots you back up the pitch. You have three lives, and a kick or a fall costs one.

The title offers **Season**, **Arcade**, **Ball shop**, **Trophies** and **Options**. A second game, **football**, is still in the code but off the menu for now: you are an oval ball with rigid-body physics (`src/egg.js`) and score anywhere on the goal line. In the browser console, `looseBall.setGame('football'); looseBall.play(0)` starts it.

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
| Skip a replay | Any key | Tap | A |

- A red ring means a kick is coming, and its edge is the kick's reach. Change direction or get out.
- The boards on the lines keep you in play. There is no way round the outside.
- Hop over slide tackles.
- You outrun most defenders, but not **sprinters** (green boots). Once you are past one, they can beat your roll for about two seconds. Burst, hop, or cut sharply as they close in. A green arrow shows one coming from behind, and a red one means a defender out of view is about to reach you.
- A tackle from behind drags you back rather than kicking you. It still costs a life.
- Rolling between a defender's legs is a nutmeg, which wins back most of your burst: green sparks fly from the player's legs into the burst bar, and the ball glows. The ball meets his two real legs, wherever they are in his run, so it goes through if four fifths of it fits between them. He spreads his feet as he closes in on you, so aim for the middle of him, from in front or behind; a sprinter flat out leaves less room. He never stops for it: he runs on for a moment before it sinks in, and a kick he had already started hits nothing. Clip a leg and you bounce or slide off it. A small comic-book burst marks the player you went through.

## Goalkeepers

Four kinds, by shirt. The first twenty matches only have the ordinary one, then the season and arcade take them in turn:

- **Gold:** ordinary. He closes the angle.
- **Blue:** never leaves his line, but is quick along it.
- **Purple:** rushes out at you. Go round him and the goal is empty.
- **Teal:** dives early, the way you are going. Turn back and he is on the floor.

`gk` in a plan picks one, and `RUSH` and `DIVE` in `src/sim.js` set how they behave.

## The warm-up

The first time you play, a short warm-up comes first: roll, burst, hop a gap, go between somebody's legs, swerve, score. It shows one key or button at a time, cannot be lost and can be skipped. Options has it too. The pitch is `LESSON` in `src/plans.js`, and `src/coach.js` decides what to show when.

## The season

The season is a road you roll along, 135 matches long, and you can start at any of them: 30 with nothing but players in them, then a chapter for each kind of trouble below, gentle to nasty, and a last chapter in the dark. Nothing turns up before its own chapter. All but two chapters end with a boss. Each has three stars to roll through: one near your way, two out wide. Your best count shows under each match. The arrow keys move along the road, and so do dragging and the wheel (`src/season.js`). `placeStars` in `src/levels.js` puts them on solid grass. New trouble arrives as it goes on:

- **Fallen pitch:** holes you can fall down or hop across (about 6 m). Defenders stop at the edge, but a slide tackle can carry one over it. Cracked, dark grass is about to go.
- **Bad referees:** stay inside a referee's circle until it fills and you are cursed. Purple reverses steering, orange makes you slow and unable to hop, blue takes your grip.
- **Tipping point:** the whole pitch tips every few seconds. The dial points downhill.
- **Mowers:** flatten you, and flatten defenders for a couple of seconds.
- **Sprinklers:** pop up in turn and leave the grass slick. You slide, and defenders who turn sharply on it fall over.
- **Trampolines:** throw you over heads and over gaps too wide to hop.
- **Lights out:** defenders patrol with torches and only chase what the beam finds. Bursting is loud.

### Bosses

Marked on the road by a goal, whose net goes once you have won. Each does one thing nobody else does (`BOSSES` in `src/sim.js`):

- **Big Norman** fills the goal. Go between his legs, or send him the wrong way.
- **Thunderfoot** stamps, and the grass in front of you falls away.
- **The head referee** follows you with a wider circle and all three spells in turn.
- **Heavyweight** tips the pitch towards himself.
- **Skyscraper** heads you out of the air.
- **The groundsman** drives a giant mower at you. It turns wide, and flattens his own side too.
- **The lighthouse** has a lamp that reaches further, and what he sees they all see.

## Arcade

Round 1 is one on one. Every goal sends on another defender, up to 30, and after that they only get faster. Three lives last the whole run, and the furthest round is kept.

Power-ups pop up ahead of you every few seconds and go again after eight. They are only in arcade:

- **Bolt** (green): the burst stays full.
- **Snowflake** (light blue): everybody freezes.
- **Iron** (orange): you cannot be kicked, and you knock defenders flat.
- **Shield** (blue): takes one kick for you.
- **Heart** (red): a life back. Only offered when you have lost one.

How long they last is in `POWERS` in `src/sim.js`, and their shapes are in `src/powers.js`.

## Trophies

Twenty things to find, in `src/trophies.js`. Until you have one you only see its name, which is the clue. New ones show on the result card. Tap one you have to turn it over and see when you won it.

## Ball shop

Season stars unlock new balls to roll as, from Old leather (6 stars) to Solid gold (235 of 405). They only change how the ball looks. Each one is a line in `SHELF` in `src/balls.js` (name and star count) and one in `LOOKS` in `src/ball.js` (a function that paints it). The one in use stands beside them: drag to spin it (`src/stand.js`).

## Football physics

The ball rolls smoothly side-on, and hops when it goes end over end, which is also slower. Turning means waiting for it to come round. Holding burst in the air tightens it into a spiral.

## Change it

- `src/main.js`: what the page starts with. It opens the menus at once and fetches the 3D game behind them, so nothing it imports may use three.js. `src/menu.js` is every screen, `src/saved.js` is what is kept between visits, and `src/game.js` is the game itself, which plugs in through `ready()`. A match picked too early starts by itself when it can.
- `src/plans.js`: levels as plain data (rows of defenders, how many press at once, sprinters, speed, warning time, slides, holes, referees, tilt, trampolines, mowers, sprinklers, goalkeeper, dark, sky). `SEASON` in the same file is the order they are played in, chapter by chapter, so a new match needs a place there too. Times and stars are saved by match name, so renaming one loses them.
- `src/levels.js`: turns those plans into teams, holds them to what suits their place in the season (`EASE`: speed, warning time, how many players, sliders and sprinters), places the stars, and makes the football and arcade versions. Football skips matches marked `added`.
- `src/assets.js`: texture slots, and `DETAIL`, which trades looks for speed (grass, shadows, crowd, effects). Phones get lower settings, and a slow machine steps down through `STEPS` in `src/game.js` within about half a second, then remembers it. After a long smooth stretch it tries one step finer at the next kick-off.
- `src/light.js`: light from the sky boiled down to one small picture, which grass and crowd look up instead of working out full lighting for every pixel. `byCorners(material)` lights the stands at their corners, as they are plain and far off.
- `src/people.js`, `src/footballer.js`: load the player models, and animate them. `src/bones.js` works out everybody's skeleton into one shared table, sent to the graphics card once a picture. `src/gait.js` is the run itself: planted feet stay locked to the grass, and the stride changes from walk to sprint with speed.
- `src/stadium.js`, `src/goal.js`, `src/props.js`, `src/crowd.js`: the ground, nets, pitch-side things and fans. `src/build.js` is the modelling kit they share.
- `src/turf.js`, `src/look.js`: grass and markings; sky, light, glow and colour grading. The scene is drawn at up to `DETAIL.maxScene` pixels and `createLens` enlarges it to the screen, keeping edges crisp. Its `rehearse` draws everything once, two pixels wide, so the first match does not stutter.
- `src/holes.js`: draws the holes. `cutHoles(material)` makes any ground material respect them.
- `src/gadgets.js`: draws trampolines, mowers, sprinklers and torch beams. All the torches are one draw.
- Kept ready so that nothing stops for them: the last four skies (`src/look.js`), every player's shape near and far (`allShapes` in `src/footballer.js`, sent while the title is up), and balls from the shelf (`paintLook` in `src/ball.js` paints them a few milliseconds at a time). With the sound off no audio is made at all.
- `src/sim.js`: all rules and physics, with no rendering. It takes 120 fixed steps a second. Code that runs for every player at every step hands results back through shared scratch arrays instead of new objects, so there is little to clean up mid-match.
- `src/between.js`: screens rarely show exactly one picture per step, so each picture blends the last two. That keeps rolling smooth at 60, 90, 120 or 144 Hz.
- `src/materials.js`: every picture is asked for as soon as this file runs, and unpacked in the background. Slots marked `first: true` in `src/assets.js` show a half-size picture at first and swap in the full one between matches. Phones keep the half-size one. `later: true` leaves a slot's pictures until the title screen is up.

## Look, feel and sound

- `underRoof` in `src/light.js` says how much sun and sky reaches a point in the covered stands. The stands and the crowd both use it.
- Light worked out at the corners of a shape and passed on must be `centroid`, and capped on rails and trusses (`thin`). Without that, bars thinner than a pixel flash white.
- `hitStop` and `hold` in `src/game.js` stop time for a goal and for a kick. `jolt` dips the camera on a landing. All of it is off when camera shake is off.
- Bursting widens the view and draws streaks at the edges (`rush` in `src/look.js`). On your last life the colours drain a little (`last`) and a heart beats, faster near the goal.
- `src/tally.js` counts up the figures on the result card.
- `src/replay.js` keeps the last three seconds of a match and lays them back over it for the goal replay. The rules never notice. `FROM`, `TO` and `pace` set how much is shown and how slowly, and `CAMS` in `src/game.js` where from: it picks the camera with the fewest players in the way. Goal replays can be turned off in Options.
- The first visit to a match opens with a sweep down from the stand (`sweep`). Which ones you have seen is saved, so a retry starts at once. Any key or tap skips it, and the replay too. Neither is shown to people who ask their device for less motion.
- `act` in `src/footballer.js` gives a player a mood on top of their run: `beaten` or `blame`. It is only for show, and any new tackle ends it.
- The ball gets muddy as it rolls, quicker on a wet pitch (`soil` in `src/ball.js`), and is clean again for the next match.
- `closeHands` in `src/people.js` bends the model's flat fingers into loose fists once, at load. Gloves stay open.
- `src/audio.js` draws the crowd's voices and the stadium echo in the background after the first tap. `sound(name, event, from, close)` places a sound left or right and near or far.

`npm test` checks the rules, the net, nutmegs, the goalkeepers, the sprinklers, the bosses, the power-ups, the trophies and that every star can be reached, then has two bots play every level in both games and the first 16 arcade rounds: one rolls straight at goal, one dodges. It fails if the dodging bot almost never wins.

## Lettering

`fonts/` holds Ruckus, a typeface made for Joe Ferber's games: the fat cut for titles, scores, shirts and boards, a small cut for buttons, and a text cut for reading. `tools/ruckus-text.py` draws the text cut.

## The title poster

`images/poster.webp` is one of the players in flat inks and halftone dots. `tools/poster.py` makes it from a cut-out render. `src/motion.js` has the ball wipes between screens, in the style of Rooftop Ruckus.

## Built to be quick

- `vendor/three.module.min.js` is three.js with only the parts this game uses. `tools/three.mjs` makes it. **Run it again after using a new `THREE.Something`**, or that part will be missing.
- `sw.js` keeps the game on the player's device, so coming back needs no download and it works offline. It is only switched on where the page has an `asset-version` tag and every file has a `?v=` address, as on joeferber.com.
- Things in the stands without pictures share one painted material (`painted` in `src/stadium.js`), so they are one draw.

## Remake the models and textures

`models/` and `textures/` are generated, so change the scripts and not the files. They need Python with `bpy` (Blender), `numpy`, `scipy` and `pillow`, and a checkout of `makehumancommunity/mpfb2` for the body shape:

    python tools/drape.py <mpfb2> <work> jersey_soccer     # also jersey_football and shorts
    python tools/players.py <mpfb2> <work> soccer models   # also football
    python tools/textures.py textures
    node tools/pictures.mjs                                # crowd and shop ball pictures, needs playwright
    python tools/pack.py                                   # small versions for a quick start. Run after any of the above

The body comes from the MakeHuman base mesh, which is CC0. The clothes, hair, helmets, textures and stadium were made for this game. No real team, player or sponsor is shown.

A new script in `src/` also needs a `modulepreload` line in `index.html`, or it is fetched late.

Add `?check` to the address to see shader errors. Checking for them slows loading, so it is off otherwise.

`warmUp` in `src/game.js` builds every shader behind the title screen. A new kind of match with its own materials needs a line in its `kinds` list, or the first visit will stutter.
