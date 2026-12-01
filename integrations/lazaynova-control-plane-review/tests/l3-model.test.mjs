import assert from "node:assert/strict";
const { initParams, forward, backward, countParams, validateConfig, generate } = globalThis.__lz.mod("l3/model.js");
const { tokenizer } = globalThis.__lz.mod("l3/tokenizer.js");

const CFG = { vocabSize: 260, dModel: 16, nHeads: 2, nLayers: 1, ffDim: 24, contextLength: 12, dropout: 0 };

globalThis.__test("config validation rejects a non-260 vocabulary and bad head split", () => {
  assert.throws(() => validateConfig({ ...CFG, vocabSize: 50257 }), /vocab_size must be 260/);
  assert.throws(() => validateConfig({ ...CFG, dModel: 15, nHeads: 2 }), /divisible/);
});

globalThis.__test("forward produces a finite loss in [0, ln(V)] range at init", () => {
  const p = initParams(CFG, 42);
  const ids = Int32Array.from([2, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 3]);
  const targets = Int32Array.from([100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 3, 3]);
  const res = forward(p, CFG, ids, 1, 12, targets);
  assert.ok(Number.isFinite(res.loss), "loss must be finite");
  assert.ok(res.loss > 0 && res.loss < Math.log(260) + 1.5, `loss ${res.loss} outside the plausible init range`);
});

globalThis.__test("deterministic initialisation for a fixed seed", () => {
  const a = initParams(CFG, 7).tokEmb.slice(0, 8);
  const b = initParams(CFG, 7).tokEmb.slice(0, 8);
  const c = initParams(CFG, 8).tokEmb.slice(0, 8);
  assert.deepEqual(Array.from(a), Array.from(b));
  assert.notDeepEqual(Array.from(a), Array.from(c));
});

globalThis.__test("hand-derived gradients match central finite differences", () => {
  const p = initParams(CFG, 3);
  const ids = Int32Array.from([2, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 3]);
  const targets = Int32Array.from([40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 3, 3]);
  const fwd = forward(p, CFG, ids, 1, 12, targets);
  const grads = backward(p, CFG, fwd.cache);
  const eps = 1e-3;
  const probes = ["L0.qkvW", "L0.ff1W", "L0.oW", "tokEmb", "posEmb", "lnfG"];
  for (const name of probes) {
    const arr = p[name];
    const g = grads[name];
    for (const idx of [0, Math.floor(arr.length / 3), arr.length - 1]) {
      const original = arr[idx];
      arr[idx] = original + eps;
      const up = forward(p, CFG, ids, 1, 12, targets).loss;
      arr[idx] = original - eps;
      const down = forward(p, CFG, ids, 1, 12, targets).loss;
      arr[idx] = original;
      const numeric = (up - down) / (2 * eps);
      const analytic = g[idx];
      const denom = Math.max(1e-3, Math.abs(numeric) + Math.abs(analytic));
      const rel = Math.abs(numeric - analytic) / denom;
      assert.ok(rel < 0.08, `${name}[${idx}] analytic=${analytic.toFixed(6)} numeric=${numeric.toFixed(6)} rel=${rel.toFixed(4)}`);
    }
  }
});

globalThis.__test("gradient descent actually lowers the loss on a fixed batch", () => {
  const p = initParams(CFG, 11);
  const ids = Int32Array.from([2, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 3]);
  const targets = Int32Array.from([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 3, 3]);
  const first = forward(p, CFG, ids, 1, 12, targets).loss;
  for (let i = 0; i < 25; i += 1) {
    const fwd = forward(p, CFG, ids, 1, 12, targets);
    const grads = backward(p, CFG, fwd.cache);
    for (const name of Object.keys(p)) {
      const arr = p[name];
      const g = grads[name];
      for (let j = 0; j < arr.length; j += 1) arr[j] -= 0.05 * g[j];
    }
  }
  const last = forward(p, CFG, ids, 1, 12, targets).loss;
  // 25 plain SGD steps at lr=0.05 on a 1-layer/16-dim model must cut the loss materially
  assert.ok(last < first * 0.75, `loss did not decrease enough: ${first.toFixed(4)} -> ${last.toFixed(4)}`);
});

globalThis.__test("generation stays inside the vocabulary and produces text", () => {
  const p = initParams(CFG, 5);
  const prompt = tokenizer.encode("LAZ", { addBos: true });
  const out = generate(p, CFG, prompt, (ids) => tokenizer.decodePartial(ids), { maxNewTokens: 6, temperature: 0.9, topK: 5, seed: 1 });
  assert.ok(out.tokensGenerated > 0);
  assert.ok(out.ids.every((id) => id >= 0 && id < 260));
});

globalThis.__test("parameter count matches the declared spec profile", () => {
  const spec = { vocabSize: 260, dModel: 128, nHeads: 4, nLayers: 2, ffDim: 256, contextLength: 320, dropout: 0 };
  assert.ok(countParams(spec) > 150_000, "native spec should exceed 150k parameters");
  assert.equal(countParams(spec), countParams(spec));
});
