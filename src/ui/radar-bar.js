import { frameLabel } from "../layers/radar-data.js";

/**
 * Playback controls for the rain radar, bound to the markup in index.html.
 * Returns `render(snapshot)` for the radar's `onChange`.
 */
export function mountRadarBar({ onTogglePlay, onSeek, onRetry }) {
  const byId = (id) => document.getElementById(id);
  const bar = byId("radar-bar");
  const play = byId("radar-play");
  const slider = byId("radar-slider");
  const timeEl = byId("radar-time");
  const player = byId("radar-player");
  const message = byId("radar-message");
  const messageText = byId("radar-message-text");
  const retry = byId("radar-retry");

  play.addEventListener("click", () => onTogglePlay());
  slider.addEventListener("input", () => onSeek(Number(slider.value)));
  retry.addEventListener("click", () => onRetry());

  return function render({ on, status, playing, index, count, frame, frameState }) {
    bar.hidden = !on;
    if (!on) return;

    const ready = status === "ready";
    player.hidden = !ready;
    const failed = status === "error" || (ready && frameState === "failed" && !playing);
    message.hidden = ready && !failed;
    retry.hidden = !failed;
    const text =
      status === "error"
        ? "Couldn't load the rain radar."
        : failed
          ? "Part of this radar image didn't load."
          : "Loading rain radar…";
    if (messageText.textContent !== text) messageText.textContent = text;
    if (!ready) return;

    play.classList.toggle("is-playing", playing);
    play.setAttribute("aria-label", playing ? "Pause" : "Play the last two hours");
    slider.max = String(count - 1);
    slider.value = String(index);
    const { time, age } = frameLabel(frame);
    slider.setAttribute("aria-valuetext", `${time}, ${age}`);
    slider.style.setProperty("--done", `${count > 1 ? (index / (count - 1)) * 100 : 100}%`);
    timeEl.replaceChildren(time, Object.assign(document.createElement("span"), { textContent: age }));
    timeEl.classList.toggle("is-loading", frameState === "loading");
  };
}
