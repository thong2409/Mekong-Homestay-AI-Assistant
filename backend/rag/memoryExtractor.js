// backend/rag/memoryExtractor.js
import { getLLMClient, getModel } from '../llm.js';
import { maskText } from './privacy.js';

const VALID_TYPES = new Set([
  'message', 'topic_segment', 'session_summary', 'memory_fact',
  'action_item', 'guest_preference', 'service_request', 'promise',
]);

const VALID_STATUSES = new Set([
  'open', 'resolved', 'confirmed', 'cancelled', 'unknown',
]);

const VALID_ENTITY_TYPES = new Set([
  'conversation', 'message', 'room', 'tour', 'market_tour',
  'lunch_order', 'note', 'reminder', 'tour_session', 'tour_note', 'unknown',
]);

function buildExtractionPrompt(conversation, messages) {
  const lang = conversation.language || 'vi';

  const messageList = messages.map((m) => ({
    id: m.id,
    speaker: m.speaker,
    text: m.contentMasked || maskText(m.displayText),
    timestamp: m.timestamp,
  }));

  return `Bạn là trợ lý trích xuất ký ức cho homestay. Phân tích đoạn hội thoại dưới đây và trích xuất các ký ức có cấu trúc.

Ngôn ngữ: ${lang}
Khách hàng: ${conversation.guestName || 'không rõ'}
Ngày check-in: ${conversation.checkinDate || 'không rõ'}
Ngày check-out: ${conversation.checkoutDate || 'không rõ'}

Hội thoại:
${JSON.stringify(messageList, null, 2)}

Trả về một đối tượng JSON với key "records" là mảng các ký ức. Mỗi ký ức có các trường:

- type (bắt buộc): một trong "message", "topic_segment", "session_summary", "memory_fact", "action_item", "guest_preference", "service_request", "promise"
- topic: tiêu đề ngắn gọn
- content (bắt buộc): nội dung ký ức, KHÔNG chứa thông tin cá nhân (SĐT, email, CCCD, số thẻ). Thay thế mọi PII bằng [PHONE], [EMAIL], [ID_NUMBER], [CARD].
- source_message_ids: mảng các message ID liên quan
- start_time: ISO timestamp bắt đầu (cho topic_segment, session_summary)
- end_time: ISO timestamp kết thúc (cho topic_segment, session_summary)
- importance_score: 0.0-1.0
- confidence: 0.0-1.0
- status: "open", "resolved", "confirmed", "cancelled", "unknown" (cho action_item, service_request, promise)
- due_at: ISO timestamp deadline (cho action_item, promise)
- related_entity_type: loại entity liên quan (nếu có)
- related_entity_id: ID entity liên quan (nếu có)

QUAN TRỌNG:
- content phải được làm sạch PII — thay SĐT/email/CCCD/số thẻ bằng placeholder
- Chỉ trích xuất ký ức có ý nghĩa, không trích xuất các câu chào hỏi, cảm ơn thông thường
- Với hội thoại trống hoặc không có nội dung đáng nhớ, trả về { "records": [] }
- Nếu khách hỏi về dịch vụ cụ thể (đặt phòng, tour, ăn trưa), đặt related_entity_type tương ứng`;
}

function normalizeRecord(record, conversation) {
  // Validate type
  if (!record.type || !VALID_TYPES.has(record.type)) {
    return null;
  }

  // Validate content
  if (!record.content || typeof record.content !== 'string') {
    return null;
  }

  const normalized = {
    type: record.type,
    topic: record.topic || null,
    content: record.content.trim(),
    source_message_ids: Array.isArray(record.source_message_ids)
      ? record.source_message_ids.filter((id) => typeof id === 'string')
      : [],
    start_time: record.start_time || null,
    end_time: record.end_time || null,
    importance_score: typeof record.importance_score === 'number' ? record.importance_score : null,
    confidence: typeof record.confidence === 'number' ? record.confidence : null,
    status: VALID_STATUSES.has(record.status) ? record.status : 'unknown',
    due_at: record.due_at || null,
    related_entity_type: VALID_ENTITY_TYPES.has(record.related_entity_type)
      ? record.related_entity_type
      : null,
    related_entity_id: record.related_entity_id || null,
    customer_id: conversation.customerId || null,
  };

  // Only action_item, service_request, promise should have non-unknown status
  if (!['action_item', 'service_request', 'promise'].includes(normalized.type)) {
    normalized.status = 'unknown';
    normalized.due_at = null;
  }

  return normalized;
}

export async function extractMemories({ conversation, messages }) {
  if (!messages || messages.length === 0) {
    return { records: [] };
  }

  const client = getLLMClient();
  const prompt = buildExtractionPrompt(conversation, messages);

  const response = await client.chat.completions.create({
    model: getModel(),
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  const rawContent = response.choices[0].message.content;

  let parsed;
  try {
    parsed = JSON.parse(rawContent);
  } catch (err) {
    throw new Error(`memoryExtractor: LLM returned invalid JSON: ${err.message}`);
  }

  const records = (parsed.records || [])
    .map((r) => normalizeRecord(r, conversation))
    .filter(Boolean);

  return { records };
}
