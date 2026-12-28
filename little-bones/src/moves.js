// Every exercise: how the figure moves, how long a rep takes, and the one or two
// things worth knowing while doing it. keys: [pose, seconds to get there, seconds held]
import { pose, to, lerpPose, ease } from './rig.js';
const S = p => pose('side', p), F = p => pose('front', p);

const sit = { hip: [-7, 25.5], legN: [15, 3], legF: [13, 3], armN: to(10, 28), armF: to(8, 28), eb: 1 };
const four = { hip: [-17, 24.5], lean: 86, low: 24, chest: 26, curl: 10, nk: -4, hd: -4, armN: to(15, 2.5), armF: to(13, 2.5), eb: 1, legN: [-38, 2.8], legF: [-39, 2.8], footN: 178, footF: 178, kb: 1 };
const back = { lean: -90, low: 20, chest: 22, curl: 6, hd: 4, nk: 0, pin: [-26, 8] };
const prone = { hip: [2, 7.5], lean: 88, low: 24, chest: 22, curl: 22, nk: -8, hd: 4, legN: [-42.3, 5], legF: [-43, 5], footN: 172, footF: 172 };

export const MOVES = {
  chin: { name: 'Chin tuck', view: 'side', part: 'neck', props: ['stool'], cue: 'Slide your head straight back, as if making a double chin. Eyes stay level.', feel: 'A stretch at the base of the skull',
    keys: [[S({ ...sit, nk: 34, chest: 44, curl: 30 }), 1.4, .5], [S({ ...sit, nk: -5, chest: 32, curl: 16 }), 1.4, 3]] },
  squeeze: { name: 'Shoulder blade squeeze', view: 'front', part: 'chest', cue: 'Draw your elbows back and down, as if into your back pockets. Keep your ribs quiet.', feel: 'Work between the shoulder blades',
    keys: [[F({ armN: [150, 60], armF: [150, 60], shr: 1.8, sw: 1.04 }), 1.4, .4], [F({ armN: [146, 14], armF: [146, 14], shr: -1.8, sw: .93, tall: 1.03 }), 1.4, 3]] },
  open: { name: 'Chair back arch', view: 'side', part: 'chest', props: ['chair'], cue: 'Hands behind your head, elbows wide. Lean the middle of your back over the chair.', feel: 'The upper back opening, never the low back pinching',
    keys: [[S({ ...sit, hip: [-7, 25.5], chest: 48, nk: 8, hd: 12, armN: [40, -40], armF: [46, -36] }), 1.8, .6], [S({ ...sit, hip: [-7, 25.5], lean: -4, chest: 2, low: 22, curl: 4, hd: -20, nk: 0, armN: [26, -66], armF: [32, -60] }), 2.2, 2]] },
  side: { name: 'Standing side bend', view: 'front', part: 'low', sides: true, cue: 'Reach up first, then over. Both feet stay heavy.', feel: 'A long line from hip to fingertips',
    keys: [[F({ armN: [6, 2], tall: 1.02 }), 1.6, .5], [F({ hip: [2.5, 46.2], lean: -4, bend: -40, armN: [-30, -52], armF: [168, 172], tall: 1.02 }), 2, 2.6]] },
  angel: { name: 'Wall angel', view: 'front', part: 'chest', props: ['wall'], cue: 'Back, head and hands on the wall. Slide up only as far as they all stay touching.', feel: 'Shoulders gliding, low back flat',
    keys: [[F({ armN: [104, 4], armF: [104, 4], shr: -.8 }), 2.2, .8], [F({ armN: [34, 8], armF: [34, 8], shr: .8, tall: 1.03 }), 2.2, .8]] },
  pull: { name: 'Towel pull-apart', view: 'front', part: 'chest', props: ['band'], cue: 'Hold a towel or band at chest height. Pull it apart by moving your shoulder blades.', feel: 'The backs of the shoulders',
    keys: [[F({ armN: [142, -52], armF: [142, -52], sw: 1.05 }), 1.6, .3], [F({ armN: [98, 84], armF: [98, 84], sw: .95, shr: -1, tall: 1.03 }), 1.4, 1.6]] },
  reach: { name: 'Morning reach', view: 'front', part: 'low', cue: 'Breathe in and grow up out of your hips. Breathe out and float your arms down.', feel: 'Space between every bone',
    keys: [[F({ armN: [160, 166], armF: [160, 166], tall: .97 }), 2.6, .5], [F({ hip: [0, 49.6], armN: [14, 2], armF: [14, 2], tall: 1.06, shr: 1, legN: [6.5, 6], legF: [-6.5, 6] }), 2.6, 1.4]] },
  hinge: { name: 'Hip hinge', view: 'side', part: 'low', cue: 'Push your hips back to an imaginary wall. Your spine keeps its shape the whole way.', feel: 'Hamstrings loading, back quiet',
    keys: [[S({ armN: [172, 166], armF: [178, 170] }), 1.8, .5], [S({ hip: [-11, 44.6], lean: 60, low: 24, chest: 28, curl: 16, hd: -10, nk: -4, armN: [178, 172], armF: [182, 176], legF: [-1, 3] }), 2.2, 1.2]] },
  post: { name: 'Doorway chest stretch', view: 'side', part: 'chest', props: ['post'], sides: true, cue: 'Forearm on the frame, elbow at shoulder height. Step through until your chest opens.', feel: 'The front of the shoulder and chest',
    keys: [[S({ hip: [-3, 46], legN: [4, 3], legF: [-6, 3], fixN: [14, 76, 15, 90], armF: [184, 176] }), 1.8, .5], [S({ hip: [14.5, 45], legN: [24, 3], legF: [-3, 3], footF: 12, fixN: [14, 76, 15, 90], armF: [184, 178], chest: 26 }), 2.4, 5]] },
  lunge: { name: 'Half-kneeling hip stretch', view: 'side', part: 'low', props: ['mat'], sides: true, cue: 'Tuck your tail under first, then glide forward a little. Stay tall.', feel: 'The front of the hip on the kneeling side',
    keys: [[S({ hip: [-7, 25], legN: [14, 3], legF: [-29, 3], footF: 175, armN: to(13, 27), armF: to(11, 27), low: 32 }), 1.8, .5], [S({ hip: [1, 24], legN: [17, 3], legF: [-23, 3], footF: 175, armN: to(18, 27), armF: to(16, 27), low: 16, lean: -3 }), 2.4, 4]] },
  cat: { name: 'Cat and cow', view: 'side', part: 'chest', props: ['mat'], cue: 'Breathe out and round up, one bone at a time. Breathe in and let your belly sink.', feel: 'A wave passing through the whole spine',
    keys: [[S({ ...four, lean: 100, low: 40, chest: 10, curl: 26, nk: -10, hd: -40 }), 2.6, .5], [S({ ...four, hip: [-16, 25.5], lean: 38, low: -16, chest: 54, curl: -14, nk: 12, hd: 92 }), 2.6, .5]] },
  bird: { name: 'Bird dog', view: 'side', part: 'low', props: ['mat'], cue: 'Reach one arm and the opposite leg away from each other. Hips stay level.', feel: 'Your trunk refusing to wobble',
    keys: [[S(four), 1.4, .4], [S({ ...four, armF: to(42, 27), legN: [-60, 27], footN: 95, hd: -8 }), 1.8, 2.4], [S(four), 1.4, .4], [S({ ...four, armN: to(42, 27), legF: [-60, 27], footF: 95, hd: -8 }), 1.8, 2.4]] },
  cobra: { name: 'Prone Y lift', view: 'side', part: 'chest', props: ['mat'], cue: 'Face down, thumbs up. Float your arms and breastbone a hand’s width off the floor.', feel: 'Low trapezius, the muscle that undoes slouching',
    keys: [[S({ ...prone, armN: [92, 94], armF: [92, 94] }), 1.4, .6], [S({ ...prone, lean: 84, chest: 0, curl: 0, nk: 0, hd: -6, armN: [66, 64], armF: [68, 66] }), 1.6, 2.4]] },
  bug: { name: 'Dead bug', view: 'side', part: 'low', props: ['mat'], cue: 'Press your low back into the floor. Lower one arm and the opposite leg as you breathe out.', feel: 'Deep belly bracing, back flat',
    keys: [[S({ ...back, armN: [2, 2], armF: [-2, -2], legN: [26, 30], legF: [24, 30], kb: 1, footN: -8, footF: -8 }), 1.6, .4], [S({ ...back, armN: [2, 2], armF: [-66, -72], legN: [46, 11], legF: [24, 30], kb: 1, footN: -60, footF: -8 }), 2, 1], [S({ ...back, armN: [2, 2], armF: [-2, -2], legN: [26, 30], legF: [24, 30], kb: 1, footN: -8, footF: -8 }), 1.6, .4], [S({ ...back, armN: [-66, -72], armF: [-2, -2], legN: [26, 30], legF: [46, 11], kb: 1, footN: -8, footF: -60 }), 2, 1]] },
  bridge: { name: 'Glute bridge', view: 'side', part: 'low', props: ['mat'], cue: 'Push through your heels and lift until knees, hips and shoulders line up.', feel: 'Glutes working, not the low back',
    keys: [[S({ ...back, armN: [96, 92], armF: [96, 92], legN: [32, 3], legF: [31, 3], kb: 1 }), 1.6, .4], [S({ ...back, lean: -113, low: 16, chest: 8, curl: -48, hd: 27, nk: 6, armN: [97, 92], armF: [97, 92], legN: [32, 3], legF: [31, 3], kb: 1 }), 1.6, 2]] },
  plank: { name: 'Forearm plank', view: 'side', part: 'low', props: ['mat'], cue: 'Elbows under shoulders. Pull elbows and toes toward each other and keep breathing.', feel: 'Everything from ribs to knees switched on',
    keys: [[S({ hip: [-6, 14.5], lean: 82, low: 22, chest: 26, curl: 10, nk: -6, hd: 2, armN: [180, 90], armF: [180, 90], legN: [-49, 5.5], legF: [-49.8, 5.5], footN: 92, footF: 92 }), 1.5, 2.5], [S({ hip: [-6, 15.3], lean: 82, low: 19, chest: 28, curl: 10, nk: -6, hd: 2, armN: [180, 90], armF: [180, 90], legN: [-49, 5.5], legF: [-49.8, 5.5], footN: 92, footF: 92 }), 1.5, 2.5]] },
  child: { name: 'Child’s pose', view: 'side', part: 'low', props: ['mat'], cue: 'Sit back toward your heels and let your forehead rest. Breathe into your low back.', feel: 'The long muscles of the back letting go',
    keys: [[S({ hip: [-24, 13], lean: 52, low: -8, chest: 40, curl: 4, nk: -4, hd: 72, armN: [102, 94], armF: [98, 94], legN: [-26.5, 3.2], legF: [-27.5, 3.2], footN: 178, footF: 178, kb: 1 }), 3, 1], [S({ hip: [-25.5, 12.4], lean: 55, low: -10, chest: 38, curl: 6, nk: -4, hd: 70, armN: [102, 94], armF: [98, 94], legN: [-27, 3.2], legF: [-28, 3.2], footN: 178, footF: 178, kb: 1 }), 3, 1]] },
};
for (const [id, m] of Object.entries(MOVES)) { m.id = id; m.cycle = m.keys.reduce((n, k) => n + k[1] + k[2], 0); }

