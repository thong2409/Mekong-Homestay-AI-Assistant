import { Router } from 'express';
import { TOUR_TOOLS } from '../tools/tourDefinitions.js';
import { buildTourSystemPrompt } from '../prompts/tourMode.js';
import { generateTourConfirmationText, executeTourAction } from '../handlers/tourExecutor.js';
import { listTourSessions, getTourSession, createTourSession, updateTourSession, listTourTemplates, listTourNotes, createTourNote } from '../store/dbStore.js';
import { getLLMClient, getModel } from '../llm.js';
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';

const KNOWN_LOCATIONS = [
  'Chợ nổi Cái Răng', 'Chợ nổi Phong Điền', 'Cồn Sơn',
];

const KNOWN_SERVICES = [
  'boat_tour', 'market_tour', 'room_booking', 'lunch_order', 'reminder', 'guest_note',
];

function speakerLabel(role) {
  const labels = { host: 'Host', guest: 'Guest', assistant: 'Assistant', system: 'System' };
  return labels[role] || role || 'Unknown';
}

async function ensureTourSession(sessionId, _tourName) {
  if (sessionId) {
    return await getTourSession(sessionId);
  }
  return null;
}

async function addMessageToSession(sessionId, message) {
  const session = await getTourSession(sessionId);
  if (!session) return;
  const messages = [...(session.messages || []), message];
  await updateTourSession(sessionId, { messages });
}

async function updateSessionStop(sessionId, currentStop) {
  if (!sessionId || !currentStop) return;
  await updateTourSession(sessionId, { currentStop });
}

const router = Router();

// POST /api/tour/chat — Main voice/text interaction for tour mode
router.post('/chat', async (req, res) => {
  try {
    const { speaker, text, sessionId, tourName, currentStop, language } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (!['host', 'guest'].includes(speaker)) {
      return res.status(400).json({ error: 'speaker must be "host" or "guest"' });
    }

    // Ensure session exists or create one
    let session = sessionId ? await ensureTourSession(sessionId, tourName) : null;
    if (!session) {
      // Try to match a template, or create a generic session
      const templates = await listTourTemplates();
      const template = (tourName && templates.find((t) => t.name === tourName)) || null;
      session = await createTourSession({
        id: `tour_session_${Date.now()}`,
        tourName: tourName || 'Chưa chọn tour',
        tourTemplateId: template?.id || '',
      });
    }

    const activeSessionId = session?.id || sessionId;

    // Update current stop if provided
    if (activeSessionId && currentStop) {
      await updateSessionStop(activeSessionId, currentStop);
    }

    // --- AI Correction Gate ---
    let correctionResult = null;
    let textForLLM = text;

    if (speaker === 'host' && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {
        speaker,
        recentContext: [],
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

    const llm = getLLMClient();
    const stopName = currentStop || 'Chưa chọn';

    const messages = [
      { role: 'system', content: buildTourSystemPrompt(tourName || 'Chưa chọn', stopName) },
      {
        role: 'user',
        content: `[${speakerLabel(speaker)}]: ${textForLLM}`,
      },
    ];

    // Only send log+end tools — start_tour_session is handled automatically by the route
    const activeTools = TOUR_TOOLS.filter((t) => t.function.name !== 'start_tour_session');

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages,
      tools: activeTools,
      tool_choice: 'auto',
      temperature: 0.3,
    });

    const choice = completion.choices[0];
    const message = choice.message;

    // Save user message to session
    const now = new Date().toISOString();
    const userMsg = {
      id: `tour-msg-${Date.now()}-user`,
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: now,
    };

    if (activeSessionId) {
      await addMessageToSession(activeSessionId, userMsg);
    }

    // Case 1: LLM calls a function
    if (message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      const confirmationText = generateTourConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
          sessionId: activeSessionId,
        },
        ...(correctionResult ? { correction_metadata: { original_text: correctionResult.original_text, normalized_text: correctionResult.normalized_text } } : {}),
      });
    }

    // Case 2: Normal text response
    const responseText = message.content || '';

    const assistantMsg = {
      id: `tour-msg-${Date.now()}-asst`,
      speaker: 'assistant',
      displayText: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
      timestamp: now,
    };

    if (activeSessionId) {
      await addMessageToSession(activeSessionId, assistantMsg);
    }

    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
      sessionId: activeSessionId,
      ...(correctionResult ? { correction_metadata: { original_text: correctionResult.original_text, normalized_text: correctionResult.normalized_text } } : {}),
    });
  } catch (error) {
    console.error('Tour chat error:', error.message);
    res.status(500).json({
      error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }
});

