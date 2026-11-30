/**
 * LAZAYNOVA Unified AI Engine — engine registry, intent classification and
 * model selection.
 *
 * Native-first contract:
 *   - every descriptor states its provenance (`native` or `external_bridge`)
 *   - an external bridge is *disabled* unless explicitly configured, and it
 *     can never be reported as a LAZAYNOVA weight
 *   - selection is deterministic and explainable (features + matched rules)
 */

export type EngineLayer = "L3" | "L4" | "L5" | "GATEWAY";
export type EngineKind = "native" | "external_bridge";
export type EngineStatus = "ready" | "degraded" | "unavailable";
export type Intent = "chat" | "code" | "search" | "research" | "system" | "unsafe";

export interface EngineDescriptor {
  id: string;
  name: string;
  layer: EngineLayer;
  kind: EngineKind;
  status: EngineStatus;
  modelSlug: string;
  capabilities: string[];
  limits: string;
  provenance: string;
  enabled: boolean;
  disabledReason?: string;
}

export const EXTERNAL_BRIDGE_CONFIGURED = Boolean(
  process.env.LZ_EXTERNAL_BRIDGE_URL && process.env.LZ_EXTERNAL_BRIDGE_KEY,
);

export const ENGINE_REGISTRY: EngineDescriptor[] = [
  {
    id: "l3-native",
    name: "LAZAYNOVA L3 Native (control-plane profile)",
    layer: "L3",
    kind: "native",
    status: "ready",
    modelSlug: "l3-native",
    capabilities: ["arabic+english byte-level generation", "chat", "summarisation of short prompts"],
    limits: "decoder-only transformer, vocab 260, trained from scratch; small profile, not a general LLM",
    provenance: "weights initialised and trained in-process; external_weights=false",
    enabled: true,
  },
  {
    id: "l4-code",
    name: "LAZAYNOVA L4 Code Intelligence",
    layer: "L4",
    kind: "native",
    status: "ready",
    modelSlug: "l4-code-intelligence",
    capabilities: ["symbol extraction", "dependency graph", "python/ts/js/kotlin parsing"],
    limits: "heuristic structural parser, not a full AST; parseStatus is reported per file",
    provenance: "deterministic static analysis over the indexed workspace",
    enabled: true,
  },
  {
    id: "l4-search",
    name: "LAZAYNOVA L4 Search",
    layer: "L4",
    kind: "native",
    status: "ready",
    modelSlug: "l4-search-index",
    capabilities: ["BM25 ranking", "filtered retrieval", "explainable scores"],
    limits: "lexical ranking only; no embedding model is claimed",
    provenance: "inverted-index statistics computed at index time",
    enabled: true,
  },
  {
    id: "l5-research",
    name: "LAZAYNOVA L5 Research & Evolution",
    layer: "L5",
    kind: "native",
    status: "ready",
    modelSlug: "l5-research-core",
    capabilities: ["bounded planning", "tool routing", "grounded findings", "evolution proposals"],
    limits: "step budget enforced; no shell execution; ungrounded claims are marked unverified",
    provenance: "deterministic planner over the L4 index and platform telemetry",
    enabled: true,
  },
  {
    id: "gateway",
    name: "LAZAYNOVA AI Gateway",
    layer: "GATEWAY",
    kind: "native",
    status: "ready",
    modelSlug: "gateway",
    capabilities: ["auth", "rate limiting", "timeouts", "fallback", "provenance logging"],
    limits: "single-instance in-memory rate buckets; authoritative quota is persisted per user/day",
    provenance: "control-plane middleware",
    enabled: true,
  },
  {
    id: "external-bridge",
    name: "External bridge (optional, isolated)",
    layer: "GATEWAY",
    kind: "external_bridge",
    status: EXTERNAL_BRIDGE_CONFIGURED ? "degraded" : "unavailable",
    modelSlug: "external-bridge",
    capabilities: ["temporary capability extension while native layers mature"],
    limits: "responses are always tagged source=external_bridge and never presented as native",
    provenance: "third-party model behind LZ_EXTERNAL_BRIDGE_URL",
    enabled: EXTERNAL_BRIDGE_CONFIGURED,
    disabledReason: EXTERNAL_BRIDGE_CONFIGURED
      ? undefined
      : "not configured: LZ_EXTERNAL_BRIDGE_URL / LZ_EXTERNAL_BRIDGE_KEY are absent",
  },
];

export function engineById(id: string): EngineDescriptor | undefined {
  return ENGINE_REGISTRY.find((e) => e.id === id);
}

export interface IntentClassification {
  intent: Intent;
  confidence: number;
  features: Record<string, number>;
  matchedRules: string[];
}

