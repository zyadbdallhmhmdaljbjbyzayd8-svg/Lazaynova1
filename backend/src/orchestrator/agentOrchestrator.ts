import { EngineManager } from "../engines/engineManager.js";
import { LocalKnowledgeBase } from "../knowledge/knowledgeBase.js";
import { CoordinatorService } from "../services/coordinatorService.js";
import { classifyRequest } from "../services/systemReadiness.js";
import { invokeNativeL3Chat } from "../bridge/lzBridge.js";

export class AgentOrchestrator {
  private engineManager = new EngineManager();
  private kb = new LocalKnowledgeBase();
  private coordinatorService = new CoordinatorService();

  private extractText(res: unknown): string | null {
    if (!res || typeof res !== "object") return null;
    const obj = res as Record<string, unknown>;
    for (const key of ["output", "reply", "answer", "text"]) {
      const val = obj[key];
      if (typeof val === "string" && val.trim().length > 0) {
        return val;
      }
    }
    return null;
  }

  async execute(engineId: string, message: string, context: string = "") {
    const routing = classifyRequest(message, engineId);

    try {
      const coordRes = await this.coordinatorService.execute({
        engineId,
        routing,
        message,
        context,
      });
      const text = this.extractText(coordRes);
      if (text) {
        return {
          ...(typeof coordRes === "object" && coordRes !== null ? coordRes : {}),
          output: text,
          routing,
          routedVia: "coordinatorService",
        };
      }
    } catch (err) {
      console.warn("[AgentOrchestrator] coordinatorService fallback to L3 bridge:", err);
    }

    const live = await invokeNativeL3Chat(
      [
        ...(context ? [{ role: "system" as const, content: `سياق المعرفة المحلية:
${context}` }] : []),
        { role: "user" as const, content: message },
      ],
      64,
      0.7
    );

    if (live.ok) {
      return {
        output: live.content,
        routing,
        routedVia: live.source,
        latencyMs: live.latencyMs,
      };
    }

    const engineRes = await this.engineManager.execute(engineId, message, context);
    return {
      ...engineRes,
      routing,
      routedVia: "engineManager-offline-notice",
    };
  }

  async runWorkflow(message: string, engineId: string = "agent") {
    const routing = classifyRequest(message, engineId);
    const searchResults = this.kb.search(message);
    const context = searchResults
      .map((r: { title: string; content: string }) => `- ${r.title}: ${r.content}`)
      .join("\n");

    const plan = `[التخطيط • ${routing.tier} / ${routing.modelRole}]: ${routing.reason}.`;
    const execRes = await this.execute(engineId, message, context);
    const execution = execRes.output;
    const review = `[المراجعة]: تم التنفيذ عبر (${execRes.routedVia}) وربط (${searchResults.length}) مصدر معرفي.`;

    return {
      plan,
      execution,
      review,
      routing,
      knowledgeSourcesCount: searchResults.length,
    };
  }
}

export const agentOrchestrator = new AgentOrchestrator();
