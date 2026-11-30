import { sql } from "drizzle-orm";
import { db } from "@/db";
import { checkpoints, datasets, models, trainingRuns } from "@/db/schema";
import { ok, requestIdOf } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const rows = await db.select().from(models).orderBy(sql`${models.layer} ASC, ${models.slug} ASC`);
  const cps = await db
    .select({
      id: checkpoints.id, modelId: checkpoints.modelId, version: checkpoints.version, sha256: checkpoints.sha256,
      sizeBytes: checkpoints.sizeBytes, params: checkpoints.params, storage: checkpoints.storage,
      status: checkpoints.status, verifiedAt: checkpoints.verifiedAt, createdAt: checkpoints.createdAt,
    })
    .from(checkpoints)
    .orderBy(sql`${checkpoints.createdAt} DESC`)
    .limit(20);
  const runs = await db.select().from(trainingRuns).orderBy(sql`${trainingRuns.createdAt} DESC`).limit(20);
  const ds = await db.select().from(datasets);
  return ok(
    {
      models: rows,
      checkpoints: cps,
      trainingRuns: runs.map((r) => ({ ...r, curve: undefined, curvePoints: Array.isArray(r.curve) ? (r.curve as unknown[]).length : 0 })),
      datasets: ds,
      integrity: { verified: cps.filter((c) => c.status === "verified").length, unverified: cps.filter((c) => c.status === "unverified").length, corrupt: cps.filter((c) => c.status === "corrupt").length },
    },
    { requestId: rid },
  );
}
