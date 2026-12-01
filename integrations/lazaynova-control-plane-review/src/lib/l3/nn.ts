/**
 * LAZAYNOVA L3 — dense CPU primitives (float32, no external ML runtime).
 *
 * Everything here is written from scratch: matmul, layernorm, GELU,
 * causal multi-head attention and Adam. The native-first principle means
 * the control plane can train and serve an L3 checkpoint without torch,
 * without a GPU and without any external model API.
 */

export type F32 = Float32Array;

export function zeros(n: number): F32 {
  return new Float32Array(n);
}

/** Deterministic PRNG (mulberry32) — required for reproducible runs. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Y[n,o] = sum_i X[n,i] * W[o,i] + b[o]  (W stored row-major [out,in]). */
export function linearFwd(X: F32, W: F32, b: F32, n: number, inDim: number, outDim: number): F32 {
  const Y = new Float32Array(n * outDim);
  for (let row = 0; row < n; row += 1) {
    const xBase = row * inDim;
    const yBase = row * outDim;
    for (let o = 0; o < outDim; o += 1) {
      const wBase = o * inDim;
      let acc = b[o];
      for (let i = 0; i < inDim; i += 1) acc += X[xBase + i] * W[wBase + i];
      Y[yBase + o] = acc;
    }
  }
  return Y;
}

export interface LinearBwd {
  dX: F32;
  dW: F32;
  db: F32;
}

export function linearBwd(
  dY: F32,
  X: F32,
  W: F32,
  n: number,
  inDim: number,
  outDim: number,
): LinearBwd {
  const dX = new Float32Array(n * inDim);
  const dW = new Float32Array(outDim * inDim);
  const db = new Float32Array(outDim);
  for (let row = 0; row < n; row += 1) {
    const xBase = row * inDim;
    const yBase = row * outDim;
    for (let o = 0; o < outDim; o += 1) {
      const g = dY[yBase + o];
      if (g === 0) continue;
      db[o] += g;
      const wBase = o * inDim;
      for (let i = 0; i < inDim; i += 1) {
        dW[wBase + i] += g * X[xBase + i];
        dX[xBase + i] += g * W[wBase + i];
      }
    }
  }
  return { dX, dW, db };
}

export interface LnCache {
  xhat: F32;
  rstd: F32;
}

export function layerNormFwd(X: F32, g: F32, b: F32, n: number, dim: number): { Y: F32; cache: LnCache } {
  const Y = new Float32Array(n * dim);
  const xhat = new Float32Array(n * dim);
  const rstd = new Float32Array(n);
  const eps = 1e-5;
  for (let row = 0; row < n; row += 1) {
    const base = row * dim;
    let mean = 0;
    for (let d = 0; d < dim; d += 1) mean += X[base + d];
    mean /= dim;
    let variance = 0;
    for (let d = 0; d < dim; d += 1) {
      const diff = X[base + d] - mean;
      variance += diff * diff;
    }
    const r = 1 / Math.sqrt(variance / dim + eps);
    rstd[row] = r;
    for (let d = 0; d < dim; d += 1) {
      const xh = (X[base + d] - mean) * r;
      xhat[base + d] = xh;
      Y[base + d] = xh * g[d] + b[d];
    }
  }
  return { Y, cache: { xhat, rstd } };
}

export interface LnBwd {
  dX: F32;
  dg: F32;
  db: F32;
}

export function layerNormBwd(dY: F32, cache: LnCache, g: F32, n: number, dim: number): LnBwd {
  const dX = new Float32Array(n * dim);
  const dg = new Float32Array(dim);
  const db = new Float32Array(dim);
  const { xhat, rstd } = cache;
  for (let row = 0; row < n; row += 1) {
    const base = row * dim;
    const r = rstd[row];
    let sumDxhat = 0;
    let sumDxhatXhat = 0;
    for (let d = 0; d < dim; d += 1) {
      dg[d] += dY[base + d] * xhat[base + d];
      db[d] += dY[base + d];
      const dxh = dY[base + d] * g[d];
      sumDxhat += dxh;
      sumDxhatXhat += dxh * xhat[base + d];
    }
    const invDim = 1 / dim;
    for (let d = 0; d < dim; d += 1) {
      const dxh = dY[base + d] * g[d];
      dX[base + d] = r * (dxh - invDim * sumDxhat - invDim * xhat[base + d] * sumDxhatXhat);
    }
  }
  return { dX, dg, db };
}

