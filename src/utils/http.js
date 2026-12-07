export const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Fetch with a hard timeout. A hung socket aborts after `timeoutMs` and the
 * caller sees a normal error it can turn into an error state, instead of a
 * promise that never settles.
 */
export async function fetchWithTimeout(url, { timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = fetch, options = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      const timeout = new Error(`Request timed out after ${timeoutMs} ms`);
      timeout.name = "TimeoutError";
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
