import { db } from "@/db";
import { apiKeys, usageDaily } from "@/db/schema";
import { fail, ok, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { sql } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const { principal, reason } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", reason ?? "credentials required", 401, undefined, rid);
  const keys = await db
    .select({ id: apiKeys.id, prefix: apiKeys.prefix, label: apiKeys.label, scopes: apiKeys.scopes, lastUsedAt: apiKeys.lastUsedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(sql`${apiKeys.userId} = ${principal.id} AND ${apiKeys.revokedAt} IS NULL`);
  const usage = await db.select().from(usageDaily).where(sql`${usageDaily.userId} = ${principal.id}`).orderBy(sql`${usageDaily.day} DESC`).limit(14);
  return ok({ principal, apiKeys: keys, usage }, { requestId: rid });
}
