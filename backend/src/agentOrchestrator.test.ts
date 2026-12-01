import test from "node:test";
import assert from "node:assert/strict";
import { AgentOrchestrator } from "./orchestrator/agentOrchestrator.js";

test("agent retrieves knowledge only with the supplied user ID", async () => {
  let observedUserId = "";
  let observedContext = "";

  const fakeEngine = {
    async execute(
      _engineId: string,
      _message: string,
      context = ""
    ) {
      observedContext = context;
      return {
        engineId: "agent",
        output: "agent-output"
      };
    }
  };

  const fakeSearch = async (userId: string) => {
    observedUserId = userId;
    return [{
      id: "user-a-document",
      title: "User A document",
      content: "User A private knowledge"
    }];
  };

  const orchestrator = new AgentOrchestrator(
    fakeEngine,
    fakeSearch
  );

  const result = await orchestrator.runWorkflow(
    "summarize my documents",
    "user-a",
    "agent"
  );

  assert.equal(observedUserId, "user-a");
  assert.match(observedContext, /User A private knowledge/);
  assert.equal(result.knowledgeSourcesCount, 1);
  assert.equal(result.execution, "agent-output");
});
