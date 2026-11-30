/**
 * LAZAYNOVA L3 — dataset pipeline, trainer, evaluator and checkpoint manager.
 *
 * Contract parity with `native_ai/training/train_l3_v4.py`:
 *  - deterministic language-stratified train/validation split (seed 42, 20%)
 *  - dataset preflight before any optimizer is created
 *  - a dry run never writes a checkpoint
 *  - checkpoints are serialised atomically and hashed (sha256)
 *  - a checkpoint is only "verified" after load + real inference
 */
import { createHash } from "node:crypto";
import { ByteTokenizer, tokenizer as defaultTokenizer, BOS, EOS } from "./tokenizer";
import {
  CONTROL_PLANE_PROFILE,
  L3Config,
  ParamMap,
  countParams,
  forward,
  backward,
  generate,
  initParams,
  paramShapes,
  validateConfig,
} from "./model";
import { adamInit, adamStep, mulberry32 } from "./nn";
import { CorpusRecord, corpusToText } from "./corpus";

export interface DatasetStats {
  records: number;
  chars: number;
  bytes: number;
  tokens: number;
  languages: Record<string, number>;
  domains: Record<string, number>;
  longestRecordBytes: number;
  emptyRecords: number;
  outOfRangeTokens: number;
  ok: boolean;
  problems: string[];
}

/** Dataset preflight — refuses to train on a structurally broken corpus. */
export function preflightDataset(records: CorpusRecord[], ctx: number, tk: ByteTokenizer = defaultTokenizer): DatasetStats {
  const languages: Record<string, number> = {};
  const domains: Record<string, number> = {};
  const problems: string[] = [];
  let chars = 0;
  let bytes = 0;
  let tokens = 0;
  let longest = 0;
  let empty = 0;
  let outOfRange = 0;

  records.forEach((rec, i) => {
    if (!rec || typeof rec.instruction !== "string" || typeof rec.response !== "string") {
      problems.push(`record ${i}: missing instruction/response`);
      return;
    }
    const text = corpusToText(rec);
    if (text.trim().length === 0) {
      empty += 1;
      problems.push(`record ${i}: empty text`);
      return;
    }
    chars += text.length;
    const ids = tk.encode(text, { addBos: true, addEos: true });
    const encodedBytes = ids.length - 2;
    bytes += encodedBytes;
    tokens += ids.length;
    longest = Math.max(longest, encodedBytes);
    languages[rec.language] = (languages[rec.language] ?? 0) + 1;
    domains[rec.domain] = (domains[rec.domain] ?? 0) + 1;
    for (const id of ids) if (id < 0 || id >= ByteTokenizer.VOCAB_SIZE) outOfRange += 1;
  });

  if (outOfRange > 0) problems.push(`${outOfRange} token ids outside vocabulary`);
  if (empty > 0 && empty === records.length) problems.push("corpus is entirely empty");
  if (Object.keys(languages).length === 0) problems.push("no language coverage detected");
  if (longest > ctx) {
    problems.push(`longest record is ${longest} bytes but context_length is ${ctx}; records will be truncated into windows`);
  }
  if (records.length < 8) problems.push(`only ${records.length} records — below the minimum of 8 for a split`);

  return {
    records: records.length,
    chars,
    bytes,
    tokens,
    languages,
    domains,
    longestRecordBytes: longest,
    emptyRecords: empty,
    outOfRangeTokens: outOfRange,
    ok: problems.filter((p) => !p.startsWith("longest record")).length === 0,
    problems,
  };
}

/** Deterministic stratified split (mirrors split_records in train_l3_v4.py). */
export function stratifiedSplit(records: CorpusRecord[], seed = 42, validationRatio = 0.2) {
  const rng = mulberry32(seed);
  const buckets = new Map<string, CorpusRecord[]>();
  for (const rec of records) {
    const key = rec.language || "unknown";
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(rec);
  }
  const train: CorpusRecord[] = [];
  const validation: CorpusRecord[] = [];
  for (const [lang, items] of buckets) {
    const indexed = items.map((item, i) => ({ item, i, r: rng() }));
    indexed.sort((a, b) => a.r - b.r || a.i - b.i);
    const valCount = Math.max(items.length > 2 ? 1 : 0, Math.round(items.length * validationRatio));
    if (items.length - valCount < 1) throw new Error(`Not enough ${lang} records to split`);
    indexed.slice(0, valCount).forEach((x) => validation.push(x.item));
    indexed.slice(valCount).forEach((x) => train.push(x.item));
  }
  return { train, validation };
}

