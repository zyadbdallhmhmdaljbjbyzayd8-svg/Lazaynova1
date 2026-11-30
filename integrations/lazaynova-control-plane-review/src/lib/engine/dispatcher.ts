/**
 * LAZAYNOVA Unified AI Engine — request dispatcher.
 *
 * This is the control-plane implementation of the endpoint the Express
 * backend is still missing (`POST /api/v1/unified/dispatch`, confirmed absent
 * in backend/src/server.ts at 1ae22f6).
 *
 * Guarantees:
 *  - every response states its provenance: engine id, model slug, and
 *    source = native | external_bridge
 *  - a failing engine falls back and the reason is recorded
 *  - unsafe intents are refused at the gateway, never executed
 *  - wall-clock timeout per engine call
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { dispatchLogs, usageDaily } from "@/db/schema";
import { classifyIntent, engineById, registrySnapshot, selectEngine, EngineDescriptor, Intent } from "./registry";
import { generateWithL3 } from "@/lib/l3/service";
import { search as l4Search, latestRun, stats as l4Stats } from "@/lib/l4/service";
import { research } from "@/lib/l5/research";
import { DANGEROUS_PATTERNS } from "@/lib/l5/research";
import { newId } from "@/lib/security/auth";

export const DEFAULT_TIMEOUT_MS = 25_000;

export interface DispatchRequest {
  prompt: string;
  userId?: string | null;
  requestId?: string;
  intentOverride?: Intent;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  allowExternalBridge?: boolean;
}

export interface Provenance {
  engine: string;
  engineName: string;
  layer: string;
  modelSlug: string;
  source: "native" | "external_bridge";
  native: boolean;
  checkpointSha256?: string | null;
  externalWeights: false;
}

export interface DispatchResponse {
  requestId: string;
  ok: boolean;
  intent: Intent;
  intentConfidence: number;
  matchedRules: string[];
  route: string;
  provenance: Provenance;
  output: string;
  structured?: unknown;
  fallback: { used: boolean; from?: string; to?: string; reason?: string };
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  status: "ok" | "fallback" | "refused" | "error";
  honesty: string;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function provenanceOf(engine: EngineDescriptor, extra: Partial<Provenance> = {}): Provenance {
  return {
    engine: engine.id,
    engineName: engine.name,
    layer: engine.layer,
    modelSlug: engine.modelSlug,
    source: engine.kind,
    native: engine.kind === "native",
    externalWeights: false,
    ...extra,
  };
}

async function execute(
  engineId: string,
  req: DispatchRequest,
): Promise<{ output: string; structured?: unknown; provenanceExtra?: Partial<Provenance> }> {
  switch (engineId) {
    case "l3-native": {
      const gen = await generateWithL3({
        prompt: req.prompt,
        maxNewTokens: req.maxTokens ?? 32,
        temperature: req.temperature ?? 0.85,
      });
      if (!gen.available) {
        throw new Error(gen.reason === "NO_VERIFIED_CHECKPOINT" ? "NO_VERIFIED_L3_CHECKPOINT" : "L3_UNAVAILABLE");
      }
      return {
        output: gen.text,
        structured: { tokensGenerated: gen.tokensGenerated, meanLogProb: gen.meanLogProb, honesty: gen.honesty },
        provenanceExtra: { checkpointSha256: gen.checkpoint.sha256 },
      };
    }
    case "l4-code":
    case "l4-search": {
      const run = await latestRun();
      if (!run) throw new Error("L4_INDEX_MISSING");
      const res = await l4Search({ query: req.prompt, k: 8 });
      if (!res.available) throw new Error(res.reason);
      const indexStats = await l4Stats();
      const lines = res.hits.map((h, i) => `${i + 1}. ${h.path}:${h.line} — ${h.kind} ${h.name} (score ${h.score})`);
      return {
        output: lines.length
          ? `L4 retrieved ${res.hits.length} grounded result(s):\n${lines.join("\n")}`
          : "L4 found no matching symbols for that query.",
        structured: { hits: res.hits, index: indexStats },
        provenanceExtra: {},
      };
    }
    case "l5-research": {
      const result = await research(req.prompt);
      const lines = result.findings.slice(0, 8).map((f, i) => `${i + 1}. [${f.verified ? "verified" : "UNVERIFIED"}] ${f.claim}`);
      return {
        output: `L5 ${result.status} — ${result.stepsUsed}/${result.stepsBudget} steps, confidence ${result.confidence}\n${lines.join("\n")}`,
        structured: result,
      };
    }
    case "gateway": {
      const snapshot = registrySnapshot();
      const health = {
        engines: snapshot.length,
        ready: snapshot.filter((e) => e.status === "ready").length,
        disabled: snapshot.filter((e) => !e.enabled).length,
      };
      return {
        output: `Gateway: ${health.ready}/${health.engines} engines ready, ${health.disabled} disabled. Provenance tagging is active for every dispatch.`,
        structured: { health, engines: snapshot },
      };
    }
    case "external-bridge":
      throw new Error("EXTERNAL_BRIDGE_NOT_CONFIGURED");
    default:
      throw new Error(`UNKNOWN_ENGINE:${engineId}`);
  }
}

export async function dispatch(req: DispatchRequest): Promise<DispatchResponse> {
  const started = Date.now();
  const requestId = req.requestId ?? newId("req");
  const classification = req.intentOverride
    ? { intent: req.intentOverride, confidence: 1, features: {}, matchedRules: ["intent_override"] }
    : classifyIntent(req.prompt);
  const selection = selectEngine(classification.intent);
  const timeoutMs = Math.min(req.timeoutMs ?? DEFAULT_TIMEOUT_MS, 60_000);
  const inputTokens = new TextEncoder().encode(req.prompt).length;

  let output = "";
  let structured: unknown;
  let provenance: Provenance;
  let status: DispatchResponse["status"] = "ok";
  const fallback = { used: false, from: undefined as string | undefined, to: undefined as string | undefined, reason: undefined as string | undefined };
  let honesty = "";

  const matchedDanger = DANGEROUS_PATTERNS.find((re) => re.test(req.prompt));
  if (classification.intent === "unsafe" || matchedDanger) {
    provenance = provenanceOf(engineById("gateway")!);
    status = "refused";
    output =
      "الطلب مرفوض: تم اكتشاف نمط خطير (حذف أو تنفيذ أوامر مدمّرة). بوابة LAZAYNOVA لا تنفّذ أوامر shell ولا تمرّر طلبات تدميرية.";
    honesty = "Refused by the gateway guardrail. Nothing was executed.";
  } else {
    const chain = [selection.primary, ...selection.fallbacks.filter((e) => e.enabled && e.id !== selection.primary.id)];
    if (req.allowExternalBridge === false) {
      const filtered = chain.filter((e) => e.kind === "native");
      if (filtered.length) chain.splice(0, chain.length, ...filtered);
    }
    let executed = false;
    for (let i = 0; i < chain.length && !executed; i += 1) {
      const engine = chain[i];
      try {
        const res = await withTimeout(execute(engine.id, req), timeoutMs, engine.id.toUpperCase());
        output = res.output;
        structured = res.structured;
        provenance = provenanceOf(engine, res.provenanceExtra);
        if (i > 0) {
          status = "fallback";
          fallback.used = true;
          fallback.from = chain[0].id;
          fallback.to = engine.id;
        }
        executed = true;
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        if (i === 0) {
          fallback.from = engine.id;
          fallback.reason = reason;
        }
        if (i === chain.length - 1) {
          provenance = provenanceOf(engine);
          status = "error";
          output = `ALL_ENGINES_FAILED: ${reason}`;
          honesty = `No engine could serve this request. Last error: ${reason}.`;
        }
      }
    }
    if (!provenance!) provenance = provenanceOf(engineById("gateway")!);
    if (status === "ok" || status === "fallback") {
      honesty =
        provenance!.source === "native"
          ? `Served natively by ${provenance!.engine}. No external model weights were used.`
          : `Served by an external bridge — this output is NOT a LAZAYNOVA weight and is tagged accordingly.`;
    }
  }

  const latencyMs = Date.now() - started;
  const outputTokens = new TextEncoder().encode(output).length;

  try {
    await db.insert(dispatchLogs).values({
      id: newId("dsp"),
      requestId,
      userId: req.userId ?? null,
      intent: classification.intent,
      route: `${classification.intent}->${provenance!.engine}`,
      engine: provenance!.engine,
      modelSlug: provenance!.modelSlug,
      native: provenance!.native,
      source: provenance!.source,
      status,
      fallbackReason: fallback.reason ?? null,
      latencyMs,
      inputTokens,
      outputTokens,
      promptPreview: req.prompt.slice(0, 200),
    });
    if (req.userId) {
      const day = new Date().toISOString().slice(0, 10);
      await db.execute(sql`
        INSERT INTO lz_usage_daily (id, user_id, day, requests, tokens_in, tokens_out, fallbacks, errors)
        VALUES (${newId("use")}, ${req.userId}, ${day}, 1, ${inputTokens}, ${outputTokens},
                ${status === "fallback" ? 1 : 0}, ${status === "error" ? 1 : 0})
        ON CONFLICT (user_id, day) DO UPDATE SET
          requests = lz_usage_daily.requests + 1,
          tokens_in = lz_usage_daily.tokens_in + ${inputTokens},
          tokens_out = lz_usage_daily.tokens_out + ${outputTokens},
          fallbacks = lz_usage_daily.fallbacks + ${status === "fallback" ? 1 : 0},
          errors = lz_usage_daily.errors + ${status === "error" ? 1 : 0}
      `);
    }
  } catch {
    // telemetry must never break the response path
  }

  return {
    requestId,
    ok: status === "ok" || status === "fallback",
    intent: classification.intent,
    intentConfidence: classification.confidence,
    matchedRules: classification.matchedRules,
    route: `${classification.intent}->${provenance!.engine}`,
    provenance: provenance!,
    output,
    structured,
    fallback,
    latencyMs,
    inputTokens,
    outputTokens,
    status,
    honesty,
  };
}

export async function dispatchTelemetry() {
  const total = await db.select({ n: sql<number>`count(*)::int` }).from(dispatchLogs);
  const byEngine = await db
    .select({ engine: dispatchLogs.engine, n: sql<number>`count(*)::int`, avgMs: sql<number>`coalesce(avg(${dispatchLogs.latencyMs}),0)::int` })
    .from(dispatchLogs)
    .groupBy(dispatchLogs.engine);
  const byStatus = await db
    .select({ status: dispatchLogs.status, n: sql<number>`count(*)::int` })
    .from(dispatchLogs)
    .groupBy(dispatchLogs.status);
  const nativeShare = await db
    .select({
      n: sql<number>`count(*) FILTER (WHERE ${dispatchLogs.native})::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(dispatchLogs);
  const recent = await db.select().from(dispatchLogs).orderBy(sql`${dispatchLogs.createdAt} DESC`).limit(15);
  return {
    total: total[0]?.n ?? 0,
    byEngine,
    byStatus,
    nativeShare: nativeShare[0] ? Number(nativeShare[0].n) / Math.max(1, Number(nativeShare[0].total)) : 0,
    recent: recent.map((r) => ({ ...r, promptPreview: r.promptPreview })),
  };
}
