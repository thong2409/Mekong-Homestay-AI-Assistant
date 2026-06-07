// backend/rag/retriever.js
// Re-exports for backward compatibility. New code should import from retrievers/ directly.
export {
  retrieve,
  normalizeRetrievalConfig,
  DEFAULT_RETRIEVAL_CONFIG,
} from './retrievers/flatRetriever.js';
