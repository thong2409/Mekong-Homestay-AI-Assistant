import { Router } from 'express';
import { TOOLS } from '../tools/definitions.js';
import { buildMainAgentSystemPrompt } from '../prompts/mainAgent.js';
import { generateConfirmationText, executeAction } from '../handlers/toolExecutor.js';
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON, appendToChatHistory } from '../store/jsonStore.js';
import { getLLMClient, getModel } from '../llm.js';
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';
import { speechForAssistantResponse } from '../speech.js';

const KNOWN_LOCATIONS = [
  'Chợ nổi Cái Răng', 'Chợ nổi Phong Điền', 'Cồn Sơn',
];

const KNOWN_SERVICES = [
  'boat_tour', 'market_tour', 'room_booking', 'lunch_order', 'reminder', 'guest_note',
];

const GUEST_TRANSLATION_SYSTEM_PROMPT = `You are a translation-only assistant for a Vietnamese homestay host.

Translate the latest [Guest] message into natural Vietnamese for the host.

Rules:
- Do not answer the guest directly.
- Do not ask follow-up questions.
- Do not book, query, cancel, or manage any service.
- Do not include [Host], [Guest], [Assistant], markdown, bullets, or an English duplicate.
- Output only the Vietnamese translation.`;

const SPEAKER_LABEL_RE = /\[(?:Host|Guest|Assistant|System)\]/i;
const LANGUAGE_BLOCK_SEPARATOR_RE = /(?:^|\n)\s*-{3,}\s*(?:\n|$)/;
const ENGLISH_LEAK_WORD_RE = /\b(?:hello|hi|happy|help|book|booking|room|people|confirm|what|which|when|single|double|check-?in|check-?out|date|name|please|you|your|would|like|want|thanks|thank)\b/gi;
const VIETNAMESE_RESPONSE_HINT_RE = /(?:dạ|vâng|ạ|anh|chị|em|bạn|khách|phòng|đặt|ngày|giờ|muốn|loại|đơn|đôi|gia đình|vui lòng|cảm ơn|không|được|rồi|nhé|ơi|nào|cho|cần|hỏi)/giu;
const VIETNAMESE_ASCII_RESPONSE_HINT_RE = /\b(?:da anh|da chi|vang|khach|dat phong|ngay mai|ngay mot|phong don|phong doi|gia dinh|muon dat|vui long|cam on|xin chao)\b/gi;
const ENGLISH_RESPONSE_HINT_RE = /\b(?:hello|hi|please|thanks|thank|you|your|would|like|want|which|what|when|where|room|single|double|family|check-?in|check-?out|book|booking|guest|do|does|is|are|for|to|and|or|can|could|need)\b/gi;

function speakerLabel(role) {
  const labels = { host: 'Host', guest: 'Guest', assistant: 'Assistant', system: 'System' };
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

    if (!text || !['host', 'guest', 'assistant', 'system'].includes(role)) {
      return [];
    }

    return [{
      role: chatRoleForContext(role),
      content: `[${speakerLabel(role)}]: ${text}`,
    }];
  });
}

function buildChatMessages({ systemPrompt, conversationContext, speaker, text }) {
  return [
    { role: 'system', content: systemPrompt },
    ...mapConversationContext(conversationContext),
    {
      role: 'user',
      content: `[${speakerLabel(speaker)}]: ${text}`,
    },
  ];
}

function hasMixedGuestTranslationLanguages(text) {
  if (!containsVietnameseChars(text)) {
    return false;
  }

  const englishLeakCount = (text.match(ENGLISH_LEAK_WORD_RE) || []).length;
  return englishLeakCount >= 2 || (text.includes('---') && englishLeakCount >= 1);
}

export function isInvalidGuestTranslation(text) {
  const trimmed = (text || '').trim();
  return (
    !trimmed ||
    SPEAKER_LABEL_RE.test(trimmed) ||
    hasMixedGuestTranslationLanguages(trimmed)
  );
}

function countMatches(text, pattern) {
  return (text.match(pattern) || []).length;
}

function responseLanguageScores(text) {
  const vietnameseScore =
    countMatches(text, VIETNAMESE_RESPONSE_HINT_RE) +
    countMatches(text, VIETNAMESE_ASCII_RESPONSE_HINT_RE) +
    (containsVietnameseChars(text) ? 1 : 0);
  const englishScore = countMatches(text, ENGLISH_RESPONSE_HINT_RE);

  return { vietnameseScore, englishScore };
}

