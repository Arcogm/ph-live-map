import { test } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_TIMEOUT_MS, fetchWithTimeout } from "../src/utils/http.js";

test("a fast response is returned untouched", async () => {
  const ok = { ok: true, status: 200 };
  const fetchImpl = async () => ok;
  const response = await fetchWithTimeout("https://example.test/", { fetchImpl });
  assert.equal(response, ok);
});

test("a hung request aborts at the timeout with a TimeoutError", async () => {
  // Never resolves on its own; only the abort signal ends it.
  const fetchImpl = (url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("aborted")));
    });

  await assert.rejects(
    () => fetchWithTimeout("https://example.test/", { fetchImpl, timeoutMs: 5 }),
    (error) => error.name === "TimeoutError" && /timed out after 5 ms/.test(error.message),
  );
});

test("a network failure is rethrown as-is, not relabelled a timeout", async () => {
  const boom = new Error("network down");
  const fetchImpl = async () => {
    throw boom;
  };
  await assert.rejects(() => fetchWithTimeout("https://example.test/", { fetchImpl }), (error) => error === boom);
});

test("the default timeout is ten seconds", () => {
  assert.equal(DEFAULT_TIMEOUT_MS, 10_000);
});
