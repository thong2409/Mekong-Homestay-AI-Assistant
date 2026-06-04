import { Router } from "express";
import { executeAction } from "../handlers/toolExecutor.js";
import { appendToChatHistory } from "../store/jsonStore.js";
import { speechForAssistantResponse } from "../speech.js";

const router = Router();

// POST /actions
router.post("/", (req, res) => {
  const { toolName, arguments: args, chatId } = req.body;

  if (!toolName) {
    return res.status(400).json({ error: "toolName is required" });
  }
  if (!args || typeof args !== "object") {
    return res.status(400).json({ error: "arguments object is required" });
  }

  const result = executeAction(toolName, args);

  if (result.success) {
    const speech = speechForAssistantResponse({
      language: "vi",
      mode: "action_result",
    });
    if (chatId) {
      const assistantMsg = {
        id: `chat-${Date.now()}-asst`,
        speaker: "assistant",
        displayText: `✅ ${result.message}`,
        language: "vi",
        speech,
        timestamp: new Date().toISOString(),
      };
      appendToChatHistory(`chats/chat-${chatId}.json`, [assistantMsg]);
      return res.json({ ...result, speech, chatMessage: assistantMsg });
    }
    return res.json({ ...result, speech });
  }

  return res.status(400).json({
    ...result,
    speech: speechForAssistantResponse({
      language: "vi",
      mode: "action_result",
    }),
  });
});

export { router as actionsRouter };
