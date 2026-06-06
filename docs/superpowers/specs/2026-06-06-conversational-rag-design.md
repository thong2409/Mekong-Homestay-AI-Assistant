# Conversational RAG — Design Spec

**Date:** 2026-06-06
**Status:** Approved
**Build order:** Memory-first (Approach C)

## Summary

Build a privacy-first Conversational RAG layer on the existing Express + Drizzle + PostgreSQL (Neon) app for Mekong Homestay. Single-demo homestay, no tenant isolation. All retrieval uses `memory_records` only; the existing `messages.embedding vector(1536)` column is left as legacy.

## Context

- **Backend:** Express 4 + Drizzle ORM + Neon PostgreSQL (serverless, PgBouncer — prepared statements disabled)
- **LLM:** DeepSeek API via OpenAI SDK (`backend/llm.js`)
- **Embeddings:** Local `@huggingface/transformers` v3, model `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, 384 dimensions
- **Identity:** `customers.id` is the canonical guest identity
- **Languages:** Vietnamese primary, English supported

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Layer                                 │
│  POST /api/rag/query          POST /api/admin/rag/backfill      │
│  (redacted Q&A)              (extract + embed memories)         │
└──────────────┬──────────────────────┬───────────────────────────┘
               │                      │
┌──────────────▼──────────────────────▼───────────────────────────┐
│                     RAG Pipeline                                 │
│                                                                  │
│  queryRouter ──→ retriever ──→ contextBuilder ──→ LLM answer    │
│       │               │              │                │          │
│       │          embeddings        dbStore        privacy        │
│       │          (384-dim)         (filters)     (redact)        │
│                                                                  │
│  memoryExtractor ──→ privacy ──→ embeddings ──→ memory_records  │
└──────────────────────────────────────────────────────────────────┘
```

All text that reaches the embedder or LLM is masked. Raw `messages.display_text` is never embedded. Source messages are loaded by `contextBuilder` only when needed and their `content_masked` is used, not `display_text`.

## Schema

### New tables

**`memory_records`**
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `conversation_id` | uuid FK → conversations | |
| `customer_id` | uuid FK → customers, nullable | Denormalized from conversation |
| `related_entity_type` | text | `conversation`, `message`, `room`, `tour`, `market_tour`, `lunch_order`, `note`, `reminder`, `tour_session`, `tour_note`, `unknown`. App-level enum (not DB enum). |
| `related_entity_id` | text, nullable | Polymorphic FK |
| `type` | text | One of: `message`, `topic_segment`, `session_summary`, `memory_fact`, `action_item`, `guest_preference`, `service_request`, `promise` |
| `topic` | text, nullable | Short label |
| `content` | text | **Masked/safe only.** No raw-content column exists. This is the only column embedded. |
| `embedding` | vector(384) | From masked `content` |
| `source_message_ids` | jsonb | Array of message IDs |
| `start_time` | timestamptz, nullable | |
| `end_time` | timestamptz, nullable | |
| `importance_score` | real, nullable | 0–1 |
| `confidence` | real, nullable | 0–1 |
| `status` | text | `open`, `resolved`, `confirmed`, `cancelled`, `unknown` (default) |
| `due_at` | timestamptz, nullable | |
| `resolved_at` | timestamptz, nullable | |
| `resolved_by` | text, nullable | |
| `embedding_model` | text | Model name string |
| `content_hash` | text | SHA-256 of masked content |
| `metadata` | jsonb | `{}` default |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

**`rag_audit_logs`**
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `query_text_masked` | text | Masked before storage |
| `query_hash` | text | SHA-256 of masked query |
| `filters` | jsonb | Sanitized request + router filters |
| `returned_memory_ids` | jsonb | Array |
| `source_message_ids` | jsonb | Array |
| `route` | jsonb | Full router plan |
| `intent` | text | For fast inspection |
| `sensitive_flag` | boolean | |
| `latency_ms` | integer | |
| `timestamp` | timestamptz | |

### Altered tables

**`messages`** — add columns:
- `content_masked` text
- `content_hash` text (SHA-256 of masked content)
- `display_text` remains the raw source of truth, unchanged

**`conversations`** — add column:
- `customer_id` uuid FK → customers, nullable

### Indexes

```sql
CREATE INDEX ON memory_records(customer_id);
CREATE INDEX ON memory_records(conversation_id);
CREATE INDEX ON memory_records(type);
CREATE INDEX ON memory_records(status);
CREATE INDEX ON memory_records(related_entity_type, related_entity_id);
CREATE INDEX ON memory_records(start_time);
-- vector index if pgvector index support is available
CREATE INDEX ON rag_audit_logs(timestamp);
CREATE INDEX ON rag_audit_logs(intent);
```

### Migration

One migration file including:
1. `CREATE EXTENSION IF NOT EXISTS vector`
2. All new tables and columns
3. All indexes
4. Remove the 200-message FIFO deletion from `appendMessages()` in `dbStore.js`

