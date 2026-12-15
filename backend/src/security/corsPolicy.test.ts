import test from "node:test";
import assert from "node:assert/strict";
import { parseCorsOrigins } from "./corsPolicy.js";

test("requires explicit HTTPS origins in production", () => {
  assert.deepEqual(
    [...parseCorsOrigins("https://app.example.test, https://admin.example.test", "production")],
    ["https://app.example.test", "https://admin.example.test"]
  );
});

test("uses localhost only as the non-production default", () => {
  assert.deepEqual(
    [...parseCorsOrigins(undefined, "development")],
    ["http://localhost:5173"]
  );
});

test("rejects missing, wildcard, and unsafe production origins", () => {
  assert.throws(() => parseCorsOrigins(undefined, "production"));
  assert.throws(() => parseCorsOrigins("*", "production"));
  assert.throws(() => parseCorsOrigins("http://app.example.test", "production"));
  assert.throws(() => parseCorsOrigins("https://app.example.test/path", "production"));
  assert.throws(() => parseCorsOrigins("https://user:pass@app.example.test", "production"));
});
