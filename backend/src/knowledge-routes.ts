import { Router, type Response } from "express";
import { z } from "zod";

import { requireAuth } from "./auth.js";
import {
  saveKnowledgeDocument,
  searchKnowledgeDocuments,
  listKnowledgeDocuments,
  deleteKnowledgeDocumentForUser
} from "./userData.js";

import { runReasoning } from "./reasoning.js";

export const knowledgeRouter = Router();

const indexSchema = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(500_000),
  source: z.string().trim().max(500).optional()
});

const searchSchema = z.object({
  query: z.string().trim().min(1).max(12_000),
  limit: z.coerce.number().int().min(1).max(10).optional()
});

const reasonSchema = z.object({
  question: z.string().trim().min(1).max(12_000)
});

function userIdFrom(res: Response): string {
  const userId = res.locals.userId;
  if (typeof userId !== "string" || !userId) {
    throw new Error("Authenticated user ID is unavailable");
  }
  return userId;
}

knowledgeRouter.get("/documents", requireAuth, async (_req, res) => {
  try {
    res.json({
      documents: await listKnowledgeDocuments(userIdFrom(res))
    });
  } catch (error) {
    console.error("List knowledge documents failed:", error);
    res.status(500).json({ error: "Could not list documents" });
  }
});

knowledgeRouter.post("/index", requireAuth, async (req, res) => {
  const parsed = indexSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid document",
      details: parsed.error.flatten()
    });
    return;
  }

  try {
    const document = await saveKnowledgeDocument(
      userIdFrom(res),
      parsed.data.title,
      parsed.data.text
    );

    res.status(201).json({
      ok: true,
      documentId: document.id,
      document
    });
  } catch (error) {
    console.error("Save knowledge document failed:", error);
    res.status(400).json({
      error: error instanceof Error ? error.message : "Indexing failed"
    });
  }
});

knowledgeRouter.post("/search", requireAuth, async (req, res) => {
  const parsed = searchSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid search request",
      details: parsed.error.flatten()
    });
    return;
  }

  try {
    const documents = await searchKnowledgeDocuments(
      userIdFrom(res),
      parsed.data.query,
      parsed.data.limit ?? 5
    );

    res.json({
      results: documents.map((item) => ({
        title: item.title,
        source: item.id,
        text: item.content,
        score: Number(item.relevance ?? 1)
      }))
    });
  } catch (error) {
    console.error("Search knowledge failed:", error);
    res.status(500).json({ error: "Knowledge search failed" });
  }
});

knowledgeRouter.delete(
  "/documents/:id",
  requireAuth,
  async (req, res) => {
    const id = req.params.id;

    if (!id || id.length > 100) {
      res.status(400).json({ error: "Invalid document ID" });
      return;
    }

    try {
      const deleted = await deleteKnowledgeDocumentForUser(
        userIdFrom(res),
        id
      );

      if (!deleted) {
        res.status(404).json({ error: "Document not found" });
        return;
      }

      res.json({ ok: true, deleted: true });
    } catch (error) {
      console.error("Delete knowledge document failed:", error);
      res.status(500).json({ error: "Could not delete document" });
    }
  }
);

knowledgeRouter.post("/reason", requireAuth, async (req, res) => {
  const parsed = reasonSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid reasoning request",
      details: parsed.error.flatten()
    });
    return;
  }

  try {
    const result = await runReasoning(
      parsed.data.question,
      userIdFrom(res)
    );
    res.json(result);
  } catch (error) {
    console.error("Knowledge reasoning failed:", error);
    res.status(502).json({
      error: "Reasoning engine unavailable",
      detail: error instanceof Error ? error.message : "Unknown error"
    });
  }
});
