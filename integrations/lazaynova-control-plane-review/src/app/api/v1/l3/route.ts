import { sql } from "drizzle-orm";
import { db } from "@/db";
import { checkpoints, trainingRuns } from "@/db/schema";
import { audit, clampInt, fail, ok, readJson, requestIdOf, resolvePrincipal } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { L3_MODEL_SLUG, ensureDataset, ensureL3Model, generateWithL3, trainL3 } from "@/lib/l3/service";
import { CONTROL_PLANE_PROFILE, NATIVE_L3_SPEC, countParams } from "@/lib/l3/model";
import { tokenizer } from "@/lib/l3/tokenizer";
import { SEED_CORPUS } from "@/lib/l3/corpus";
import { preflightDataset } from "@/lib/l3/trainer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const model = await ensureL3Model();
  const dataset = await ensureDataset();
  const cps = await db
    .select({ id: checkpoints.id, version: checkpoints.version, sha256: checkpoints.sha256, sizeBytes: checkpoints.sizeBytes, params: checkpoints.params, status: checkpoints.status, verifiedAt: checkpoints.verifiedAt, createdAt: checkpoints.createdAt })
    .from(checkpoints)
    .orderBy(sql`${checkpoints.createdAt} DESC`)
    .limit(10);
  const runs = await db.select().from(trainingRuns).orderBy(sql`${trainingRuns.createdAt} DESC`).limit(10);
  const stats = preflightDataset(SEED_CORPUS, CONTROL_PLANE_PROFILE.contextLength);
  const sample = await generateWithL3({ prompt: "ما هو LAZAYNOVA؟", maxNewTokens: 16 });
  return ok(
    {
      model: { slug: L3_MODEL_SLUG, status: model.status, params: model.params, controlPlaneProfile: CONTROL_PLANE_PROFILE, nativeSpec: NATIVE_L3_SPEC, controlPlaneParams: countParams(CONTROL_PLANE_PROFILE), specParams: countParams(NATIVE_L3_SPEC) },
      tokenizer: tokenizer.getConfig(),
      dataset: { slug: dataset.slug, version: dataset.version, sha256: dataset.sha256, stats },
      checkpoints: cps,
      runs: runs.map((r) => ({ ...r, curve: undefined })),
      latestCurve: runs[0]?.curve ?? [],
      inferenceProbe: sample,
      honesty: "The control-plane profile (d_model 48 / 2 layers / ctx 64) is a derived, CPU-trainable instance of the native L3 spec (d_model 128 / ctx 320). It is trained from scratch here; it is not the full native checkpoint and it contains no external weights.",
    },
    { requestId: rid },
  );
}

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const { principal } = await resolvePrincipal(req);
  if (!principal) return fail("UNAUTHENTICATED", "credentials required", 401, undefined, rid);
  const limit = consume(`train:${principal.id}`, RULES.train);
  if (!limit.allowed) return fail("RATE_LIMITED", "training quota exhausted", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);

  const body = (await readJson(req, 8 * 1024).catch(() => ({}))) as { steps?: unknown; lr?: unknown; seed?: unknown; batchSize?: unknown; dryRun?: unknown; resume?: unknown };
  try {
    const result = await trainL3({
      steps: clampInt(body.steps, 1, 600, 120),
      lr: typeof body.lr === "number" && body.lr > 0 && body.lr < 1 ? body.lr : 3e-3,
      seed: clampInt(body.seed, 0, 2 ** 31 - 1, 42),
      batchSize: clampInt(body.batchSize, 1, 16, 4),
      dryRun: body.dryRun === true,
      resume: body.resume === true,
    });
    await audit(principal.email, "l3.train", "allow", `run:${result.runId}`, { steps: result.steps, mode: result.mode }, null);
    return ok(result, { requestId: rid });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await audit(principal.email, "l3.train", "error", "l3", { message }, null);
    const status = message.startsWith("DATASET_PREFLIGHT_FAILED") ? 422 : 500;
    return fail(status === 422 ? "DATASET_PREFLIGHT_FAILED" : "TRAINING_FAILED", message, status, undefined, rid);
  }
}