## Module Contracts

### `backend/rag/privacy.js`

```js
maskText(rawText)           → maskedText    // Deterministic regex-only
hashText(text)              → hexString     // SHA-256
redactResponse(text)        → redactedText  // Post-generation PII catch
assertSafeText(text)        → void|throws   // Defensive check
containsSensitiveText(text) → boolean       // For tests
```

`maskText()` is deterministic regex-only. The "hybrid" masking happens in the extraction pipeline: `maskText(raw)` → LLM extracts safe JSON → `maskText(output)` as second pass. `maskText()` itself never calls the LLM.

Patterns stripped: Vietnamese + international phone numbers, emails, passport/CCCD/ID numbers, credit-card-like digit sequences, URLs with query params containing PII.

### `backend/rag/embeddings.js`

```js
initEmbedder()              → void           // Load model once, cached
embed(text)                 → number[384]    // Text must already be masked
embedBatch(texts[])         → number[][]     // Concurrency 1–2, CPU-bound
getDimensions()             → 384
getModelName()              → string          // For embedding_model column
```

Uses `@huggingface/transformers` v3. Model: `Xenova/paraphrase-multilingual-MiniLM-L12-v2`. Public API returns plain `number[]` for easy Drizzle/pgvector insertion.

### `backend/rag/memoryExtractor.js`

```js
extractMemories({ conversation, messages }) → {
  records: MemoryRecord[],    // All 8 types
  // Each record: { type, topic, content, source_message_ids,
  //   start_time, end_time, importance_score, confidence, status,
  //   related_entity_type, related_entity_id, customer_id }
}
```

Receives the full conversation object (for `customer_id`, dates, language, type) and masked message list. LLM prompt instructs the model to produce structured JSON with all 8 types and to replace any PII with placeholders. The caller runs `maskText()` on each record's content as a second pass before embedding.

The 8 memory types: `message`, `topic_segment`, `session_summary`, `memory_fact`, `action_item`, `guest_preference`, `service_request`, `promise`.

Empty conversation (no messages) returns no records and no session summary.

### `backend/rag/queryRouter.js`

```js
route(queryMasked, { customer_id, conversation_id, related_entity_type,
  related_entity_id, date_from, date_to, status }) → {
    intent,           // stay_summary | promise_lookup | action_items |
                      //   preference_lookup | exact_message | general
    targetTypes,      // e.g. ['session_summary', 'topic_segment', 'memory_fact']
    needsVectorSearch,
    needsTextSearch,
    needsRawMessages,
    filters,          // resolved from context + request
    sensitivityLevel  // normal | sensitive
}
```

Never guesses `customer_id` from a name — only uses the filter values the caller already resolved.

### `backend/rag/retriever.js`

```js
retrieve(plan, { queryMasked, embedding, filters }) → [
  { memoryRecord, similarityScore, matchType }
]
```

Hybrid: pgvector cosine distance (primary search), ILIKE pattern match (when `needsTextSearch` is true), SQL WHERE clauses for metadata filters. Embedding is optional (action-item/status queries may not need vector search). Results deduplicated across vector + text paths.

### `backend/rag/contextBuilder.js`

```js
buildContext(retrievedMemories, options) → {
  evidence: [ ... ],
  sourceMessages: [ ... ],   // loaded only if needsRawMessages, uses content_masked
  timeline: [ ... ],
}
```

Sorts evidence by timeline. Newer cancellations/decisions override older promises/requests. Source messages loaded only when the plan requests them.

## Query Flow

```
1. privacy.maskText(question)
2. privacy.hashText(maskedQuery)
3. queryRouter.route(maskedQuery, filters) → plan
4. if plan.needsVectorSearch → embeddings.embed(maskedQuery)
5. retriever.retrieve(plan, { queryMasked, embedding, filters }) → candidates
6. contextBuilder.buildContext(candidates) → evidence, sourceMessages
7. getLLMClient() with answer-generation prompt (maskedQuery + evidence) → raw answer
8. privacy.redactResponse(answer + evidence) → safe output
9. Write masked audit log (in finally-style to capture failures)
10. Return { answer, uncertainty, intent, evidence, source_message_ids, sensitive_flag, latency_ms }
```

## API Endpoints

### `POST /api/rag/query`

Request:
```json
{
  "question": "Khách tên Minh thích ăn gì?",
  "customer_id": "uuid (optional)",
  "conversation_id": "uuid (optional)",
  "related_entity_type": "room (optional)",
  "related_entity_id": "uuid (optional)",
  "date_from": "ISO date (optional)",
  "date_to": "ISO date (optional)",
  "status": "open (optional)"
}
```

