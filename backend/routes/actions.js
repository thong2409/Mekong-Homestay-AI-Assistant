import { Router } from "express";
import { executeAction } from "../handlers/toolExecutor.js";
import { appendMessages } from "../store/dbStore.js";
import { speechForAssistantResponse } from "../speech.js";
import { serializeActionResult } from "../apiContract.js";

const router = Router();

// POST /actions
router.post("/", async (req, res) => {
  const { toolName, arguments: args, chatId } = req.body;

  if (!toolName) {
    return res.status(400).json({ error: "toolName is required" });
  }
  if (!args || typeof args !== "object") {
    return res.status(400).json({ error: "arguments object is required" });
  }

  const result = await executeAction(toolName, args);
  const apiResult = serializeActionResult(result);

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
      await appendMessages(chatId, [assistantMsg]);
      return res.json({ ...apiResult, speech, chatMessage: assistantMsg });
    }
    return res.json({ ...apiResult, speech });
  }

  return res.status(400).json({
    ...apiResult,
    speech: speechForAssistantResponse({
      language: "vi",
      mode: "action_result",
    }),
  });
});

export { router as actionsRouter };
