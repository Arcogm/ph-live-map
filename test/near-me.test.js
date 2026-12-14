import { test } from "node:test";
import assert from "node:assert/strict";

import { nearestQuakes } from "../src/utils/geo.js";
import { locate } from "../src/utils/locate.js";

const at = (latitude, longitude) => ({ getCurrentPosition: (ok) => ok({ coords: { latitude, longitude } }) });
const fails = (code) => ({ getCurrentPosition: (_, bad) => bad({ code }) });

test("locate rounds to about a kilometre", async () => {
  assert.deepEqual(await locate(at(14.599512, 120.984222)), { lat: 14.6, lon: 120.98 });
});

test("locate names what went wrong and what to do", async () => {
  await assert.rejects(locate(fails(1)), /blocked.*browser settings/i);
  await assert.rejects(locate(fails(2)), /couldn't find.*search/i);
  await assert.rejects(locate(fails(3)), /took too long.*try again/i);
  await assert.rejects(locate(undefined), /couldn't find.*search/i);
});

test("locate declines a position outside the Philippines", async () => {
  await assert.rejects(locate(at(1.35, 103.82)), /outside the Philippines/i);
});

test("locate asks once, with a limit on how long it waits", async () => {
  let options;
  await locate({ getCurrentPosition: (ok, _, given) => { options = given; ok({ coords: { latitude: 14, longitude: 121 } }); } });
  assert.ok(options.timeout > 0 && options.timeout <= 15_000);
});

test("nearestQuakes ranks by distance and keeps the quake", () => {
  const quakes = [
    { id: "far", lat: 7, lon: 126 },
    { id: "near", lat: 14.7, lon: 121 },
    { id: "mid", lat: 13, lon: 124 },
  ];
  const near = nearestQuakes({ lat: 14.6, lon: 120.98 }, quakes, 2);
  assert.deepEqual(near.map((n) => n.quake.id), ["near", "mid"]);
  assert.equal(near[0].km, 11);
  assert.equal(near[0].quake, quakes[1]);
  assert.deepEqual(nearestQuakes({ lat: 14, lon: 121 }, []), []);
});
