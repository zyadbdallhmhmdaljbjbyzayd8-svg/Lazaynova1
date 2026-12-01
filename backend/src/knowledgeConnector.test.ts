import test from "node:test";
import assert from "node:assert/strict";
import { KnowledgeConnector } from "./coordinator/knowledgeConnector.js";

test("knowledge connector passes the authenticated user ID to storage", async () => {
  let observedUserId = "";
  let observedQuery = "";

  const connector = new KnowledgeConnector(async (userId, query) => {
    observedUserId = userId;
    observedQuery = query;

    return [{
      id: "document-user-a",
      title: "Private document",
      content: "Private content",
      relevance: 4
    }];
  });

  const results = await connector.search(
    "user-a",
    "private topic",
    5
  );

  assert.equal(observedUserId, "user-a");
  assert.equal(observedQuery, "private topic");
  assert.equal(results.length, 1);
  assert.equal(results[0].source, "document-user-a");
  assert.equal(results[0].text, "Private content");
});
