// Rebuild src/data/philippines.geo.json from Natural Earth 1:10m countries.
//
//   node tools/build-philippines.mjs /path/to/ne_10m_admin_0_countries.geojson
//
// Natural Earth is public domain (naturalearthdata.com). We keep only the
// Philippines feature, drop islets too small to see, and simplify each ring so
// the mask stays a small file that ships in the bundle instead of being
// fetched from a third party at runtime.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE =
  process.argv[2] ??
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson";
const OUT = fileURLToPath(new URL("../src/data/philippines.geo.json", import.meta.url));

// Overridable for experimenting: TOLERANCE=0.006 MIN_AREA=0.001 PRECISION=1000
const TOLERANCE = Number(process.env.TOLERANCE ?? 0.004); // degrees; ~450 m at 0.004
const MIN_AREA = Number(process.env.MIN_AREA ?? 0.0006); // square degrees; drops specks under ~7 km²
const PRECISION = Number(process.env.PRECISION ?? 10000); // 4 decimals, ~11 m

const source = SOURCE.startsWith("http")
  ? JSON.parse(await (await fetch(SOURCE)).text())
  : JSON.parse(readFileSync(SOURCE, "utf8"));

const feature = source.features.find(
  (f) => f.properties?.ISO_A3 === "PHL" || f.properties?.ADM0_A3 === "PHL",
);
if (!feature) throw new Error("Philippines feature not found in the source GeoJSON");

/** Planar ring area in square degrees (sign ignored). */
function ringArea(ring) {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(area / 2);
}

/** Perpendicular distance in degrees, with longitude scaled for latitude. */
function distance(point, start, end) {
  const scale = Math.cos((point[1] * Math.PI) / 180) || 1;
  const px = (point[0] - start[0]) * scale;
  const py = point[1] - start[1];
  const dx = (end[0] - start[0]) * scale;
  const dy = end[1] - start[1];
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(px, py);
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / length));
  return Math.hypot(px - t * dx, py - t * dy);
}

/** Douglas–Peucker, iterative so deep island chains cannot blow the stack. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let index = -1;
    let farthest = tolerance;
    for (let i = first + 1; i < last; i++) {
      const d = distance(points[i], points[first], points[last]);
      if (d > farthest) {
        farthest = d;
        index = i;
      }
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  return points.filter((_, i) => keep[i]);
}

function round(ring) {
  const seen = new Set();
  const out = [];
  for (const [lon, lat] of ring) {
    const point = [Math.round(lon * PRECISION) / PRECISION, Math.round(lat * PRECISION) / PRECISION];
    const key = `${point[0]},${point[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(point);
  }
  if (out.length < 3) return null;
  const [first, last] = [out[0], out[out.length - 1]];
  if (first[0] !== last[0] || first[1] !== last[1]) out.push([first[0], first[1]]);
  return out.length >= 4 ? out : null;
}

const polygons = (feature.geometry.type === "Polygon"
  ? [feature.geometry.coordinates]
  : feature.geometry.coordinates
)
  .map((rings) => {
    const [outer, ...holes] = rings;
    if (ringArea(outer) < MIN_AREA) return null;
    const simplified = simplify(outer, TOLERANCE);
    const rounded = round(simplified);
    if (!rounded) return null;
    return [rounded, ...holes.map(round).filter(Boolean)];
  })
  .filter(Boolean)
  .sort((a, b) => ringArea(b[0]) - ringArea(a[0]));

const points = polygons.flat(2);
const bounds = points.reduce(
  (box, [lon, lat]) => [
    Math.min(box[0], lon),
    Math.min(box[1], lat),
    Math.max(box[2], lon),
    Math.max(box[3], lat),
  ],
  [Infinity, Infinity, -Infinity, -Infinity],
);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify({
    type: "Feature",
    properties: {
      name: "Philippines",
      source: "Natural Earth 1:10m admin 0 countries (public domain)",
      bounds,
    },
    geometry: { type: "MultiPolygon", coordinates: polygons },
  }),
);

const total = points.length;
console.log(
  `wrote ${OUT}\n` +
    `${polygons.length} islands, ${total} points, bounds ${bounds.map((n) => n.toFixed(2)).join(", ")}`,
);
