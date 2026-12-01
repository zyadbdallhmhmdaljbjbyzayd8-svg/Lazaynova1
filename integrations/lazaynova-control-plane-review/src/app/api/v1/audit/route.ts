import { sql } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, repoFindings } from "@/db/schema";
import { ok, requestIdOf } from "@/lib/api/http";
import { FINDINGS, REPO_FACTS, summarizeFindings } from "@/lib/audit/findings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const url = new URL(req.url);
  const stored = await db.select().from(repoFindings).catch(() => []);
  const events = await db.select().from(auditEvents).orderBy(sql`${auditEvents.createdAt} DESC`).limit(30).catch(() => []);
  const source = stored.length ? stored.map((f) => ({ ...f, kind: "db" as const })) : FINDINGS.map((f) => ({ ...f, kind: "static" as const }));
  const severity = url.searchParams.get("severity");
  return ok(
    {
      repoFacts: REPO_FACTS,
      summary: summarizeFindings(),
      findings: severity ? source.filter((f) => f.severity === severity) : source,
      securityEvents: events,
      method: "shallow clone of fix/l3-dataset-preflight at 1ae22f6, inspected file by file",
    },
    { requestId: rid },
  );
}
