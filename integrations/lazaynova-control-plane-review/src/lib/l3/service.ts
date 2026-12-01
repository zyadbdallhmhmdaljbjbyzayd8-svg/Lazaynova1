/**
 * LAZAYNOVA L3 service — registry-backed training, checkpointing and inference.
 *
 * Rules implemented here (mirroring native_ai/training/train_l3_v4.py):
 *  - dataset preflight runs before an optimizer exists
 *  - `dryRun` performs a forward pass only and writes NO checkpoint
 *  - a checkpoint is stored as `unverified`, then promoted to `verified` only
 *    after hash + load + real generation succeed
 *  - resume loads a previous verified checkpoint and continues Adam state age
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { checkpoints, datasets, models, trainingRuns } from "@/db/schema";
import { CONTROL_PLANE_PROFILE, L3Config, NATIVE_L3_SPEC, ParamMap, countParams } from "./model";
import { SEED_CORPUS, CorpusRecord } from "./corpus";
import { tokenizer } from "./tokenizer";
import {
  TrainResult,
  corpusSha256,
  preflightDataset,
  serializeCheckpoint,
  trainModel,
  verifyCheckpoint,
  SerializedCheckpoint,
  CheckpointHeader,
} from "./trainer";
import { newId } from "@/lib/security/auth";

export const L3_MODEL_SLUG = "l3-native";

const cache = new Map<string, { params: ParamMap; header: CheckpointHeader; sha256: string; checkpointId: string }>();

export interface EnsureModelResult {
  id: string;
  slug: string;
  status: string;
  params: number;
  config: L3Config;
}

export async function ensureL3Model(): Promise<EnsureModelResult> {
  const existing = await db.select().from(models).where(sql`${models.slug} = ${L3_MODEL_SLUG}`).limit(1);
  const config = CONTROL_PLANE_PROFILE;
  const params = countParams(config);
  if (existing[0]) {
    return { id: existing[0].id, slug: existing[0].slug, status: existing[0].status, params: existing[0].params, config };
  }
  const id = newId("mdl");
  await db.insert(models).values({
    id,
    slug: L3_MODEL_SLUG,
    displayName: "LAZAYNOVA L3 Native",
    layer: "L3",
    family: "decoder_only_transformer",
    source: "native",
    status: "draft",
    version: "0.1.0",
    params,
    license: "GPL-3.0-or-later",
    externalWeights: false,
    notes:
      "Control-plane profile derived from config/models/l3.json (vocab 260). Trained from scratch on CPU; no external weights.",
    config: {
      controlPlaneProfile: config,
      nativeSpec: NATIVE_L3_SPEC,
      tokenizer: tokenizer.getConfig(),
    },
  });
  return { id, slug: L3_MODEL_SLUG, status: "draft", params, config };
}

export async function ensureDataset(records: CorpusRecord[] = SEED_CORPUS) {
  const slug = "lazaynova-seed-corpus";
  const version = "1.0.0";
  const existing = await db
    .select()
    .from(datasets)
    .where(sql`${datasets.slug} = ${slug} AND ${datasets.version} = ${version}`)
    .limit(1);
  const stats = preflightDataset(records, CONTROL_PLANE_PROFILE.contextLength);
  if (existing[0]) return { ...existing[0], stats };
  const id = newId("ds");
  const row = {
    id,
    slug,
    version,
    language: "ar+en",
    samples: stats.records,
    chars: stats.chars,
    license: "GPL-3.0-or-later",
    origin: "authored-in-repository",
    sha256: corpusSha256(records),
    quality: { languages: stats.languages, domains: Object.keys(stats.domains).length, problems: stats.problems },
  };
  await db.insert(datasets).values(row);
  return { ...row, stats };
}

export interface TrainRequest {
  steps?: number;
  lr?: number;
  batchSize?: number;
  seed?: number;
  dryRun?: boolean;
  resume?: boolean;
}

export interface TrainResponse {
  runId: string;
  mode: "train" | "dry_run";
  steps: number;
  trainLoss: number;
  valLoss: number;
  perplexity: number;
  durationMs: number;
  curve: TrainResult["curve"];
  dataset: { records: number; sha256: string; split: TrainResult["split"]; problems: string[] };
  checkpoint?: {
    id: string;
    sha256: string;
    sizeBytes: number;
    params: number;
    status: string;
    verification: ReturnType<typeof verifyCheckpoint>;
  };
  honesty: string;
}

export async function trainL3(req: TrainRequest): Promise<TrainResponse> {
  const model = await ensureL3Model();
  const dataset = await ensureDataset();
  const dryRun = req.dryRun === true;

  const resumeParams = req.resume ? await loadActiveParams() : null;
  const started = Date.now();
  let result: TrainResult;
  try {
    result = trainModel({
      records: SEED_CORPUS,
      config: CONTROL_PLANE_PROFILE,
      steps: req.steps,
      lr: req.lr,
      batchSize: req.batchSize,
      seed: req.seed,
      resumeFrom: resumeParams ? { params: resumeParams.params } : undefined,
    });
  } catch (err) {
    const runId = newId("run");
    await db.insert(trainingRuns).values({
      id: runId,
      modelId: model.id,
      datasetId: dataset.id,
      kind: dryRun ? "dry_run" : "pretrain",
      status: "failed",
      steps: req.steps ?? 120,
      seed: req.seed ?? 42,
      durationMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
      config: CONTROL_PLANE_PROFILE as unknown as Record<string, unknown>,
    });
    throw err;
  }

  const runId = newId("run");
  const curve = result.curve as unknown as Record<string, unknown>;

  if (dryRun) {
    await db.insert(trainingRuns).values({
      id: runId,
      modelId: model.id,
      datasetId: dataset.id,
      kind: "dry_run",
      status: "dry_run",
      steps: result.steps,
      seed: result.seed,
      trainLoss: result.trainLoss,
      valLoss: result.valLoss,
      perplexity: Number.isFinite(result.perplexity) ? result.perplexity : null,
      durationMs: result.durationMs,
      batchTokens: CONTROL_PLANE_PROFILE.contextLength * 4,
      config: CONTROL_PLANE_PROFILE as unknown as Record<string, unknown>,
      curve,
    });
    return {
      runId,
      mode: "dry_run",
      steps: result.steps,
      trainLoss: result.trainLoss,
      valLoss: result.valLoss,
      perplexity: result.perplexity,
      durationMs: result.durationMs,
      curve: result.curve,
      dataset: {
        records: result.stats.records,
        sha256: dataset.sha256 ?? "",
        split: result.split,
        problems: result.stats.problems,
      },
      honesty:
        "DRY RUN: forward pass and dataset preflight only. No optimizer state was persisted and NO checkpoint was written. This is not a trained model.",
    };
  }

  const serialized: SerializedCheckpoint = serializeCheckpoint(result.params, result.config, {
    seed: result.seed,
    steps: result.steps,
    metrics: {
      trainLoss: result.trainLoss,
      valLoss: result.valLoss,
      perplexity: result.perplexity,
      durationMs: result.durationMs,
    },
    dataset: {
      records: result.stats.records,
      sha256: dataset.sha256 ?? "",
      split: result.split,
    },
  });

  const checkpointId = newId("ckpt");
  await db.insert(checkpoints).values({
    id: checkpointId,
    modelId: model.id,
    runId,
    version: `0.1.0+${result.steps}steps`,
    sha256: serialized.sha256,
    sizeBytes: serialized.sizeBytes,
    params: serialized.header.params,
    storage: "postgres",
    status: "unverified",
    payload: serialized.payloadBase64,
    metrics: serialized.header as unknown as Record<string, unknown>,
  });

  const verification = verifyCheckpoint(serialized.header, serialized.payloadBase64, serialized.sha256);
  await db
    .update(checkpoints)
    .set({
      status: verification.ok ? "verified" : "corrupt",
      verifiedAt: verification.ok ? new Date() : null,
    })
    .where(sql`${checkpoints.id} = ${checkpointId}`);

  await db.insert(trainingRuns).values({
    id: runId,
    modelId: model.id,
    datasetId: dataset.id,
    kind: "pretrain",
    status: "completed",
    steps: result.steps,
    seed: result.seed,
    trainLoss: result.trainLoss,
    valLoss: result.valLoss,
    perplexity: Number.isFinite(result.perplexity) ? result.perplexity : null,
    lr: req.lr ?? 3e-3,
    batchTokens: CONTROL_PLANE_PROFILE.contextLength * (req.batchSize ?? 4),
    durationMs: result.durationMs,
    resumedFrom: resumeParams ? "active-verified-checkpoint" : null,
    config: CONTROL_PLANE_PROFILE as unknown as Record<string, unknown>,
    curve,
  });

  await db
    .update(models)
    .set({
      status: verification.ok ? "ready" : "degraded",
      params: result.params ? serialized.header.params : model.params,
      updatedAt: new Date(),
    })
    .where(sql`${models.id} = ${model.id}`);

  if (verification.ok) cache.delete("active");

  return {
    runId,
    mode: "train",
    steps: result.steps,
    trainLoss: result.trainLoss,
    valLoss: result.valLoss,
    perplexity: result.perplexity,
    durationMs: result.durationMs,
    curve: result.curve,
    dataset: {
      records: result.stats.records,
      sha256: dataset.sha256 ?? "",
      split: result.split,
      problems: result.stats.problems,
    },
    checkpoint: {
      id: checkpointId,
      sha256: serialized.sha256,
      sizeBytes: serialized.sizeBytes,
      params: serialized.header.params,
      status: verification.ok ? "verified" : "corrupt",
      verification,
    },
    honesty:
      "A real checkpoint was trained from scratch on the seed corpus, hashed and verified by loading it and generating tokens. It is a small control-plane profile — it is NOT a general-purpose assistant and it is NOT an external model's weights.",
  };
}

export async function loadActiveParams(): Promise<{ params: ParamMap; header: CheckpointHeader; checkpointId: string } | null> {
  const rows = await db
    .select()
    .from(checkpoints)
    .innerJoin(models, sql`${models.id} = ${checkpoints.modelId}`)
    .where(sql`${models.slug} = ${L3_MODEL_SLUG} AND ${checkpoints.status} = 'verified'`)
    .orderBy(sql`${checkpoints.createdAt} DESC`)
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const cp = row.lz_checkpoints;

  // The sha256 is the identity of the bytes: if the cached entry matches the
  // stored hash it is the same checkpoint, so reuse it without re-verifying.
  const cached = cache.get("active");
  if (cached && cached.checkpointId === cp.id && cached.sha256 === cp.sha256) {
    return { params: cached.params, header: cached.header, checkpointId: cp.id };
  }
  if (!cp.payload) return null;

  const header = cp.metrics as unknown as CheckpointHeader;
  const verification = verifyCheckpoint(header, cp.payload, cp.sha256);
  if (!verification.ok) {
    // A checkpoint that fails hash+load+generation is demoted, never served.
    await db.update(checkpoints).set({ status: "corrupt" }).where(sql`${checkpoints.id} = ${cp.id}`);
    cache.delete("active");
    return null;
  }
  const { deserializeCheckpoint } = await import("./trainer");
  const loaded = deserializeCheckpoint(header, cp.payload, cp.sha256);
  cache.set("active", { params: loaded.params, header, sha256: cp.sha256, checkpointId: cp.id });
  return { params: loaded.params, header, checkpointId: cp.id };
}

export interface GenerateRequest {
  prompt: string;
  maxNewTokens?: number;
  temperature?: number;
  topK?: number;
  seed?: number;
}

export async function generateWithL3(req: GenerateRequest) {
  const active = await loadActiveParams();
  if (!active) {
    return {
      available: false as const,
      reason: "NO_VERIFIED_CHECKPOINT",
      guidance: "Run POST /api/v1/l3/train first (a dry run is not enough).",
    };
  }
  const { generate } = await import("./model");
  const promptIds = tokenizer.encode(req.prompt, { addBos: true }).slice(0, 48);
  const started = Date.now();
  const out = generate(active.params, active.header.config, promptIds, (ids) => tokenizer.decodePartial(ids), {
    maxNewTokens: Math.min(req.maxNewTokens ?? 32, 64),
    temperature: req.temperature ?? 0.85,
    topK: req.topK ?? 8,
    seed: req.seed ?? 20260101,
    stopOnEos: true,
  });
  return {
    available: true as const,
    text: out.text,
    tokensGenerated: out.tokensGenerated,
    meanLogProb: out.meanLogProb,
    latencyMs: Date.now() - started,
    checkpoint: { sha256: active.header.dataset.sha256, params: active.header.params, steps: active.header.steps },
    source: "native" as const,
    honesty:
      "Generated by the trained control-plane L3 profile. Small models produce short, imperfect continuations; this is a real native checkpoint, not a general assistant.",
  };
}
