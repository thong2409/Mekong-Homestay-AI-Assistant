import { Router } from 'express';
import { TOOLS } from '../tools/definitions.js';
import { buildAssistantAgentSystemPrompt } from '../prompts/assistantAgent.js';
import { generateConfirmationText, executeAction } from '../handlers/toolExecutor.js';
import { readJSON, writeJSON, appendToChatHistory } from '../store/jsonStore.js';
import { getLLMClient, getModel } from '../llm.js';
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';
import { speechForAssistantResponse } from '../speech.js';
import { v4 as uuidv4 } from 'uuid';

const KNOWN_LOCATIONS = [
  'Chợ nổi Cái Răng', 'Chợ nổi Phong Điền', 'Cồn Sơn',
];

const KNOWN_SERVICES = [
  'boat_tour', 'market_tour', 'room_booking', 'lunch_order', 'reminder', 'guest_note',
];

// ---- Helpers ----

function speakerLabel(role) {
  const labels = { host: 'Host', assistant: 'Assistant', system: 'System' };
  return labels[role] || role || 'Unknown';
}

function chatRoleForContext(role) {
  if (role === 'assistant' || role === 'system') {
    return 'assistant';
  }
  return 'user';
}

function mapConversationContext(conversationContext = []) {
  return conversationContext.slice(-10).flatMap((m) => {
    const role = m?.role || m?.speaker;
    const text = typeof m?.text === 'string' ? m.text.trim() : '';

    if (!text || !['host', 'assistant', 'system'].includes(role)) {
      return [];
    }

    return [{
      role: chatRoleForContext(role),
      content: `[${speakerLabel(role)}]: ${text}`,
    }];
  });
}

function buildAssistantMessages({ systemPrompt, conversationContext, text }) {
  return [
    { role: 'system', content: systemPrompt },
    ...mapConversationContext(conversationContext),
    {
      role: 'user',
      content: `[Host]: ${text}`,
    },
  ];
}

function buildCorrectionMetadata(result) {
  return {
    original_text: result.original_text,
    normalized_text: result.normalized_text,
    confidence: result.confidence,
    needs_confirmation: result.needs_confirmation,
    corrections: result.corrections,
  };
}

function hasToolCalls(message) {
  return message?.tool_calls && message.tool_calls.length > 0;
}

// ---- Chat management ----

function ensureChat(chatId, text) {
  const chats = readJSON('chats/index.json');
  const now = new Date().toISOString();

  if (chatId) {
    const existing = chats.find((c) => c.id === chatId);
    if (existing) {
      let dirty = false;
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        existing.name = clean;
        dirty = true;
      }
      // Ensure assistant chats are correctly typed (backward compat + pre-create fix)
      if (!existing.type || existing.type !== 'assistant') {
        existing.type = 'assistant';
        dirty = true;
      }
      if (dirty) {
        writeJSON('chats/index.json', chats);
      }
      return existing;
    }
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  const id = uuidv4();
  const cleanName = text && text.trim() ? text.trim().slice(0, 40) : '';
  const newChat = {
    id,
    name: cleanName || 'New Chat',
    createdAt: now,
    lastMessageAt: now,
    type: 'assistant',
  };
  chats.push(newChat);
  writeJSON('chats/index.json', chats);
  writeJSON(`chats/chat-${id}.json`, []);
  return newChat;
}

function touchChat(chatId) {
  const chats = readJSON('chats/index.json');
  const idx = chats.findIndex((c) => c.id === chatId);
  if (idx !== -1) {
    chats[idx].lastMessageAt = new Date().toISOString();
    writeJSON('chats/index.json', chats);
  }
}

// ---- LLM call ----

async function requestAssistantCompletion(llm, messages) {
  return llm.chat.completions.create({
    model: getModel(),
    messages,
    tools: TOOLS,
    tool_choice: 'auto',
    temperature: 0.3,
  });
}

