/**
 * LAZAYNOVA L3 — decoder-only Transformer, initialised from scratch.
 *
 * Architecture parity with the native Python core:
 *   modules/native_models/l3/model.py  (CausalSelfAttention + FeedForward + Block)
 *   config/models/l3.json              (vocab 260 / d_model 128 / heads 4 / layers 2 / ff 256)
 *
 * This file contains a *complete* forward pass, a *complete* hand-derived
 * backward pass, and autoregressive generation. No external weights are
 * loaded: `external_weights = false`, exactly as the native config states.
 */
import {
  F32,
  zeros,
  mulberry32,
  gauss,
  linearFwd,
  linearBwd,
  layerNormFwd,
  layerNormBwd,
  geluFwd,
  geluBwd,
  attentionFwd,
  attentionBwd,
  crossEntropyFwd,
  LnCache,
  AttnCache,
} from "./nn";

export interface L3Config {
  vocabSize: number;
  dModel: number;
  nHeads: number;
  nLayers: number;
  ffDim: number;
  contextLength: number;
  dropout: number;
}

/** The canonical native spec (config/models/l3.json + train_l3_v4 context). */
export const NATIVE_L3_SPEC: L3Config = {
  vocabSize: 260,
  dModel: 128,
  nHeads: 4,
  nLayers: 2,
  ffDim: 256,
  contextLength: 320,
  dropout: 0,
};

/**
 * Control-plane profile: same architecture family, scaled so a checkpoint can
 * be trained and verified on CPU inside a serverless runtime in seconds.
 * It is *explicitly* labelled as a derived profile, never as the full L3.
 */
export const CONTROL_PLANE_PROFILE: L3Config = {
  vocabSize: 260,
  dModel: 48,
  nHeads: 4,
  nLayers: 2,
  ffDim: 96,
  contextLength: 64,
  dropout: 0,
};

export type ParamMap = Record<string, F32>;

export function validateConfig(cfg: L3Config): void {
  if (cfg.vocabSize !== 260) throw new Error(`vocab_size must be 260 (got ${cfg.vocabSize})`);
  if (cfg.dModel % cfg.nHeads !== 0) throw new Error("d_model must be divisible by n_heads");
  if (cfg.nHeads < 1 || cfg.nLayers < 1) throw new Error("n_heads and n_layers must be >= 1");
  if (cfg.contextLength < 2) throw new Error("context_length must be >= 2");
  if (cfg.ffDim < 1) throw new Error("ff_dim must be >= 1");
}

export function paramShapes(cfg: L3Config): Record<string, number[]> {
  const { dModel: D, ffDim: F, nLayers: L, vocabSize: V, contextLength: C } = cfg;
  const shapes: Record<string, number[]> = {
    tokEmb: [V, D],
    posEmb: [C, D],
    lnfG: [D],
    lnfB: [D],
  };
  for (let i = 0; i < L; i += 1) {
    shapes[`L${i}.qkvW`] = [3 * D, D];
    shapes[`L${i}.qkvB`] = [3 * D];
    shapes[`L${i}.oW`] = [D, D];
    shapes[`L${i}.oB`] = [D];
    shapes[`L${i}.ln1G`] = [D];
    shapes[`L${i}.ln1B`] = [D];
    shapes[`L${i}.ff1W`] = [F, D];
    shapes[`L${i}.ff1B`] = [F];
    shapes[`L${i}.ff2W`] = [D, F];
    shapes[`L${i}.ff2B`] = [D];
    shapes[`L${i}.ln2G`] = [D];
    shapes[`L${i}.ln2B`] = [D];
  }
  return shapes;
}

export function countParams(cfg: L3Config): number {
  const shapes = paramShapes(cfg);
  let total = 0;
  for (const key of Object.keys(shapes)) total += shapes[key].reduce((a, b) => a * b, 1);
  return total;
}

export function initParams(cfg: L3Config, seed = 42): ParamMap {
  validateConfig(cfg);
  const rng = mulberry32(seed);
  const shapes = paramShapes(cfg);
  const params: ParamMap = {};
  for (const name of Object.keys(shapes)) {
    const size = shapes[name].reduce((a, b) => a * b, 1);
    const arr = new Float32Array(size);
    if (name.endsWith("ln1G") || name.endsWith("ln2G") || name === "lnfG") {
      arr.fill(1);
    } else if (name.endsWith("B") || name.endsWith("ln1B") || name.endsWith("ln2B") || name === "lnfB") {
      arr.fill(0);
    } else {
      const fanIn = shapes[name][shapes[name].length - 1];
      const std = name === "tokEmb" ? 0.04 : name === "posEmb" ? 0.02 : 1 / Math.sqrt(fanIn);
      for (let i = 0; i < size; i += 1) arr[i] = gauss(rng) * std;
    }
    params[name] = arr;
  }
  return params;
}

