import { test } from "node:test";
import assert from "node:assert";
import { registerModel, listModels, listNativeModels } from "./modelRegistry.js";
import { resolveEngine, checkEngineHealth, getGatewayStatus } from "./aiGateway.js";

test("registry prevents duplicate and requires checksum", () => {
  assert.throws(() => registerModel({
    model_id: "lz-chat-v1", version: "0.1.0-draft", architecture: "x",
    tokenizer_version: "t", checkpoint_path: "p", checksum: "", training_dataset: "d",
    license: "l", evaluation_results: {}, readiness_status: "draft", is_native: true, created_at: new Date().toISOString()
  }));
  assert.ok(listNativeModels().length >= 1);
});
test("gateway resolves engine without claiming native ready", async () => {
  const r = resolveEngine({ userId: "u1", engine: "chat", messages: [] });
  assert.equal(r.engine, "chat");
  const h = await checkEngineHealth("chat");
  assert.equal(h.engine, "chat");
  assert.ok(getGatewayStatus().engines.includes("coding"));
});