const SQRT_2 = Math.SQRT2;
const INV_SQRT_2PI = 0.3989422804014327;

/** Abramowitz & Stegun 7.1.26 — accurate to ~1.5e-7, enough for float32 training. */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

export function geluFwd(X: F32): F32 {
  const Y = new Float32Array(X.length);
  for (let i = 0; i < X.length; i += 1) {
    const x = X[i];
    Y[i] = 0.5 * x * (1 + erf(x / SQRT_2));
  }
  return Y;
}

export function geluBwd(dY: F32, X: F32): F32 {
  const dX = new Float32Array(X.length);
  for (let i = 0; i < X.length; i += 1) {
    const x = X[i];
    const cdf = 0.5 * (1 + erf(x / SQRT_2));
    const pdf = INV_SQRT_2PI * Math.exp(-0.5 * x * x);
    dX[i] = dY[i] * (cdf + x * pdf);
  }
  return dX;
}

export interface AttnCache {
  q: F32;
  k: F32;
  v: F32;
  weights: F32; // [B,H,T,T] lower-triangular rows normalised
  scale: number;
}

/** Causal multi-head attention. q/k/v are [B,T,H*hd] already split-ready. */
export function attentionFwd(
  qkv: F32,
  B: number,
  T: number,
  H: number,
  dim: number,
): { out: F32; cache: AttnCache } {
  const hd = dim / H;
  const scale = 1 / Math.sqrt(hd);
  const q = new Float32Array(B * H * T * hd);
  const k = new Float32Array(B * H * T * hd);
  const v = new Float32Array(B * H * T * hd);
  const weights = new Float32Array(B * H * T * T);
  const out = new Float32Array(B * T * dim);

  for (let b = 0; b < B; b += 1) {
    for (let t = 0; t < T; t += 1) {
      const src = (b * T + t) * (3 * dim);
      for (let h = 0; h < H; h += 1) {
        const dst = ((b * H + h) * T + t) * hd;
        for (let d = 0; d < hd; d += 1) {
          q[dst + d] = qkv[src + h * hd + d];
          k[dst + d] = qkv[src + dim + h * hd + d];
          v[dst + d] = qkv[src + 2 * dim + h * hd + d];
        }
      }
    }
  }

  for (let b = 0; b < B; b += 1) {
    for (let h = 0; h < H; h += 1) {
      const bh = b * H + h;
      for (let i = 0; i < T; i += 1) {
        const wBase = (bh * T + i) * T;
        const qBase = (bh * T + i) * hd;
        let max = -Infinity;
        for (let j = 0; j <= i; j += 1) {
          const kBase = (bh * T + j) * hd;
          let s = 0;
          for (let d = 0; d < hd; d += 1) s += q[qBase + d] * k[kBase + d];
          s *= scale;
          weights[wBase + j] = s;
          if (s > max) max = s;
        }
        let sum = 0;
        for (let j = 0; j <= i; j += 1) {
          const e = Math.exp(weights[wBase + j] - max);
          weights[wBase + j] = e;
          sum += e;
        }
        const inv = 1 / (sum || 1);
        for (let j = 0; j <= i; j += 1) weights[wBase + j] *= inv;
        for (let j = i + 1; j < T; j += 1) weights[wBase + j] = 0;

        const oBase = (b * T + i) * dim + h * hd;
        for (let d = 0; d < hd; d += 1) {
          let acc = 0;
          for (let j = 0; j <= i; j += 1) acc += weights[wBase + j] * v[(bh * T + j) * hd + d];
          out[oBase + d] = acc;
        }
      }
    }
  }
  return { out, cache: { q, k, v, weights, scale } };
}

