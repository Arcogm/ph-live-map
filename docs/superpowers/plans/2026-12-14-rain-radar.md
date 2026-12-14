# Rain radar (Step 3): design and plan

2026-12-14 · Scope agreed in chat · Executed inline

**Goal:** see where it is raining now, and how the rain moved over two hours.

## The source (checked 14 Dec 2026)

RainViewer: keyless, CORS-open, personal and educational use, visible credit
with a link required. 13 frames, 10 minutes apart. Zoom 7 at most, one color
scheme, 100 requests per minute per IP. Forecast frames and satellite ended on
1 Jan 2026. Palawan has no radar coverage.

## Approaches

1. **One fixed grid of 512 px tiles at radar zoom 5 (picked).** Four tiles cover
   the country, so all 13 frames cost 52 requests at any map zoom. Soft when
   zoomed far in, which suits radar.
2. Normal tiles per zoom level. Sharper, but about 300 requests to play once on
   a desktop, and again after every zoom. Breaks the limit.
3. Latest frame only. Cheap, but loses the point: where the rain is heading.

## Decisions

- Off by default. A labelled "Rain radar" button sits with the map controls.
- Turning it on loads only the latest frame; the rest load on Play or scrub.
- Playback never starts by itself. Half a second per frame, a pause on the
  newest, then loop. No crossfade: blended frames would show rain that was
  never measured.
- Drawn above the land mask, so rain approaching over the sea is visible. No
  foreign land appears.
- Areas without radar are shaded and named as such. A frame that fails to load
  says so; it never passes for "no rain".
- Opening a quake's shaking map turns the radar off: both use yellow to red.
- New frames are picked up every five minutes while the tab is visible,
  keeping the visitor's place.

## Tasks

1. Test first: `toFrames`, `nextIndex`, `keepPlace`, `frameLabel`
   (`layers/radar-data.js`).
2. `layers/radar.js` (map layers), `ui/radar-bar.js` (controls), wiring, CSS.
3. Browser check: desktop, phone, keyboard, request count, failed manifest,
   failed tiles. Then docs.