// Pose at time t. Also says which key we are heading to and how far along we are.
export function at(m, t) {
  t = (t % m.cycle + m.cycle) % m.cycle; const n = m.keys.length;
  for (let i = 0; i < n; i++) { const [p, go, hold] = m.keys[i], prev = m.keys[(i + n - 1) % n][0]; if (t < go) return { pose: lerpPose(prev, p, ease(t / go)), key: i, hold: 0, v: i % 2 ? ease(t / go) : 1 - ease(t / go) }; t -= go; if (t < hold) return { pose: p, key: i, hold: t / hold, v: i % 2 }; t -= hold; }
  return { pose: m.keys[0][0], key: 0, hold: 0, v: 0 };
}

export const WORKOUTS = {
  desk: { name: 'Desk reset', when: 'Between meetings, in your chair', time: 'noon', moves: ['chin', 'squeeze', 'open', 'side'] },
  morning: { name: 'Morning unfold', when: 'Before the day folds you up', time: 'morning', moves: ['reach', 'cat', 'lunge', 'hinge', 'angel'] },
  upper: { name: 'Upper back', when: 'For rounded shoulders', time: 'noon', moves: ['squeeze', 'open', 'pull', 'angel', 'cobra', 'post', 'chin'] },
  core: { name: 'Steady middle', when: 'The strength that holds you up', time: 'noon', moves: ['cat', 'bug', 'bridge', 'bird', 'plank', 'hinge', 'child'] },
  evening: { name: 'Evening unwind', when: 'Slow, on the floor, before bed', time: 'dusk', moves: ['side', 'post', 'lunge', 'cat', 'bridge', 'child'] },
};
export const REST = 12, READY = 6;
// One-sided moves are done once per side.
export const steps = (id, work) => WORKOUTS[id].moves.flatMap(m => MOVES[m].sides ? [{ m, side: 0 }, { m, side: 1 }] : [{ m, side: 0 }]).map(s => ({ ...s, work }));
export const length = (id, work) => { const n = steps(id, work).length; return READY + n * work + (n - 1) * REST; };
export const minutes = (id, work) => Math.round(length(id, work) / 60);
// Four weeks: each one asks a little more.
export const RAMP = [30, 35, 40, 45];

