import { Router, type Request, type Response } from "express";
import { requireAuth } from "../auth.js";
import {
  createConversation,
  listConversations,
  getConversation,
  listMessages,
  addMessage
} from "../userData.js";
import { getEngine, listEngines } from "../engines.js";
import { invokeNativeL3Chat } from "../bridge/lzBridge.js";

const router = Router();

function getUserId(res: Response): string | null {
  const value = res.locals.userId;
  return typeof value === "string" && value.length > 0 ? value : null;
}

function databaseError(res: Response, error: unknown) {
  const message = error instanceof Error ? error.message : "";

  if (message === "Database is not configured") {
    return res.status(503).json({
      error: "DATABASE_NOT_CONFIGURED"
    });
  }

  console.error("[conversation-api] Request failed:", error);

  return res.status(500).json({
    error: "INTERNAL_SERVER_ERROR"
  });
}

// GET /api/engines
router.get("/engines", requireAuth, (_req, res) => {
  return res.status(200).json({
    engines: listEngines()
  });
});

// GET /api/conversations
router.get("/conversations", requireAuth, async (_req, res) => {
  const userId = getUserId(res);

  if (!userId) {
    return res.status(401).json({ error: "UNAUTHENTICATED" });
  }

  try {
    const rows = await listConversations(userId);

    const conversations = rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      engineId: row.engine_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    return res.status(200).json({ conversations });
  } catch (error) {
    return databaseError(res, error);
  }
});

// POST /api/conversations
router.post("/conversations", requireAuth, async (req, res) => {
  const userId = getUserId(res);

  if (!userId) {
    return res.status(401).json({ error: "UNAUTHENTICATED" });
  }

  const engineId =
    typeof req.body?.engineId === "string"
      ? req.body.engineId
      : "chat";

  const title =
    typeof req.body?.title === "string"
      ? req.body.title.trim()
      : "محادثة جديدة";

  if (!getEngine(engineId)) {
    return res.status(400).json({ error: "INVALID_ENGINE_ID" });
  }

  if (title.length > 200) {
    return res.status(400).json({ error: "TITLE_TOO_LONG" });
  }

  try {
    const row = await createConversation(
      userId,
      title || "محادثة جديدة",
      engineId
    );

    return res.status(201).json({
      conversation: {
        id: row.id,
        title: row.title,
        engineId: row.engine_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    });
  } catch (error) {
    return databaseError(res, error);
  }
});

// GET /api/conversations/:conversationId/messages
router.get(
  "/conversations/:conversationId/messages",
  requireAuth,
  async (req, res) => {
    const userId = getUserId(res);

    if (!userId) {
      return res.status(401).json({ error: "UNAUTHENTICATED" });
    }

    const conversationId = String(req.params.conversationId ?? "");

    try {
      const conversation = await getConversation(
        userId,
        conversationId
      );

      if (!conversation) {
        return res.status(404).json({
          error: "CONVERSATION_NOT_FOUND"
        });
      }

      const rows = await listMessages(userId, conversationId);

      const messages = rows.map((row: any) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        engine: row.engine_id,
        metadata: row.metadata,
        createdAt: row.created_at
      }));

      return res.status(200).json({ messages });
    } catch (error) {
      return databaseError(res, error);
    }
  }
);

// POST /api/chat
router.post("/chat", requireAuth, async (req, res) => {
  const userId = getUserId(res);

  if (!userId) {
    return res.status(401).json({ error: "UNAUTHENTICATED" });
  }

  const message =
    typeof req.body?.message === "string"
      ? req.body.message.trim()
      : "";

  const engineId =
    typeof req.body?.engineId === "string"
      ? req.body.engineId
      : "chat";

  let conversationId =
    typeof req.body?.conversationId === "string"
      ? req.body.conversationId
      : "";

  if (!message) {
    return res.status(400).json({ error: "MESSAGE_REQUIRED" });
  }

  if (message.length > 20000) {
    return res.status(400).json({ error: "MESSAGE_TOO_LONG" });
  }

  if (!getEngine(engineId)) {
    return res.status(400).json({ error: "INVALID_ENGINE_ID" });
  }

  // Only the chat engine is connected to native inference in this patch.
  if (engineId !== "chat") {
    return res.status(503).json({
      error: "ENGINE_NOT_CONNECTED",
      engineId
    });
  }

  try {
    if (conversationId) {
      const owned = await getConversation(userId, conversationId);

      if (!owned) {
        return res.status(404).json({
          error: "CONVERSATION_NOT_FOUND"
        });
      }
    } else {
      const created = await createConversation(
        userId,
        message.slice(0, 60),
        engineId
      );

      conversationId = created.id;
    }

    // Save user message only after ownership has been verified.
    await addMessage({
      userId,
      conversationId,
      role: "user",
      content: message,
      engineId
    });

    const history = await listMessages(
      userId,
      conversationId
    );

    const recent = history.slice(-20).map((item: any) => ({
      role: item.role,
      content: item.content
    }));

    const result = await invokeNativeL3Chat(
      recent as Array<{
        role: "system" | "user" | "assistant";
        content: string;
      }>,
      256,
      0.7
    );

    if (!result.ok || !result.content.trim()) {
      return res.status(503).json({
        error: "NATIVE_INFERENCE_UNAVAILABLE",
        conversationId
      });
    }

    const savedAssistant = await addMessage({
      userId,
      conversationId,
      role: "assistant",
      content: result.content.trim(),
      engineId,
      metadata: {
        source: result.source,
        latencyMs: result.latencyMs
      }
    });

    return res.status(200).json({
      conversationId,
      choices: [
        {
          message: {
            role: "assistant",
            content: savedAssistant.content
          }
        }
      ],
      engineId,
      source: result.source
    });
  } catch (error) {
    return databaseError(res, error);
  }
});

export default router;