interface LayerCache {
  x: F32;
  ln1: LnCache;
  ln1Out: F32;
  qkv: F32;
  attn: AttnCache;
  attnOut: F32;
  x1: F32;
  ln2: LnCache;
  ln2Out: F32;
  ff1Pre: F32;
  ff1Out: F32;
}

export interface ForwardCache {
  B: number;
  T: number;
  layers: LayerCache[];
  lnfCache: LnCache;
  lnfOut: F32;
  x: F32;
  dLogits?: F32;
  inputIds?: Int32Array;
}

export interface ForwardResult {
  loss: number;
  logits?: F32;
  cache?: ForwardCache;
}

const headBiasCache = new Map<number, F32>();
function zeroBias(V: number): F32 {
  let b = headBiasCache.get(V);
  if (!b) {
    b = zeros(V);
    headBiasCache.set(V, b);
  }
  return b;
}

export function forward(
  params: ParamMap,
  cfg: L3Config,
  ids: Int32Array,
  B: number,
  T: number,
  targets?: Int32Array,
): ForwardResult {
  const { dModel: D, nHeads: H, nLayers: L, vocabSize: V } = cfg;
  const N = B * T;
  if (T > cfg.contextLength) throw new Error(`sequence length ${T} exceeds context ${cfg.contextLength}`);

  const x = new Float32Array(N * D);
  for (let b = 0; b < B; b += 1) {
    for (let t = 0; t < T; t += 1) {
      const id = ids[b * T + t];
      if (id < 0 || id >= V) throw new Error(`token id outside vocabulary: ${id}`);
      const dst = (b * T + t) * D;
      for (let d = 0; d < D; d += 1) x[dst + d] = params.tokEmb[id * D + d] + params.posEmb[t * D + d];
    }
  }

  const layers: LayerCache[] = [];
  let cur = x;
  for (let i = 0; i < L; i += 1) {
    const p = (k: string) => params[`L${i}.${k}`];
    const ln1 = layerNormFwd(cur, p("ln1G"), p("ln1B"), N, D);
    const qkv = linearFwd(ln1.Y, p("qkvW"), p("qkvB"), N, D, 3 * D);
    const attn = attentionFwd(qkv, B, T, H, D);
    const proj = linearFwd(attn.out, p("oW"), p("oB"), N, D, D);
    const x1 = new Float32Array(N * D);
    for (let j = 0; j < N * D; j += 1) x1[j] = cur[j] + proj[j];
    const ln2 = layerNormFwd(x1, p("ln2G"), p("ln2B"), N, D);
    const ff1Pre = linearFwd(ln2.Y, p("ff1W"), p("ff1B"), N, D, cfg.ffDim);
    const ff1Out = geluFwd(ff1Pre);
    const ff2 = linearFwd(ff1Out, p("ff2W"), p("ff2B"), N, cfg.ffDim, D);
    const x2 = new Float32Array(N * D);
    for (let j = 0; j < N * D; j += 1) x2[j] = x1[j] + ff2[j];
    layers.push({
      x: cur,
      ln1: ln1.cache,
      ln1Out: ln1.Y,
      qkv,
      attn: attn.cache,
      attnOut: attn.out,
      x1,
      ln2: ln2.cache,
      ln2Out: ln2.Y,
      ff1Pre,
      ff1Out,
    });
    cur = x2;
  }

  const lnf = layerNormFwd(cur, params.lnfG, params.lnfB, N, D);
  const logits = linearFwd(lnf.Y, params.tokEmb, zeroBias(V), N, D, V);

  if (!targets) return { loss: NaN, logits, cache: { B, T, layers, lnfCache: lnf.cache, lnfOut: lnf.Y, x: cur } };
  const ce = crossEntropyFwd(logits, targets, N, V);
  const cacheWithGrads: ForwardCache = {
    B,
    T,
    layers,
    lnfCache: lnf.cache,
    lnfOut: lnf.Y,
    x: cur,
    dLogits: ce.dLogits,
    inputIds: ids,
  };
  return { loss: ce.loss, logits, cache: cacheWithGrads };
}

