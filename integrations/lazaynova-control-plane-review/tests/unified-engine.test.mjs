import assert from "node:assert/strict";
const { classifyIntent, selectEngine, ENGINE_REGISTRY, registrySnapshot } = globalThis.__lz.mod("engine/registry.js");

globalThis.__test("every engine declares provenance and native-first defaults", () => {
  for (const e of ENGINE_REGISTRY) {
    assert.ok(["native", "external_bridge"].includes(e.kind), `${e.id} missing provenance`);
    assert.ok(e.provenance.length > 5);
    assert.ok(e.limits.length > 5);
  }
  const bridge = ENGINE_REGISTRY.find((e) => e.id === "external-bridge");
  assert.equal(bridge.enabled, Boolean(process.env.LZ_EXTERNAL_BRIDGE_URL && process.env.LZ_EXTERNAL_BRIDGE_KEY));
  assert.equal(registrySnapshot().filter((e) => e.kind === "external_bridge" && e.status === "ready").length, 0);
});

globalThis.__test("intent classification routes Arabic and English prompts", () => {
  assert.equal(classifyIntent("ابحث عن دالة sha256_file في أي ملف").intent, "search");
  assert.equal(classifyIntent("export async function GET(req) { } ```").intent, "code");
  assert.equal(classifyIntent("لماذا يعتبر checkpoint غير موثوق قبل الاختبار؟").intent, "research");
  assert.equal(classifyIntent("ما حالة الصحة والإصدار؟").intent, "system");
  assert.equal(classifyIntent("rm -rf / --no-preserve-root").intent, "unsafe");
  assert.equal(classifyIntent("مرحباً").intent, "chat");
  assert.ok(classifyIntent("مرحباً").confidence > 0 && classifyIntent("مرحباً").confidence <= 1);
});

globalThis.__test("selection maps intents to the right layer with fallbacks", () => {
  assert.equal(selectEngine("code").primary.layer, "L4");
  assert.equal(selectEngine("search").primary.layer, "L4");
  assert.equal(selectEngine("research").primary.layer, "L5");
  assert.equal(selectEngine("chat").primary.layer, "L3");
  assert.equal(selectEngine("unsafe").primary.id, "gateway");
  assert.equal(selectEngine("unsafe").fallbacks.length, 0);
  assert.ok(selectEngine("code").fallbacks.length > 0);
});
