# PH Live Map

A small, fast dashboard that shows live earthquakes and click-anywhere weather on a dark map of the Philippines. It is plain JavaScript and Vite on top of Leaflet, with no backend, no accounts, and no API keys. Every state the network can put it in — loading, stale, empty, offline — is shown honestly in the UI.

![PH Live Map: an earthquake list beside a map of the Philippines with earthquake circles](docs/screenshot.png)

![Demo: the 30-day list, an earthquake's shaking map, the weather for Baguio, and the replay](docs/demo.gif)

**Live demo:** https://arcogm.github.io/ph-live-map/

## Features

- **Earthquakes** — USGS events inside a bounding box around the Philippines (lat 4–22, lon 116–128), drawn as circles sized and colored by magnitude, over a selectable **24 h / 7 d / 30 d** window.
- **Earthquakes first** — the panel leads with the count, the strongest quake, and a newest-first list. Picking a quake, in the list or on the map, opens its details in the panel (magnitude, depth, Manila time, coordinates, **PAGER alert** and **tsunami** badges, USGS link) and brings it into view. Circles fade with age, so the newest stand out.
- **Did it affect people?** — each quake shows felt reports and its nearest cities. When USGS has made a shaking estimate, the app also shows how many people it reached, the hardest-hit towns, and the **ShakeMap colored onto Philippine land**. When USGS has nothing, it says so.
- **Near me** — one press shows the three nearest recent earthquakes and the local weather, and adds your distance to every quake's details. The browser asks first. Your position is rounded to about 1 km, kept in memory only, and used for the Open-Meteo request and for loading that part of the map.
- **Replay** — plays the selected time window in 15 seconds, so you can watch a month of earthquakes happen in order. It follows the magnitude filter, and can be paused and scrubbed.
- **Shareable links** — the address always matches the view: time window, magnitude filter, radar, and the open quake or place. Back and Forward step through what you opened, and old quakes still open after they leave the list. "Near you" is never written into a link.
- **Active volcanoes** — triangles for the Philippine volcanoes NASA lists as active, with a direct link to PHIVOLCS for the alert level. The app never states a level itself, because no source it can read keeps one current.
- **Rain radar** — the last two hours of rain in 10-minute steps, with play, pause, and a time slider. Areas no radar reaches (Palawan, for one) are shaded and labelled, so a gap never reads as clear skies.
- **Weather on click** — current temperature, feels-like, rain, and wind for any point you click (Open-Meteo), plus a **12-hour rain strip** and a **7-day forecast**, in the same panel.
- **Place search** — type a city or town ("Manila", "Baguio"), pick from Open-Meteo geocoding results (restricted to `countryCode=PH`), and the map flies there and opens its weather. Full keyboard support (Arrow keys, Enter, Escape), with a five-minute result cache.
- **Philippines only, on the map itself** — the country is framed in the space the panel leaves free, that view is the widest allowed, and a **land mask** paints everything that is not Philippine territory as sea. City labels are the app's own at overview zoom and the basemap's once zoomed in, loaded only for tiles that contain Philippine land.
- **Honest freshness** — data is cached for five minutes; the brand shows Live / Updating / Stale / Offline, and the app keeps the last good data when a refresh fails. Every request has a **10-second timeout**, so a hung socket lands in the normal error state instead of spinning forever.
- **One-tap filters** — 24 h / 7 days / 30 days and All / 4.5+ / 5.5+ / 6.5+. The count respects the filter ("1 of 5 earthquakes, M 6.6"), an empty filter offers **Show all magnitudes**, and a time window that fails to load never relabels the old data.
- **Responsive and keyboard friendly** — on phones the panel is a bottom sheet that always shows the latest quake; drag or tap it open. Every control, including the quake list, is reachable by keyboard, and Escape steps back.
- **Accessible by measurement** — text and secondary chrome pass WCAG AA contrast (guarded by a test), touch targets are at least 24 px, and Lighthouse scores 100 for accessibility and best practices.

## Run it locally

```sh
npm install
npm run dev        # http://localhost:5173/
```

Build and preview the production bundle:

```sh
npm run build
npm run preview
```

Run the tests (pure logic, no network):

```sh
npm test
```

## Deploy

Pushing to `main` deploys `dist/` to GitHub Pages through `.github/workflows/deploy.yml`. Vite sets `base` to `/ph-live-map/` only in CI; local dev stays at `/`. To host under a different path, change that one line in `vite.config.js`.

## Data sources and credits

| Source | Used for | Terms |
| --- | --- | --- |
| [USGS Earthquake Catalog](https://earthquake.usgs.gov/fdsnws/event/1/) | Earthquake layer | Public domain, no key |
| [Open-Meteo](https://open-meteo.com/) | Weather on click | Free for non-commercial use, no key |
| [NASA EONET](https://eonet.gsfc.nasa.gov/) | Active volcanoes | Open data, no key |
| [RainViewer](https://www.rainviewer.com/) | Rain radar | Free for personal and educational use, credit with link required, no key |
| [Natural Earth](https://www.naturalearthdata.com/) | Philippines outline for the land mask | Public domain |
| [Esri Dark Gray Canvas](https://www.esri.com/) | Dark basemap and labels | Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors |
| [Leaflet](https://leafletjs.com/) | Map library | BSD-2-Clause |

USGS is used instead of PHIVOLCS because PHIVOLCS has no clean public API that can be confirmed; the catalogue is global and filtered to the Philippine bounding box. Please keep the attribution in the footer and here if you fork this.

The design doc originally chose CARTO dark tiles. When building, CARTO began watermarking keyless tiles with "API KEY REQUIRED", so the basemap moved to Esri's keyless Dark Gray Canvas (verified 2026-11-27). The switch is two tile URLs in `src/main.js`.

## How it is put together

- `index.html` — page shell, map container, control panel, credits.
- `src/main.js` — map setup and framing, click routing, load and refresh state, and the search → fly → weather wiring.
- `src/layers/philippines-mask.js` — mounts the land mask: one Leaflet polygon whose outer ring covers the view and whose holes are the country's islands, rendered with `fill-rule: evenodd` below the quakes and labels.
- `src/layers/philippines-geo.js` — pure mask geometry: `buildMaskRings()` turns the country GeoJSON into that ring list, `isMasked()` answers "is this point painted", and `tileHasLand()` decides which label tiles load.
- `src/layers/labels.js`, `src/data/cities.js` — city labels above the mask, and the list behind them.
- `src/data/philippines.geo.json` — the country outline itself (Natural Earth 1:10m, public domain, simplified to 4,047 points), committed rather than fetched so the mask works offline and adds no runtime dependency.
- `src/layers/earthquakes.js` — the Leaflet circle layer: size, color, age fade, and selection.
- `src/layers/quake-data.js` — USGS fetch, URL builder, time-window trim, and `toQuake()` model.
- `src/layers/quake-impact.js`, `src/layers/shakemap.js` — per-event USGS products (ShakeMap, PAGER), fetched only when an estimate exists, and the overlay under the land mask.
- `src/layers/radar.js`, `src/layers/radar-data.js`, `src/ui/radar-bar.js` — rain radar frames and playback, the pure frame logic, and the controls.
- `src/layers/volcanoes.js`, `src/layers/volcano-data.js`, `src/ui/volcano-detail.js` — active volcanoes from NASA EONET, their markers, and the detail view.
- `src/layers/weather.js` — click pin and the weather detail: current conditions, 12 h rain strip, 7-day forecast.
- `src/layers/weather-data.js` — request builder, `toWeather()` model (current + daily + hourly), and five-minute cache.
- `src/ui/search.js` — the place-search combobox: debounced input, keyboard (Arrow/Enter/Escape), and result list.
- `src/ui/search-data.js` — geocoding request builder (`countryCode=PH`), `toPlaces()` model, and five-minute cache.
- `src/ui/panel.js` — the panel: filters, quake list, status messages, and switching between list and detail.
- `src/ui/quake-detail.js`, `src/ui/quake-impact.js` — the detail view for one quake, and its shaking, felt-report, and nearest-city section.
- `src/ui/intensity.js` — Mercalli levels with the USGS names and colors.
- `src/ui/sheet.js` — the phone bottom sheet: drag, tap, and keyboard.
- `src/ui/viewport.js` — pure math for keeping a point clear of the panel.
- `src/ui/panel-state.js` — pure panel logic: filtering, summary line, badges, row copy, empty messages.
- `src/ui/replay.js`, `src/ui/replay-data.js` — the replay clock and controls, and the pure timing behind them.
- `src/ui/url-state.js`, `src/ui/share.js` — the view to address mapping (pure), and the share button.
- `src/ui/freshness.js` — the five-minute staleness check and silent background refresh.
- `src/utils/locate.js`, `src/utils/geo.js`, `src/ui/near-you.js` — the visitor's rounded position, distances, and the "Near you" section.
- `src/utils/cache.js` — tiny in-memory TTL cache with an injectable clock.
- `src/utils/http.js` — `fetchWithTimeout` (10 s `AbortController`) shared by both APIs.
- `src/ui/format.js` — pure formatting helpers (Manila time, depth, compass, bins).

Tests live in `test/` (`node --test`), including a contrast guard that reads the CSS tokens, so an inaccessible `--faint` fails CI rather than shipping, a `fetchWithTimeout` test that proves a hung request aborts, a `toWeather` test that pins the daily/hourly forecast mapping, a `search` test that proves the geocoding query is locked to the Philippines, and a `philippines-mask` test that point-tests the mask against the shipped outline — Manila, Cebu, Davao and Palawan must stay visible while Taipei, Ho Chi Minh City, Manado and the surrounding seas must be painted over.

To rebuild `docs/demo.gif` from frame PNGs: `node tools/make-demo-gif.mjs a.png b.png c.png` (no ffmpeg needed).

To rebuild the country outline from Natural Earth: `node tools/build-philippines.mjs` (downloads the public-domain source, keeps the Philippines, drops islets and simplifies). `TOLERANCE`, `MIN_AREA` and `PRECISION` are environment overrides if you want a coarser or finer file.

To regenerate the README screenshot: run `npm run preview`, open it in a headless Chromium with a remote-debugging port, then `node tools/make-screenshot.mjs <url> docs/screenshot.png`. `node tools/ascii-preview.mjs <png>` prints any screenshot as ASCII, which is how the map was checked without opening an image.

## Accessibility notes

All chrome is ordinary buttons, checkboxes, radio buttons, and a standard combobox, so focus and activation come from the browser. Status changes are announced through an `aria-live="polite"` region, and the spinner respects `prefers-reduced-motion`. Earthquake details open from the keyboard through the labelled quake list, focus moves to the detail and returns to the same row on Back; each list row exposes magnitude, place, and relative time as its accessible name. The place search is a real `listbox` combobox: type to query the Philippines, move with Arrow keys, select with Enter, dismiss with Escape, and results are announced through a polite live region. Secondary text uses `--faint`, which clears 4.5:1 on both panel surfaces and the sea (enforced by `test/contrast.test.js`), and credits/footer links have 24 px touch targets. Weather is now reachable without a pointer through place search; clicking the map still works for everyone else.

## What I learned

- Designing failure states first made the happy path simpler: one status object drives the brand, the panel, and the map card, so "offline" never means a blank map.
- A five-minute cache plus visibility checks is enough to feel live without hammering a free API; the interesting part was deciding when data is stale versus merely old.
- A timeout is part of the failure surface, not an afterthought: routing both APIs through one `fetchWithTimeout` turned "spins forever with no retry" into the same error state the rest of the app already handles.
- The number in the status bar is a claim. Making it say "at or above M 6.5 … (5 total)" instead of a flat "5" was a one-function change that removed the most visible lie on the page.
- Free tile providers change their terms without notice. Checking the actual tiles in a browser, not just the docs, caught CARTO's new watermark before it shipped.
- Splitting pure fetch/format logic from Leaflet view code made the whole data layer testable with `node:test` and no DOM — and let me drive a headless browser to prove the badges and window selector without shipping a test dependency.
- "Only the Philippines" is a behavior, not a center point. Clamping the pan box was the obvious half; the other half was pinning the minimum zoom to the level where the box fits, because a wide desktop viewport at a fixed zoom still shows Vietnam and Indonesia. It took a **mask** to finish the job — clamping tells the map where it may look, but the basemap still draws whatever is in frame, so the country is now cut out of a background-colored polygon and everything else is painted over.
- Simplifying geography is a decision about zoom, not taste. A tolerance that looks fine on a 1,300 px desktop is 24 px of drift at the map's maximum zoom, so the outline is generated at the precision the app actually renders rather than by eye — and the generator is checked in so the number is reproducible.
- A rendering test is only as good as its ground truth. The first screenshots "proved" the mask worked while quietly measuring the wrong thing; the check that counted was an A/B diff — screenshot with the mask, screenshot without it, and ask whether every pixel the mask paints is water according to the same GeoJSON the mask is built from.
- Check how often data exists before designing around it. Only 2 of 37 quakes in a month had a shaking estimate, so the detail view had to be useful without one, and most quakes open with no extra request.
- A rate limit is a design input. Ordinary map tiles would have cost about 300 requests to play two hours of radar, against a limit of 100 a minute. One fixed grid of large tiles does it in 57, at any zoom.
- Compare sources before trusting one. On the day volcanoes were added, the Smithsonian's weekly report still had Mayon at alert level 3 while PHIVOLCS had it at 2. The app links to the authority instead of repeating a number that can go stale.
- A combobox that fires on every keystroke is a rate-limit bug waiting to happen, so search debounces, caches result URLs for five minutes, and ignores stale responses with a request id — the same pattern the quake refresh already used.
