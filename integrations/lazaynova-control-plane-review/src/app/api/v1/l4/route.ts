import { audit, fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { runIndex, stats, WORKSPACE_ROOT } from "@/lib/l4/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const s = await stats();
  return ok({ workspaceRoot: WORKSPACE_ROOT.replace(process.cwd(), "."), ...s }, { requestId: rid });
}

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const limit = consume(`index:${principal.id}`, RULES.index);
  if (!limit.allowed) return fail("RATE_LIMITED", "indexing quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);
  const body = (await readJson(req, 4 * 1024).catch(() => ({}))) as { limit?: unknown };
  const report = await runIndex({ limit: typeof body.limit === "number" ? Math.min(1000, Math.max(10, body.limit)) : 400 });
  await audit(principal.email, "l4.index", "allow", `run:${report.runId}`, { files: report.files, symbols: report.symbols }, null);
  return ok({ report }, { requestId: rid });
}