function hasMixedAssistantResponseLanguages(text) {
  if (!containsVietnameseChars(text)) {
    return false;
  }

  const { vietnameseScore, englishScore } = responseLanguageScores(text);
  return (
    (LANGUAGE_BLOCK_SEPARATOR_RE.test(text) && vietnameseScore >= 1 && englishScore >= 1) ||
    (vietnameseScore >= 4 && englishScore >= 4)
  );
}

export function isInvalidHostAssistantResponse(text) {
  const trimmed = (text || '').trim();
  return (
    !trimmed ||
    SPEAKER_LABEL_RE.test(trimmed) ||
    hasMixedAssistantResponseLanguages(trimmed)
  );
}

export function inferAssistantResponseLanguage(text, fallbackLanguage = 'en') {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return fallbackLanguage === 'vi' ? 'vi' : 'en';
  }

  const { vietnameseScore, englishScore } = responseLanguageScores(trimmed);

  if (vietnameseScore >= 2 && vietnameseScore >= englishScore) {
    return 'vi';
  }
  if (englishScore > 0) {
    return 'en';
  }
  if (containsVietnameseChars(trimmed)) {
    return 'vi';
  }

  return fallbackLanguage === 'vi' ? 'vi' : 'en';
}

async function requestGuestTranslation(llm, messages) {
  const completion = await llm.chat.completions.create({
    model: getModel(),
    messages,
    temperature: 0.2,
    max_tokens: 500,
  });

  return completion.choices[0]?.message?.content || '';
}

async function translateGuestMessage(llm, conversationContext, text) {
  const messages = buildChatMessages({
    systemPrompt: GUEST_TRANSLATION_SYSTEM_PROMPT,
    conversationContext,
    speaker: 'guest',
    text,
  });

  let responseText = await requestGuestTranslation(llm, messages);
  if (!isInvalidGuestTranslation(responseText)) {
    return responseText;
  }

  responseText = await requestGuestTranslation(llm, [
    ...messages,
    { role: 'assistant', content: responseText },
    {
      role: 'user',
      content: `Retry. Translate only this guest message into Vietnamese:\n[Guest]: ${text}\n\nOutput only the Vietnamese translation. No labels. No English duplicate.`,
    },
  ]);

  if (isInvalidGuestTranslation(responseText)) {
    throw new Error('Guest translation failed guardrails');
  }

  return responseText;
}

async function requestMainAgentCompletion(llm, messages, temperature = 0.3) {
  return llm.chat.completions.create({
    model: getModel(),
    messages,
    tools: TOOLS,
    tool_choice: 'auto',
    temperature,
  });
}

function hasToolCalls(message) {
  return message?.tool_calls && message.tool_calls.length > 0;
}

async function requestMainAgentCompletionWithHostGuard(llm, messages, text) {
  let completion = await requestMainAgentCompletion(llm, messages);
  let message = completion.choices[0]?.message;

  if (!hasToolCalls(message) && isInvalidHostAssistantResponse(message?.content)) {
    completion = await requestMainAgentCompletion(llm, [
      ...messages,
      { role: 'assistant', content: message?.content || '' },
      {
        role: 'user',
        content: `Retry. Choose exactly one valid mode for this host message:
[Host]: ${text}

If the host asks you to ask, tell, or say something to the guest, translate it into English only for the guest.
If the host is managing a booking and required information is missing, ask one short Vietnamese clarification only for the host.
Do not include both Vietnamese and English. Do not include labels, markdown, bullets, or duplicate versions.`,
      },
    ], 0.2);

    message = completion.choices[0]?.message;
    if (!hasToolCalls(message) && isInvalidHostAssistantResponse(message?.content)) {
      throw new Error('Host assistant response failed guardrails');
    }
  }

  return completion;
}

