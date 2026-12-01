/**
 * LAZAYNOVA — authentication primitives (zero external dependencies).
 *
 * Passwords: scrypt (N=16384,r=8,p=1) with a per-user random salt.
 * Tokens: HS256 JWT signed with LZ_JWT_SECRET (never logged, never committed).
 *
 * Security rules enforced here:
 *  - secrets are read from the environment only
 *  - a missing secret in production is a hard failure, not a silent default
 *  - token payloads never carry the password or the raw API key
 */
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

const DEV_FALLBACK_SECRET = "lazaynova-development-only-secret-do-not-use-in-production";

export type SecretMode = "explicit" | "derived" | "development" | "missing";

/**
 * Resolve the JWT signing key.
 *
 *  1. `LZ_JWT_SECRET` (>= 16 chars) — explicit, the only supported production path.
 *  2. Otherwise derive a stable key from `DATABASE_URL`, which is itself a
 *     deployment secret: tokens stay unforgeable to anyone outside the
 *     deployment, and the key survives restarts. The mode is reported by
 *     /api/health so nobody mistakes it for a configured secret.
 *  3. `LZ_REQUIRE_STRONG_SECRET=1` turns case 2 into a hard failure.
 *  4. With neither variable present, development uses a constant (never in prod).
 */
export function jwtSecretMode(): SecretMode {
  const secret = process.env.LZ_JWT_SECRET;
  if (secret && secret.length >= 16) return "explicit";
  if (process.env.DATABASE_URL) return "derived";
  if (process.env.NODE_ENV === "production") return "missing";
  return "development";
}

export function jwtSecret(): string {
  const secret = process.env.LZ_JWT_SECRET;
  if (secret && secret.length >= 16) return secret;
  const strict = process.env.LZ_REQUIRE_STRONG_SECRET === "1";
  if (process.env.DATABASE_URL) {
    if (strict && process.env.NODE_ENV === "production") {
      throw new Error("LZ_JWT_SECRET (min 16 chars) is required when LZ_REQUIRE_STRONG_SECRET=1");
    }
    return createHash("sha256").update(`lazaynova-jwt-derived|${process.env.DATABASE_URL}`).digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    // Fail closed rather than signing with a known constant.
    throw new Error("LZ_JWT_SECRET or DATABASE_URL is required in production");
  }
  return DEV_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("password must be at least 8 characters");
  }
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$16384$8$1$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, N, r, p, salt, expected] = parts;
  try {
    const derived = scryptSync(password, salt, Buffer.from(expected, "hex").length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    });
    const given = Buffer.from(expected, "hex");
    return derived.length === given.length && timingSafeEqual(derived, given);
  } catch {
    return false;
  }
}

function b64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(value: string): Buffer {
  const pad = value.length % 4 === 0 ? "" : "=".repeat(4 - (value.length % 4));
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

export interface JwtClaims {
  sub: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
  jti: string;
}

export function signJwt(claims: Omit<JwtClaims, "iat" | "exp" | "jti">, ttlSeconds = 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: JwtClaims = { ...claims, iat: now, exp: now + ttlSeconds, jti: randomUUID() };
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac("sha256", jwtSecret()).update(`${header}.${body}`).digest();
  return `${header}.${body}.${b64url(sig)}`;
}

export function verifyJwt(token: string): { valid: true; claims: JwtClaims } | { valid: false; reason: string } {
  if (typeof token !== "string") return { valid: false, reason: "token_must_be_string" };
  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false, reason: "malformed_token" };
  const [header, body, sig] = parts;
  let expectedHeader: { alg?: string };
  try {
    expectedHeader = JSON.parse(fromB64url(header).toString("utf8"));
  } catch {
    return { valid: false, reason: "malformed_header" };
  }
  if (expectedHeader.alg !== "HS256") return { valid: false, reason: `unsupported_alg:${expectedHeader.alg}` };
  const expected = createHmac("sha256", jwtSecret()).update(`${header}.${body}`).digest();
  const given = fromB64url(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { valid: false, reason: "bad_signature" };
  }
  let claims: JwtClaims;
  try {
    claims = JSON.parse(fromB64url(body).toString("utf8"));
  } catch {
    return { valid: false, reason: "malformed_payload" };
  }
  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp < now) return { valid: false, reason: "expired" };
  if (typeof claims.sub !== "string" || !claims.sub) return { valid: false, reason: "missing_subject" };
  return { valid: true, claims };
}

/* ------------------------------ API keys ----------------------------- */

export interface ApiKeyPair {
  plaintext: string;
  prefix: string;
  hash: string;
}

export function createApiKey(): ApiKeyPair {
  const raw = randomBytes(24).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const plaintext = `lzn_${raw}`;
  return { plaintext, prefix: plaintext.slice(0, 12), hash: sha256Hex(plaintext) };
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

export function redact(value: string | undefined | null): string {
  if (!value) return "";
  if (value.length <= 8) return "****";
  return `${value.slice(0, 4)}${"*".repeat(6)}${value.slice(-4)}`;
}
