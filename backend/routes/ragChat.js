// backend/routes/ragChat.js
import { route } from '../rag/queryRouter.js';
import { normalizeRetrievalConfig, retrieve } from '../rag/retriever.js';
import { buildContext } from '../rag/contextBuilder.js';
import { embed } from '../rag/embeddings.js';
import { maskText, hashText, redactResponse } from '../rag/privacy.js';
import { getLLMClient, getModel } from '../llm.js';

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

/**
 * Run the full RAG pipeline and return a structured result.
 * Accepts pre-masked/generated filters (customer_id, conversation_id, etc.)
 * so the caller has already resolved identity.
 */
export async function runRagQuery(question, filters = {}, retrievalOptions = {}) {
  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    throw new Error('runRagQuery: question must be a non-empty string');
  }
  const startTime = Date.now();
  const queryMasked = maskText(question.trim());
  const queryHash = hashText(queryMasked);

  console.log('[runRagQuery] question:', queryMasked.slice(0, 80));
  console.log('[runRagQuery] filters:', JSON.stringify(filters));
  console.log('[runRagQuery] retrievalOptions:', JSON.stringify(retrievalOptions));

  try {
  // 1. Route (always with actual filters for correct customer/entity scoping)
  const plan = route(queryMasked, filters);
  console.log('[runRagQuery] plan:', JSON.stringify({ intent: plan.intent, targetTypes: plan.targetTypes, needsVectorSearch: plan.needsVectorSearch, needsTextSearch: plan.needsTextSearch, filters: plan.filters }));
  const retrievalConfig = normalizeRetrievalConfig(retrievalOptions);

  // 2. Embed (if vector search needed)
  let embedding = null;
  if (plan.needsVectorSearch || retrievalConfig.mode === 'vector_only') {
    console.log('[runRagQuery] embedding...');
    embedding = await embed(queryMasked);
    console.log('[runRagQuery] embedding done, length:', embedding ? embedding.length : 0);
  }

  // 3. Retrieve
  console.log('[runRagQuery] retrieving...');
  const candidates = await retrieve(plan, {
    queryMasked,
    embedding,
    filters: plan.filters,
    retrievalConfig,
  });
  console.log('[runRagQuery] retrieved', candidates.length, 'candidates');

  const returnedMemoryIds = candidates.map((c) => c.memoryRecord.id);
  const sourceMessageIds = candidates.flatMap((c) => c.memoryRecord.source_message_ids || []);

  // 4. Build context
  const { evidence } = buildContext(candidates, {
    needsRawMessages: plan.needsRawMessages,
  });

  // 5. Generate answer
  const client = getLLMClient();
  const prompt = buildAnswerPrompt(queryMasked, evidence);

  const response = await client.chat.completions.create({
    model: getModel(),
    messages: [{ role: 'user', content: prompt }],
  });

  const rawAnswer = response.choices[0].message.content;

  // 6. Parse uncertainty
  let uncertainty = 'medium';
  const uncertaintyMatch = rawAnswer.match(/(?:không chắc chắn|mức độ)\s*:\s*(thấp|trung bình|cao)/i);
  if (uncertaintyMatch) {
    const map = { 'thấp': 'low', 'trung bình': 'medium', 'cao': 'high' };
    uncertainty = map[uncertaintyMatch[1].toLowerCase()] || 'medium';
  }

  // 7. Redact
  const answer = redactResponse(typeof rawAnswer === 'string' ? rawAnswer : String(rawAnswer));
  const redactedEvidence = Array.isArray(evidence)
    ? evidence.map((e) => ({
        id: e.id,
        content: redactResponse(e.content),
        conversation_id: e.conversation_id,
        source_message_ids: e.source_message_ids,
      }))
    : [];

  const latencyMs = Date.now() - startTime;

  return {
    answer,
    uncertainty,
    intent: plan.intent,
    evidence: redactedEvidence,
    source_message_ids: sourceMessageIds,
    sensitive_flag: plan.sensitivityLevel === 'sensitive',
    latency_ms: latencyMs,
    _plan: plan,
    _retrievalConfig: retrievalConfig,
    _returnedMemoryIds: returnedMemoryIds,
    _queryHash: queryHash,
  };
  } catch (innerErr) {
    console.error('[runRagQuery] ERROR:', innerErr.message);
    console.error('[runRagQuery] Stack:', innerErr.stack);
    throw innerErr;
  }
}

/**
 * Check whether a user message looks like a RAG query.
 * Returns the route plan if the intent is non-general, null otherwise.
 */
export function classifyRagIntent(text) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return null;
  }
  const queryMasked = maskText(text.trim());
  const plan = route(queryMasked, {});
  if (plan.intent !== 'general') {
    return plan;
  }
  return null;
}
