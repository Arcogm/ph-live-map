/** Spinner plus message for a section that is still loading. */
export function loadingContent(message) {
  const row = document.createElement("p");
  row.className = "status-loading";
  row.setAttribute("role", "status");
  const spin = document.createElement("span");
  spin.className = "spinner";
  spin.setAttribute("aria-hidden", "true");
  row.append(spin, message);
  return row;
}

/** Message plus retry for a section that failed to load. */
export function errorContent(message, onRetry) {
  const wrap = document.createElement("div");
  wrap.className = "status is-error";
  wrap.setAttribute("role", "alert");
  const text = document.createElement("p");
  text.textContent = message;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "button";
  retry.textContent = "Try again";
  retry.addEventListener("click", onRetry);
  wrap.append(text, retry);
  return wrap;
}
