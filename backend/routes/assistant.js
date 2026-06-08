import { Router } from 'express';
import { TOOLS } from '../tools/definitions.js';
import { buildAssistantAgentSystemPrompt } from '../prompts/assistantAgent.js';
import { generateConfirmationText, executeAction } from '../handlers/toolExecutor.js';
import { getConversation, createConversation, updateConversation, touchConversation, appendMessages, getCustomer } from '../store/dbStore.js';
import { getLLMClient, getModel } from '../llm.js';
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';
import { speechForAssistantResponse } from '../speech.js';
import { v4 as uuidv4 } from 'uuid';
import { isSensitiveQuery } from '../rag/queryRouter.js';
import { classifyRagIntent, runRagQuery } from './ragChat.js';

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

const AUTO_EXECUTED_TOOLS = [
  'list_rooms',
  'list_market_tours',
  'list_lunch_orders',
  'find_customer',
  'find_or_create_customer',
];

const CUSTOMER_LOOKUP_TOOLS = ['find_customer', 'find_or_create_customer'];
const CUSTOMER_AWARE_ACTION_TOOLS = ['book_room', 'book_market_tour', 'book_boat_tour', 'order_lunch'];

function singleCustomerFromToolData(data) {
  const customers = Array.isArray(data) ? data : (data ? [data] : []);
  if (customers.length !== 1 || !customers[0]?.id) {
    return null;
  }
  return customers[0];
}

const DSML_TAG = '(?:\\|DSML\\||｜DSML｜|｜｜DSML｜｜)';

