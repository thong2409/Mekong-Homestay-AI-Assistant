// backend/routes/ragChat.js
import { maskText } from '../rag/privacy.js';
import { route } from '../rag/queryRouter.js';
import { runQueryPipeline } from '../rag/pipelines/queryPipeline.js';

/**
 * Run RAG query from assistant route. Delegates to shared queryPipeline.
 */
export async function runRagQuery(question, filters = {}, retrievalOptions = {}) {
  return runQueryPipeline({
    question,
    filters,
    retrievalConfig: retrievalOptions,
    options: { hierarchical: true, skipAuditLog: true },
  });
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