/** Returns gradients w.r.t. the fused qkv buffer [B,T,3*dim]. */
export function attentionBwd(dOut: F32, cache: AttnCache, B: number, T: number, H: number, dim: number): F32 {
  const { q, k, v, weights, scale } = cache;
  const hd = dim / H;
  const dqkv = new Float32Array(B * T * 3 * dim);
  const dv = new Float32Array(B * H * T * hd);
  const dWeights = new Float32Array(B * H * T * T);

  for (let b = 0; b < B; b += 1) {
    for (let h = 0; h < H; h += 1) {
      const bh = b * H + h;
      for (let i = 0; i < T; i += 1) {
        const oBase = (b * T + i) * dim + h * hd;
        const wBase = (bh * T + i) * T;
        for (let j = 0; j <= i; j += 1) {
          const vBase = (bh * T + j) * hd;
          let dot = 0;
          for (let d = 0; d < hd; d += 1) {
            dot += dOut[oBase + d] * v[vBase + d];
            dv[vBase + d] += weights[wBase + j] * dOut[oBase + d];
          }
          dWeights[wBase + j] = dot;
        }
      }
      // softmax backward per row
      for (let i = 0; i < T; i += 1) {
        const wBase = (bh * T + i) * T;
        let s = 0;
        for (let j = 0; j <= i; j += 1) s += weights[wBase + j] * dWeights[wBase + j];
        const qBase = (bh * T + i) * hd;
        for (let j = 0; j <= i; j += 1) {
          const ds = weights[wBase + j] * (dWeights[wBase + j] - s) * scale;
          const kBase = (bh * T + j) * hd;
          for (let d = 0; d < hd; d += 1) {
            dqkv[(b * T + i) * 3 * dim + h * hd + d] += ds * k[kBase + d];
            dqkv[(b * T + j) * 3 * dim + dim + h * hd + d] += ds * q[qBase + d];
          }
        }
      }
      for (let j = 0; j < T; j += 1) {
        const vBase = (bh * T + j) * hd;
        for (let d = 0; d < hd; d += 1) {
          dqkv[(b * T + j) * 3 * dim + 2 * dim + h * hd + d] += dv[vBase + d];
        }
      }
    }
  }
  return dqkv;
}

/** Cross-entropy over a tied head; returns loss and dLogits (already /N). */
export function crossEntropyFwd(
  logits: F32,
  targets: Int32Array,
  n: number,
  V: number,
): { loss: number; dLogits: F32; probs: F32 } {
  const probs = new Float32Array(n * V);
  const dLogits = new Float32Array(n * V);
  let total = 0;
  for (let row = 0; row < n; row += 1) {
    const base = row * V;
    let max = -Infinity;
    for (let c = 0; c < V; c += 1) if (logits[base + c] > max) max = logits[base + c];
    let sum = 0;
    for (let c = 0; c < V; c += 1) {
      const e = Math.exp(logits[base + c] - max);
      probs[base + c] = e;
      sum += e;
    }
    const inv = 1 / (sum || 1);
    for (let c = 0; c < V; c += 1) probs[base + c] *= inv;
    const target = targets[row];
    const p = Math.max(probs[base + target], 1e-12);
    total += -Math.log(p);
    for (let c = 0; c < V; c += 1) dLogits[base + c] = (probs[base + c] - (c === target ? 1 : 0)) / n;
  }
  return { loss: total / n, dLogits, probs };
}

export interface AdamState {
  m: Record<string, F32>;
  v: Record<string, F32>;
  t: number;
}

export function adamInit(names: string[], sizes: Record<string, number>): AdamState {
  const m: Record<string, F32> = {};
  const v: Record<string, F32> = {};
  for (const name of names) {
    m[name] = new Float32Array(sizes[name]);
    v[name] = new Float32Array(sizes[name]);
  }
  return { m, v, t: 0 };
}

export function adamStep(
  params: Record<string, F32>,
  grads: Record<string, F32>,
  state: AdamState,
  lr: number,
  opts: { beta1?: number; beta2?: number; eps?: number; clip?: number } = {},
): { gradNorm: number } {
  const beta1 = opts.beta1 ?? 0.9;
  const beta2 = opts.beta2 ?? 0.999;
  const eps = opts.eps ?? 1e-8;
  const clip = opts.clip ?? 1.0;
  state.t += 1;

  let norm = 0;
  for (const name of Object.keys(params)) {
    const g = grads[name];
    if (!g) continue;
    for (let i = 0; i < g.length; i += 1) norm += g[i] * g[i];
  }
  norm = Math.sqrt(norm);
  const scale = norm > clip && norm > 0 ? clip / norm : 1;

  const bc1 = 1 - Math.pow(beta1, state.t);
  const bc2 = 1 - Math.pow(beta2, state.t);
  for (const name of Object.keys(params)) {
    const p = params[name];
    const g = grads[name];
    if (!g) continue;
    const m = state.m[name];
    const v = state.v[name];
    for (let i = 0; i < p.length; i += 1) {
      const gi = g[i] * scale;
      m[i] = beta1 * m[i] + (1 - beta1) * gi;
      v[i] = beta2 * v[i] + (1 - beta2) * gi * gi;
      p[i] -= (lr * (m[i] / bc1)) / (Math.sqrt(v[i] / bc2) + eps);
    }
  }
  return { gradNorm: norm };
}
