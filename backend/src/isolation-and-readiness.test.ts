import test from "node:test";
import assert from "node:assert/strict";
import { createSharedRateLimiter, clearMemoryRateLimits } from "./rateLimit.js";
import { createAccessToken, requireAuth } from "./auth.js";

test("distinct users have isolated rate limit counters", async () => {
  clearMemoryRateLimits();
  const limiter = createSharedRateLimiter({
    windowMs: 60_000,
    maxRequests: 1,
    keyPrefix: "iso-test",
    keyResolver: (req) => String((req as { headers: Record<string, string> }).headers["x-test-user"] || "anon")
  });

  const reqA = { headers: { "x-test-user": "user-a" }, ip: "127.0.0.1" } as never;
  const reqB = { headers: { "x-test-user": "user-b" }, ip: "127.0.0.1" } as never;

  const resOk = {
    setHeader() {},
    status() { return this; },
    json() { return this; }
  };

  let passedA = false;
  await limiter(reqA, resOk as never, () => { passedA = true; });
  assert.equal(passedA, true);

  let passedB = false;
  await limiter(reqB, resOk as never, () => { passedB = true; });
  assert.equal(passedB, true);

  let blockedStatus = 200;
  const resBlocked = {
    setHeader() {},
    status(code: number) { blockedStatus = code; return this; },
    json() { return this; }
  };
  await limiter(reqA, resBlocked as never, () => {});
  assert.equal(blockedStatus, 429);
});

test("requireAuth rejects forged body userId and binds res.locals.userId to token subject", async () => {
  process.env.GOOGLE_WEB_CLIENT_ID = "test-google-client-id";
  process.env.JWT_ACCESS_SECRET = "0123456789abcdef0123456789abcdef";

  const tokenB = await createAccessToken("user-b", "b@example.com");
  const req = {
    headers: { authorization: `Bearer ${tokenB}` },
    body: { userId: "user-a", documentId: "doc-a-1" }
  } as never;

  const locals: Record<string, unknown> = {};
  const res = {
    locals,
    status() { return this; },
    json() { return this; }
  };

  let nextCalled = false;
  await requireAuth(req, res as never, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(locals.userId, "user-b");
  assert.notEqual(locals.userId, "user-a");
});
