import assert from "node:assert/strict";
const { hashPassword, verifyPassword, signJwt, verifyJwt, createApiKey, sha256Hex, redact } = globalThis.__lz.mod("security/auth.js");

globalThis.__test("scrypt password hashes verify and reject wrong passwords", () => {
  const hash = hashPassword("correct-horse-battery");
  assert.match(hash, /^scrypt\$16384\$8\$1\$/);
  assert.equal(verifyPassword("correct-horse-battery", hash), true);
  assert.equal(verifyPassword("wrong-password-value", hash), false);
  assert.notEqual(hashPassword("same-input-value"), hashPassword("same-input-value"));
});

globalThis.__test("short passwords are refused", () => {
  assert.throws(() => hashPassword("short"), /at least 8/);
});

globalThis.__test("JWT round-trips and rejects tampering, expiry and wrong alg", () => {
  const token = signJwt({ sub: "usr_1", email: "a@b.c", role: "admin" }, 60);
  const good = verifyJwt(token);
  assert.equal(good.valid, true);
  assert.equal(good.claims.sub, "usr_1");
  const [h, b, s] = token.split(".");
  assert.equal(verifyJwt(`${h}.${b}.AAAA`).valid, false);
  const forged = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  assert.equal(verifyJwt(`${forged}.${b}.${s}`).valid, false);
  const expired = signJwt({ sub: "usr_2", email: "a@b.c", role: "operator" }, -10);
  const bad = verifyJwt(expired);
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, "expired");
});

globalThis.__test("API keys are hashed, prefixed and redactable", () => {
  const key = createApiKey();
  assert.match(key.plaintext, /^lzn_/);
  assert.equal(key.prefix, key.plaintext.slice(0, 12));
  assert.equal(key.hash, sha256Hex(key.plaintext));
  assert.notEqual(createApiKey().plaintext, key.plaintext);
  assert.ok(!redact(key.plaintext).includes(key.plaintext.slice(12)));
});
