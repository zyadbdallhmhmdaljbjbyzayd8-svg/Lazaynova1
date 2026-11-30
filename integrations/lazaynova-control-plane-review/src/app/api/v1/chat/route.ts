import { sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { dispatch } from "@/lib/engine/dispatcher";
import { newId } from "@/lib/security/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const convs = await db.select().from(conversations).where(sql`${conversations.userId} = ${principal.id}`).orderBy(sql`${conversations.createdAt} DESC`).limit(20);
  return ok({ conversations: convs }, { requestId: rid });
}

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const limit = consume(`dispatch:${principal.id}`, RULES.dispatch);
  if (!limit.allowed) return fail("RATE_LIMITED", "quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);
  const body = (await readJson(req, 32 * 1024).catch(() => ({}))) as { message?: unknown; conversationId?: unknown };
  if (typeof body.message !== "string" || !body.message.trim()) return fail("INVALID_MESSAGE", "message must be a non-empty string", 400, undefined, rid);

  let convId = typeof body.conversationId === "string" ? body.conversationId : "";
  if (!convId) {
    convId = newId("cnv");
    await db.insert(conversations).values({ id: convId, userId: principal.id, title: body.message.slice(0, 60), engine: "unified" });
  }
  await db.insert(messages).values({ id: newId("msg"), conversationId: convId, role: "user", content: body.message.slice(0, 8000) });

  const result = await dispatch({ prompt: body.message.slice(0, 8000), userId: principal.id, requestId: rid, intentOverride: "chat" });
  await db.insert(messages).values({
    id: newId("msg"), conversationId: convId, role: "assistant", content: result.output,
    engine: result.provenance.engine, native: result.provenance.native, latencyMs: result.latencyMs,
  });
  const history = await db.select().from(messages).where(sql`${messages.conversationId} = ${convId}`).orderBy(sql`${messages.createdAt} ASC`).limit(100);
  return ok({ conversationId: convId, dispatch: result, history }, { requestId: rid });
}