/** Encode records into one byte stream and cut fixed windows of (input,target). */
export function buildWindows(records: CorpusRecord[], ctx: number, tk: ByteTokenizer = defaultTokenizer) {
  const stream: number[] = [];
  for (const rec of records) {
    stream.push(BOS);
    for (const id of tk.encode(corpusToText(rec))) stream.push(id);
    stream.push(EOS);
  }
  const span = ctx + 1;
  const windows: { input: Int32Array; target: Int32Array }[] = [];
  for (let start = 0; start + span <= stream.length; start += ctx) {
    const input = new Int32Array(ctx);
    const target = new Int32Array(ctx);
    for (let t = 0; t < ctx; t += 1) {
      input[t] = stream[start + t];
      target[t] = stream[start + t + 1];
    }
    windows.push({ input, target });
  }
  return { windows, streamLength: stream.length };
}

export interface TrainOptions {
  records: CorpusRecord[];
  config?: L3Config;
  steps?: number;
  lr?: number;
  batchSize?: number;
  seed?: number;
  evalEvery?: number;
  resumeFrom?: { params: ParamMap; adamT?: number };
  onStep?: (info: { step: number; loss: number; lr: number }) => void;
}

export interface TrainResult {
  params: ParamMap;
  config: L3Config;
  steps: number;
  seed: number;
  trainLoss: number;
  valLoss: number;
  perplexity: number;
  durationMs: number;
  curve: { step: number; loss: number; valLoss?: number }[];
  stats: DatasetStats;
  split: { train: number; validation: number };
  gradNorm: number;
}

export const MAX_TRAINING_STEPS = 600;
export const MAX_TRAINING_MS = 100_000;

export function evaluateLoss(
  params: ParamMap,
  cfg: L3Config,
  windows: { input: Int32Array; target: Int32Array }[],
  batchSize = 4,
): number {
  if (windows.length === 0) return NaN;
  const T = cfg.contextLength;
  let total = 0;
  let count = 0;
  for (let s = 0; s < windows.length; s += batchSize) {
    const chunk = windows.slice(s, s + batchSize);
    const B = chunk.length;
    const ids = new Int32Array(B * T);
    const targets = new Int32Array(B * T);
    for (let b = 0; b < B; b += 1) {
      ids.set(chunk[b].input, b * T);
      targets.set(chunk[b].target, b * T);
    }
    const res = forward(params, cfg, ids, B, T, targets);
    total += res.loss * B;
    count += B;
  }
  return total / count;
}

