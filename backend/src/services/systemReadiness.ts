import { checkSystemBridgeHealth } from "../bridge/lzBridge.js";

export type EngineTier = "L3" | "L4" | "L4.5" | "L5";
export type NativeModelRole =
  | "LZ-Chat"
  | "LZ-Reason"
  | "LZ-Research"
  | "LZ-Code"
  | "LZ-Translate"
  | "LZ-Embed";

export interface RoutingDecision {
  tier: EngineTier;
  modelRole: NativeModelRole;
  reason: string;
}

export function classifyRequest(
  prompt: string,
  requestedEngine?: string
): RoutingDecision {
  const normalized = (requestedEngine || "").toUpperCase();
  const text = prompt.trim();
  const lower = text.toLowerCase();

  if (
    normalized.includes("L5") ||
    lower.includes("architecture") ||
    text.includes("معمارية") ||
    text.includes("خطة شاملة")
  ) {
    return {
      tier: "L5",
      modelRole: "LZ-Reason",
      reason: "مهمة معقدة أو تخطيط معماري شامل"
    };
  }

  if (
    normalized.includes("L4.5") ||
    text.includes("تنسيق") ||
    text.includes("وكلاء") ||
    lower.includes("orchestrat")
  ) {
    return {
      tier: "L4.5",
      modelRole: "LZ-Research",
      reason: "مهمة تنسيق متعددة المراحل أو بحث"
    };
  }

  if (
    normalized.includes("L4") ||
    lower.includes("code") ||
    lower.includes("typescript") ||
    lower.includes("python") ||
    text.includes("كود") ||
    text.includes("برمجة")
  ) {
    return {
      tier: "L4",
      modelRole: "LZ-Code",
      reason: "مهمة برمجية أو تحليل تقني"
    };
  }

  if (text.includes("ترجم") || lower.includes("translate")) {
    return {
      tier: "L4",
      modelRole: "LZ-Translate",
      reason: "طلب ترجمة لغوية"
    };
  }

  return {
    tier: "L3",
    modelRole: "LZ-Chat",
    reason: "محادثة واستدلال محلي سريع عبر نموذج L3"
  };
}

export async function getLaunchReadinessReport() {
  const bridge = await checkSystemBridgeHealth();

  const checks = {
    l3Bridge8788Online: bridge.bridgePort8788Reachable,
    l3ModelInferenceReady: bridge.inferenceReady,
    centralGateway8787Online: bridge.gatewayPort8787Reachable,

    // These checks require dedicated automated verification.
    // null means not measured, not successful.
    backendBuildAndTests: null,
    unifiedPort8788Config: null,
    orchestratorWiredToCoordinator: null
  };

  const operationalStatus =
    checks.l3Bridge8788Online &&
    checks.l3ModelInferenceReady &&
    checks.centralGateway8787Online
      ? "operational"
      : checks.l3Bridge8788Online ||
          checks.centralGateway8787Online
        ? "degraded"
        : "unavailable";

  return {
    platform: "LAZAYNOVA AI",
    operationalStatus,

    // No validated production-readiness scoring model exists yet.
    readinessPercent: null,
    targetReached90Percent: null,
    scoringStatus: "not_measured",
    scoringExplanation:
      "لا توجد حالياً آلية قياس إنتاجية موثقة تسمح بإصدار نسبة جاهزية موثوقة.",

    bridge,
    checks,

    architectureClaims: {
      verified: false,
      explanation:
        "هذه الطبقات تمثل التصميم المستهدف، ولا يعني عرضها أن جميع مكوناتها مكتملة أو عاملة.",
      layers: [
        "LZ Core: Intent Router, Context/Memory Manager, Task/Agent Manager",
        "LAZAYNOVA Native Models: LZ-Chat, LZ-Reason, LZ-Research, LZ-Code, LZ-Translate, LZ-Embed",
        "LAZAYNOVA Engines: L3, L4, L4.5, L5",
        "LZ Memory & Knowledge Core: Session, History, Project, RAG",
        "Termux + Server Infrastructure: 8788 L3 Bridge, 8787 Central API"
      ]
    }
  };
}
