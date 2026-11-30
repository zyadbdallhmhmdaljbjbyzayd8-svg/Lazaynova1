import { sql } from "drizzle-orm";
import { db } from "@/db";
import { l5Runs } from "@/db/schema";
import { fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { GUARDRAILS, research } from "@/lib/l5/research";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const runs = await db.select().from(l5Runs).orderBy(sql`${l5Runs.createdAt} DESC`).limit(20);
  return ok({ guardrails: GUARDRAILS, runs }, { requestId: rid });
}

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const limit = consume(`dispatch:${principal.id}`, RULES.dispatch);
  if (!limit.allowed) return fail("RATE_LIMITED", "quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);
  const body = (await readJson(req, 16 * 1024).catch(() => ({}))) as { query?: unknown; maxSteps?: unknown };
  if (typeof body.query !== "string" || !body.query.trim()) return fail("INVALID_QUERY", "query must be a non-empty string", 400, undefined, rid);
  const result = await research(body.query.slice(0, 2000), { maxSteps: typeof body.maxSteps === "number" ? body.maxSteps : undefined });
  return ok(result, { requestId: rid, status: result.status === "refused" ? 200 : 200 });
}
