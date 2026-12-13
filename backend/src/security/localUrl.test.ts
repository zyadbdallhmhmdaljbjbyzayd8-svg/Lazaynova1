import test from "node:test";
import assert from "node:assert/strict";
import { requireLoopbackHttpBaseUrl } from "./localUrl.js";

test("accepts the configured local service URLs", () => {
  assert.equal(
    requireLoopbackHttpBaseUrl(
      "http://127.0.0.1:8788",
      "L3_URL"
    ),
    "http://127.0.0.1:8788"
  );

  assert.equal(
    requireLoopbackHttpBaseUrl(
      "http://127.0.0.1:8787/",
      "API_URL"
    ),
    "http://127.0.0.1:8787"
  );

  assert.equal(
    requireLoopbackHttpBaseUrl(
      "http://localhost:8080/v1",
      "LOCAL_LLM_URL",
      "/v1"
    ),
    "http://localhost:8080/v1"
  );
});

test("rejects external hosts and non-HTTP protocols", () => {
  assert.throws(() =>
    requireLoopbackHttpBaseUrl("https://example.com", "TEST")
  );

  assert.throws(() =>
    requireLoopbackHttpBaseUrl("http://example.com", "TEST")
  );

  assert.throws(() =>
    requireLoopbackHttpBaseUrl("file:///tmp/test", "TEST")
  );
});

test("rejects credentials, query strings, fragments, and unexpected paths", () => {
  assert.throws(() =>
    requireLoopbackHttpBaseUrl(
      "http://user:pass@127.0.0.1:8788",
      "TEST"
    )
  );

  assert.throws(() =>
    requireLoopbackHttpBaseUrl(
      "http://127.0.0.1:8788/?target=example.com",
      "TEST"
    )
  );

  assert.throws(() =>
    requireLoopbackHttpBaseUrl(
      "http://127.0.0.1:8788/#fragment",
      "TEST"
    )
  );

  assert.throws(() =>
    requireLoopbackHttpBaseUrl(
      "http://127.0.0.1:8788/other",
      "TEST"
    )
  );
});
