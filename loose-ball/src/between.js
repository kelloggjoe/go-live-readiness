// The rules run 120 times a second, but screens show 60, 90, 144 or anything else. Drawn as they are,
// things would move by one step in some pictures and two in others, which the eye sees as a judder. So
// for each picture everything that moves is put part of the way between the last two steps, and put
// back afterwards, so the rules never see it.
const FIELDS = 5, JUMP = 1.5; // further than this in one step is a jump to a new place, not a movement

export function createBetween() {
  let sim = null, things = [], was = new Float64Array(0), now = was, out = false;
  // Only these fields are touched. A player has no height worth blending, and the ball has no heading.
  const read = (to) => { for (let i = 0; i < things.length; i++) { const o = things[i], k = i * FIELDS; to[k] = o.x; to[k + 1] = o.y || 0; to[k + 2] = o.z; to[k + 3] = o.heading || 0; to[k + 4] = o.stride || 0; } };
  return {
    // Call before the last step of a picture. A new match starts over.
    before(s) { if (s !== sim) { sim = s; things = [s.ball, ...s.defenders, ...s.mowers]; was = new Float64Array(things.length * FIELDS); now = was.slice(); } read(was); },
    // k: how far from the last step but one (0) to the last (1).
    show(s, k) {
      if (s !== sim) this.before(s); read(now); out = true;
      for (let i = 0; i < things.length; i++) {
        const o = things[i], q = i * FIELDS, x = was[q] - now[q], y = was[q + 1] - now[q + 1], z = was[q + 2] - now[q + 2], back = 1 - k; if (x * x + y * y + z * z > JUMP * JUMP) continue;
        o.x = now[q] + x * back; o.z = now[q + 2] + z * back; if (o.y !== undefined) o.y = now[q + 1] + y * back;
        if (o.heading !== undefined) { const a = was[q + 3] - now[q + 3]; o.heading = now[q + 3] + Math.atan2(Math.sin(a), Math.cos(a)) * back; }
        if (o.stride !== undefined) o.stride = now[q + 4] + (was[q + 4] - now[q + 4]) * back;
      }
    },
    restore() { if (!out) return; out = false; for (let i = 0; i < things.length; i++) { const o = things[i], q = i * FIELDS; o.x = now[q]; o.z = now[q + 2]; if (o.y !== undefined) o.y = now[q + 1]; if (o.heading !== undefined) o.heading = now[q + 3]; if (o.stride !== undefined) o.stride = now[q + 4]; } },
  };
}
