import { sql } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents } from "@/db/schema";
import { ok, requestIdOf } from "@/lib/api/http";
import { dispatchTelemetry } from "@/lib/engine/dispatcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const telemetry = await dispatchTelemetry();
  const events = await db.select().from(auditEvents).orderBy(sql`${auditEvents.createdAt} DESC`).limit(50);
  return ok({ dispatch: telemetry, securityEvents: events }, { requestId: rid });
}
