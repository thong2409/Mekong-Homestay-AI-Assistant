// backend/rag/pipelines/queryPipeline.js
import { v4 as uuidv4 } from 'uuid';
import { route } from '../queryRouter.js';
import { normalizeRetrievalConfig } from '../retrievers/flatRetriever.js';
import { retrieve } from '../retrievers/flatRetriever.js';
import { retrieveHierarchical } from '../retrievers/hierarchicalRetriever.js';
import { buildContext } from '../contextBuilder.js';
import { embed } from '../embeddings.js';
import { maskText, hashText, redactResponse } from '../privacy.js';
import { buildAnswerPrompt } from '../promptBuilder.js';
import { insertRagAuditLog, insertRagEvaluation } from '../../store/dbStore.js';
import { getLLMClient, getModel } from '../../llm.js';
import { evaluateAnswer } from '../evaluation.js';

/**
 * Run the full RAG query pipeline. Used by both POST /api/rag/query
 * and the assistant route's runRagQuery().
 */
export async function runQueryPipeline({ question, filters = {}, retrievalConfig = {}, options = {} }) {
  const {
    hierarchical = true,
    skipAuditLog = false,
  } = options;

  const startTime = Date.now();

  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    throw new Error('runQueryPipeline: question must be a non-empty string');
  }

  // 1. Mask query
  const queryMasked = maskText(question.trim());
  const queryHash = hashText(queryMasked);

  // 2. Route
  const plan = route(queryMasked, filters);
  const config = normalizeRetrievalConfig(retrievalConfig);

  // 3. Embed query (if vector search needed)
  let embedding = null;
  if (plan.needsVectorSearch || config.mode === 'vector_only') {
    embedding = await embed(queryMasked);
  }

  // 4. Retrieve — hierarchical or flat
  let retrievalResult;
  if (hierarchical) {
    retrievalResult = await retrieveHierarchical(plan, {
      queryMasked,
      embedding,
      filters: plan.filters,
      retrievalConfig: config,
    });
    if (retrievalResult.level?.startsWith('flat_fallback')) {
      const { evidence, sourceMessages, timeline } = await buildContext(retrievalResult.flatEvidence, {
        needsRawMessages: plan.needsRawMessages,
      });
      retrievalResult = {
        ...retrievalResult,
        sourceMessages,
        timeline,
        _evidence: evidence,
      };
    }
  } else {
    const candidates = await retrieve(plan, {
      queryMasked,
      embedding,
      filters: plan.filters,
      retrievalConfig: config,
    });
    const { evidence, timeline } = await buildContext(candidates, {
      needsRawMessages: plan.needsRawMessages,
    });
    retrievalResult = {
      flatEvidence: evidence.map((e, i) => ({
        memoryRecord: candidates[i]?.memoryRecord,
        similarityScore: e.similarityScore,
        matchType: e.matchType,
      })),
      hierarchicalEvidence: [],
      sourceMessages: [],
      timeline,
      level: 'flat',
      _evidence: evidence,
    };
  }

  // 5. Build prompt (hierarchical or flat)
  const isHierarchical = retrievalResult.level === 'hierarchical';
  const evidence = isHierarchical
    ? retrievalResult.hierarchicalEvidence
    : retrievalResult._evidence || [];

  const prompt = buildAnswerPrompt(queryMasked, evidence, { hierarchical: isHierarchical });

  // 6. Generate
  const client = getLLMClient();
  const response = await client.chat.completions.create({
    model: getModel(),
    messages: [{ role: 'user', content: prompt }],
  });

  const rawAnswer = response.choices[0].message.content;

  // 7. Parse uncertainty
  let uncertainty = 'medium';
  const uncertaintyMatch = rawAnswer.match(/(?:không chắc chắn|mức độ)\s*:\s*(thấp|trung bình|cao)/i);
  if (uncertaintyMatch) {
    const map = { 'thấp': 'low', 'trung bình': 'medium', 'cao': 'high' };
    uncertainty = map[uncertaintyMatch[1].toLowerCase()] || 'medium';
  }

  // 8. Redact
  const answer = redactResponse(typeof rawAnswer === 'string' ? rawAnswer : String(rawAnswer));

  // 9. Collect IDs for audit
  const returnedMemoryIds = isHierarchical
    ? retrievalResult.hierarchicalEvidence.flatMap((g) => [g.summary.id, ...g.details.map((d) => d.id)])
    : (retrievalResult.flatEvidence || []).map((c) => c.memoryRecord?.id).filter(Boolean);

  const returnedParentIds = isHierarchical
    ? retrievalResult.hierarchicalEvidence.map((g) => g.summary.id)
    : [];

  const sourceMessageIds = isHierarchical
    ? retrievalResult.hierarchicalEvidence.flatMap((g) => g.details.flatMap((d) => d.source_message_ids || []))
    : (retrievalResult._evidence || []).flatMap((e) => e.source_message_ids || []);

  const latencyMs = Date.now() - startTime;

  // 10. Audit log
  if (!skipAuditLog) {
    try {
      await insertRagAuditLog({
        id: uuidv4(),
        query_text_masked: queryMasked,
        query_hash: queryHash,
        filters: plan.filters || {},
        returned_memory_ids: returnedMemoryIds,
        source_message_ids: sourceMessageIds,
        route: {
          ...plan,
          hierarchical,
          retrieval_mode: retrievalResult.level,
          returned_parent_ids: returnedParentIds,
        },
        intent: plan.intent,
        sensitive_flag: plan.sensitivityLevel === 'sensitive',
        latency_ms: latencyMs,
      });
    } catch (auditErr) {
      console.error('Audit log write error:', auditErr);
    }
  }

  // 11. Evaluate answer quality
  let evaluation = null;
  try {
    evaluation = await evaluateAnswer({
      question: queryMasked,
      answer: rawAnswer,
      evidence: isHierarchical ? retrievalResult.hierarchicalEvidence : (retrievalResult._evidence || []),
    });

    await insertRagEvaluation({
      query_hash: queryHash,
      answer: answer,
      faithfulness: evaluation.faithfulness,
      relevance: evaluation.relevance,
      completeness: evaluation.completeness,
      overall_score: evaluation.overallScore,
      hallucination_flags: evaluation.hallucinationFlags,
      retrieved_parent_ids: returnedParentIds,
      retrieved_child_ids: returnedMemoryIds.filter((id) => !returnedParentIds.includes(id)),
      retrieval_mode: retrievalResult.level,
      intent: plan.intent,
      latency_ms: latencyMs,
    });
  } catch (evalErr) {
    console.error('Evaluation error:', evalErr);
  }

  return {
    answer,
    uncertainty,
    evaluation,
    intent: plan.intent,
    evidence: isHierarchical
      ? retrievalResult.hierarchicalEvidence
      : (retrievalResult._evidence || []),
    source_message_ids: sourceMessageIds,
    sensitive_flag: plan.sensitivityLevel === 'sensitive',
    latency_ms: latencyMs,
    level: retrievalResult.level,
    retrieval_mode: retrievalResult.level,
    _plan: plan,
    _retrievalConfig: config,
    _returnedMemoryIds: returnedMemoryIds,
    _returnedParentIds: returnedParentIds,
    _queryHash: queryHash,
  };
}
