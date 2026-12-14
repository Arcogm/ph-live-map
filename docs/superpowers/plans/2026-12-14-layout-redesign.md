# Layout redesign (Step 1): design and plan

2026-12-14 · Design approved in chat · Executed inline

**Goal:** earthquakes are the first thing a visitor reads, and no detail can open off-screen.

## Why

Reviewed at 1440x900 and 375x812: the weather popup opened 374 px above the
viewport (pan clamp beats popup auto-pan), the quake list sat below the fold,
the land mask cut city labels, phone controls overlapped, the empty search
listbox was always visible, and credits were shown twice.

## Approaches

1. **One panel, list and detail views (picked).** Details replace the list with
   a Back button. Cannot be clipped; one layout for desktop and phone.
2. Keep popups, relax the pan clamp. Smaller diff, but a 586 px popup still
   covers the map and barely fits a phone.
3. Second panel on the right for details. Covers the eastern sea, where most
   offshore quakes are.

## Decisions

- Panel order: brand and live state, search, time and magnitude chips, summary,
  list, layer toggles.
- Phone: bottom sheet, always peeking with the latest quake; drag or tap to open.
- The map frames the country in the space the panel leaves free.
- Own city labels below zoom 10; Esri labels from zoom 10, drawn above the mask
  and only for tiles that contain Philippine land.
- Sea is navy, panels neutral. Circle opacity falls with age.
- Legend, scale, and one attribution line are map controls.
- Chip selection is neutral, so blue on the map only ever means "under M 4.5".

## Constraints

Vanilla JS + Leaflet, no new dependency, no key, no backend. Only Philippine
territory visible at any zoom. AA contrast, 24 px targets, keyboard operable,
reduced motion respected. Failed refresh keeps the last good data.

## Review focus

- Changing the window mid-request must not be dropped or overwritten.
- A failed window change must not label old data with the new window.
- "24h" must not list quakes older than 24 hours (USGS start is day-granular).
- Places without the "N km DIR of" form, and unknown magnitudes or times.
- Rotating a phone or resizing across the breakpoint with the sheet collapsed.

## Tasks

1. Pure logic, test first: `placeParts`, `summaryLine`, `quakeOpacity`
   (`ui/`), `withinWindow` (`layers/quake-data.js`), `tileHasLand`
   (`layers/philippines-geo.js`), `visibleCities` (`data/cities.js`),
   `settleSheet` (`ui/sheet.js`). `npm test` passes.
2. Panel, detail view, sheet: `index.html`, `ui/panel.js`, `ui/sheet.js`,
   `ui/quake-detail.js`, `layers/weather.js`, `styles.css`.
3. Map: `layers/labels.js`, `layers/earthquakes.js`, `main.js`.
4. Browser check: desktop, phone, keyboard, forced failure. Then docs.
