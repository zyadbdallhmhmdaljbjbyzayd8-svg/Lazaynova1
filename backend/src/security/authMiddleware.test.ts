import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import { SignJWT } from "jose";
import { requireAuth } from "../auth.js";

const secretText = "test-only-secret-that-is-never-used-outside-tests";
const secret = new TextEncoder().encode(secretText);
const app = express();
app.get("/protected", requireAuth, (_req, res) => {
  res.json({ userId: res.locals.userId });
});

const server = app.listen(0, "127.0.0.1");

after(() => new Promise<void>((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

async function request(path: string, token?: string) {
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return fetch(`http://127.0.0.1:${address.port}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

async function signedToken(subject?: string, expiresIn = "1m", signingSecret = secret) {
  const jwt = new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn);

  if (subject) jwt.setSubject(subject);
  return jwt.sign(signingSecret);
}

test("accepts a valid signed access token and exposes only its subject", async () => {
  process.env.GOOGLE_WEB_CLIENT_ID = "test-client-id";
  process.env.JWT_ACCESS_SECRET = secretText;

  const response = await request("/protected", await signedToken("user-test-1"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { userId: "user-test-1" });
});

test("rejects invalid, expired, and subject-less access tokens", async () => {
  process.env.GOOGLE_WEB_CLIENT_ID = "test-client-id";
  process.env.JWT_ACCESS_SECRET = secretText;

  const invalid = await request(
    "/protected",
    await signedToken("user-test-1", "1m", new TextEncoder().encode("wrong-test-secret"))
  );
  assert.equal(invalid.status, 401);

  const expired = await request("/protected", await signedToken("user-test-1", "0s"));
  assert.equal(expired.status, 401);

  const missingSubject = await request("/protected", await signedToken());
  assert.equal(missingSubject.status, 401);
});

test("fails closed with service unavailable when auth configuration is missing", async () => {
  delete process.env.GOOGLE_WEB_CLIENT_ID;
  delete process.env.JWT_ACCESS_SECRET;

  const response = await request("/protected", await signedToken("user-test-1"));
  assert.equal(response.status, 503);
});
