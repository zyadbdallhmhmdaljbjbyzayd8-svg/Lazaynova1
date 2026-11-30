import { sql } from "drizzle-orm";
import { db } from "@/db";
import { checkpoints, models } from "@/db/schema";
import { registrySnapshot } from "@/lib/engine/registry";
import { jwtSecretMode } from "@/lib/security/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database = "up";
  let databaseError: string | null = null;
  try {
    await db.execute(sql`SELECT 1`);
  } catch (err) {
    database = "down";
    databaseError = err instanceof Error ? err.message : String(err);
  }
  const engines = registrySnapshot();
  const modelRows = await db
    .select({ slug: models.slug, status: models.status, params: models.params, source: models.source })
    .from(models)
    .catch(() => [] as { slug: string; status: string; params: number; source: string }[]);
  const verified = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(checkpoints)
    .where(sql`${checkpoints.status} = 'verified'`)
    .catch(() => [{ n: 0 }]);

  const healthy = database === "up";
  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "lazaynova-control-plane",
      version: "1.0.0",
      time: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: { status: database, error: databaseError, latencyMs: Date.now() - started },
      engines: { total: engines.length, ready: engines.filter((e) => e.status === "ready").length, disabled: engines.filter((e) => !e.enabled).length, list: engines.map((e) => ({ id: e.id, layer: e.layer, kind: e.kind, status: e.status })) },
      models: modelRows,
      l3: { verifiedCheckpoints: Number(verified[0]?.n ?? 0) },
      nativeFirst: true,
      externalWeightsInUse: false,
      security: {
        jwtSecretMode: jwtSecretMode(),
        note:
          jwtSecretMode() === "explicit"
            ? "LZ_JWT_SECRET is configured"
            : "LZ_JWT_SECRET is not set; the signing key is derived from DATABASE_URL. Set an explicit secret (and LZ_REQUIRE_STRONG_SECRET=1) for production.",
      },
    },
    { status: healthy ? 200 : 503 },
  );
}
