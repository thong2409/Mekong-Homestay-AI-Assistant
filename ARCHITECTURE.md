# Architecture: Modular Hierarchical Conversational Memory RAG

## Honest Architecture Name

**Modular Hierarchical Conversational Memory RAG with Two-Stage Coarse-to-Fine Retrieval**

## Previous Name (Before June 2026 Refactor)

Single-Level Conversational Memory RAG with Intent Routing and Hybrid Retrieval

## Architecture Overview

The system implements a 2-level hierarchical retrieval architecture over structured conversation memories extracted from guest-host conversations at a Vietnamese homestay.

### Knowledge Levels

- **Level 1 -- Parent Summaries:** `session_summary` and `topic_segment` records. These are high-level summaries of entire conversations or topics within them. They have `parent_id = NULL`.
- **Level 2 -- Detail Records:** `memory_fact`, `action_item`, `guest_preference`, `service_request`, `promise`, and `message` records. These contain specific facts, decisions, and requests extracted from conversations. They link to their parent summary via `parent_id`.

### Retrieval Flow

1. **Stage 1 -- Coarse Retrieval:** The user query is embedded and searched against parent summaries only (WHERE `parent_id IS NULL` AND `type IN ('session_summary', 'topic_segment')`).
2. **Stage 2 -- Fine Drill-down:** Child records are fetched via `parent_id IN (...)` using the IDs from Stage 1.
3. **Stage 3 -- Scoring & Assembly:** Children are scored against the query (keyword match, type priority, recency, status). Evidence is grouped as nested structures (summary -> details) for the LLM.

### Modular Components

| Component | File | Responsibility |
|-----------|------|----------------|
| Privacy Masking | `rag/privacy.js` | Regex-based PII redaction |
| Memory Extraction | `rag/memoryExtractor.js` | LLM-based structured memory extraction |
| Embedding | `rag/embeddings.js` | HuggingFace 384-dim embeddings |
| Query Routing | `rag/queryRouter.js` | Intent classification + search plan |
| Flat Retriever | `rag/retrievers/flatRetriever.js` | Single-pass hybrid (vector + text) retrieval |
| Hierarchical Retriever | `rag/retrievers/hierarchicalRetriever.js` | Two-stage parent-child retrieval |
| Reranker | `rag/reranker.js` | Multi-signal scoring + RRF fusion |
| Context Builder | `rag/contextBuilder.js` | Evidence sorting, precedence, source message loading |
| Prompt Builder | `rag/promptBuilder.js` | Flat + hierarchical prompt construction |
| Evaluation | `rag/evaluation.js` | LLM-as-judge faithfulness/relevance/completeness |
| Ingestion Pipeline | `rag/pipelines/ingestionPipeline.js` | Conversation -> memory extraction -> embedding -> storage |
| Query Pipeline | `rag/pipelines/queryPipeline.js` | Shared query orchestrator (used by all routes) |

### What Makes It Hierarchical

- **Real parent-child links:** `parent_id` FK on `memory_records` referencing itself
- **Two-stage retrieval:** Coarse summaries first, then fine details via `parent_id`
- **Hierarchical evidence structure:** `{ summary: {...}, details: [...] }` groups in prompts
- **Not just type labels:** The hierarchy is enforced by SQL WHERE clauses (`parent_id IS NULL` vs `parent_id IN (...)`)

### What Makes It Modular

- **Independent components:** Each module has a single responsibility with clear input/output
- **Shared query pipeline:** `rag.js` and `ragChat.js` both delegate to `queryPipeline.js`
- **Plugable retrievers:** Flat and hierarchical retrievers share the same interface
- **Separable ingestion:** Backfill route delegates to `ingestionPipeline.js`
- **Reusable evaluation:** LLM-as-judge evaluation runs on every query

### Claims You Can Make

- "Two-level hierarchical retrieval with parent-child drill-down"
- "Modular pipeline with independent, testable components"
- "Privacy-first: all text masked before embedding or LLM calls"
- "Hybrid search: pgvector cosine similarity + ILIKE text matching"
- "Automatic evaluation: faithfulness, relevance, completeness scoring"

### Claims You Should NOT Make

- "3-level hierarchy" (it's 2 levels: summaries -> details)
- "Cross-encoder reranker" (it's a weighted multi-signal scorer)
- "Fully automatic ingestion" (ingestion is manual via admin backfill)
