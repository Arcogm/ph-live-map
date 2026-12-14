import { inCoverage } from "./geo.js";

const TIMEOUT_MS = 10_000;
const REUSE_MS = 5 * 60 * 1000;

const MESSAGES = {
  1: "Location is blocked for this site. Allow it in your browser settings, or search for a city.",
  2: "Your device couldn't find its location. Search for a city instead.",
  3: "Finding your location took too long. Try again, or search for a city.",
};

/** About 1 km: plenty for weather and distances, and less to give away. */
const coarse = (degrees) => Math.round(degrees * 100) / 100;

/**
 * The visitor's position as { lat, lon }, rounded before anything else sees
 * it. Rejects with a message that can be shown as it is.
 */
export function locate(geolocation = globalThis.navigator?.geolocation) {
  return new Promise((resolve, reject) => {
    if (!geolocation) {
      reject(new Error(MESSAGES[2]));
      return;
    }
    geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coarse(coords.latitude), lon: coarse(coords.longitude) };
        if (inCoverage(point)) resolve(point);
        else reject(new Error("You seem to be outside the Philippines. Search for a city instead."));
      },
      ({ code }) => reject(new Error(MESSAGES[code] ?? MESSAGES[2])),
      { timeout: TIMEOUT_MS, maximumAge: REUSE_MS },
    );
  });
}
