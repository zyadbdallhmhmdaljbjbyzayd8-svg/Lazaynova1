import { requireLoopbackHttpBaseUrl } from "../security/localUrl.js";

export interface BridgeHealth {
  bridgePort8788Reachable: boolean;
  gatewayPort8787Reachable: boolean;
  modelStatus: string | null;
  modelName: string | null;
  inferenceReady: boolean;
  checkedAt: string;
}

export interface ChatCompletionResult {
  ok: boolean;
  content: string;
  source: "l3-gateway-8788" | "coordinator-8787" | "offline-diagnostic";
  latencyMs: number;
  raw?: unknown;
}

const getGateway8788Url = () =>
  requireLoopbackHttpBaseUrl(
    process.env.LAZAYNOVA_L3_URL || "http://127.0.0.1:8788",
    "LAZAYNOVA_L3_URL"
  );

const getBackend8787Url = () =>
  requireLoopbackHttpBaseUrl(
    process.env.LAZAYNOVA_API_URL || "http://127.0.0.1:8787",
    "LAZAYNOVA_API_URL"
  );

async function safeFetchJson(url: string, init?: RequestInit, timeoutMs = 4500): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, redirect: "error" });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // keep raw text if not JSON
    }
    return { ok: res.ok, status: res.status, data: parsed };
  } catch (err) {
    return { ok: false, status: 0, data: { error: err instanceof Error ? err.message : String(err) } };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkSystemBridgeHealth(): Promise<BridgeHealth> {
  const [h8788, m8788, h8787] = await Promise.all([
    safeFetchJson(`${getGateway8788Url()}/health`, undefined, 2500),
    safeFetchJson(`${getGateway8788Url()}/api/model/status`, undefined, 2500),
    safeFetchJson(`${getBackend8787Url()}/health`, undefined, 2000),
  ]);

  const modelObj = (m8788.ok && typeof m8788.data === "object" && m8788.data !== null)
    ? (m8788.data as Record<string, unknown>)
    : null;

  return {
    bridgePort8788Reachable: Boolean(h8788.ok),
    gatewayPort8787Reachable: Boolean(h8787.ok),
    modelStatus: modelObj && typeof modelObj.status === "string" ? modelObj.status : null,
    modelName: modelObj && typeof modelObj.model === "string" ? modelObj.model : null,
    inferenceReady: Boolean(modelObj && modelObj.inference_ready === true),
    checkedAt: new Date().toISOString(),
  };
}

export async function invokeNativeL3Chat(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  maxTokens = 64,
  temperature = 0.7
): Promise<ChatCompletionResult> {
  const start = Date.now();
  const res = await safeFetchJson(
    `${getGateway8788Url()}/v1/chat/completions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, max_tokens: maxTokens, temperature }),
    },
    15000
  );
  const latencyMs = Date.now() - start;

  if (res.ok && typeof res.data === "object" && res.data !== null) {
    const obj = res.data as Record<string, unknown>;
    const choices = Array.isArray(obj.choices) ? obj.choices : [];
    const first = choices[0] as Record<string, unknown> | undefined;
    const msg = first?.message as Record<string, unknown> | undefined;
    const content = typeof msg?.content === "string" ? msg.content : "";
    if (content.trim().length > 0) {
      return {
        ok: true,
        content,
        source: "l3-gateway-8788",
        latencyMs,
        raw: obj,
      };
    }
  }

  return {
    ok: false,
    content: "[LAZAYNOVA Bridge]: جسر L3 على المنفذ 8788 غير متاح حالياً أو لم يُرجع نصاً. تأكد من تشغيله في الجلسة الأولى.",
    source: "offline-diagnostic",
    latencyMs,
    raw: res.data,
  };
}
