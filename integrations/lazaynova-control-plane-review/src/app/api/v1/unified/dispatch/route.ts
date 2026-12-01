import { fail, ok, readJson, requestIdOf, resolvePrincipal, audit, clientIp } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { dispatch } from "@/lib/engine/dispatcher";
import type { Intent } from "@/lib/engine/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST /api/v1/unified/dispatch — the contract missing from the Express backend. */
export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal, reason } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", reason ?? "credentials required", 401, undefined, rid);

  const ip = clientIp(req) ?? "local";
  const limit = consume(`dispatch:${principal.id}`, RULES.dispatch);
  if (!limit.allowed) {
    await audit(principal.email, "dispatch", "deny", "unified", { reason: "rate_limited" }, ip);
    return fail("RATE_LIMITED", "dispatch quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);
  }

  let body: { prompt?: unknown; intentOverride?: unknown; maxTokens?: unknown; temperature?: unknown };
  try {
    body = (await readJson(req, 32 * 1024)) as typeof body;
  } catch (err) {
    return fail("INVALID_JSON", err instanceof Error ? err.message : "invalid body", 400, undefined, rid);
  }
  if (typeof body.prompt !== "string" || body.prompt.trim().length === 0) {
    return fail("INVALID_PROMPT", "prompt must be a non-empty string", 400, undefined, rid);
  }
  if (body.prompt.length > 8000) return fail("PROMPT_TOO_LONG", "prompt must be <= 8000 characters", 400, undefined, rid);

  const result = await dispatch({
    prompt: body.prompt,
    userId: principal.id,
    requestId: rid,
    intentOverride: typeof body.intentOverride === "string" ? (body.intentOverride as Intent) : undefined,
    maxTokens: typeof body.maxTokens === "number" ? body.maxTokens : undefined,
    temperature: typeof body.temperature === "number" ? body.temperature : undefined,
  });
  await audit(principal.email, "dispatch", result.status === "error" ? "error" : "allow", `engine:${result.provenance.engine}`, { intent: result.intent, latencyMs: result.latencyMs }, ip);
  return ok({ ...result }, { requestId: rid, status: result.status === "error" ? 502 : 200 });
}
