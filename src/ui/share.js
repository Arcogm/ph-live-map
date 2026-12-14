/**
 * Hand over a link: the system share sheet on touch devices, the clipboard
 * elsewhere. Resolves to "shared", "copied", "cancelled", or "failed".
 */
export async function shareLink({ title, url }) {
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** A short message that clears itself. Returns `show(text)`. */
export function mountToast(element, duration = 3500) {
  let timer = null;
  return function show(text) {
    clearTimeout(timer);
    element.textContent = text;
    element.classList.add("is-shown");
    timer = setTimeout(() => element.classList.remove("is-shown"), duration);
  };
}
