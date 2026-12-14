# Quake details (Step 2): design and plan

2026-12-14 · Scope agreed in chat · Executed inline

**Goal:** opening a quake answers "did this affect people?"

## What USGS really has (probed 14 Dec 2026)

Of 37 quakes in 30 days, 2 had a shaking estimate (ShakeMap + PAGER) and 4 had
felt reports. `felt`, `cdi`, and `mmi` are already in the list feed. City
intensities, population exposure, and the ShakeMap image need the per-event
query plus three product files; all are CORS-open and keyless.

## Approaches

1. **Feed fields for everyone, per-event fetch only when `mmi` is set
   (picked).** Most quakes open instantly with no extra request.
2. Fetch details for every opened quake. Simpler rule, but a spinner that
   usually ends in "nothing here".
3. Link out to USGS only. No work, no answer.

## Decisions

- Order: shaking and felt reports, then nearest cities, then time and depth.
- Say so plainly when USGS has neither an estimate nor reports.
- "Nearest cities" is measured from our own city list to the epicenter. The
  list grows to 49; the new ones are also labelled from zoom 8.5.
- Cities with the strongest shaking: towns of 50,000+ when there are at least
  three, else whatever PAGER lists. Wording marks these as estimates.
- The ShakeMap image sits under the land mask, only while its quake is open.
  USGS intensity colors appear only with it, next to a key.
- Loading, error, and retry affect this section only.

## Not included

Moment tensors, faults, landslide models, historical comparisons.

## Tasks

1. Test first: `nearestCities` (`utils/geo.js`), `intensity`
   (`ui/intensity.js`), `toImpact`, `exposureLine`, `strongestCities`
   (`layers/quake-impact.js`), new `toQuake` fields.
2. `ui/quake-impact.js` section, `layers/shakemap.js` overlay, wiring.
3. Browser check with a quiet quake, a felt one, and one with a ShakeMap;
   failed fetch; leaving mid-load. Then docs.