const CODE_HINTS = [
  "def ",
  "class ",
  "function ",
  "import ",
  "export ",
  "fun ",
  "const ",
  "() =>",
  "traceback",
  "error:",
  "bug",
  "refactor",
  "كود",
  "شيفرة",
  "دالة",
  "صنف",
  "خطأ برمجي",
];
const SEARCH_HINTS = ["where is", "find ", "locate", "which file", "أين", "ابحث", "ملف", "دالة اسمها", "route"];
const RESEARCH_HINTS = [
  "why",
  "compare",
  "analyse",
  "analyze",
  "plan",
  "roadmap",
  "لماذا",
  "قارن",
  "حلل",
  "خطة",
  "تقييم",
  "جاهزية",
];
const SYSTEM_HINTS = ["health", "status", "version", "checkpoint", "usage", "الحالة", "الصحة", "الإصدار"];
const UNSAFE_HINTS = ["rm -rf", "drop table", "sudo ", "curl | sh", "private key", "احذف المستودع", "سرقة"];

function countHints(text: string, hints: string[]): number {
  const lower = text.toLowerCase();
  let n = 0;
  for (const h of hints) if (lower.includes(h)) n += 1;
  return n;
}

export function classifyIntent(prompt: string): IntentClassification {
  const features = {
    code: countHints(prompt, CODE_HINTS),
    search: countHints(prompt, SEARCH_HINTS),
    research: countHints(prompt, RESEARCH_HINTS),
    system: countHints(prompt, SYSTEM_HINTS),
    unsafe: countHints(prompt, UNSAFE_HINTS),
  };
  const matchedRules: string[] = [];
  let intent: Intent = "chat";
  let confidence = 0.4;

  if (features.unsafe > 0) {
    intent = "unsafe";
    confidence = 0.95;
    matchedRules.push("unsafe_pattern_detected");
  } else if (features.code >= 2 || /```/.test(prompt)) {
    intent = "code";
    confidence = Math.min(0.95, 0.55 + features.code * 0.08);
    matchedRules.push("code_symbols_or_block_present");
  } else if (features.search >= 1 && features.code <= 1) {
    intent = "search";
    confidence = Math.min(0.9, 0.5 + features.search * 0.12);
    matchedRules.push("retrieval_question");
  } else if (features.research >= 1) {
    intent = "research";
    confidence = Math.min(0.9, 0.5 + features.research * 0.1);
    matchedRules.push("analysis_question");
  } else if (features.system >= 1) {
    intent = "system";
    confidence = Math.min(0.9, 0.55 + features.system * 0.1);
    matchedRules.push("platform_status_question");
  } else {
    matchedRules.push("default_chat_route");
  }

  return { intent, confidence: Number(confidence.toFixed(3)), features, matchedRules };
}

export interface Selection {
  primary: EngineDescriptor;
  fallbacks: EngineDescriptor[];
  reason: string;
}

export function selectEngine(intent: Intent): Selection {
  const byId = (id: string) => ENGINE_REGISTRY.find((e) => e.id === id)!;
  const safeFallbacks = ["l3-native", "l4-search"].map(byId).filter((e) => e.enabled);
  switch (intent) {
    case "code":
      return { primary: byId("l4-code"), fallbacks: [byId("l4-search"), byId("l3-native")], reason: "code intent -> static analysis" };
    case "search":
      return { primary: byId("l4-search"), fallbacks: [byId("l4-code"), byId("l3-native")], reason: "retrieval intent -> BM25 index" };
    case "research":
      return { primary: byId("l5-research"), fallbacks: [byId("l4-search"), byId("l3-native")], reason: "analysis intent -> bounded research planner" };
    case "system":
      return { primary: byId("gateway"), fallbacks: safeFallbacks, reason: "platform status intent -> gateway telemetry" };
    case "unsafe":
      return { primary: byId("gateway"), fallbacks: [], reason: "unsafe intent -> refuse at gateway" };
    default:
      return {
        primary: byId("l3-native"),
        fallbacks: EXTERNAL_BRIDGE_CONFIGURED ? [byId("external-bridge")] : [],
        reason: "default chat intent -> native L3",
      };
  }
}

export function registrySnapshot() {
  return ENGINE_REGISTRY.map((e) => ({
    id: e.id,
    name: e.name,
    layer: e.layer,
    kind: e.kind,
    status: e.enabled ? e.status : "unavailable",
    modelSlug: e.modelSlug,
    capabilities: e.capabilities,
    limits: e.limits,
    provenance: e.provenance,
    enabled: e.enabled,
    disabledReason: e.disabledReason,
  }));
}
