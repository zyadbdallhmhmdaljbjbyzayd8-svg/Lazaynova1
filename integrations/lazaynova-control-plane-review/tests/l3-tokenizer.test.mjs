import assert from "node:assert/strict";
const { ByteTokenizer, tokenizer, VOCAB_SIZE } = globalThis.__lz.mod("l3/tokenizer.js");

globalThis.__test("vocabulary matches the native Python core (260, PAD0 UNK1 BOS2 EOS3)", () => {
  assert.equal(VOCAB_SIZE, 260);
  assert.equal(ByteTokenizer.PAD, 0);
  assert.equal(ByteTokenizer.UNK, 1);
  assert.equal(ByteTokenizer.BOS, 2);
  assert.equal(ByteTokenizer.EOS, 3);
  assert.equal(ByteTokenizer.BYTE_OFFSET, 4);
});

globalThis.__test("ASCII bytes map to id = byte + 4", () => {
  assert.deepEqual(tokenizer.encode("AB"), [69, 70]);
});

globalThis.__test("Arabic round-trips byte-exactly", () => {
  const text = "ما هو LAZAYNOVA؟ منصة ذكاء اصطناعي";
  const ids = tokenizer.encode(text, { addBos: true, addEos: true });
  assert.equal(ids[0], 2);
  assert.equal(ids[ids.length - 1], 3);
  assert.equal(tokenizer.decode(ids), text);
});

globalThis.__test("strict decode rejects out-of-vocabulary ids", () => {
  assert.throws(() => tokenizer.decode([999]), /outside vocabulary/);
  assert.throws(() => tokenizer.decode([65, 300]), /outside vocabulary/);
});

globalThis.__test("ignore mode drops invalid ids and specials", () => {
  assert.equal(tokenizer.decode([2, 69, 999, 70, 3], "ignore"), "AB");
});

globalThis.__test("partial decode never emits a broken UTF-8 tail", () => {
  const ids = tokenizer.encode("ذكاء");
  const truncated = ids.slice(0, ids.length - 1);
  const out = tokenizer.decodePartial(truncated);
  assert.ok(!out.includes("\uFFFD"), `unexpected replacement char in "${out}"`);
});
