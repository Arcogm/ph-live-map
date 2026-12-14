import { formatManila } from "./format.js";

const DAY_MS = 86_400_000;
const ARRIVING = 0.95;
const SETTLED = 0.35;
const PULSE = 0.8; // extra size on arrival
// Shares of the window, so every window plays at the same pace.
const DIM_OVER = 0.12;
const PULSE_OVER = 0.03;

const dayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", day: "numeric", month: "short" });

/** The quakes a replay ending at `end` can place in time, oldest first. */
export const replaySet = (quakes, end = Infinity) =>
  quakes.filter((quake) => quake.time != null && quake.time <= end).sort((a, b) => a.time - b.time);

/**
 * How a quake looks when the replay clock reads `time`: null before it
 * happens, then bright and oversized, settling to dim at its real size.
 */
export function replayLook(quake, time, windowDays) {
  const age = (time - quake.time) / (windowDays * DAY_MS);
  if (age < 0) return null;
  const dim = Math.min(1, age / DIM_OVER);
  const settle = Math.min(1, age / PULSE_OVER);
  return {
    opacity: Number((ARRIVING - (ARRIVING - SETTLED) * dim).toFixed(3)),
    scale: Number((1 + PULSE * (1 - settle)).toFixed(3)),
  };
}

/** "28 Nov", or "14:00" when the whole window is a day. */
export const replayLabel = (time, windowDays) => (windowDays === 1 ? formatManila(time) : dayFormat.format(time));