export function backward(params: ParamMap, cfg: L3Config, cache: ForwardCache): ParamMap {
  const { dModel: D, nHeads: H, nLayers: L, vocabSize: V, ffDim: F } = cfg;
  const { B, T } = cache;
  const dLogits = cache.dLogits;
  const inputIds = cache.inputIds;
  if (!dLogits || !inputIds) throw new Error("backward requires a forward pass with targets");
  const N = B * T;
  const grads: ParamMap = {};
  for (const name of Object.keys(params)) grads[name] = new Float32Array(params[name].length);

  // Tied head: logits = lnfOut @ tokEmb^T
  const head = linearBwd(dLogits, cache.lnfOut, params.tokEmb, N, D, V);
  for (let i = 0; i < head.dW.length; i += 1) grads.tokEmb[i] += head.dW[i];
  let dx = head.dX;

  const lnf = layerNormBwd(dx, cache.lnfCache, params.lnfG, N, D);
  grads.lnfG.set(lnf.dg);
  grads.lnfB.set(lnf.db);
  dx = lnf.dX;

  for (let i = L - 1; i >= 0; i -= 1) {
    const lc = cache.layers[i];
    const key = (k: string) => `L${i}.${k}`;
    const g = (k: string) => grads[key(k)];

    // residual + feed-forward
    const ff2 = linearBwd(dx, lc.ff1Out, params[key("ff2W")], N, F, D);
    g("ff2W").set(ff2.dW);
    g("ff2B").set(ff2.db);
    const dGelu = geluBwd(ff2.dX, lc.ff1Pre);
    const ff1 = linearBwd(dGelu, lc.ln2Out, params[key("ff1W")], N, D, F);
    g("ff1W").set(ff1.dW);
    g("ff1B").set(ff1.db);
    const ln2 = layerNormBwd(ff1.dX, lc.ln2, params[key("ln2G")], N, D);
    g("ln2G").set(ln2.dg);
    g("ln2B").set(ln2.db);
    let dx1 = ln2.dX;
    for (let j = 0; j < N * D; j += 1) dx1[j] += dx[j]; // residual from x2

    // attention block
    const proj = linearBwd(dx1, lc.attnOut, params[key("oW")], N, D, D);
    g("oW").set(proj.dW);
    g("oB").set(proj.db);
    const dqkv = attentionBwd(proj.dX, lc.attn, B, T, H, D);
    const qkv = linearBwd(dqkv, lc.ln1Out, params[key("qkvW")], N, D, 3 * D);
    g("qkvW").set(qkv.dW);
    g("qkvB").set(qkv.db);
    const ln1 = layerNormBwd(qkv.dX, lc.ln1, params[key("ln1G")], N, D);
    g("ln1G").set(ln1.dg);
    g("ln1B").set(ln1.db);
    dx = ln1.dX;
    for (let j = 0; j < N * D; j += 1) dx[j] += dx1[j]; // residual from x1
  }

  // embedding gradient
  for (let b = 0; b < B; b += 1) {
    for (let t = 0; t < T; t += 1) {
      const id = inputIds[b * T + t];
      const src = (b * T + t) * D;
      for (let d = 0; d < D; d += 1) {
        grads.tokEmb[id * D + d] += dx[src + d];
        grads.posEmb[t * D + d] += dx[src + d];
      }
    }
  }
  return grads;
}

/** Attach the input ids to the cache (needed by backward for embeddings). */
export function attachInputs(cache: ForwardCache, ids: Int32Array): void {
  (cache as unknown as { inputIds: Int32Array }).inputIds = ids;
}

export interface GenerateOptions {
  maxNewTokens?: number;
  temperature?: number;
  topK?: number;
  seed?: number;
  stopOnEos?: boolean;
}

export interface GenerateResult {
  ids: number[];
  text: string;
  tokensGenerated: number;
  meanLogProb: number;
}

export function generate(
  params: ParamMap,
  cfg: L3Config,
  promptIds: number[],
  decodePartial: (ids: ArrayLike<number>) => string,
  opts: GenerateOptions = {},
  EOS = 3,
): GenerateResult {
  const maxNew = Math.min(opts.maxNewTokens ?? 48, cfg.contextLength - 1);
  const temperature = Math.max(opts.temperature ?? 0.85, 1e-3);
  const topK = Math.max(1, Math.min(opts.topK ?? 8, cfg.vocabSize));
  const rng = mulberry32(opts.seed ?? 20260101);
  const ids = promptIds.slice(0, cfg.contextLength - maxNew - 1);
  let logProbSum = 0;
  let generated = 0;

  while (generated < maxNew) {
    const T = ids.length;
    const input = Int32Array.from(ids);
    const res = forward(params, cfg, input, 1, T);
    const logits = res.logits as F32;
    const last = new Float32Array(cfg.vocabSize);
    for (let c = 0; c < cfg.vocabSize; c += 1) last[c] = logits[(T - 1) * cfg.vocabSize + c] / temperature;

    const order = Array.from({ length: cfg.vocabSize }, (_, i) => i).sort((a, b) => last[b] - last[a]);
    const chosen = order.slice(0, topK);
    let max = -Infinity;
    for (const c of chosen) if (last[c] > max) max = last[c];
    let sum = 0;
    const probs = chosen.map((c) => {
      const e = Math.exp(last[c] - max);
      sum += e;
      return e;
    });
    let r = rng() * sum;
    let pick = chosen[0];
    for (let i = 0; i < chosen.length; i += 1) {
      r -= probs[i];
      if (r <= 0) {
        pick = chosen[i];
        break;
      }
      pick = chosen[i];
    }
    const p = Math.exp(last[pick] - max) / sum;
    logProbSum += Math.log(Math.max(p, 1e-12));
    ids.push(pick);
    generated += 1;
    if (opts.stopOnEos !== false && pick === EOS) break;
  }

  return {
    ids,
    text: decodePartial(ids.slice(promptIds.length)),
    tokensGenerated: generated,
    meanLogProb: generated ? logProbSum / generated : 0,
  };
}
