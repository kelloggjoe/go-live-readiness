# Rooftop Spike

Volleyball, two, three, four or six a side, with the raccoons and pigeons from Rooftop Ruckus. It runs in the browser with no build step.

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

You play whoever is about to touch the ball. A ring closes on every ball, and pressing as it gets there is what makes a touch good. Hold a direction to aim a hit: a tap moves it a little, a longer hold takes it to the line or the corner, and nothing on the sand gives it away. Hold back toward your own side to bounce it down near the net. Timing is control: dead on the beat it lands right where you're pointing, and the further off you are, the more it drags back to a plain ball down the middle. The hitter's shoulders turn with it. A tip goes where you're holding when you press: short, deep, cross-court or down the line. If the ball is out of reach, pass makes whoever's closest dive for it.

Pick a team size before a match: two, three, four or six. Twos and threes play on a shorter court, and sixes on a longer, wider one. If you're running when you go up to block, you keep drifting that way. In twos both of you drop back for the serve, whoever doesn't pass it sets it, and the setter can send the hitter to any part of the net. In threes either wing can cut into the middle. Sixes bring on two more players each, and someone doubles up the block on the wing.

In fours, three attackers run in before every set: two wings and one from the back row. Point at a wing, or away from the net for the back row. A quick set gets there before the block can move. A lob takes longer, but the hitter jumps higher and a perfect hit can't be stuffed. In sixes there are five of them, and a diagonal picks one of the two behind the wings. The ones who don't get it jump anyway, and the one player at the net has to guess. Set the same place too often and they'll be waiting. On a serve, the closer you are to the beat, the harder it goes.

Good touches fill the meter under your score. When it's full, press lob instead of jumping for a Skyline Spike, which is worth two if you time it perfectly.

Auto pass is on to start with: miss the beat and your team still gets a bad touch on the ball. Turn it off, before a match or in Settings, and a ball you don't press for drops. The ball hangs for about a quarter of a second first, so a late press still gets a bad touch.

A ring that freezes means your press counted. Green is perfect, white is fine, red is bad. Press much too early and you get one more try with a smaller window. Hitting the same spot over and over works on Easy and Normal. On Hard and Expert they remember where you've been hitting and start standing there.

You don't have to set it. Press hit early on the second touch and whoever has it goes up and swings on two, with the same aiming and timing as any other hit. There's rarely a block up in time, but the other side starts looking for it if you keep doing it. Press hit right on the beat instead and it's a quiet dump over the net.

Blocks can be beaten off the hands. From the outside, aim at the line against a blocker who hasn't got all the way across and the ball goes off their outside hand and out, for your point. A blocker who is lined up, or whose hands are turned in, stuffs that same swing. When you're the one blocking, the direction you hold in the air turns your hands: in keeps it in their court, forward presses it down, out risks sending it wide. Or don't go up at all: hold away from the net and your blocker drops off it to play defense, going wherever you point until you bring them back up.

Two settings take the help away. Timing rings hides every ring, so you time it by watching the ball, and Show out balls hides the red cross, so you judge the lines yourself. The practice keeps both.

Nothing pops up over the play. The ring's color tells you how a touch went.

Hitting lines is a contest to see how high you can bounce the ball. Your setter puts up ten sets with nobody blocking, and no two are the same. The hit goes from where the hand meets the ball to where the stick is aiming, short or deep, line or cross. Holding all the way back picks the shortest spot that still clears the tape: about a foot from the net at the top of the jump for most sets, and further back when the ball is met lower. Early swings float long and late ones get pulled down toward the tape. The ball comes back up with most of its downward speed and keeps most of its forward speed, so straight down goes straight up and a flat one skips away. A pole on the far side is marked in feet and your best is saved.

One-off matches and hitting lines can be played in first person. The ball has a ring of light round it that shows through anyone stood in the way, it never gets too small to see, and the view keeps it near the middle. You pick one of the team and see through their eyes, and the computer plays the other positions on your side at the level of whoever you're up against (Normal at the lowest). Nobody takes the ball for you when it's yours: you run under it, take your own approach and get up to the net to block. Pressing pass while a team mate has the ball calls for the set.

There's a one-off match, two players on one keyboard, matches of two to six a side (or two against four or six), a campaign of six rooftops with five difficulties, and a short practice that covers everything.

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
npm run balance   # how matches go for players of different skill (SIZE=2 npm run balance for twos)
node test/styles.mjs 16 hard   # whether any one habit wins too often
```

`window.spike` is there for poking at a running game: set `spike.manual = true` and call `spike.tick(1 / 60)` to step one frame at a time.