export function trainModel(opts: TrainOptions): TrainResult {
  const cfg = opts.config ?? CONTROL_PLANE_PROFILE;
  validateConfig(cfg);
  const seed = opts.seed ?? 42;
  const steps = Math.max(1, Math.min(opts.steps ?? 120, MAX_TRAINING_STEPS));
  const lrBase = opts.lr ?? 3e-3;
  const batchSize = Math.max(1, Math.min(opts.batchSize ?? 4, 16));
  const evalEvery = Math.max(1, opts.evalEvery ?? Math.ceil(steps / 6));

  const stats = preflightDataset(opts.records, cfg.contextLength);
  if (!stats.ok) {
    const blocking = stats.problems.filter((p) => !p.startsWith("longest record"));
    throw new Error(`DATASET_PREFLIGHT_FAILED: ${blocking.join("; ")}`);
  }
  const split = stratifiedSplit(opts.records, seed, 0.2);
  const trainWindows = buildWindows(split.train, cfg.contextLength).windows;
  const valWindows = buildWindows(split.validation, cfg.contextLength).windows;
  if (trainWindows.length === 0) throw new Error("No training windows could be built from the corpus");

  const params: ParamMap = opts.resumeFrom
    ? cloneParams(opts.resumeFrom.params)
    : initParams(cfg, seed);
  const names = Object.keys(paramShapes(cfg));
  const adam = adamInit(names, Object.fromEntries(names.map((n) => [n, params[n].length])));
  if (opts.resumeFrom?.adamT) adam.t = opts.resumeFrom.adamT;

  const rng = mulberry32(seed + 1);
  const curve: { step: number; loss: number; valLoss?: number }[] = [];
  const started = Date.now();
  const T = cfg.contextLength;
  let lastLoss = NaN;
  let lastGradNorm = 0;

  for (let step = 1; step <= steps; step += 1) {
    if (Date.now() - started > MAX_TRAINING_MS) {
      curve.push({ step, loss: lastLoss });
      break;
    }
    const ids = new Int32Array(batchSize * T);
    const targets = new Int32Array(batchSize * T);
    for (let b = 0; b < batchSize; b += 1) {
      const w = trainWindows[Math.floor(rng() * trainWindows.length)];
      ids.set(w.input, b * T);
      targets.set(w.target, b * T);
    }
    // cosine decay with a short warmup
    const warm = Math.min(1, step / Math.max(3, steps * 0.05));
    const decay = 0.5 * (1 + Math.cos((Math.PI * step) / steps));
    const lr = lrBase * warm * (0.2 + 0.8 * decay);

    const fwd = forward(params, cfg, ids, batchSize, T, targets);
    const grads = backward(params, cfg, fwd.cache!);
    const stepped = adamStep(params, grads, adam, lr, { clip: 1.0 });
    lastLoss = fwd.loss;
    lastGradNorm = stepped.gradNorm;

    if (step % evalEvery === 0 || step === steps) {
      const valLoss = evaluateLoss(params, cfg, valWindows.slice(0, 12), batchSize);
      curve.push({ step, loss: fwd.loss, valLoss });
      opts.onStep?.({ step, loss: fwd.loss, lr });
    }
  }

  const trainLoss = evaluateLoss(params, cfg, trainWindows.slice(0, 12), batchSize);
  const valLoss = evaluateLoss(params, cfg, valWindows, batchSize);
  return {
    params,
    config: cfg,
    steps,
    seed,
    trainLoss,
    valLoss,
    perplexity: Number.isFinite(valLoss) ? Math.exp(valLoss) : NaN,
    durationMs: Date.now() - started,
    curve,
    stats,
    split: { train: split.train.length, validation: split.validation.length },
    gradNorm: lastGradNorm,
  };
}

export function cloneParams(params: ParamMap): ParamMap {
  const out: ParamMap = {};
  for (const key of Object.keys(params)) out[key] = new Float32Array(params[key]);
  return out;
}

/* --------------------------- checkpoints --------------------------- */

export const CHECKPOINT_MAGIC = "LZ3CKPT";
export const CHECKPOINT_FORMAT_VERSION = 1;

export interface CheckpointHeader {
  magic: string;
  formatVersion: number;
  config: L3Config;
  shapes: Record<string, number[]>;
  order: string[];
  params: number;
  seed: number;
  steps: number;
  metrics: { trainLoss: number; valLoss: number; perplexity: number; durationMs: number };
  dataset: { records: number; sha256: string; split: { train: number; validation: number } };
  createdAt: string;
  precision: "float32";
  device: "cpu";
  externalWeights: false;
}

export interface SerializedCheckpoint {
  header: CheckpointHeader;
  payloadBase64: string;
  sha256: string;
  sizeBytes: number;
}

