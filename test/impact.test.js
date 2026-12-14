import { test } from "node:test";
import assert from "node:assert/strict";

import { toImpact, exposureLine, strongestCities } from "../src/layers/quake-impact.js";
import { buildDetailUrl } from "../src/layers/quake-data.js";
import { intensity } from "../src/ui/intensity.js";
import { feltLine } from "../src/ui/quake-impact.js";
import { nearestCities } from "../src/utils/geo.js";

const city = (name, mmi, pop) => ({ name, mmi, pop });

test("intensity rounds to the USGS level and names it", () => {
  assert.equal(intensity(4.875).text, "Moderate (V)");
  assert.equal(intensity(8.755).text, "Violent (IX)");
  assert.equal(intensity(1).text, "Not felt (I)");
  assert.equal(intensity(10.4).text, "Extreme (X)");
  assert.equal(intensity(0.2).text, "Not felt (I)");
  assert.equal(intensity(null), null);
});

test("nearestCities sorts by real distance", () => {
  const list = [
    { name: "Manila", lat: 14.6, lon: 120.98 },
    { name: "Cebu", lat: 10.32, lon: 123.89 },
    { name: "Davao", lat: 7.07, lon: 125.61 },
  ];
  const near = nearestCities({ lat: 7.5, lon: 126 }, list, 2);
  assert.deepEqual(near.map((c) => c.name), ["Davao", "Cebu"]);
  assert.ok(Math.abs(near[0].km - 64) <= 2, `${near[0].km} km`);
  // Manila to Cebu is about 570 km.
  const apart = nearestCities(list[0], [list[1]], 1)[0].km;
  assert.ok(Math.abs(apart - 572) <= 10, `${apart} km`);
});

test("strongestCities prefers towns people know, sorted by shaking", () => {
  const list = [city("Hamlet", 8, 900), city("B", 7, 60_000), city("A", 7.5, 90_000), city("C", 6, 50_000)];
  assert.deepEqual(strongestCities(list).map((c) => c.name), ["A", "B", "C"]);
});

test("strongestCities falls back to small towns in a remote area", () => {
  const list = [city("Dapa", 4.3, 29_006), city("General Luna", 4.6, 22_853), city("Big", 3, 80_000)];
  assert.deepEqual(strongestCities(list).map((c) => c.name), ["General Luna", "Dapa", "Big"]);
  assert.deepEqual(strongestCities([city("X", null, 5)]), []);
  assert.deepEqual(strongestCities(undefined), []);
});

test("exposureLine reports the strongest level that reached many people", () => {
  assert.equal(
    exposureLine([0, 0, 64965, 11098295, 7179162, 5930053, 2919071, 1404889, 9618, 0]),
    "An estimated 10 million people had strong shaking or more.",
  );
  assert.equal(
    exposureLine([0, 0, 357158, 1045326, 29986, 0, 0, 0, 0, 0]),
    "An estimated 30,000 people had moderate shaking or more.",
  );
  assert.equal(exposureLine([0, 5000, 0, 0, 0, 0, 0, 0, 0, 0]), null);
  assert.equal(exposureLine(undefined), null);
});

test("feltLine counts people, not reports in the abstract", () => {
  assert.equal(feltLine({ felt: 651, cdi: 9.1 }), "651 people told USGS they felt it. Strongest report: violent (IX).");
  assert.equal(feltLine({ felt: 1, cdi: null }), "1 person told USGS they felt it.");
  assert.equal(feltLine({ felt: null, cdi: null }), null);
  assert.equal(feltLine({ felt: 0, cdi: 0 }), null);
});

test("toImpact places the ShakeMap image and tolerates missing products", () => {
  const info = {
    output: { map_information: { min: { longitude: "125.35", latitude: "8.959" }, max: { longitude: "127.185", latitude: "10.767" } } },
  };
  const impact = toImpact({ imageUrl: "https://x/i.png", info, cities: { all_cities: [city("A", 5, 60_000)] }, exposures: null });
  assert.deepEqual(impact.overlay, { url: "https://x/i.png", bounds: [[8.959, 125.35], [10.767, 127.185]] });
  assert.equal(impact.cities.length, 1);
  assert.equal(impact.exposure, null);

  const empty = toImpact({ imageUrl: null, info: null, cities: null, exposures: null });
  assert.deepEqual(empty, { overlay: null, cities: [], exposure: null });
  // Bounds that do not parse must not put an image at 0,0.
  assert.equal(toImpact({ imageUrl: "https://x/i.png", info: {}, cities: null, exposures: null }).overlay, null);
});

test("the detail url asks for one event", () => {
  const url = new URL(buildDetailUrl("us7000tyek"));
  assert.equal(url.searchParams.get("eventid"), "us7000tyek");
  assert.equal(url.searchParams.get("format"), "geojson");
});