// ---- Router ----

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { speaker, text, conversationContext = [], skip_correction = false } = req.body;

    // Validation
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (speaker !== 'host') {
      return res.status(400).json({ error: 'speaker must be "host" for the assistant' });
    }

    // ---- AI Correction Gate ----
    let correctionResult = null;
    let textForLLM = text;

    if (!skip_correction && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {
        speaker,
        recentContext: conversationContext.slice(-10),
        knownLocations: KNOWN_LOCATIONS,
        knownServices: KNOWN_SERVICES,
      });

      if (correctionResult.confidence === 'low' || correctionResult.needs_clarification) {
        return res.json({
          type: 'correction_preview',
          correction: correctionResult,
        });
      }

      textForLLM = correctionResult.normalized_text;
    }

    // ---- Chat management ----
    let { chatId } = req.body;
    const chat = ensureChat(chatId, textForLLM);
    chatId = chat.id;

    const llm = getLLMClient();

    // Build messages
    const messages = buildAssistantMessages({
      systemPrompt: buildAssistantAgentSystemPrompt(),
      conversationContext,
      text: textForLLM,
    });

    const completion = await requestAssistantCompletion(llm, messages);
    const choice = completion.choices[0];
    const message = choice.message;

    // Save user message
    const now = new Date().toISOString();
    const userChatMsg = {
      id: `chat-${Date.now()}-user`,
      speaker: 'host',
      displayText: text,
      language: 'vi',
      timestamp: now,
    };

    // ---- Case 1: Tool calls ----
    if (hasToolCalls(message)) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      // Query tools: execute read-only query, feed result back to LLM
      if (['list_rooms', 'list_market_tours', 'list_lunch_orders'].includes(fnName)) {
        const queryResult = executeAction(fnName, fnArgs);

        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            ...buildAssistantMessages({
              systemPrompt: buildAssistantAgentSystemPrompt(),
              conversationContext,
              text: textForLLM,
            }),
            {
              role: 'assistant',
              content: null,
              tool_calls: [
                {
                  id: message.tool_calls[0].id,
                  type: 'function',
                  function: {
                    name: fnName,
                    arguments: JSON.stringify(fnArgs),
                  },
                },
              ],
            },
            {
              role: 'tool',
              tool_call_id: message.tool_calls[0].id,
              content: JSON.stringify(queryResult.data),
            },
          ],
          temperature: 0.5,
        });

        const responseText = secondCompletion.choices[0].message.content || '';
        const speech = speechForAssistantResponse({ language: 'vi', mode: 'query_result' });
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: responseText,
          language: 'vi',
          speech,
          timestamp: now,
        };
        appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
        touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: responseText,
          language: 'vi',
          speech,
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
      }

      // All other tools require confirmation
      appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg]);
      touchChat(chatId);
      const confirmationText = generateConfirmationText(fnName, fnArgs);
      const speech = speechForAssistantResponse({ language: 'vi', mode: 'confirmation' });
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
          speech,
        },
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    }

    // ---- Case 2: Text response ----
    const responseText = message.content || '';
    const isClarification = responseText.trim().endsWith('?');

    if (isClarification) {
      const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
      const sysChatMsg = {
        id: `chat-${Date.now()}-sys`,
        speaker: 'system',
        displayText: responseText,
        language: 'vi',
        speech,
        timestamp: now,
      };
      appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, sysChatMsg]);
      touchChat(chatId);
      return res.json({
        type: 'clarification',
        text: responseText,
        language: 'vi',
        speech,
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    }

    const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
    const assistantChatMsg = {
      id: `chat-${Date.now()}-asst`,
      speaker: 'assistant',
      displayText: responseText,
      language: 'vi',
      speech,
      timestamp: now,
    };
    appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
    touchChat(chatId);
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: 'vi',
      speech,
      ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
    });
  } catch (error) {
    console.error('Assistant error:', error.message);
    res.status(500).json({
      error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }
});

export { router as assistantRouter };
