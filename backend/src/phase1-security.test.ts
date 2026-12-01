import test from "node:test";
import assert from "node:assert/strict";
import { createSharedRateLimiter, clearMemoryRateLimits } from "./rateLimit.js";
import { createAccessToken, requireAuth } from "./auth.js";

function createMockRes() {
  const headers = new Map<string, string>();
  const state: {
    statusCode: number;
    body: unknown;
    locals: Record<string, unknown>;
  } = {
    statusCode: 200,
    body: undefined,
    locals: {}
  };

  const res = {
    locals: state.locals,
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
    },
    getHeader(name: string) {
      return headers.get(name.toLowerCase());
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.body = payload;
      return res;
    }
  };

  return { res, state };
}

test("rate limiter returns 429 and Retry-After when limit is exceeded", async () => {
  clearMemoryRateLimits();
  const limiter = createSharedRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    keyPrefix: "test-api",
    keyResolver: () => "user-a"
  });

  const req = { headers: {}, ip: "127.0.0.1" } as never;

  for (let i = 0; i < 2; i += 1) {
    const { res, state } = createMockRes();
    let called = false;
    await limiter(req, res as never, () => {
      called = true;
    });
    assert.equal(called, true);
    assert.equal(state.statusCode, 200);
  }

  const { res, state } = createMockRes();
  let blockedCalled = false;
  await limiter(req, res as never, () => {
    blockedCalled = true;
  });
  assert.equal(blockedCalled, false);
  assert.equal(state.statusCode, 429);
  assert.ok(Number(res.getHeader("Retry-After")) >= 1);
});

test("requireAuth extracts verified userId strictly from JWT subject", async () => {
  process.env.GOOGLE_WEB_CLIENT_ID = "test-google-client-id";
  process.env.JWT_ACCESS_SECRET = "0123456789abcdef0123456789abcdef";

  const tokenForUserA = await createAccessToken("user-a", "a@example.com");
  const req = {
    headers: { authorization: `Bearer ${tokenForUserA}` },
    body: { userId: "user-b" }
  } as never;

  const { res, state } = createMockRes();
  let nextCalled = false;
  await requireAuth(req, res as never, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(state.locals.userId, "user-a");
  assert.notEqual(state.locals.userId, "user-b");
});
