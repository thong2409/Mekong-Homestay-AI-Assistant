// backend/routes/rag.js
import { Router } from 'express';
import { route } from '../rag/queryRouter.js';
import { normalizeRetrievalConfig, retrieve } from '../rag/retriever.js';
import { buildContext } from '../rag/contextBuilder.js';
import { embed, initEmbedder, getModelName } from '../rag/embeddings.js';
import { maskText, hashText, redactResponse } from '../rag/privacy.js';
import { getLLMClient, getModel } from '../llm.js';
import { insertRagAuditLog } from '../store/dbStore.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

function buildAnswerPrompt(question, evidence) {
  const evidenceText = evidence.map((e, i) =>
    `[${i + 1}] Loại: ${e.type} | Chủ đề: ${e.topic || 'không rõ'}\nNội dung: ${e.content}\nTrạng thái: ${e.status || 'N/A'}\nThời gian: ${e.start_time || 'không rõ'}\n${e.overridden_by ? '(Đã bị ghi đè bởi thông tin mới hơn)' : ''}`
  ).join('\n\n');

  return `Bạn là trợ lý homestay. Trả lời câu hỏi dựa trên các ký ức được cung cấp.

QUAN TRỌNG:
- Chỉ dùng thông tin từ các ký ức bên dưới.
- Nếu không có đủ thông tin để trả lời chắc chắn, hãy nêu rõ mức độ không chắc chắn.
- Nếu các ký ức mâu thuẫn, ưu tiên thông tin mới hơn.
- Ký ức bị ghi đè (đã bị ghi đè bởi thông tin mới hơn) chỉ mang tính tham khảo.
- KHÔNG tiết lộ số điện thoại, email, CCCD, số thẻ, hoặc thông tin cá nhân khác.
- Trả lời bằng tiếng Việt.

Câu hỏi: ${question}

Ký ức liên quan:
${evidenceText}

Trả lời (kèm mức độ không chắc chắn: thấp / trung bình / cao):`;
}

router.post('/query', async (req, res) => {
  const startTime = Date.now();
  const { question, customer_id, conversation_id, related_entity_type, related_entity_id, date_from, date_to, status, rag_config } = req.body || {};

  let intent = 'general';
  let sensitive_flag = false;
  let returnedMemoryIds = [];
  let sourceMessageIds = [];
  let routePlan = {};

  try {
    // 1. Mask query
    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Câu hỏi không được để trống.' });
    }

    const queryMasked = maskText(question.trim());
    const queryHash = hashText(queryMasked);

    // 2. Route
    const plan = route(queryMasked, {
      customer_id,
      conversation_id,
      related_entity_type,
      related_entity_id,
      date_from,
      date_to,
      status: status ? (Array.isArray(status) ? status : [status]) : undefined,
    });

    intent = plan.intent;
    routePlan = plan;
    sensitive_flag = plan.sensitivityLevel === 'sensitive';
    const retrievalConfig = normalizeRetrievalConfig(rag_config);

    // 3. Embed (if vector search needed)
    let embedding = null;
    if (plan.needsVectorSearch || retrievalConfig.mode === 'vector_only') {
      embedding = await embed(queryMasked);
    }

    // 4. Retrieve
    const candidates = await retrieve(plan, {
      queryMasked,
      embedding,
      filters: plan.filters,
      retrievalConfig,
    });

    returnedMemoryIds = candidates.map((c) => c.memoryRecord.id);
    sourceMessageIds = candidates.flatMap((c) => c.memoryRecord.source_message_ids || []);

    // 5. Build context
    const { evidence, timeline } = buildContext(candidates, {
      needsRawMessages: plan.needsRawMessages,
    });

    // 6. Generate answer
    const client = getLLMClient();
    const prompt = buildAnswerPrompt(queryMasked, evidence);

    const response = await client.chat.completions.create({
      model: getModel(),
      messages: [{ role: 'user', content: prompt }],
    });

    const rawAnswer = response.choices[0].message.content;

    // 7. Parse uncertainty
    let uncertainty = 'medium';
    let answer = rawAnswer;

    const lowMatch = rawAnswer.match(/(?:không chắc chắn|mức độ)\s*:\s*(thấp|trung bình|cao)/i);
    if (lowMatch) {
      const map = { 'thấp': 'low', 'trung bình': 'medium', 'cao': 'high' };
      uncertainty = map[lowMatch[1].toLowerCase()] || 'medium';
    }

    // 8. Redact
    answer = redactResponse(rawAnswer);
    const redactedEvidence = redactResponse(evidence.map((e) => e.content));

    const latencyMs = Date.now() - startTime;

    res.json({
      answer: typeof answer === 'string' ? answer : rawAnswer,
      uncertainty,
      intent,
      evidence: redactedEvidence,
      source_message_ids: sourceMessageIds,
      sensitive_flag,
      latency_ms: latencyMs,
    });

  } catch (err) {
    console.error('RAG query error:', err);
    const latencyMs = Date.now() - startTime;
    res.status(500).json({
      error: 'Không thể xử lý câu hỏi.',
      intent,
      latency_ms: latencyMs,
    });
  } finally {
    // 9. Write audit log (masked, no raw PII)
    try {
      await insertRagAuditLog({
        id: uuidv4(),
        query_text_masked: maskText((req.body || {}).question || ''),
        query_hash: hashText(maskText((req.body || {}).question || '')),
        filters: routePlan.filters || {},
        returned_memory_ids: returnedMemoryIds,
        source_message_ids: sourceMessageIds,
        route: routePlan,
        intent,
        sensitive_flag,
        latency_ms: Date.now() - startTime,
      });
    } catch (auditErr) {
      console.error('Audit log write error:', auditErr);
    }
  }
});

export { router as ragRouter };
