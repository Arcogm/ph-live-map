import { test } from "node:test";
import assert from "node:assert/strict";

import { replayLabel, replayLook, replaySet } from "../src/ui/replay-data.js";

const DAY = 86_400_000;

test("replaySet puts quakes in the order they happened", () => {
  const quakes = [{ id: "c", time: 30 }, { id: "a", time: 10 }, { id: "none", time: null }, { id: "b", time: 20 }];
  assert.deepEqual(replaySet(quakes).map((q) => q.id), ["a", "b", "c"]);
  assert.equal(quakes[0].id, "c", "the list's own order is untouched");
});

test("replaySet leaves out quakes after the replay's end", () => {
  assert.deepEqual(replaySet([{ id: "a", time: 10 }, { id: "late", time: 99 }], 50).map((q) => q.id), ["a"]);
});

test("a quake is absent before its moment", () => {
  assert.equal(replayLook({ time: 10 * DAY }, 9 * DAY, 30), null);
});

test("a quake arrives bright and large, then settles dim at its real size", () => {
  const quake = { time: 10 * DAY };
  const arriving = replayLook(quake, 10 * DAY, 30);
  assert.equal(arriving.opacity, 0.95);
  assert.ok(arriving.scale > 1.5);

  const later = replayLook(quake, 11 * DAY, 30);
  assert.ok(later.opacity < arriving.opacity && later.scale < arriving.scale);

  assert.deepEqual(replayLook(quake, 25 * DAY, 30), { opacity: 0.35, scale: 1 });
});

test("the pace follows the window, so a 24 h replay looks the same", () => {
  const month = replayLook({ time: 0 }, 1.5 * DAY, 30);
  const day = replayLook({ time: 0 }, 0.05 * DAY, 1);
  assert.deepEqual(month, day);
});

test("replayLabel shows dates for days and a clock for 24 h, in Manila time", () => {
  const time = Date.UTC(2026, 10, 27, 18, 0); // 28 Nov, 02:00 in Manila
  assert.equal(replayLabel(time, 30), "28 Nov");
  assert.equal(replayLabel(time, 1), "02:00");
});
