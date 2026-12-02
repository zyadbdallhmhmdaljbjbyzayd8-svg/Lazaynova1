import { listModels, getModel } from "./modelRegistry.js";

export type EngineId = "chat" | "coding" | "research" | "reasoning" | "knowledge" | "document";
export interface GatewayRequest {
  userId: string;
  engine: EngineId;
  messages: { role: string; content: string }[];
  modelId?: string;
  maxTokens?: number;
  timeoutMs?: number;
}
export interface GatewayHealth { engine: EngineId; available: boolean; modelId: string | null; latencyMs?: number; }

const ENGINE_TO_MODEL: Record<EngineId, string> = {
  chat: "lz-chat-v1", coding: "lz-chat-v1", research: "lz-chat-v1",
  reasoning: "lz-chat-v1", knowledge: "lz-chat-v1", document: "lz-chat-v1"
};

export function resolveEngine(req: GatewayRequest): { engine: EngineId; modelId: string; isNative: boolean } {
  const engine = req.engine || "chat";
  const modelId = req.modelId || ENGINE_TO_MODEL[engine];
  const model = getModel(modelId, "0.1.0-draft");
  // If native not ready, fallback to external bridge flag - never claim native ready
  return { engine, modelId, isNative: model?.is_native ?? false };
}

export async function checkEngineHealth(engine: EngineId): Promise<GatewayHealth> {
  const start = Date.now();
  const modelId = ENGINE_TO_MODEL[engine];
  const model = getModel(modelId, "0.1.0-draft");
  // Real check: model exists and not deprecated
  const available = !!model && model.readiness_status !== "deprecated";
  return { engine, available, modelId, latencyMs: Date.now() - start };
}

export function getGatewayStatus() {
  return {
    gateway: "lazaynova-ai-gateway",
    version: "1.0.0",
    native_models: listModels().filter(m => m.is_native).length,
    external_bridges: listModels().filter(m => !m.is_native).length,
    engines: ["chat","coding","research","reasoning","knowledge","document"] as EngineId[],
  };
}
