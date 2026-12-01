import { sql } from "drizzle-orm";
import { db } from "@/db";
import { usageDaily } from "@/db/schema";
import { fail, ok, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { dispatchTelemetry } from "@/lib/engine/dispatcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const rows = await db.select().from(usageDaily).where(sql`${usageDaily.userId} = ${principal.id}`).orderBy(sql`${usageDaily.day} DESC`).limit(30);
  const telemetry = await dispatchTelemetry();
  return ok(
    {
      days: rows,
      totals: rows.reduce((acc, r) => ({ requests: acc.requests + r.requests, tokensIn: acc.tokensIn + r.tokensIn, tokensOut: acc.tokensOut + r.tokensOut, fallbacks: acc.fallbacks + r.fallbacks, errors: acc.errors + r.errors }), { requests: 0, tokensIn: 0, tokensOut: 0, fallbacks: 0, errors: 0 }),
      platform: { total: telemetry.total, byEngine: telemetry.byEngine, byStatus: telemetry.byStatus, nativeShare: telemetry.nativeShare },
    },
    { requestId: rid },
  );
}