export function sha256Of(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function corpusSha256(records: CorpusRecord[]): string {
  return sha256Of(records.map((r) => `${r.language}|${r.domain}|${corpusToText(r)}`).join("\n"));
}

export function serializeCheckpoint(
  params: ParamMap,
  cfg: L3Config,
  meta: {
    seed: number;
    steps: number;
    metrics: CheckpointHeader["metrics"];
    dataset: CheckpointHeader["dataset"];
  },
): SerializedCheckpoint {
  const shapes = paramShapes(cfg);
  const order = Object.keys(shapes);
  let total = 0;
  for (const name of order) total += params[name].length;
  const buf = new Float32Array(total);
  let offset = 0;
  for (const name of order) {
    buf.set(params[name], offset);
    offset += params[name].length;
  }
  const bytes = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  const payloadBase64 = bytes.toString("base64");
  const header: CheckpointHeader = {
    magic: CHECKPOINT_MAGIC,
    formatVersion: CHECKPOINT_FORMAT_VERSION,
    config: cfg,
    shapes,
    order,
    params: total,
    seed: meta.seed,
    steps: meta.steps,
    metrics: meta.metrics,
    dataset: meta.dataset,
    createdAt: new Date().toISOString(),
    precision: "float32",
    device: "cpu",
    externalWeights: false,
  };
  return {
    header,
    payloadBase64,
    sha256: sha256Of(payloadBase64),
    sizeBytes: bytes.byteLength,
  };
}

export interface DeserializeResult {
  params: ParamMap;
  header: CheckpointHeader;
  integrity: "verified" | "corrupt";
  reason?: string;
}

export function deserializeCheckpoint(
  header: CheckpointHeader,
  payloadBase64: string,
  expectedSha256: string,
): DeserializeResult {
  if (header.magic !== CHECKPOINT_MAGIC) {
    return { params: {}, header, integrity: "corrupt", reason: "MAGIC_MISMATCH" };
  }
  const actual = sha256Of(payloadBase64);
  if (actual.toLowerCase() !== expectedSha256.toLowerCase()) {
    return { params: {}, header, integrity: "corrupt", reason: `SHA256_MISMATCH ${actual} != ${expectedSha256}` };
  }
  const bytes = Buffer.from(payloadBase64, "base64");
  if (bytes.byteLength % 4 !== 0) {
    return { params: {}, header, integrity: "corrupt", reason: "PAYLOAD_NOT_FLOAT32_ALIGNED" };
  }
  const buf = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const params: ParamMap = {};
  let offset = 0;
  for (const name of header.order) {
    const size = header.shapes[name].reduce((a, b) => a * b, 1);
    if (offset + size > buf.length) {
      return { params: {}, header, integrity: "corrupt", reason: `TRUNCATED_AT_${name}` };
    }
    params[name] = buf.slice(offset, offset + size);
    offset += size;
  }
  if (offset !== buf.length) {
    return { params, header, integrity: "corrupt", reason: `EXTRA_${buf.length - offset}_FLOATS` };
  }
  for (const name of header.order) {
    const arr = params[name];
    for (let i = 0; i < arr.length; i += 1) {
      if (!Number.isFinite(arr[i])) return { params, header, integrity: "corrupt", reason: `NON_FINITE_WEIGHT_IN_${name}` };
    }
  }
  return { params, header, integrity: "verified" };
}

/**
 * Real verification: integrity hash + forward pass + generation.
 * A checkpoint that cannot answer a prompt is not "ready".
 */
export function verifyCheckpoint(
  header: CheckpointHeader,
  payloadBase64: string,
  expectedSha256: string,
  tk: ByteTokenizer = defaultTokenizer,
) {
  const started = Date.now();
  const loaded = deserializeCheckpoint(header, payloadBase64, expectedSha256);
  if (loaded.integrity !== "verified") {
    return { ok: false, stage: "deserialize" as const, reason: loaded.reason, durationMs: Date.now() - started };
  }
  try {
    const cfg = loaded.header.config;
    const probe = tk.encode("ما هو LAZAYNOVA؟", { addBos: true }).slice(0, Math.min(16, cfg.contextLength));
    const ids = new Int32Array(cfg.contextLength);
    const targets = new Int32Array(cfg.contextLength);
    ids.set(probe, 0);
    for (let i = 0; i < cfg.contextLength - 1; i += 1) targets[i] = ids[i + 1];
    targets[cfg.contextLength - 1] = EOS;
    const fwd = forward(loaded.params, cfg, ids, 1, cfg.contextLength, targets);
    if (!Number.isFinite(fwd.loss)) throw new Error("NON_FINITE_LOSS");
    const gen = generate(loaded.params, cfg, Array.from(probe), (x) => tk.decodePartial(x), {
      maxNewTokens: 12,
      temperature: 0.8,
      topK: 6,
      seed: 7,
    });
    return {
      ok: true,
      stage: "inference" as const,
      probeLoss: fwd.loss,
      sampleGeneration: gen.text,
      tokensGenerated: gen.tokensGenerated,
      params: countParams(cfg),
      durationMs: Date.now() - started,
    };
  } catch (err) {
    return {
      ok: false,
      stage: "inference" as const,
      reason: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    };
  }
}