function hasEncodingIssues(text) {
  // Unicode replacement character (U+FFFD) indicates the text was
  // decoded from bytes that are invalid in the source encoding.
  // This is a common symptom of STT encoding bugs on some platforms.
  return text.includes('�');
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

function ensureChat(chatId, text) {
  const chats = readJSON('chats/index.json');
  const now = new Date().toISOString();

  if (chatId) {
    const existing = chats.find((c) => c.id === chatId);
    if (existing) {
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        // Only use STT text as chat name if it passes encoding validation
        if (!hasEncodingIssues(clean)) {
          existing.name = clean;
          writeJSON('chats/index.json', chats);
        }
      }
      return existing;
    }
    // chatId provided but not found — log and fall through to create new
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  const id = uuidv4();
  const cleanName = text && text.trim() ? text.trim().slice(0, 40) : '';
  const newChat = {
    id,
    name: cleanName && !hasEncodingIssues(cleanName) ? cleanName : 'New Chat',
    createdAt: now,
    lastMessageAt: now,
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

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { speaker, text, conversationContext = [], skip_correction = false } = req.body;

    // Validation
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (!['host', 'guest'].includes(speaker)) {
      return res.status(400).json({ error: 'speaker must be "host" or "guest"' });
    }

    // --- AI Correction Gate ---
    let correctionResult = null;
    let textForLLM = text;

    if (!skip_correction && speaker === 'host' && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {
        speaker,
        recentContext: conversationContext.slice(-10),
        knownLocations: KNOWN_LOCATIONS,
        knownServices: KNOWN_SERVICES,
      });

      // Gate: stop pipeline if correction says we should
      if (correctionResult.confidence === 'low' || correctionResult.needs_clarification) {
        // Don't save to chat history — frontend shows preview first
        return res.json({
          type: 'correction_preview',
          correction: correctionResult,
        });
      }

      // OK — use normalized text for Main LLM
      textForLLM = correctionResult.normalized_text;
    }
    // --- End AI Correction Gate ---

    let { chatId } = req.body;
    const chat = ensureChat(chatId, text);
    chatId = chat.id;

    const llm = getLLMClient();

    if (speaker === 'guest') {
      const responseText = await translateGuestMessage(llm, conversationContext, textForLLM);
      const now = new Date().toISOString();
      const userChatMsg = {
        id: `chat-${Date.now()}-user`,
        speaker,
        displayText: text,
        language: 'en',
        timestamp: now,
      };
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
      return res.json({
        type: 'message',
        speaker: 'assistant',
        text: responseText,
        language: 'vi',
        speech,
      });
    }

    // Build messages with system prompt + recent context
    const messages = buildChatMessages({
      systemPrompt: buildMainAgentSystemPrompt(),
      conversationContext,
      speaker,
      text: textForLLM,
    });

    const completion = await requestMainAgentCompletionWithHostGuard(llm, messages, textForLLM);

    const choice = completion.choices[0];
    const message = choice.message;

    // Case 1: LLM calls a function
    if (message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      // Save user message to chat history
      const now = new Date().toISOString();
      const userChatMsg = {
        id: `chat-${Date.now()}-user`,
        speaker,
        displayText: text,
        language: speaker === 'host' ? 'vi' : 'en',
        timestamp: now,
      };

      // translate_menu goes directly (no confirmation needed — it's informational)
      if (fnName === 'translate_menu') {
        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            { role: 'system', content: buildMainAgentSystemPrompt() },
            {
              role: 'user',
              content: `Giải thích món "${fnArgs.dish_name}" cho khách nước ngoài bằng tiếng Anh. ${fnArgs.detail_level === 'detailed' ? 'Giải thích chi tiết.' : 'Ngắn gọn 1-2 câu.'}`,
            },
          ],
          temperature: 0.5,
        });
        const speech = speechForAssistantResponse({ language: 'en', mode: 'menu_explanation' });
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: secondCompletion.choices[0].message.content,
          language: 'en',
          speech,
          timestamp: now,
        };
        appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
        touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: secondCompletion.choices[0].message.content,
          language: 'en',
          speech,
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
      }

      // Query tools: execute read-only query, feed result back to LLM for natural language response
      if (['list_rooms', 'list_market_tours', 'list_lunch_orders'].includes(fnName)) {
        const queryResult = executeAction(fnName, fnArgs);

        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            ...buildChatMessages({
              systemPrompt: buildMainAgentSystemPrompt(),
              conversationContext,
              speaker,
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
        // Save both messages atomically after LLM succeeds (same pattern as translate_menu)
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

    // Save user message to chat history
    const now = new Date().toISOString();
    const userChatMsg = {
      id: `chat-${Date.now()}-user`,
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: now,
    };

    // Case 2: Normal text response (translation or clarification)
    const responseText = message.content || '';

    const fallbackLanguage = speaker === 'host' ? 'en' : 'vi';
    const language = inferAssistantResponseLanguage(responseText, fallbackLanguage);

    const isClarification =
      speaker === 'host' &&
      language === 'vi' &&
      responseText.trim().endsWith('?');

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

    const speech = speechForAssistantResponse({ language, mode: 'message' });
    const assistantChatMsg = {
      id: `chat-${Date.now()}-asst`,
      speaker: 'assistant',
      displayText: responseText,
      language,
      speech,
      timestamp: now,
    };
    appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
    touchChat(chatId);
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language,
      speech,
      ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
    });
  } catch (error) {
    console.error('Chat error:', error.message);
    res.status(500).json({
      error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }
});

export { router as chatRouter };
