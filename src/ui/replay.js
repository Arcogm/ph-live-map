import { replayLabel, replaySet } from "./replay-data.js";

const DURATION_MS = 15_000;
const STEPS = 1000; // slider resolution
const MAX_FRAME_MS = 100; // a stalled or hidden tab resumes, it does not jump

/**
 * The earthquake replay: a clock that runs across the time window, and its
 * controls. `onTime` gets the clock on every change, and null when it closes.
 */
export function mountReplay({ onTime, onOpen, onClose }) {
  const byId = (id) => document.getElementById(id);
  const bar = byId("replay-bar");
  const play = byId("replay-play");
  const slider = byId("replay-slider");
  const timeEl = byId("replay-time");

  let quakes = [];
  let windowDays = 0;
  let start = 0;
  let end = 0;
  let progress = 0; // 0 to 1
  let playing = false;
  let frame = null;
  let last = 0;

  function render() {
    const time = start + (end - start) * progress;
    const count = quakes.filter((quake) => quake.time <= time).length;
    const label = replayLabel(time, windowDays);
    const tally = `${count} of ${quakes.length}`;
    slider.value = String(Math.round(progress * STEPS));
    slider.style.setProperty("--done", `${progress * 100}%`);
    slider.setAttribute("aria-valuetext", `${label}, ${tally} earthquakes`);
    timeEl.replaceChildren(label, Object.assign(document.createElement("span"), { textContent: tally }));
    play.classList.toggle("is-playing", playing);
    play.setAttribute("aria-label", playing ? "Pause" : "Play");
    onTime(time);
  }

  function tick(now) {
    progress = Math.min(1, progress + Math.min(now - last, MAX_FRAME_MS) / DURATION_MS);
    last = now;
    if (progress === 1) playing = false;
    else frame = requestAnimationFrame(tick);
    render();
  }

  function setPlaying(next) {
    cancelAnimationFrame(frame);
    playing = next;
    if (playing) {
      if (progress === 1) progress = 0;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    render();
  }

  const isOpen = () => !bar.hidden;

  function close() {
    if (!isOpen()) return;
    cancelAnimationFrame(frame);
    playing = false;
    bar.hidden = true;
    onTime(null);
    onClose?.();
  }

  play.addEventListener("click", () => setPlaying(!playing));
  byId("replay-close").addEventListener("click", close);
  slider.max = String(STEPS);
  slider.addEventListener("input", () => {
    progress = Number(slider.value) / STEPS;
    setPlaying(false);
  });

  return {
    isOpen,
    close,

    pause() {
      if (isOpen() && playing) setPlaying(false);
    },

    /** Play `list` from the start of the window to now. */
    start(list, days) {
      windowDays = days;
      end = Date.now();
      start = end - days * 86_400_000;
      quakes = replaySet(list, end);
      progress = 0;
      bar.hidden = false;
      onOpen?.();
      setPlaying(true);
      play.focus({ preventScroll: true });
    },

    /** Keep the tally right when the filter or the data changes. */
    setQuakes(list) {
      if (!isOpen()) return;
      quakes = replaySet(list, end); // newer ones would never be reached
      render();
    },
  };
}
