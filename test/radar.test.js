import { test } from "node:test";
import assert from "node:assert/strict";

import { frameLabel, frameUrl, keepPlace, nextIndex, toFrames } from "../src/layers/radar-data.js";

const manifest = (past) => ({ host: "https://tilecache.rainviewer.com", radar: { past, nowcast: [] } });
const at = (time) => ({ time, path: `/v2/radar/${time}` });

test("toFrames orders frames oldest to newest with full tile urls", () => {
  const frames = toFrames(manifest([at(1200), at(600)]));
  assert.deepEqual(frames.map((f) => f.time), [600_000, 1_200_000]);
  assert.equal(frameUrl(frames[0]), "https://tilecache.rainviewer.com/v2/radar/600/512/{z}/{x}/{y}/2/1_0.png");
});

test("toFrames rejects an unusable manifest instead of showing no rain", () => {
  assert.throws(() => toFrames(manifest([])), /no radar/i);
  assert.throws(() => toFrames({}), /no radar/i);
  assert.throws(() => toFrames({ ...manifest([at(1)]), host: "http://evil.example" }), /host/i);
});

test("playback wraps from the newest frame to the oldest", () => {
  assert.equal(nextIndex(0, 13), 1);
  assert.equal(nextIndex(12, 13), 0);
  assert.equal(nextIndex(0, 1), 0);
});

test("a refresh follows the newest frame, or keeps the time being viewed", () => {
  const before = toFrames(manifest([at(600), at(1200), at(1800)]));
  const after = toFrames(manifest([at(1200), at(1800), at(2400)]));
  assert.equal(keepPlace(before, 2, after), 2, "was on newest, moves to the new newest");
  assert.equal(keepPlace(before, 1, after), 0, "same moment, new position");
  assert.equal(keepPlace(before, 0, after), 0, "expired moment falls to the oldest");
  assert.equal(keepPlace([], 0, after), 2, "first load starts on the newest");
});

test("frameLabel gives Manila time and age", () => {
  const time = Date.UTC(2026, 11, 14, 6, 40);
  assert.deepEqual(frameLabel({ time }, time + 12 * 60_000), { time: "14:40", age: "12 min ago" });
});
