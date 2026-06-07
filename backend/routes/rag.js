// backend/routes/rag.js
import { Router } from 'express';
import { runQueryPipeline } from '../rag/pipelines/queryPipeline.js';

const router = Router();

router.post('/query', async (req, res) => {
  try {
    const { question, customer_id, conversation_id, related_entity_type,
            related_entity_id, date_from, date_to, status, rag_config } = req.body || {};

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Câu hỏi không được để trống.' });
    }

    const result = await runQueryPipeline({
      question,
      filters: { customer_id, conversation_id, related_entity_type, related_entity_id, date_from, date_to, status },
      retrievalConfig: rag_config,
      options: { hierarchical: true, skipAuditLog: false },
    });

    res.json({
      answer: result.answer,
      uncertainty: result.uncertainty,
      intent: result.intent,
      evidence: result.evidence,
      source_message_ids: result.source_message_ids,
      sensitive_flag: result.sensitive_flag,
      latency_ms: result.latency_ms,
      retrieval_level: result.level,
      retrieval_mode: result.retrieval_mode,
    });
  } catch (err) {
    console.error('RAG query error:', err);
    res.status(500).json({ error: 'Không thể xử lý câu hỏi.' });
  }
});

export { router as ragRouter };
