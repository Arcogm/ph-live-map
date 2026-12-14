import { formatManila, relativeTime } from "../ui/format.js";
import { fetchWithTimeout } from "../utils/http.js";

const MANIFEST_URL = "https://api.rainviewer.com/public/weather-maps.json";

/**
 * RainViewer manifest -> frames, oldest first, as { time (ms), base }. Throws
 * when there is nothing to show: an empty radar must not look like clear skies.
 */
export function toFrames(manifest) {
  const past = manifest?.radar?.past ?? [];
  if (!past.length) throw new Error("RainViewer returned no radar frames");
  const { protocol, hostname } = new URL(manifest.host);
  if (protocol !== "https:" || !hostname.endsWith(".rainviewer.com")) {
    throw new Error(`Unexpected radar host: ${manifest.host}`);
  }
  return past
    .map(({ time, path }) => ({ time: time * 1000, base: manifest.host + path }))
    .sort((a, b) => a.time - b.time);
}

/** 512 px tiles, color scheme 2 (the only one left), smoothed, no snow colors. */
export const frameUrl = (frame) => `${frame.base}/512/{z}/{x}/{y}/2/1_0.png`;

/** Tiles that are black where no radar reaches and clear where one does. */
export const coverageUrl = (frame) => `${new URL(frame.base).origin}/v2/coverage/0/512/{z}/{x}/{y}/0/0_0.png`;

export const nextIndex = (index, count) => (index + 1) % count;

/**
 * Where to stand after new frames arrive: still on the newest if that is where
 * the visitor was, otherwise on the same moment (or the oldest, once expired).
 */
export function keepPlace(before, index, after) {
  if (!before.length || index === before.length - 1) return after.length - 1;
  return Math.max(
    0,
    after.findIndex((frame) => frame.time === before[index].time),
  );
}

/** { time: "14:40", age: "12 min ago" }, in Manila time. */
export function frameLabel(frame, now = Date.now()) {
  return { time: formatManila(frame.time), age: relativeTime(frame.time, now) };
}

export async function loadFrames() {
  const response = await fetchWithTimeout(MANIFEST_URL);
  if (!response.ok) throw new Error(`RainViewer responded ${response.status}`);
  return toFrames(await response.json());
}
