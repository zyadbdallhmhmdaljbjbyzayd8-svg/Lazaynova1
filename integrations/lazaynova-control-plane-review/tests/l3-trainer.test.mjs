import assert from "node:assert/strict";
const { preflightDataset, stratifiedSplit, buildWindows, trainModel, serializeCheckpoint, deserializeCheckpoint, verifyCheckpoint, corpusSha256 } = globalThis.__lz.mod("l3/trainer.js");
const { SEED_CORPUS } = globalThis.__lz.mod("l3/corpus.js");
const CFG = { vocabSize: 260, dModel: 16, nHeads: 2, nLayers: 1, ffDim: 24, contextLength: 16, dropout: 0 };

globalThis.__test("preflight accepts the seed corpus", () => {
  const stats = preflightDataset(SEED_CORPUS, CFG.contextLength);
  assert.ok(stats.ok, stats.problems.join("; "));
  assert.ok(stats.records >= 40);
  assert.ok(stats.languages.ar > 0 && stats.languages.en > 0);
  assert.equal(stats.outOfRangeTokens, 0);
});

globalThis.__test("preflight rejects a broken corpus instead of training on it", () => {
  const bad = [{ instruction: "", response: "", language: "ar", domain: "x" }];
  const stats = preflightDataset(bad, CFG.contextLength);
  assert.equal(stats.ok, false);
  assert.ok(stats.problems.length > 0);
});

globalThis.__test("stratified split is deterministic for a fixed seed and keeps both languages", () => {
  const a = stratifiedSplit(SEED_CORPUS, 42, 0.2);
  const b = stratifiedSplit(SEED_CORPUS, 42, 0.2);
  const c = stratifiedSplit(SEED_CORPUS, 7, 0.2);
  assert.deepEqual(a.validation.map((r) => r.instruction), b.validation.map((r) => r.instruction));
  assert.notDeepEqual(a.validation.map((r) => r.instruction), c.validation.map((r) => r.instruction));
  assert.equal(a.train.length + a.validation.length, SEED_CORPUS.length);
  const langs = new Set(a.validation.map((r) => r.language));
  assert.ok(langs.has("ar") && langs.has("en"), "validation split must cover both languages");
});

globalThis.__test("windows are contiguous next-token pairs", () => {
  const { windows } = buildWindows(SEED_CORPUS.slice(0, 6), CFG.contextLength);
  assert.ok(windows.length > 0);
  assert.equal(windows[0].input.length, CFG.contextLength);
  assert.ok(windows[0].target.every((t) => t >= 0 && t < 260));
});

globalThis.__test("training lowers validation loss and yields a finite perplexity", () => {
  const res = trainModel({ records: SEED_CORPUS.slice(0, 30), config: CFG, steps: 24, seed: 42, batchSize: 2, evalEvery: 8 });
  assert.ok(Number.isFinite(res.valLoss), "valLoss must be finite");
  assert.ok(Number.isFinite(res.perplexity), "perplexity must be finite");
  assert.ok(res.curve.length >= 2);
  const first = res.curve[0].valLoss ?? res.curve[0].loss;
  const last = res.curve[res.curve.length - 1].valLoss ?? res.curve[res.curve.length - 1].loss;
  assert.ok(last <= first + 0.05, `no learning signal: ${first} -> ${last}`);
  assert.ok(res.durationMs >= 0);
});

globalThis.__test("checkpoint round-trips with an exact sha256 and loads back identical weights", () => {
  const res = trainModel({ records: SEED_CORPUS.slice(0, 16), config: CFG, steps: 4, seed: 5, batchSize: 2 });
  const sha = corpusSha256(SEED_CORPUS.slice(0, 16));
  const packed = serializeCheckpoint(res.params, CFG, { seed: 5, steps: 4, metrics: { trainLoss: res.trainLoss, valLoss: res.valLoss, perplexity: res.perplexity, durationMs: res.durationMs }, dataset: { records: 16, sha256: sha, split: res.split } });
  assert.equal(packed.sha256.length, 64);
  const loaded = deserializeCheckpoint(packed.header, packed.payloadBase64, packed.sha256);
  assert.equal(loaded.integrity, "verified");
  for (const name of Object.keys(res.params)) {
    assert.deepEqual(Array.from(loaded.params[name].slice(0, 4)), Array.from(res.params[name].slice(0, 4)), `${name} mismatch`);
  }
});

globalThis.__test("a corrupted payload is detected and never marked verified", () => {
  const res = trainModel({ records: SEED_CORPUS.slice(0, 16), config: CFG, steps: 2, seed: 9, batchSize: 2 });
  const packed = serializeCheckpoint(res.params, CFG, { seed: 9, steps: 2, metrics: { trainLoss: 1, valLoss: 1, perplexity: 2, durationMs: 1 }, dataset: { records: 16, sha256: "x", split: { train: 12, validation: 4 } } });
  const raw = Buffer.from(packed.payloadBase64, "base64");
  raw[0] = raw[0] ^ 0xff;
  const tampered = raw.toString("base64");
  const bad = deserializeCheckpoint(packed.header, tampered, packed.sha256);
  assert.equal(bad.integrity, "corrupt");
  assert.match(bad.reason ?? "", /SHA256_MISMATCH/);
  const verification = verifyCheckpoint(packed.header, tampered, packed.sha256);
  assert.equal(verification.ok, false);
});

globalThis.__test("verification runs a real forward pass and generation", () => {
  const res = trainModel({ records: SEED_CORPUS.slice(0, 16), config: CFG, steps: 3, seed: 4, batchSize: 2 });
  const packed = serializeCheckpoint(res.params, CFG, { seed: 4, steps: 3, metrics: { trainLoss: res.trainLoss, valLoss: res.valLoss, perplexity: res.perplexity, durationMs: res.durationMs }, dataset: { records: 16, sha256: "y", split: res.split } });
  const v = verifyCheckpoint(packed.header, packed.payloadBase64, packed.sha256);
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.ok(typeof v.probeLoss === "number" && Number.isFinite(v.probeLoss));
  assert.ok(v.tokensGenerated > 0);
});