// POST /api/tour/quick-action — Execute a quick action
router.post('/quick-action', async (req, res) => {
  try {
    const { action, sessionId, tourName, currentStop, params = {} } = req.body;

    if (!action) {
      return res.status(400).json({ error: 'action is required' });
    }

    const llm = getLLMClient();
    const stopName = currentStop || 'Chưa chọn';
    const systemPrompt = buildTourSystemPrompt(tourName || 'Chưa chọn', stopName);

    let userMessage = '';

    switch (action) {
      case 'welcome_script':
        userMessage = `Tạo một lời chào khách bằng tiếng Anh cho tour "${tourName}". ${params.num_guests ? `Có ${params.num_guests} khách.` : ''} Ngắn gọn, thân thiện, bao gồm nhắc mặc áo phao và ngồi ổn định. Chỉ trả về lời chào.`;
        break;

      case 'safety_briefing':
        userMessage = `Đưa ra hướng dẫn an toàn bằng tiếng Anh cho khách trước khi lên ghe. Bao gồm: mặc áo phao, ngồi ổn định, không đứng lên khi ghe chạy. Ngắn gọn, rõ ràng, lịch sự. Chỉ trả về hướng dẫn.`;
        break;

      case 'explain_stop':
        userMessage = `Giải thích ngắn gọn bằng tiếng Anh về điểm hiện tại của tour: "${stopName}" trong tour "${tourName}". Giải thích văn hóa địa phương liên quan. 3-4 câu. Chỉ trả về phần giải thích.`;
        break;

      case 'translate_phrase':
        userMessage = `Dịch câu sau đây sang tiếng Anh một cách tự nhiên: "${params.phrase || ''}". Chỉ trả về bản dịch.`;
        break;

      case 'log_note':
        // This is handled through the voice flow — return guidance
        userMessage = `Chủ tour muốn ghi chú: "${params.note_content || ''}". Hãy đề xuất lưu ghi chú này bằng hàm log_tour_note.`;
        break;

      case 'end_tour':
        // Trigger end_tour_session
        userMessage = `Chủ tour muốn kết thúc tour "${tourName}". Hãy gọi hàm end_tour_session để kết thúc tour.`;
        break;

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      tools: ['log_note', 'end_tour'].includes(action) ? TOUR_TOOLS : undefined,
      tool_choice: ['log_note', 'end_tour'].includes(action) ? 'auto' : undefined,
      temperature: 0.3,
    });

    const choice = completion.choices[0];
    const msg = choice.message;

    // For note/end actions that require function calling
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const toolCall = msg.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      const confirmationText = generateTourConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: { ...fnArgs, sessionId },
          confirmationText,
          sessionId,
        },
      });
    }

    // Direct response
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: msg.content || '',
      language: 'en',
      sessionId,
    });
  } catch (error) {
    console.error('Tour quick-action error:', error.message);
    res.status(500).json({
      error: 'Không thể thực hiện hành động. Vui lòng thử lại sau.',
    });
  }
});

// POST /api/tour/notes — Create a tour note (called from frontend after confirmation)
router.post('/notes', async (req, res) => {
  try {
    const { sessionId, note_type, content, guest_id } = req.body;

    if (!note_type || !content) {
      return res.status(400).json({ error: 'note_type and content are required' });
    }

    const result = await executeTourAction('log_tour_note', { note_type, content, guest_id }, sessionId);

    if (result.success) {
      return res.json(result);
    }
    res.status(400).json(result);
  } catch (error) {
    console.error('Tour notes error:', error.message);
    res.status(500).json({ error: 'Không thể lưu ghi chú.' });
  }
});

// GET /api/tour/templates — Return tour templates
router.get('/templates', async (_req, res) => {
  res.json(await listTourTemplates());
});

// GET /api/tour/sessions/:id — Get full session
router.get('/sessions/:id', async (req, res) => {
  const session = await getTourSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Không tìm thấy tour session.' });
  }
  res.json(session);
});

// POST /api/tour/end — End session + generate summary
router.post('/end', async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    // Find and end the session
    const session = await getTourSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Không tìm thấy tour session.' });
    }

    await updateTourSession(sessionId, {
      status: 'completed',
      endedAt: new Date().toISOString(),
    });

    // Re-read the updated session
    const updatedSession = await getTourSession(sessionId);

    // Get notes for this session
    const allNotes = await listTourNotes();
    const sessionNotes = allNotes.filter((n) => n.tourSessionId === sessionId);

    // Generate summary via LLM
    const llm = getLLMClient();
    const systemPrompt = buildTourSystemPrompt(updatedSession.tourName, 'Kết thúc tour');

    const summaryPrompt = `Tạo tổng kết ngắn gọn cho tour vừa kết thúc bằng tiếng Việt.

Thông tin tour:
- Tour: ${updatedSession.tourName}
- Bắt đầu: ${updatedSession.startedAt}
- Kết thúc: ${updatedSession.endedAt}
- Số khách: ${updatedSession.numGuests || 'không rõ'}

Tin nhắn trong tour:
${(updatedSession.messages || []).map((m) => `[${m.speaker}]: ${m.displayText}`).join('\n')}

Ghi chú tour:
${sessionNotes.map((n) => `- [${n.type}] ${n.content}`).join('\n')}

Tạo tổng kết bao gồm:
- Tên tour và thời gian
- Các điểm đã đi qua
- Các ghi chú phát sinh (yêu cầu khách, sự cố, sở thích)
- Việc cần làm sau tour (nếu có)

Ngắn gọn, dạng gạch đầu dòng.`;

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: summaryPrompt },
      ],
      temperature: 0.3,
    });

    res.json({
      success: true,
      message: `Đã kết thúc tour ${updatedSession.tourName}`,
      summary: completion.choices[0].message.content || '',
      session: updatedSession,
    });
  } catch (error) {
    console.error('Tour end error:', error.message);
    res.status(500).json({
      error: 'Không thể kết thúc tour. Vui lòng thử lại sau.',
    });
  }
});

export { router as tourRouter };
