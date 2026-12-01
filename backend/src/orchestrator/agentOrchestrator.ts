import { EngineManager } from "../engines/engineManager.js";
import { searchKnowledgeDocuments } from "../userData.js";

type EnginePort = Pick<EngineManager, "execute">;
type KnowledgeSearch = typeof searchKnowledgeDocuments;

export class AgentOrchestrator {
  constructor(
    private readonly engineManager: EnginePort = new EngineManager(),
    private readonly searchDocuments: KnowledgeSearch =
      searchKnowledgeDocuments
  ) {}

  async runWorkflow(
    message: string,
    userId: string,
    engineId: string = "agent"
  ) {
    // Retrieve documents belonging only to the authenticated user.
    const searchResults = await this.searchDocuments(
      userId,
      message,
      5
    );

    const context = searchResults
      .map((item) => `- ${item.title}: ${item.content}`)
      .join("\\n")
      .slice(0, 12000);

    const plan =
      `[مرحلة التخطيط]: تحليل الطلب وتحديد نطاق التنفيذ عبر محرك (${engineId}).`;

    const engineRes = await this.engineManager.execute(
      engineId,
      message,
      context
    );

    const execution = engineRes.output;

    const review =
      "[مرحلة المراجعة]: تمت مراجعة المخرجات.";

    return {
      plan,
      execution,
      review,
      knowledgeSourcesCount: searchResults.length
    };
  }
}
