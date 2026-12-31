# Rooftop Spike

Four-a-side volleyball with the raccoons and pigeons from Rooftop Ruckus. It runs in the browser with no build step.

## Play it

```
cd rooftop-spike
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs WebGL 2.

| | Keyboard | Gamepad | Two players, left | Two players, right |
| --- | --- | --- | --- | --- |
| Move and aim | WASD or arrows | Stick | WASD | Arrows |
| Pass, dive, or quick set | J | A | F | , |
| Jump, hit, block, serve | K | X | G | . |
| Lob set, tip, or Skyline Spike | L | B | H | / |

Phones and tablets get a stick and three buttons.

You play whoever is about to touch the ball. A ring closes on every ball, and pressing as it gets there is what makes a touch good. Hold a direction to aim a hit. If the ball is out of reach, pass makes whoever's closest dive for it.

Three attackers run in before every set: two wings and one from the back row. Point at a wing, or away from the net for the back row. A quick set gets there before the block can move. A lob takes longer, but the hitter jumps higher and a perfect hit goes through the block. The two who don't get it jump anyway, and the one player at the net has to guess. Set the same place too often and they'll be waiting. On a serve, the closer you are to the beat, the harder it goes.

Good touches fill the meter under your score. When it's full, press lob instead of jumping for a Skyline Spike, which is worth two if you time it perfectly.

A ring that freezes means your press counted. Press much too early and you get "Too soon" and one more try with a smaller window. Hitting the same spot over and over works on Easy and Normal. On Hard and Expert they remember where you've been hitting and start standing there.

There's a one-off match, two players on one keyboard, a campaign of six rooftops and a short practice that covers everything.

## What's in here

- `lib/sim.js` is the whole match: rules, flight, timing and the computer players. It has no drawing code, runs at a fixed 120 steps a second and plays out the same way from the same seed.
- `lib/view.js`, `stage.js`, `anim.js`, `camera.js` and `ball.js` draw it.
- `lib/audio.js` and `music.js` make every sound as it plays. There are no audio files.
- `lib/campaign.js`, `practice.js`, `map.js` and `replay.js` are the modes around a match.
- `vendor/` has three.js r170.

The characters, the city, the crowd, the menus and the music started in Rooftop Ruckus. The match engine, the animation, the ball, the net, the sand and the cameras are new.

## Checks

```
npm test          # rules, fairness and drills
npm run balance   # how matches go for players of different skill
node test/styles.mjs 16 hard   # whether any one habit wins too often
```

`window.spike` is there for poking at a running game: set `spike.manual = true` and call `spike.tick(1 / 60)` to step one frame at a time.