// Everyday positions, slumped and tall, for the slider.
export const HABITS = {
  sit: { name: 'Sitting', props: ['stool', 'desk'], bad: S({ hip: [-7, 25.2], lean: -20, low: -6, chest: 52, curl: 26, nk: 26, hd: 26, legN: [17, 3], legF: [14, 3], eb: -1, armN: to(15, 41.5), armF: to(14, 41.5) }), good: S({ hip: [-7, 25.6], legN: [15, 3], legF: [13, 3], eb: -1, armN: to(12, 41.5), armF: to(11, 41.5), chest: 30, curl: 18 }),
    cues: [['ear', 'neck', 'Ears over shoulders, top of the screen at eye height'], ['chestF', 'chest', 'Breastbone floats up, ribs stay soft'], ['hip', 'low', 'Weight on your sit bones, hips no lower than knees'], ['foot', '', 'Both feet flat on the floor']], line: ['ear', 'shoulder', 'hip'] },
  stand: { name: 'Standing', props: [], bad: S({ hip: [6, 46.3], lean: -13, low: 22, chest: 58, curl: 18, nk: 30, hd: 16, armN: [170, 158], armF: [174, 162] }), good: S({}),
    cues: [['ear', 'neck', 'Grow from the crown, chin level'], ['shoulder', 'chest', 'Shoulders wide and heavy, not pinned back'], ['hip', 'low', 'Tailbone points at the floor, glutes awake'], ['foot', '', 'Weight over the middle of each foot']], line: ['ear', 'shoulder', 'hip', 'foot'] },
  phone: { name: 'On the phone', props: ['phone'], bad: S({ lean: -3, chest: 50, curl: 0, nk: 26, hd: 48, eb: -1, armN: to(15, 64), armF: to(13, 64) }), good: S({ eb: -1, armN: to(18, 82), armF: to(13, 60), chest: 32, hd: 5 }),
    cues: [['handN', '', 'Bring the phone up to your eyes'], ['ear', 'neck', 'Held level, your head weighs about 12 pounds. Tipped 60 degrees, the load on your neck is nearer 60 (Hansraj, 2014)'], ['shoulder', 'chest', 'Tuck your elbows against your ribs']], line: ['ear', 'shoulder', 'hip', 'foot'] },
  lift: { name: 'Picking up', props: ['box'], bad: S({ hip: [-9, 45.4], lean: 58, low: -26, chest: 40, curl: 30, nk: 0, hd: 34, armN: to(13, 17), armF: to(12, 17), kb: 1 }), good: S({ hip: [-19, 31], lean: 44, low: 24, chest: 26, curl: 18, hd: -14, legN: [-1, 3], legF: [-3, 3], armN: to(15, 16), armF: to(14, 16) }),
    cues: [['hip', 'low', 'Hips go back and down. Your spine keeps its shape'], ['handN', '', 'Hold the load close, over your feet'], ['foot', '', 'Push the floor away with your whole foot']], line: [] },
};
