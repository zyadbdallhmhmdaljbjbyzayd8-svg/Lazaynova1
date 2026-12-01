import { sql } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { audit, fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { createApiKey, newId } from "@/lib/security/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const keys = await db
    .select({ id: apiKeys.id, prefix: apiKeys.prefix, label: apiKeys.label, scopes: apiKeys.scopes, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(sql`${apiKeys.userId} = ${principal.id}`);
  return ok({ keys }, { requestId: rid });
}

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const body = (await readJson(req, 4 * 1024).catch(() => ({}))) as { label?: string };
  const pair = createApiKey();
  const id = newId("key");
  await db.insert(apiKeys).values({ id, userId: principal.id, prefix: pair.prefix, keyHash: pair.hash, label: (body.label ?? "termux").slice(0, 60) });
  await audit(principal.email, "apikey.create", "allow", `apikeys:${id}`, { prefix: pair.prefix }, null);
  return ok({ id, plaintext: pair.plaintext, prefix: pair.prefix, warning: "Shown once. Store it securely; only its sha256 hash is persisted." }, { status: 201, requestId: rid });
}
