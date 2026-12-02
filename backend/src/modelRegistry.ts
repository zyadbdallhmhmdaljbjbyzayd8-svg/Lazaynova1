export type ModelReadiness = "draft" | "training" | "evaluating" | "ready" | "deprecated";
export interface ModelEntry {
  model_id: string;
  version: string;
  architecture: string;
  tokenizer_version: string;
  checkpoint_path: string;
  checksum: string;
  training_dataset: string;
  license: string;
  evaluation_results: Record<string, number>;
  readiness_status: ModelReadiness;
  is_native: boolean;
  created_at: string;
}
const store = new Map<string, ModelEntry>();
export function registerModel(e: ModelEntry): ModelEntry {
  const key = `${e.model_id}@${e.version}`;
  if (store.has(key)) throw new Error(`duplicate model ${key}`);
  if (!e.checksum) throw new Error("checksum required");
  store.set(key, e);
  return e;
}
export function getModel(id: string, version: string) { return store.get(`${id}@${version}`); }
export function listModels(): ModelEntry[] { return [...store.values()]; }
export function listNativeModels(): ModelEntry[] { return listModels().filter(m => m.is_native); }
export function listExternalBridges(): ModelEntry[] { return listModels().filter(m => !m.is_native); }
// Seed with existing L3 from audit - draft, not claimed ready
registerModel({
  model_id: "lz-chat-v1", version: "0.1.0-draft", architecture: "lz_core_transformer",
  tokenizer_version: "bpe-256+space-1.0", checkpoint_path: "native_ai/checkpoints/lz-chat-v1",
  checksum: "pending-verification", training_dataset: "tok_train_sample.jsonl (license pending)",
  license: "LAZAYNOVA-PROPRIETARY-DRAFT", evaluation_results: {}, readiness_status: "draft",
  is_native: true, created_at: new Date().toISOString()
});