function decodeDsmlEntities(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseDsmlAttributes(rawAttributes = '') {
  const attrs = {};
  const attrRe = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;

  while ((match = attrRe.exec(rawAttributes)) !== null) {
    attrs[match[1]] = decodeDsmlEntities(match[2] ?? match[3] ?? '');
  }

  return attrs;
}

function parseDsmlParameterValue(rawValue, isString) {
  const value = decodeDsmlEntities(rawValue.trim());

  if (isString) {
    return value;
  }

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function parseDsmlToolCalls(content) {
  if (typeof content !== 'string' || !content.includes('DSML')) {
    return [];
  }

  const toolCalls = [];
  const blockRe = new RegExp(`<${DSML_TAG}(?:tool_calls|function_calls)>([\\s\\S]*?)<\\/${DSML_TAG}(?:tool_calls|function_calls)>`, 'gi');
  let blockMatch;

  while ((blockMatch = blockRe.exec(content)) !== null) {
    const block = blockMatch[1];
    const invokeRe = new RegExp(`<${DSML_TAG}invoke\\s+([^>]*)>([\\s\\S]*?)<\\/${DSML_TAG}invoke>`, 'gi');
    let invokeMatch;

    while ((invokeMatch = invokeRe.exec(block)) !== null) {
      const invokeAttrs = parseDsmlAttributes(invokeMatch[1]);
      const fnName = invokeAttrs.name;
      if (!fnName) {
        continue;
      }

      const args = {};
      const paramsBlock = invokeMatch[2];
      const paramRe = new RegExp(`<${DSML_TAG}parameter\\s+([^>]*)>([\\s\\S]*?)<\\/${DSML_TAG}parameter>`, 'gi');
      let paramMatch;

      while ((paramMatch = paramRe.exec(paramsBlock)) !== null) {
        const paramAttrs = parseDsmlAttributes(paramMatch[1]);
        const paramName = paramAttrs.name;
        if (!paramName) {
          continue;
        }

        args[paramName] = parseDsmlParameterValue(
          paramMatch[2],
          paramAttrs.string !== 'false'
        );
      }

      toolCalls.push({
        id: `dsml-tool-call-${toolCalls.length + 1}`,
        type: 'function',
        function: {
          name: fnName,
          arguments: JSON.stringify(args),
        },
      });
    }
  }

  return toolCalls;
}

function normalizeAssistantToolCalls(message) {
  if (hasToolCalls(message)) {
    return message;
  }

  const toolCalls = parseDsmlToolCalls(message?.content);
  if (toolCalls.length === 0) {
    return message;
  }

  return {
    ...message,
    content: null,
    tool_calls: toolCalls,
  };
}

// ---- Chat management ----

async function ensureChat(chatId, text) {
  const now = new Date().toISOString();

  if (chatId) {
    const existing = await getConversation(chatId);
    if (existing) {
      const updates = {};
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        updates.name = clean;
      }
      if (!existing.type || existing.type !== 'assistant') {
        updates.type = 'assistant';
      }
      if (Object.keys(updates).length > 0) {
        const updated = await updateConversation(chatId, updates);
        return updated;
      }
      return existing;
    }
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  return createConversation({
    name: text && text.trim() ? text.trim().slice(0, 40) : 'New Chat',
    type: 'assistant',
  });
}

async function touchChat(chatId) {
  await touchConversation(chatId);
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
    const { speaker, text, conversationContext = [], skip_correction = false, rag_config, direct_rag = false } = req.body;

    // Validation
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (speaker !== 'host') {
      return res.status(400).json({ error: 'speaker must be "host" for the assistant' });
    }

    // ---- Direct RAG: strip prefix (before correction) ----
    const queryText = direct_rag
      ? text.replace(/^\/ky_uc\s*/i, '').trim()
      : text;
    if (direct_rag && !queryText) {
      return res.status(400).json({ error: 'Vui lòng nhập câu hỏi sau /ky_uc' });
    }

    // ---- AI Correction Gate ----
    let correctionResult = null;
    let textForLLM = queryText;

    if (!skip_correction && containsVietnameseChars(queryText)) {
      correctionResult = await correctTranscript(queryText, {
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

    // Save user message
    const now = new Date().toISOString();
    const userChatMsg = {
      id: `chat-${Date.now()}-user`,
      speaker: 'host',
      displayText: text,
      language: 'vi',
      timestamp: now,
    };

    // ---- Chat management ----
    let { chatId } = req.body;
    const chat = await ensureChat(chatId, textForLLM);
    chatId = chat.id;

    // ---- RAG Classification Gate ----
    if (direct_rag) {
      console.log('[assistant] Direct RAG query:', textForLLM.slice(0, 60));

      if (isSensitiveQuery(textForLLM)) {
        console.log('[assistant] Direct RAG blocked by sensitivity check');
        const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
        const refusalMsg = {
          id: `chat-${Date.now()}-sys`,
          speaker: 'system',
          displayText: 'Xin lỗi, tôi không thể trả lời câu hỏi liên quan đến thông tin cá nhân nhạy cảm.',
          language: 'vi',
          speech,
          timestamp: now,
        };
        await appendMessages(chatId, [userChatMsg, refusalMsg]);
        await touchChat(chatId);
        return res.json({
          type: 'clarification',
          text: refusalMsg.displayText,
          language: 'vi',
          speech,
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
      }

      const ragFilters = {};
      if (chat.customerId) {
        ragFilters.customer_id = chat.customerId;
      }

      const ragResult = await runRagQuery(textForLLM, ragFilters, rag_config);
      console.log('[assistant] Direct RAG result uncertainty:', ragResult.uncertainty);

      const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
      const assistantRagMsg = {
        id: `chat-${Date.now()}-asst`,
        speaker: 'assistant',
        displayText: ragResult.answer,
        language: 'vi',
        speech,
        timestamp: now,
      };

      await appendMessages(chatId, [userChatMsg, assistantRagMsg]);
      await touchChat(chatId);

      return res.json({
        type: 'message',
        speaker: 'assistant',
        text: ragResult.answer,
        language: 'vi',
        speech,
        rag: {
          intent: 'direct',
          uncertainty: ragResult.uncertainty,
          evidence: ragResult.evidence,
          source_message_ids: ragResult.source_message_ids,
          via: 'direct',
        },
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    }

    // Original flow (unchanged):
    console.log('[assistant] Classifying RAG intent for:', textForLLM.slice(0, 60));
    const ragPlan = classifyRagIntent(textForLLM);
    console.log('[assistant] RAG plan:', ragPlan ? JSON.stringify({ intent: ragPlan.intent, sensitivityLevel: ragPlan.sensitivityLevel }) : 'null');
    if (ragPlan && ragPlan.sensitivityLevel !== 'sensitive') {
      console.log('[assistant] Running RAG query with chat.customerId:', chat.customerId);
      const ragFilters = {};
      if (chat.customerId) {
        ragFilters.customer_id = chat.customerId;
      }

      const ragResult = await runRagQuery(textForLLM, ragFilters, rag_config);
      console.log('[assistant] RAG result intent:', ragResult.intent, 'uncertainty:', ragResult.uncertainty);

      const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
      const assistantRagMsg = {
        id: `chat-${Date.now()}-asst`,
        speaker: 'assistant',
        displayText: ragResult.answer,
        language: 'vi',
        speech,
        timestamp: now,
      };

      await appendMessages(chatId, [userChatMsg, assistantRagMsg]);
      await touchChat(chatId);

      return res.json({
        type: 'message',
        speaker: 'assistant',
        text: ragResult.answer,
        language: 'vi',
        speech,
        rag: {
          intent: ragResult.intent,
          uncertainty: ragResult.uncertainty,
          evidence: ragResult.evidence,
          source_message_ids: ragResult.source_message_ids,
        },
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    } else if (ragPlan && ragPlan.sensitivityLevel === 'sensitive') {
      // Refuse to answer sensitive queries
      const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
      const refusalMsg = {
        id: `chat-${Date.now()}-sys`,
        speaker: 'system',
        displayText: 'Xin lỗi, tôi không thể trả lời câu hỏi liên quan đến thông tin cá nhân nhạy cảm.',
        language: 'vi',
        speech,
        timestamp: now,
      };
      await appendMessages(chatId, [userChatMsg, refusalMsg]);
      await touchChat(chatId);
      return res.json({
        type: 'clarification',
        text: refusalMsg.displayText,
        language: 'vi',
        speech,
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    }

    const llm = getLLMClient();

    // Build messages
    const messages = buildAssistantMessages({
      systemPrompt: buildAssistantAgentSystemPrompt(),
      conversationContext,
      text: textForLLM,
    });

    const completion = await requestAssistantCompletion(llm, messages);
    const choice = completion.choices[0];
    const message = normalizeAssistantToolCalls(choice.message);

    // ---- Case 1: Tool calls ----
    if (hasToolCalls(message)) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      // Auto-executed tools: execute, feed result back to LLM, and handle a follow-up action tool.
      if (AUTO_EXECUTED_TOOLS.includes(fnName)) {
        const queryResult = await executeAction(fnName, fnArgs);
        const queryData = queryResult.data;

        if (CUSTOMER_LOOKUP_TOOLS.includes(fnName)) {
          const customer = singleCustomerFromToolData(queryData);
          if (customer) {
            await updateConversation(chatId, { customerId: customer.id });
          }
        }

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
              content: JSON.stringify(queryData),
            },
          ],
          temperature: 0.5,
        });

        const secondMessage = normalizeAssistantToolCalls(secondCompletion.choices[0].message);

        if (hasToolCalls(secondMessage)) {
          const nextToolCall = secondMessage.tool_calls[0];
          const nextFnName = nextToolCall.function.name;
          const nextFnArgs = JSON.parse(nextToolCall.function.arguments);

          if (CUSTOMER_AWARE_ACTION_TOOLS.includes(nextFnName) && nextFnArgs.customer_id) {
            try {
              const customer = await getCustomer(nextFnArgs.customer_id);
              if (customer) {
                nextFnArgs._customer_name = customer.name;
                if (nextFnName === 'order_lunch' && !nextFnArgs.guest_name) {
                  nextFnArgs.guest_name = customer.name;
                }
              }
            } catch {
              // Keep going without customer name if lookup fails
            }
          }

          await appendMessages(chatId, [userChatMsg]);
          await touchChat(chatId);
          const confirmationText = generateConfirmationText(nextFnName, nextFnArgs);
          const speech = speechForAssistantResponse({ language: 'vi', mode: 'confirmation' });
          return res.json({
            type: 'pending_action',
            action: {
              toolName: nextFnName,
              arguments: nextFnArgs,
              confirmationText,
              speech,
            },
            ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
          });
        }

        const responseText = secondMessage.content || '';
        const speech = speechForAssistantResponse({ language: 'vi', mode: 'query_result' });
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: responseText,
          language: 'vi',
          speech,
          timestamp: now,
        };
        await appendMessages(chatId, [userChatMsg, assistantChatMsg]);
        await touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: responseText,
          language: 'vi',
          speech,
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
      }

      // Enrich booking args with customer name for confirmation text
      if (CUSTOMER_AWARE_ACTION_TOOLS.includes(fnName) && fnArgs.customer_id) {
        try {
          const customer = await getCustomer(fnArgs.customer_id);
          if (customer) {
            fnArgs._customer_name = customer.name;
            if (fnName === 'order_lunch' && !fnArgs.guest_name) {
              fnArgs.guest_name = customer.name;
            }
          }
        } catch {
          // Keep going without customer name if lookup fails
        }
      }

      // All other tools require confirmation
      await appendMessages(chatId, [userChatMsg]);
      await touchChat(chatId);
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
      await appendMessages(chatId, [userChatMsg, sysChatMsg]);
      await touchChat(chatId);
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
    await appendMessages(chatId, [userChatMsg, assistantChatMsg]);
    await touchChat(chatId);
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: 'vi',
      speech,
      ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
    });
  } catch (error) {
    console.error('=== Assistant error ===');
    console.error('Message:', error.message);
    console.error('Stack:', error.stack);
    if (error.cause) console.error('Cause:', error.cause);
    if (error.response) console.error('Response:', error.response);
    console.error('Request body keys:', Object.keys(req.body || {}));
    console.error('=======================');
    res.status(500).json({
      error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
      detail: error.message,
    });
  }
});

export { router as assistantRouter };
