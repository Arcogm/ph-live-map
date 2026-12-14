// Modified Mercalli levels with the names and colors USGS uses on ShakeMaps,
// so a swatch here matches the shaking drawn on the map.
export const INTENSITY_LEVELS = [
  { roman: "I", label: "Not felt", color: "#ffffff" },
  { roman: "II", label: "Weak", color: "#bfccff" },
  { roman: "III", label: "Weak", color: "#a0e6ff" },
  { roman: "IV", label: "Light", color: "#80ffff" },
  { roman: "V", label: "Moderate", color: "#7aff93" },
  { roman: "VI", label: "Strong", color: "#ffff00" },
  { roman: "VII", label: "Very strong", color: "#ffc800" },
  { roman: "VIII", label: "Severe", color: "#ff9100" },
  { roman: "IX", label: "Violent", color: "#ff0000" },
  { roman: "X", label: "Extreme", color: "#c80000" },
];

/** 4.875 -> { roman: "V", label: "Moderate", color, text: "Moderate (V)" }. */
export function intensity(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  const level = INTENSITY_LEVELS[Math.max(1, Math.min(10, Math.round(value))) - 1];
  return { ...level, text: `${level.label} (${level.roman})` };
}
