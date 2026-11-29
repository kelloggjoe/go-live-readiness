import { test } from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../lib/sim.js";

function runDay(cfg) {
  const sim = new Sim({ startTod: 0, ...cfg });
  sim.advance(86399);
  return sim;
}

const withBridge = runDay({ season: "lights", day: "weekday", rule: "federal" });
const noBridge = runDay({ season: "lights", day: "weekday", rule: "none" });

test("a weekday puts about 18,500 vehicles over the bridge", () => {
  const vol = withBridge.summary().bridgeVolume;
  assert.ok(vol > 15500 && vol < 21500, `bridge volume ${vol}`);
});

test("the federal rule opens only on the hour or half hour between 7 AM and 6 PM, skipping 8, noon and 5 on weekdays", () => {
  const log = withBridge.bridge.log;
  assert.ok(log.length >= 4 && log.length <= 30, `${log.length} openings`);
  for (const o of log) {
    const tod = o.start % 86400;
    if (tod < 7 * 3600 || tod > 18 * 3600 + 90) continue;
    const intoSlot = tod % 1800;
    assert.ok(intoSlot <= 91, `opening at ${tod} is ${intoSlot}s past a slot`);
    const hr = Math.round((tod - intoSlot) / 1800) / 2;
    assert.ok(![8, 12, 17].includes(hr), `opened at ${hr}:00 on a weekday`);
  }
});

test("openings add delay compared with a bridge that never opens", () => {
  const a = withBridge.summary(), b = noBridge.summary();
  assert.equal(b.openings, 0);
  assert.ok(a.vehHours > b.vehHours, `${a.vehHours} vs ${b.vehHours}`);
  assert.ok(a.avgBridgeDelay > b.avgBridgeDelay);
});

test("the network does not lock up", () => {
  const s = withBridge.summary();
  assert.ok(s.teleports < s.trips * 0.01, `${s.teleports} gridlock moves for ${s.trips} trips`);
  assert.ok(s.trips > 50000, `${s.trips} trips`);
});

test("raising the bridge closes the road and queues build on both sides", () => {
  const sim = new Sim({ startTod: 13 * 3600, rule: "none" });
  sim.advance(1800);
  sim.forceOpening();
  sim.advance(200);
  assert.equal(sim.bridge.roadOpen, false);
  const q = sim.queues();
  assert.ok(q.w > 5 && q.e > 5, `queues ${q.w} / ${q.e}`);
  sim.advance(1200);
  assert.equal(sim.bridge.roadOpen, true);
});
