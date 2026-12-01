/** Shared HTTP helpers for the LAZAYNOVA control-plane API. */
import { NextResponse } from "next/server";
import { and, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys, auditEvents, users } from "@/db/schema";
import { sha256Hex, verifyJwt } from "@/lib/security/auth";

export interface ApiError {
  ok: false;
  error: { code: string; message: string; details?: unknown };
  requestId: string;
}

export function ok<T>(data: T, init?: { status?: number; requestId?: string }) {
  return NextResponse.json({ ok: true, ...data, requestId: init?.requestId }, { status: init?.status ?? 200 });
}

export function fail(code: string, message: string, status = 400, details?: unknown, requestId?: string) {
  return NextResponse.json({ ok: false, error: { code, message, details }, requestId }, { status });
}

export function requestIdOf(req: Request): string {
  const header = req.headers.get("x-request-id");
  if (header && header.length <= 64) return header;
  return `req_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function bearerOf(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const [scheme, value] = header.split(" ");
  if (!value) return null;
  if (scheme?.toLowerCase() === "bearer") return value.trim();
  if (scheme?.toLowerCase().startsWith("lzn_")) return header.trim();
  return null;
}

export interface Principal {
  id: string;
  email: string;
  name: string;
  role: string;
  via: "jwt" | "api_key" | "bootstrap";
}

/**
 * Resolve the caller. Accepts a JWT (Authorization: Bearer <jwt>) or an
 * API key (Authorization: Bearer lzn_...). Falls back to a deterministic
 * bootstrap operator only when LZ_ALLOW_ANONYMOUS=1 (local/dev preview).
 */
export async function resolvePrincipal(req: Request): Promise<{ principal: Principal | null; reason?: string }> {
  const token = bearerOf(req);
  if (token) {
    if (token.startsWith("lzn_")) {
      const rows = await db
        .select({ key: apiKeys, user: users })
        .from(apiKeys)
        .innerJoin(users, sql`${users.id} = ${apiKeys.userId}`)
        .where(and(sql`${apiKeys.keyHash} = ${sha256Hex(token)}`, isNull(apiKeys.revokedAt)))
        .limit(1);
      const row = rows[0];
      if (!row) return { principal: null, reason: "invalid_api_key" };
      await db
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(sql`${apiKeys.id} = ${row.key.id}`);
      return {
        principal: { id: row.user.id, email: row.user.email, name: row.user.name, role: row.user.role, via: "api_key" },
      };
    }
    const verified = verifyJwt(token);
    if (!verified.valid) return { principal: null, reason: verified.reason };
    const rows = await db.select().from(users).where(sql`${users.id} = ${verified.claims.sub}`).limit(1);
    const user = rows[0];
    if (!user) return { principal: null, reason: "unknown_subject" };
    return { principal: { id: user.id, email: user.email, name: user.name, role: user.role, via: "jwt" } };
  }
  if (process.env.LZ_ALLOW_ANONYMOUS === "1") {
    const email = "operator@lazaynova.local";
    const existing = await db.select().from(users).where(sql`${users.email} = ${email}`).limit(1);
    if (existing[0]) {
      const u = existing[0];
      return { principal: { id: u.id, email: u.email, name: u.name, role: u.role, via: "bootstrap" } };
    }
  }
  return { principal: null, reason: "missing_credentials" };
}

export async function audit(
  actor: string,
  action: string,
  result: "allow" | "deny" | "error",
  resource?: string,
  meta?: Record<string, unknown>,
  ip?: string | null,
): Promise<void> {
  try {
    await db.insert(auditEvents).values({
      id: `aud_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      actor,
      action,
      result,
      resource,
      ip: ip ?? null,
      meta: meta ?? null,
    });
  } catch {
    // Auditing must never break the request path.
  }
}

export function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip");
}

/** Reject oversized bodies before parsing (DoS guard). */
export async function readJson(req: Request, maxBytes = 256 * 1024): Promise<unknown> {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > maxBytes) throw new Error(`payload_too_large (max ${maxBytes} bytes)`);
  const text = await req.text();
  if (text.length > maxBytes) throw new Error(`payload_too_large (max ${maxBytes} bytes)`);
  if (!text) return {};
  return JSON.parse(text);
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}