Response:
```json
{
  "answer": "... redacted ...",
  "uncertainty": "low | medium | high",
  "intent": "...",
  "evidence": [ "... redacted ..." ],
  "source_message_ids": ["...","..."],
  "sensitive_flag": false,
  "latency_ms": 123
}
```

The answer-generation prompt receives only the masked query and safe memory/evidence content. Source messages use `content_masked`, never raw `display_text`.

### `POST /api/admin/rag/backfill`

Request:
```json
{
  "conversation_id": "uuid (optional, omit for all)",
  "force": false,
  "limit": null
}
```

Flow:
1. Select conversations (with `customer_id`), load messages
2. For each message: `privacy.maskText()` → store `messages.content_masked`, `messages.content_hash`
3. For each conversation: pass masked message list + conversation metadata to `memoryExtractor.extractMemories()`
4. For each extracted record: `privacy.maskText()` second pass → `privacy.hashText()` → `embeddings.embed()`
5. If `force = false`: skip records where same `conversation_id + type + content_hash` already exists
6. If `force = true`: delete existing memory records for selected conversations before re-extracting
7. INSERT all new memory records

Response:
```json
{
  "conversations_processed": 5,
  "messages_masked": 120,
  "memories_extracted": 45,
  "memories_inserted": 40,
  "memories_skipped": 5,
  "errors": []
}
```

### `POST /api/admin/embed`

Kept as compatibility alias — delegates to `/api/admin/rag/backfill` with default params. The frontend already has `embedChats()` wired to this endpoint.

## Test Plan

### File layout
```
backend/rag/privacy.test.js
backend/rag/embeddings.test.js
backend/rag/memoryExtractor.test.js
backend/rag/queryRouter.test.js
backend/rag/retriever.test.js
backend/rag/contextBuilder.test.js
backend/routes/rag.test.js            (integration)
```

### `privacy.test.js`
- `maskText()` strips phone numbers (Vietnamese + international), emails, passport/CCCD/ID numbers, credit-card digit sequences, URLs with PII query params
- `hashText()` is deterministic (same input → same SHA-256 hex)
- `redactResponse()` catches PII surviving generation
- `assertSafeText()` throws on unsafe, passes on safe
- `containsSensitiveText()` true/false correctly

### `embeddings.test.js`
- Unit: mock the embedder, verify `embed()` returns `number[384]`, determinism given same input, shape for empty/short/long text
- One optional integration test behind `RUN_EMBEDDING_TESTS=1` that loads the real model
- `getDimensions()` → 384, `getModelName()` → model string

### `memoryExtractor.test.js`
- Mock LLM responses for deterministic unit tests
- Optional live LLM test behind `RUN_LLM_TESTS=1`
- Extracts all 8 types when present in conversation
- Content field is masked (no PII)
- `source_message_ids` references correct input message IDs
- `customer_id` denormalized from conversation
- Empty conversation returns no records, no session summary
- Vietnamese + mixed-language conversations

### `memory_records.content` invariant tests
- Inserting a record with unsafe content is rejected or remasked before insert
- Embeddings receive exactly the final masked `memory_records.content`

### `queryRouter.test.js`
- Correct intent for stay_summary, promise_lookup, action_items, preference_lookup, exact_message, general
- Appropriate `targetTypes` per intent
- `needsVectorSearch` / `needsTextSearch` flags match intent
- Filters passed through from request context
- Does NOT guess `customer_id` from names

### `retriever.test.js`
- Vector similarity returns records ordered by relevance
- ILIKE text search supplements results
- Filters by all metadata dimensions
- Handles no embedding (action-item / status-only)
- Deduplication across vector + text results

### `contextBuilder.test.js`
- Evidence sorted by timeline
- Newer cancellations/decisions override older promises/requests
- Only loads source messages when plan requests them

### `routes/rag.test.js`
- Full query endpoint returns answer, evidence, source_message_ids
- Response redacted (no PII in answer or evidence)
- Backfill populates `messages.content_masked` and `memory_records`
- Backfill idempotency: same `conversation_id + type + content_hash` → skip
- Backfill `force: true` replaces existing memories
- Audit log written with masked query hash, no raw PII
- Edge cases: empty question, missing customer_id, no matching records

### API auth/safety
- Query endpoint never returns raw `messages.display_text`; exact lookup uses `messages.content_masked`

### Regression
- Existing `actions.test.js`, `assistant.test.js`, `chat.test.js` continue passing
- 200-message FIFO cap removed — conversations with 200+ messages don't lose data
- `/api/admin/embed` still works (delegates to backfill)

## Assumptions

- `@huggingface/transformers` v3 model files will be downloaded and cached by the backend environment on first run
- No production auth model is required for the demo, but the RAG API is designed so authorization checks can be added later
- If a unified `bookings` table is introduced later, `related_entity_type` + `related_entity_id` can be migrated to a proper `booking_id`
- Raw query text may be logged only behind an explicit local/dev debug flag; default behavior never stores raw sensitive queries
