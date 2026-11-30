import { fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { generateWithL3 } from "@/lib/l3/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const limit = consume(`dispatch:${principal.id}`, RULES.dispatch);
  if (!limit.allowed) return fail("RATE_LIMITED", "quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);
  const body = (await readJson(req, 16 * 1024).catch(() => ({}))) as { prompt?: unknown; maxNewTokens?: unknown; temperature?: unknown; topK?: unknown; seed?: unknown };
  if (typeof body.prompt !== "string" || !body.prompt.trim()) return fail("INVALID_PROMPT", "prompt must be a non-empty string", 400, undefined, rid);
  const out = await generateWithL3({
    prompt: body.prompt.slice(0, 2000),
    maxNewTokens: typeof body.maxNewTokens === "number" ? body.maxNewTokens : 32,
    temperature: typeof body.temperature === "number" ? body.temperature : 0.85,
    topK: typeof body.topK === "number" ? body.topK : 8,
    seed: typeof body.seed === "number" ? body.seed : undefined,
  });
  return ok(out, { requestId: rid, status: out.available ? 200 : 409 });
}
