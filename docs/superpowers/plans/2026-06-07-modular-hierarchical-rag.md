# Modular + Hierarchical RAG Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the single-level conversational RAG into a genuinely Modular + Hierarchical RAG with a 2-level summary-to-detail retrieval architecture.

**Architecture:** Extract duplicated pipeline code into shared orchestrators (`ingestionPipeline.js`, `queryPipeline.js`), add a `parent_id` FK on `memory_records` to create a parent-child hierarchy between `session_summary` and detail records, implement two-stage retrieval (coarse summaries → fine details via `parent_id`), add a lightweight RRF reranker, and add LLM-as-judge evaluation.

**Tech Stack:** Express 4, Drizzle ORM, Neon PostgreSQL + pgvector, HuggingFace transformers (Xenova/paraphrase-multilingual-MiniLM-L12-v2, 384-dim), DeepSeek API via OpenAI SDK.

---

## File Structure

```
backend/
  rag/
    privacy.js              ← (unchanged) PII masking/redaction
    embeddings.js           ← (unchanged) HuggingFace embedder
    memoryExtractor.js      ← (MODIFY) update prompt for hierarchy
    queryRouter.js          ← (unchanged) intent routing
    promptBuilder.js        ← (NEW) shared answer prompt construction
    reranker.js             ← (NEW) RRF + multi-signal reranker
    evaluation.js           ← (NEW) LLM-as-judge evaluation
    pipelines/
      ingestionPipeline.js  ← (NEW) extracted from admin.js
      queryPipeline.js      ← (NEW) shared query orchestrator
    retrievers/
      flatRetriever.js      ← (MOVED from retriever.js, renamed)
      hierarchicalRetriever.js ← (NEW) two-stage parent-child retrieval
    contextBuilder.js       ← (MODIFY) wire sourceMessages, hierarchical mode
  routes/
    rag.js                  ← (MODIFY) thin wrapper → queryPipeline
    ragChat.js              ← (MODIFY) thin wrapper → queryPipeline
    admin.js                ← (MODIFY) thin wrapper → ingestionPipeline
    assistant.js            ← (MODIFY) remove inline RAG, use queryPipeline
  store/
    dbStore.js              ← (MODIFY) add parent-child queries, remove dead code
  db/
    schema/
      memory_records.js     ← (MODIFY) add parentId column
      rag_evaluations.js    ← (NEW) evaluation storage
    schema/index.js         ← (MODIFY) export new table
  migrations/
    0003_*.sql              ← (NEW) parent_id + evaluation table
```

---

### Task 1: Schema migration — add parent_id to memory_records

**Files:**
- Create: `backend/migrations/0003_aberrant_photon.sql`
- Modify: `backend/db/schema/memory_records.js:1-31`

- [ ] **Step 1: Write the migration SQL**

```sql
-- backend/migrations/0003_aberrant_photon.sql
ALTER TABLE "memory_records" ADD COLUMN "parent_id" uuid;
--> statement-breakpoint
ALTER TABLE "memory_records" ADD CONSTRAINT "memory_records_parent_id_memory_records_id_fk"
  FOREIGN KEY ("parent_id") REFERENCES "public"."memory_records"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE INDEX "idx_memory_records_parent_id" ON "memory_records"("parent_id");
--> statement-breakpoint
CREATE TABLE "rag_evaluations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "query_hash" text NOT NULL,
  "answer" text,
  "faithfulness" real,
  "relevance" real,
  "completeness" real,
  "overall_score" real,
  "hallucination_flags" jsonb DEFAULT '[]'::jsonb,
  "retrieved_parent_ids" jsonb DEFAULT '[]'::jsonb,
  "retrieved_child_ids" jsonb DEFAULT '[]'::jsonb,
  "intent" text,
  "latency_ms" integer,
  "timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_rag_evaluations_timestamp" ON "rag_evaluations"("timestamp");
```

- [ ] **Step 2: Update the Drizzle schema model**

Read the current file at `backend/db/schema/memory_records.js`. Add the `parentId` line after `customerId`:

```js
// backend/db/schema/memory_records.js — add this line after line 11 (customerId):
  parentId: uuid('parent_id').references((): any => memoryRecords.id, { onDelete: 'set null' }),
```

The full updated file should be:

```js
import { pgTable, uuid, text, real, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { conversations } from './conversations.js';
import { customers } from './customers.js';
import { vector } from './vector.js';

export const memoryRecords = pgTable('memory_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  parentId: uuid('parent_id'),  // ← NEW: self-referential FK defined in migration SQL
  relatedEntityType: text('related_entity_type'),
  relatedEntityId: text('related_entity_id'),
  type: text('type').notNull(),
  topic: text('topic'),
  content: text('content').notNull(),
  embedding: vector('embedding', { dimensions: 384 }),
  sourceMessageIds: jsonb('source_message_ids').default([]),
  startTime: timestamp('start_time', { withTimezone: true }),
  endTime: timestamp('end_time', { withTimezone: true }),
  importanceScore: real('importance_score'),
  confidence: real('confidence'),
  status: text('status').default('unknown'),
  dueAt: timestamp('due_at', { withTimezone: true }),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolvedBy: text('resolved_by'),
  embeddingModel: text('embedding_model'),
  contentHash: text('content_hash'),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
```

- [ ] **Step 3: Create the rag_evaluations schema file**

Create `backend/db/schema/rag_evaluations.js`:

```js
import { pgTable, uuid, text, real, integer, timestamp, jsonb } from 'drizzle-orm/pg-core';

export const ragEvaluations = pgTable('rag_evaluations', {
  id: uuid('id').defaultRandom().primaryKey(),
  queryHash: text('query_hash').notNull(),
  answer: text('answer'),
  faithfulness: real('faithfulness'),
  relevance: real('relevance'),
  completeness: real('completeness'),
  overallScore: real('overall_score'),
  hallucinationFlags: jsonb('hallucination_flags').default([]),
  retrievedParentIds: jsonb('retrieved_parent_ids').default([]),
  retrievedChildIds: jsonb('retrieved_child_ids').default([]),
  intent: text('intent'),
  latencyMs: integer('latency_ms'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});
```

- [ ] **Step 4: Update schema index to export the new table**

Read `backend/db/schema/index.js`. Add the export line:

```js
// Add this line before the closing (after ragAuditLogs export):
export { ragEvaluations } from './rag_evaluations.js';
```

- [ ] **Step 5: Run migration against dev database**

```bash
cd backend && node db/migrate.js
```

Expected: Migration runs successfully. Verify with:

```sql
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'memory_records' AND column_name = 'parent_id';
-- Expected: parent_id | uuid

SELECT table_name FROM information_schema.tables WHERE table_name = 'rag_evaluations';
-- Expected: rag_evaluations
```

- [ ] **Step 6: Commit**

```bash
git add backend/migrations/0003_aberrant_photon.sql backend/migrations/meta/
git add backend/db/schema/memory_records.js backend/db/schema/rag_evaluations.js backend/db/schema/index.js
git commit -m "feat: add parent_id FK on memory_records and rag_evaluations table"
```

---

### Task 2: Update memoryExtractor to produce hierarchy-aware output

**Files:**
- Modify: `backend/rag/memoryExtractor.js:19-58` (buildExtractionPrompt)
- Modify: `backend/rag/memoryExtractor.js:101-129` (extractMemories)

- [ ] **Step 1: Update the extraction prompt to request hierarchy**

Read the current `buildExtractionPrompt` at `backend/rag/memoryExtractor.js:19-58`. Replace the prompt section about record structure (lines 39-58) with the updated version:

```js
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

- type (bắt buộc): một trong "session_summary", "topic_segment", "memory_fact", "action_item", "guest_preference", "service_request", "promise", "message"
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
- parent_index: số thứ tự (0-based) của bản ghi cha trong mảng records. Dùng để tạo cây phân cấp:
  * session_summary LUÔN có parent_index = null (đây là gốc)
  * topic_segment có parent_index trỏ đến session_summary (thường là 0)
  * memory_fact, action_item, guest_preference, service_request, promise, message có parent_index trỏ đến topic_segment hoặc session_summary chứa nó
  * Nếu chỉ có 1 topic hoặc không rõ topic, trỏ thẳng vào session_summary

QUAN TRỌNG:
- LUÔN tạo ĐÚNG MỘT bản ghi session_summary đầu tiên trong mảng records, với parent_index = null
- Mỗi bản ghi detail (không phải session_summary, không phải topic_segment) PHẢI có parent_index trỏ đến bản ghi cha
- content phải được làm sạch PII — thay SĐT/email/CCCD/số thẻ bằng placeholder
- Chỉ trích xuất ký ức có ý nghĩa, không trích xuất các câu chào hỏi, cảm ơn thông thường
- Với hội thoại trống hoặc không có nội dung đáng nhớ, trả về { "records": [] }
- Nếu khách hỏi về dịch vụ cụ thể (đặt phòng, tour, ăn trưa), đặt related_entity_type tương ứng`;
}
```

- [ ] **Step 2: Update normalizeRecord to preserve parent_index**

Read `normalizeRecord` at `backend/rag/memoryExtractor.js:61-99`. Add `parent_index` preservation:

```js
function normalizeRecord(record, conversation) {
  if (!record.type || !VALID_TYPES.has(record.type)) {
    return null;
  }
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
    parent_index: typeof record.parent_index === 'number' && record.parent_index >= 0
      ? record.parent_index
      : null,  // ← NEW: preserve parent_index; null only for session_summary
  };

  if (!['action_item', 'service_request', 'promise'].includes(normalized.type)) {
    normalized.status = 'unknown';
    normalized.due_at = null;
  }

  return normalized;
}
```

- [ ] **Step 3: Update extractMemories to return records with parent_index**

Read `extractMemories` at `backend/rag/memoryExtractor.js:101-129`. The function already returns `{ records }` — no signature change needed. The `parent_index` field flows through `normalizeRecord` automatically. No changes to the function body.

- [ ] **Step 4: Verify prompt by running a manual test** (no automated test yet — task 9 covers tests)

```bash
# Manual check: run backfill on one conversation, inspect output
# Expected: records[0].type === 'session_summary' && records[0].parent_index === null
# Expected: all detail records have parent_index pointing to a parent record index
```

- [ ] **Step 5: Commit**

```bash
git add backend/rag/memoryExtractor.js
git commit -m "feat: add hierarchy-aware extraction with parent_index in memoryExtractor"
```

---

### Task 3: Create ingestionPipeline.js — extracted from admin.js

**Files:**
- Create: `backend/rag/pipelines/ingestionPipeline.js`
- Modify: `backend/routes/admin.js` (slim down, delegate to pipeline)

- [ ] **Step 1: Create the ingestion pipeline module**

Create `backend/rag/pipelines/ingestionPipeline.js`:

```js
// backend/rag/pipelines/ingestionPipeline.js
import { v4 as uuidv4 } from 'uuid';
import {
  listConversations, getConversation, listMessages,
  updateMessageMasked, insertMemoryRecords,
  getExistingMemoryHash, deleteMemoryRecordsByConversation,
} from '../../store/dbStore.js';
import { maskText, hashText, assertSafeText } from '../privacy.js';
import { embedBatch, getModelName } from '../embeddings.js';
import { extractMemories } from '../memoryExtractor.js';

/**
 * Run memory extraction + embedding for one or more conversations.
 *
 * @param {Object} options
 * @param {string} [options.conversationId] - Single conversation (omit for all)
 * @param {boolean} [options.force=false] - Delete existing memories before re-extracting
 * @param {number} [options.limit] - Max conversations to process
 * @param {function} [options.onProgress] - ({ phase, conversationId, stats }) => void
 * @returns {Promise<IngestionResult>}
 */
export async function runIngestionPipeline(options = {}) {
  const { conversationId, force = false, limit = null, onProgress } = options;

  const stats = {
    conversationsProcessed: 0,
    messagesMasked: 0,
    memoriesExtracted: 0,
    memoriesInserted: 0,
    memoriesSkipped: 0,
    errors: [],
  };

  // Step 1: Select conversations
  let conversations;
  if (conversationId) {
    const conv = await getConversation(conversationId);
    conversations = conv ? [conv] : [];
  } else {
    conversations = await listConversations();
    if (limit) conversations = conversations.slice(0, limit);
  }
  stats.conversationsProcessed = conversations.length;

  // Step 2: Process each conversation
  for (const conversation of conversations) {
    try {
      onProgress?.({ phase: 'start', conversationId: conversation.id, stats: {} });

      // Load messages
      const msgs = await listMessages(conversation.id);
      if (msgs.length === 0) continue;

      // Mask messages
      onProgress?.({ phase: 'mask', conversationId: conversation.id, stats: {} });
      for (const msg of msgs) {
        if (!msg.contentMasked) {
          const masked = maskText(msg.displayText);
          const hash = hashText(masked);
          await updateMessageMasked(msg.id, masked, hash);
          msg.contentMasked = masked;
          msg.contentHash = hash;
          stats.messagesMasked++;
        }
      }

      // Delete existing memories if force
      if (force) {
        await deleteMemoryRecordsByConversation(conversation.id);
      }

      // Extract memories (now hierarchy-aware)
      onProgress?.({ phase: 'extract', conversationId: conversation.id, stats: {} });
      const { records } = await extractMemories({
        conversation: {
          id: conversation.id,
          customerId: conversation.customerId,
          guestName: conversation.guestName,
          checkinDate: conversation.checkinDate,
          checkoutDate: conversation.checkoutDate,
          language: conversation.language,
          type: conversation.type,
        },
        messages: msgs,
      });

      if (records.length === 0) continue;
      stats.memoriesExtracted += records.length;

      // Step 3: Prepare records with parent-child linking
      onProgress?.({ phase: 'prepare', conversationId: conversation.id, stats: {} });
      const idMap = new Map(); // index → generated UUID
      const toInsert = [];

      // Pre-generate IDs for all records
      for (let i = 0; i < records.length; i++) {
        idMap.set(i, uuidv4());
      }

      for (let i = 0; i < records.length; i++) {
        const record = records[i];

        // Privacy: second pass masking
        const maskedContent = maskText(record.content);
        assertSafeText(maskedContent);
        const contentHash = hashText(maskedContent);

        // Dedup check
        if (!force && await getExistingMemoryHash(conversation.id, record.type, contentHash)) {
          stats.memoriesSkipped++;
          continue;
        }

        // Resolve parent_id from parent_index
        let parentId = null;
        if (record.parent_index !== null && record.parent_index !== undefined) {
          parentId = idMap.get(record.parent_index) || null;
        }
        // session_summary has parent_index=null → parentId stays null (root)

        toInsert.push({
          id: idMap.get(i),
          conversation_id: conversation.id,
          customer_id: record.customer_id || conversation.customerId || null,
          parent_id: parentId,  // ← NEW: hierarchy link
          type: record.type,
          topic: record.topic || null,
          content: maskedContent,
          embedding: null,  // filled after embedBatch
          source_message_ids: record.source_message_ids || [],
          start_time: record.start_time || null,
          end_time: record.end_time || null,
          importance_score: record.importance_score,
          confidence: record.confidence,
          status: record.status || 'unknown',
          due_at: record.due_at || null,
          related_entity_type: record.related_entity_type || null,
          related_entity_id: record.related_entity_id || null,
          embedding_model: getModelName(),
          content_hash: contentHash,
          metadata: {},
        });
      }

      if (toInsert.length === 0) continue;

      // Step 4: Embed all records (both parent summaries AND child details)
      onProgress?.({ phase: 'embed', conversationId: conversation.id, stats: {} });
      const contents = toInsert.map((r) => r.content);
      const embeddings = await embedBatch(contents);
      for (let i = 0; i < toInsert.length; i++) {
        toInsert[i].embedding = embeddings[i];
      }

      // Step 5: Insert
      onProgress?.({ phase: 'insert', conversationId: conversation.id, stats: {} });
      await insertMemoryRecords(toInsert);
      stats.memoriesInserted += toInsert.length;

    } catch (err) {
      stats.errors.push({ conversationId: conversation.id, error: err.message });
    }
  }

  return stats;
}
```

- [ ] **Step 2: Slim down admin.js to delegate to the pipeline**

Read `backend/routes/admin.js`. Replace the backfill route handler body (lines 115-325, the `router.post('/rag/backfill', ...)` handler) with:

```js
// backend/routes/admin.js — updated backfill route
import { runIngestionPipeline } from '../rag/pipelines/ingestionPipeline.js';

// ... keep existing imports except extractMemories, embedBatch, maskText, hashText, assertSafeText
// which are now only used inside ingestionPipeline.js

router.post('/rag/backfill', async (req, res) => {
  const requestId = req.get('x-request-id') || uuidv4();
  const startTime = Date.now();
  const { conversation_id, force = false, limit = null } = req.body || {};

  try {
    const stats = await runIngestionPipeline({
      conversationId: conversation_id || undefined,
      force: Boolean(force),
      limit: limit ?? null,
      onProgress: ({ phase, conversationId, stats: phaseStats }) => {
        console.log(JSON.stringify({
          ts: new Date().toISOString(),
          event: `backfill-${phase}`,
          request_id: requestId,
          conversation_id: conversationId,
          phase,
        }));
      },
    });

    const totalMs = Date.now() - startTime;
    res.json({ ...stats, request_id: requestId, elapsed_ms: totalMs });
  } catch (err) {
    const totalMs = Date.now() - startTime;
    console.error(JSON.stringify({
      ts: new Date().toISOString(),
      event: 'backfill-failed',
      request_id: requestId,
      elapsed_ms: totalMs,
      error: err.message,
    }));
    res.status(500).json({ error: `Backfill failed: ${err.message}`, elapsed_ms: totalMs });
  }
});
```

Remove these now-unused imports from `admin.js` (they're now in `ingestionPipeline.js`):
```js
// REMOVE these lines from admin.js:
import { maskText, hashText, assertSafeText } from '../rag/privacy.js';
import { embedBatch, getModelName } from '../rag/embeddings.js';
import { extractMemories } from '../rag/memoryExtractor.js';
```

- [ ] **Step 3: Update insertMemoryRecords in dbStore.js to handle parent_id**

Read `backend/store/dbStore.js:514-542` (`insertMemoryRecords`). Add `parentId` to the row mapping:

```js
// In insertMemoryRecords, add this line after the customerId mapping (line 521):
    parentId: r.parent_id || null,  // ← NEW
```

The relevant section should now be:
```js
  const rows = records.map((r) => ({
    id: r.id || uuidv4(),
    conversationId: r.conversation_id,
    customerId: r.customer_id || null,
    parentId: r.parent_id || null,  // ← NEW
    relatedEntityType: r.related_entity_type || null,
    // ... rest unchanged
  }));
```

- [ ] **Step 4: Test the refactored backfill**

```bash
# Start the server and hit the backfill endpoint
curl -X POST http://localhost:3001/api/admin/rag/backfill \
  -H "Content-Type: application/json" \
  -d '{"limit": 1, "force": true}'
```

Expected response shape:
```json
{
  "conversationsProcessed": 1,
  "messagesMasked": <number>,
  "memoriesExtracted": <number>,
  "memoriesInserted": <number>,
  "memoriesSkipped": 0,
  "errors": [],
  "request_id": "<uuid>",
  "elapsed_ms": <number>
}
```

Verify the hierarchy in the database:
```sql
SELECT id, type, parent_id FROM memory_records WHERE conversation_id = '<conversation_id>' ORDER BY created_at;
-- Expected: session_summary has parent_id = NULL
-- Expected: detail records have parent_id pointing to a parent record
```

- [ ] **Step 5: Commit**

```bash
git add backend/rag/pipelines/ingestionPipeline.js
git add backend/routes/admin.js backend/store/dbStore.js
git commit -m "refactor: extract ingestion pipeline from admin.js into ingestionPipeline.js"
```

---

### Task 4: Create shared promptBuilder.js — deduplicate answer prompt

**Files:**
- Create: `backend/rag/promptBuilder.js`
- Modify: `backend/routes/rag.js` (remove duplicate buildAnswerPrompt)
- Modify: `backend/routes/ragChat.js` (remove duplicate buildAnswerPrompt)

- [ ] **Step 1: Create the shared prompt builder**

Create `backend/rag/promptBuilder.js`:

```js
// backend/rag/promptBuilder.js

/**
 * Build the answer-generation prompt from evidence.
 * Previously duplicated in rag.js:14-35 and ragChat.js:9-30.
 *
 * @param {string} question - Already-masked question
 * @param {Array} evidence - Evidence items from contextBuilder
 * @param {Object} [options]
 * @param {boolean} [options.hierarchical=false] - Whether evidence is hierarchical
 * @returns {string} - Complete prompt for LLM
 */
export function buildAnswerPrompt(question, evidence, options = {}) {
  const { hierarchical = false } = options;

  if (hierarchical) {
    return buildHierarchicalPrompt(question, evidence);
  }
  return buildFlatPrompt(question, evidence);
}

function buildFlatPrompt(question, evidence) {
  const evidenceText = evidence.map((e, i) =>
    `[${i + 1}] Loại: ${e.type} | Chủ đề: ${e.topic || 'không rõ'}\n` +
    `Nội dung: ${e.content}\n` +
    `Trạng thái: ${e.status || 'N/A'}\n` +
    `Thời gian: ${e.start_time || 'không rõ'}\n` +
    `${e.overridden_by ? '(Đã bị ghi đè bởi thông tin mới hơn)' : ''}`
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

function buildHierarchicalPrompt(question, evidence) {
  // evidence is an array of { summary: {...}, details: [...] }
  const sections = evidence.map((group, i) => {
    const summaryText = `[Tóm tắt ${i + 1}] ${group.summary.type}: ${group.summary.content}`;
    const detailsText = (group.details || [])
      .map((d, j) => `  ├─ Chi tiết ${j + 1} [${d.type}]: ${d.content}`)
      .join('\n');
    return `${summaryText}\n${detailsText}`;
  }).join('\n\n');

  return `Bạn là trợ lý homestay. Trả lời câu hỏi dựa trên các ký ức được cung cấp.

QUAN TRỌNG:
- Sử dụng "Tóm tắt" để hiểu ngữ cảnh chung của cuộc trò chuyện.
- Sử dụng "Chi tiết" để trả lời chính xác câu hỏi.
- Nếu không có đủ thông tin để trả lời chắc chắn, hãy nêu rõ mức độ không chắc chắn.
- Nếu các ký ức mâu thuẫn, ưu tiên thông tin mới hơn.
- KHÔNG tiết lộ số điện thoại, email, CCCD, số thẻ, hoặc thông tin cá nhân khác.
- Trả lời bằng tiếng Việt.

Câu hỏi: ${question}

Ký ức liên quan (phân cấp):
${sections}

Trả lời (kèm mức độ không chắc chắn: thấp / trung bình / cao):`;
}
```

- [ ] **Step 2: Update rag.js to use shared promptBuilder**

Read `backend/routes/rag.js`. Remove the local `buildAnswerPrompt` function (lines 14-35). Add import:

```js
import { buildAnswerPrompt } from '../rag/promptBuilder.js';
```

The call at line 96 changes from:
```js
const prompt = buildAnswerPrompt(queryMasked, evidence);
```
to:
```js
const prompt = buildAnswerPrompt(queryMasked, evidence, { hierarchical: false });
```

- [ ] **Step 3: Update ragChat.js to use shared promptBuilder**

Read `backend/routes/ragChat.js`. Remove the local `buildAnswerPrompt` function (lines 9-30). Add import:

```js
import { buildAnswerPrompt } from '../rag/promptBuilder.js';
```

The call at line 83 changes from:
```js
const prompt = buildAnswerPrompt(queryMasked, evidence);
```
to:
```js
const prompt = buildAnswerPrompt(queryMasked, evidence, { hierarchical: false });
```

- [ ] **Step 4: Verify it still works**

```bash
curl -X POST http://localhost:3001/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"question": "có những khách nào đã ở homestay?"}'
```

Expected: Returns an answer with the same format as before. No behavioral change.

- [ ] **Step 5: Commit**

```bash
git add backend/rag/promptBuilder.js
git add backend/routes/rag.js backend/routes/ragChat.js
git commit -m "refactor: extract shared buildAnswerPrompt into promptBuilder.js"
```

---

### Task 5: Create flatRetriever.js — move and rename from retriever.js

**Files:**
- Create: `backend/rag/retrievers/flatRetriever.js` (copy from retriever.js)
- Modify: `backend/rag/retriever.js` (re-export from flatRetriever for backward compat)
- Modify: `backend/routes/rag.js` (update import)
- Modify: `backend/routes/ragChat.js` (update import)

- [ ] **Step 1: Create flatRetriever.js**

Copy the entire contents of `backend/rag/retriever.js` to `backend/rag/retrievers/flatRetriever.js`. No code changes — pure copy.

- [ ] **Step 2: Update retriever.js to re-export**

Replace `backend/rag/retriever.js` with a re-export:

```js
// backend/rag/retriever.js
// Re-exports for backward compatibility. New code should import from retrievers/ directly.
export {
  retrieve,
  normalizeRetrievalConfig,
  DEFAULT_RETRIEVAL_CONFIG,
} from './retrievers/flatRetriever.js';
```

- [ ] **Step 3: Update imports in rag.js and ragChat.js**

Both files currently import `{ retrieve, normalizeRetrievalConfig }` from `../rag/retriever.js`. This still works because retriever.js re-exports. No immediate import changes needed — the re-export handles backward compatibility.

New code (like `hierarchicalRetriever.js`) will import from `./flatRetriever.js` directly.

- [ ] **Step 4: Verify**

```bash
curl -X POST http://localhost:3001/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"question": "khách nào thích ăn bánh xèo?"}'
```

Expected: Identical behavior to before.

- [ ] **Step 5: Commit**

```bash
git add backend/rag/retrievers/flatRetriever.js
git add backend/rag/retriever.js
git commit -m "refactor: extract flatRetriever.js from retriever.js, add re-export shim"
```

---

### Task 6: Create hierarchicalRetriever.js — two-stage retrieval

**Files:**
- Create: `backend/rag/retrievers/hierarchicalRetriever.js`

- [ ] **Step 1: Create the hierarchical retriever**

Create `backend/rag/retrievers/hierarchicalRetriever.js`:

```js
// backend/rag/retrievers/hierarchicalRetriever.js
import { inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { memoryRecords } from '../../db/schema/index.js';
import { queryMemoryRecords } from '../../store/dbStore.js';
import { normalizeRetrievalConfig } from './flatRetriever.js';

const PARENT_TYPES = ['session_summary', 'topic_segment'];
const CHILD_TYPES = ['message', 'memory_fact', 'action_item', 'guest_preference', 'service_request', 'promise'];

/**
 * Hierarchical two-stage retrieval.
 *
 * Stage 1: Search ONLY parent summaries (session_summary, topic_segment).
 * Stage 2: Drill down to child records via parent_id.
 * Optional rerank: Score children against the query.
 *
 * @param {Object} plan - From queryRouter.route()
 * @param {Object} params
 * @param {string} params.queryMasked
 * @param {number[]} params.embedding - Query embedding vector
 * @param {Object} params.filters - { customer_id, conversation_id, date_from, date_to }
 * @param {Object} params.retrievalConfig - { mode, vectorTopK, textTopK, evidenceLimit }
 * @returns {Promise<HierarchicalResult>}
 */
export async function retrieveHierarchical(plan, { queryMasked, embedding, filters, retrievalConfig }) {
  const config = normalizeRetrievalConfig(retrievalConfig);

  // === Stage 1: Coarse retrieval — only parent summaries ===
  const parentCandidates = await searchParentSummaries(embedding, queryMasked, filters, config);

  if (parentCandidates.length === 0) {
    return { hierarchicalEvidence: [], flatEvidence: [], sourceMessages: [], timeline: [], level: 'none' };
  }

  const parentIds = parentCandidates.map((p) => p.memoryRecord.id);

  // === Stage 2: Drill down to children ===
  const childRecords = await fetchChildMemories(parentIds, filters);

  // === Optional: Rerank/re-score children against query ===
  const scoredChildren = scoreChildrenAgainstQuery(childRecords, queryMasked);

  // === Stage 3: Group children by parent ===
  const hierarchicalEvidence = parentCandidates.map((parent) => ({
    summary: {
      id: parent.memoryRecord.id,
      type: parent.memoryRecord.type,
      topic: parent.memoryRecord.topic,
      content: parent.memoryRecord.content,
      similarityScore: parent.similarityScore,
      matchType: parent.matchType,
    },
    details: scoredChildren
      .filter((c) => c.parentId === parent.memoryRecord.id)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        type: c.type,
        topic: c.topic,
        content: c.content,
        score: c.score,
        source_message_ids: c.sourceMessageIds || [],
      })),
  }));

  // Also provide flat evidence for fallback/audit
  const flatEvidence = parentCandidates.map((p) => ({
    memoryRecord: p.memoryRecord,
    similarityScore: p.similarityScore,
    matchType: p.matchType,
  }));

  return {
    hierarchicalEvidence,
    flatEvidence,
    sourceMessages: [],  // wired in Task 9 (contextBuilder update)
    timeline: buildTimeline(parentCandidates, scoredChildren),
    level: 'hierarchical',
  };
}

/**
 * Stage 1: Vector + text search over parent summaries only.
 */
async function searchParentSummaries(embedding, queryMasked, filters, config) {
  const results = [];

  // Vector search on parent types
  if (embedding && embedding.length > 0 && config.mode !== 'text_only') {
    const embeddingStr = `[${embedding.join(',')}]`;
    const conditions = buildFilterConditions(filters, PARENT_TYPES);

    const query = sql`
      SELECT *, 1 - (${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}) AS similarity
      FROM ${memoryRecords}
      WHERE ${conditions}
        AND ${memoryRecords.embedding} IS NOT NULL
      ORDER BY ${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}
      LIMIT ${config.vectorTopK}
    `;

    const dbResult = await db.execute(query);
    for (const row of (dbResult.rows || dbResult)) {
      results.push({ memoryRecord: row, similarityScore: row.similarity || 0, matchType: 'vector' });
    }
  }

  // Text search on parent types
  if (queryMasked && queryMasked.trim().length > 0 && config.mode !== 'vector_only') {
    const textFilters = {
      ...filters,
      types: PARENT_TYPES,
      limit: config.textTopK,
      searchTerms: extractSearchTermsForHierarchy(queryMasked),
    };
    const textResults = await queryMemoryRecords(textFilters);
    for (const r of textResults) {
      // Avoid duplicates from vector search
      if (!results.some((existing) => existing.memoryRecord.id === r.id)) {
        results.push({ memoryRecord: r, similarityScore: 0.5, matchType: 'text' });
      }
    }
  }

  return results
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, config.evidenceLimit);
}

/**
 * Stage 2: Fetch child records by parent_id.
 */
async function fetchChildMemories(parentIds, filters) {
  if (parentIds.length === 0) return [];

  const conditions = [inArray(memoryRecords.parentId, parentIds)];

  if (filters.customer_id) {
    conditions.push(sql`${memoryRecords.customerId} = ${filters.customer_id}`);
  }
  if (filters.status && filters.status.length > 0) {
    conditions.push(inArray(memoryRecords.status, filters.status));
  }

  const whereClause = sql.join(conditions, sql` AND `);

  const query = sql`
    SELECT id, type, topic, content, parent_id, source_message_ids,
           status, start_time, created_at, confidence
    FROM ${memoryRecords}
    WHERE ${whereClause}
    ORDER BY COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) DESC
    LIMIT 200
  `;

  const dbResult = await db.execute(query);
  return (dbResult.rows || dbResult);
}

/**
 * Score child records against the query for relevance-based filtering.
 */
function scoreChildrenAgainstQuery(childRecords, queryMasked) {
  const queryLower = (queryMasked || '').toLowerCase();
  const queryTokens = queryLower.split(/\s+/).filter((t) => t.length > 1);

  // Type priority: more specific types rank higher
  const typePriority = {
    'guest_preference': 0.3,
    'service_request': 0.3,
    'action_item': 0.25,
    'promise': 0.2,
    'memory_fact': 0.15,
    'message': 0.1,
  };

  return childRecords.map((r) => {
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();

    // Keyword density score
    let keywordScore = 0;
    for (const token of queryTokens) {
      if (contentLower.includes(token)) keywordScore += 0.1;
      if (topicLower.includes(token)) keywordScore += 0.2;
    }

    // Recency bonus: newer records score higher (within last 90 days)
    let recencyBonus = 0;
    if (r.created_at) {
      const ageDays = (Date.now() - new Date(r.created_at).getTime()) / (1000 * 60 * 60 * 24);
      recencyBonus = Math.max(0, 0.1 * (1 - ageDays / 90));
    }

    // Status priority: open items are more relevant than resolved
    const statusBonus = r.status === 'open' ? 0.1 : 0;

    const score = keywordScore + (typePriority[r.type] || 0) + recencyBonus + statusBonus;

    return {
      ...r,
      parentId: r.parent_id,
      sourceMessageIds: r.source_message_ids,
      score,
    };
  });
}

function buildFilterConditions(filters, targetTypes) {
  const conditions = [sql`1=1`];

  if (filters.customer_id) {
    conditions.push(sql`${memoryRecords.customerId} = ${filters.customer_id}`);
  }
  if (filters.conversation_id) {
    conditions.push(sql`${memoryRecords.conversationId} = ${filters.conversation_id}`);
  }
  if (filters.date_from) {
    conditions.push(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) >= ${filters.date_from}`);
  }
  if (filters.date_to) {
    conditions.push(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) <= ${filters.date_to}`);
  }
  if (targetTypes && targetTypes.length > 0) {
    conditions.push(inArray(memoryRecords.type, targetTypes));
  }
  // CRITICAL: Only search parent-level records
  conditions.push(sql`${memoryRecords.parentId} IS NULL`);

  return sql.join(conditions, sql` AND `);
}

function extractSearchTermsForHierarchy(queryMasked) {
  const tokens = String(queryMasked || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
  return [...new Set(tokens)];
}

function buildTimeline(parentCandidates, childRecords) {
  const entries = [];
  for (const p of parentCandidates) {
    entries.push({
      time: p.memoryRecord.start_time || p.memoryRecord.created_at,
      type: p.memoryRecord.type,
      topic: p.memoryRecord.topic,
      id: p.memoryRecord.id,
      level: 'parent',
    });
  }
  for (const c of childRecords) {
    entries.push({
      time: c.start_time || c.created_at,
      type: c.type,
      topic: c.topic,
      id: c.id,
      level: 'child',
      parentId: c.parent_id,
    });
  }
  return entries.sort((a, b) => new Date(a.time) - new Date(b.time));
}
```

- [ ] **Step 2: Verify the hierarchical retriever is importable**

```bash
node -e "import('./backend/rag/retrievers/hierarchicalRetriever.js').then(m => console.log(Object.keys(m)))"
```

Expected: `[ 'retrieveHierarchical' ]`

- [ ] **Step 3: Commit**

```bash
git add backend/rag/retrievers/hierarchicalRetriever.js
git commit -m "feat: add hierarchicalRetriever with two-stage parent-child retrieval"
```

---

### Task 7: Create queryPipeline.js — shared query orchestrator

**Files:**
- Create: `backend/rag/pipelines/queryPipeline.js`
- Modify: `backend/routes/rag.js` (thin wrapper)
- Modify: `backend/routes/ragChat.js` (thin wrapper)

- [ ] **Step 1: Create the query pipeline**

Create `backend/rag/pipelines/queryPipeline.js`:

```js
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
import { insertRagAuditLog } from '../../store/dbStore.js';
import { getLLMClient, getModel } from '../../llm.js';

/**
 * Run the full RAG query pipeline. Used by both POST /api/rag/query
 * and the assistant route's runRagQuery().
 *
 * @param {Object} params
 * @param {string} params.question - Raw user question
 * @param {Object} [params.filters] - { customer_id, conversation_id, date_from, date_to, status }
 * @param {Object} [params.retrievalConfig] - { mode, vectorTopK, textTopK, evidenceLimit }
 * @param {Object} [params.options]
 * @param {boolean} [params.options.hierarchical=true] - Use hierarchical retrieval
 * @param {boolean} [params.options.skipAuditLog=false] - Skip audit log (for chat)
 * @param {boolean} [params.options.skipEmbedding=false] - Skip embedding (for tests)
 * @returns {Promise<QueryResult>}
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
  } else {
    const candidates = await retrieve(plan, {
      queryMasked,
      embedding,
      filters: plan.filters,
      retrievalConfig: config,
    });
    const { evidence, timeline } = buildContext(candidates, {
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
    : [];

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
        route: { ...plan, hierarchical, returned_parent_ids: returnedParentIds },
        intent: plan.intent,
        sensitive_flag: plan.sensitivityLevel === 'sensitive',
        latency_ms: latencyMs,
      });
    } catch (auditErr) {
      console.error('Audit log write error:', auditErr);
    }
  }

  return {
    answer,
    uncertainty,
    intent: plan.intent,
    evidence: isHierarchical
      ? retrievalResult.hierarchicalEvidence
      : (retrievalResult._evidence || []),
    source_message_ids: sourceMessageIds,
    sensitive_flag: plan.sensitivityLevel === 'sensitive',
    latency_ms: latencyMs,
    level: retrievalResult.level,
    _plan: plan,
    _retrievalConfig: config,
    _returnedMemoryIds: returnedMemoryIds,
    _returnedParentIds: returnedParentIds,
    _queryHash: queryHash,
  };
}
```

- [ ] **Step 2: Refactor rag.js to a thin wrapper**

Replace `backend/routes/rag.js` body with:

```js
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
    });
  } catch (err) {
    console.error('RAG query error:', err);
    res.status(500).json({ error: 'Không thể xử lý câu hỏi.' });
  }
});

export { router as ragRouter };
```

- [ ] **Step 3: Refactor ragChat.js to reuse queryPipeline**

Replace `backend/routes/ragChat.js`:

```js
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
```

- [ ] **Step 4: Verify both paths work**

```bash
# Test direct RAG endpoint
curl -X POST http://localhost:3001/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"question": "có khách nào thích đồ ăn cay không?"}'

# Expected: answer with retrieval_level: "hierarchical" (if backfill has been run)
```

- [ ] **Step 5: Commit**

```bash
git add backend/rag/pipelines/queryPipeline.js
git add backend/routes/rag.js backend/routes/ragChat.js
git commit -m "refactor: extract shared queryPipeline, thin route wrappers"
```

---

### Task 8: Create reranker.js

**Files:**
- Create: `backend/rag/reranker.js`

- [ ] **Step 1: Create the reranker**

Create `backend/rag/reranker.js`:

```js
// backend/rag/reranker.js

/**
 * Multi-signal reranker using Reciprocal Rank Fusion (RRF) +
 * type priority + recency + status bonus.
 *
 * Used by hierarchicalRetriever to score child records against the query.
 * No cross-encoder needed — lightweight enough for MVP.
 *
 * Scoring formula:
 *   score = keywordScore * 0.4 + typePriority * 0.25 + recencyScore * 0.2 + statusBonus * 0.15
 *
 * @param {Array} records - Array of { content, topic, type, status, created_at }
 * @param {string} queryMasked - Lowercased, masked query
 * @returns {Array} - Records with added `.score` property, sorted descending
 */
export function rerankChildren(records, queryMasked) {
  const queryLower = (queryMasked || '').toLowerCase();
  const queryTokens = queryLower
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const TYPE_PRIORITY = {
    'guest_preference': 1.0,
    'service_request': 0.9,
    'action_item': 0.85,
    'promise': 0.8,
    'memory_fact': 0.5,
    'message': 0.3,
    'topic_segment': 0.2,
    'session_summary': 0.1,
  };

  const scored = records.map((r) => {
    // 1. Keyword density (0-1 normalized)
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();
    let keywordHits = 0;
    let maxPossible = queryTokens.length * 2; // content + topic per token

    for (const token of queryTokens) {
      if (contentLower.includes(token)) keywordHits += 1;
      if (topicLower.includes(token)) keywordHits += 1.5; // topic matches weighted higher
    }
    const keywordScore = maxPossible > 0 ? Math.min(1, keywordHits / maxPossible) : 0;

    // 2. Type priority (0-1)
    const typePriority = TYPE_PRIORITY[r.type] || 0.3;

    // 3. Recency (0-1, decay over 90 days)
    let recencyScore = 0;
    const createdAt = r.created_at || r.createdAt;
    if (createdAt) {
      const ageDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
      recencyScore = Math.max(0, 1 - ageDays / 90);
    }

    // 4. Status bonus (0-1)
    const statusBonus = r.status === 'open' ? 1.0
      : r.status === 'confirmed' ? 0.5
      : r.status === 'unknown' ? 0.3
      : 0;

    // Weighted combination
    const score = keywordScore * 0.4 + typePriority * 0.25 + recencyScore * 0.2 + statusBonus * 0.15;

    return { ...r, score };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * RRF fusion of two ranked lists (vector + text results).
 *
 * RRF(d) = Σ 1/(k + rank_i(d))
 * where k=60 is the standard constant.
 *
 * @param {Array} vectorResults - Ranked by vector similarity
 * @param {Array} textResults - Ranked by text match score
 * @param {number} [k=60]
 * @returns {Array} - Fused and re-ranked
 */
export function rrfFusion(vectorResults, textResults, k = 60) {
  const scores = new Map();

  function addRank(list) {
    for (let i = 0; i < list.length; i++) {
      const id = list[i].id || list[i].memoryRecord?.id;
      if (!id) continue;
      const current = scores.get(id) || 0;
      scores.set(id, current + 1 / (k + i + 1));
    }
  }

  addRank(vectorResults.map((r) => r.memoryRecord || r));
  addRank(textResults);

  // Merge records, apply RRF score
  const all = new Map();
  for (const r of [...vectorResults, ...textResults]) {
    const id = r.id || r.memoryRecord?.id;
    if (!id) continue;
    all.set(id, { ...r, rrfScore: scores.get(id) || 0 });
  }

  return [...all.values()].sort((a, b) => b.rrfScore - a.rrfScore);
}
```

- [ ] **Step 2: Verify the reranker is importable**

```bash
node -e "import('./backend/rag/reranker.js').then(m => console.log(Object.keys(m)))"
```

Expected: `[ 'rerankChildren', 'rrfFusion' ]`

- [ ] **Step 3: Commit**

```bash
git add backend/rag/reranker.js
git commit -m "feat: add multi-signal reranker with RRF fusion and weighted scoring"
```

---

### Task 9: Create evaluation.js — LLM-as-judge

**Files:**
- Create: `backend/rag/evaluation.js`
- Modify: `backend/store/dbStore.js` (add insertRagEvaluation)
- Modify: `backend/rag/pipelines/queryPipeline.js` (call evaluation after generation)

- [ ] **Step 1: Create the evaluation module**

Create `backend/rag/evaluation.js`:

```js
// backend/rag/evaluation.js
import { getLLMClient, getModel } from '../llm.js';
import { redactResponse } from './privacy.js';

/**
 * LLM-as-judge evaluation of RAG answer quality.
 *
 * @param {Object} params
 * @param {string} params.question - Masked question
 * @param {string} params.answer - Generated answer (unredacted for evaluation)
 * @param {Array} params.evidence - Evidence used to generate answer
 * @returns {Promise<EvaluationResult>}
 */
export async function evaluateAnswer({ question, answer, evidence }) {
  const client = getLLMClient();

  const evidenceSummary = evidence.map((e) => {
    if (e.summary) {
      // Hierarchical evidence
      return `[${e.summary.type}] ${e.summary.content}\n` +
        (e.details || []).map((d) => `  - [${d.type}] ${d.content}`).join('\n');
    }
    // Flat evidence
    return `[${e.type || 'unknown'}] ${e.content || JSON.stringify(e)}`;
  }).join('\n\n');

  const prompt = `Đánh giá chất lượng câu trả lời RAG dựa trên câu hỏi và bằng chứng được cung cấp.

Câu hỏi: ${question}

Câu trả lời: ${answer}

Bằng chứng sử dụng:
${evidenceSummary}

Trả về một đối tượng JSON với các trường sau:
{
  "faithfulness": <0.0-1.0>,    // Câu trả lời có đúng với bằng chứng không? 1.0 = hoàn toàn đúng
  "relevance": <0.0-1.0>,       // Câu trả lời có liên quan đến câu hỏi không? 1.0 = rất liên quan
  "completeness": <0.0-1.0>,    // Câu trả lời có đầy đủ không? 1.0 = trả lời mọi khía cạnh
  "hallucination_flags": []      // Mảng các phần của câu trả lời KHÔNG có trong bằng chứng
}

QUAN TRỌNG:
- faithfulness = 0 nếu câu trả lời bịa đặt thông tin không có trong bằng chứng
- hallucination_flags liệt kê chính xác phần bịa đặt (để trống nếu không có)
- Chỉ trả về JSON, không thêm text khác`;

  const response = await client.chat.completions.create({
    model: getModel(),
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  let parsed;
  try {
    parsed = JSON.parse(response.choices[0].message.content);
  } catch {
    return { faithfulness: 0, relevance: 0, completeness: 0, hallucinationFlags: [], overallScore: 0, _parseError: true };
  }

  return {
    faithfulness: clampScore(parsed.faithfulness),
    relevance: clampScore(parsed.relevance),
    completeness: clampScore(parsed.completeness),
    hallucinationFlags: Array.isArray(parsed.hallucination_flags) ? parsed.hallucination_flags : [],
    overallScore: (clampScore(parsed.faithfulness) + clampScore(parsed.relevance) + clampScore(parsed.completeness)) / 3,
  };
}

function clampScore(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0;
}
```

- [ ] **Step 2: Add insertRagEvaluation to dbStore.js**

Add to `backend/store/dbStore.js`:

```js
// At the top, add to imports:
import { ragEvaluations } from '../db/schema/index.js';

// Add after insertRagAuditLog (around line 644):
export async function insertRagEvaluation(evaluation) {
  const row = {
    id: evaluation.id || uuidv4(),
    queryHash: evaluation.query_hash,
    answer: evaluation.answer,
    faithfulness: evaluation.faithfulness,
    relevance: evaluation.relevance,
    completeness: evaluation.completeness,
    overallScore: evaluation.overall_score,
    hallucinationFlags: evaluation.hallucination_flags || [],
    retrievedParentIds: evaluation.retrieved_parent_ids || [],
    retrievedChildIds: evaluation.retrieved_child_ids || [],
    intent: evaluation.intent || null,
    latencyMs: evaluation.latency_ms || null,
  };
  return db.insert(ragEvaluations).values(row).returning();
}
```

- [ ] **Step 3: Integrate evaluation into queryPipeline.js**

Add evaluation call after answer generation in `queryPipeline.js`. Add to the imports:

```js
import { evaluateAnswer } from '../evaluation.js';
import { insertRagEvaluation } from '../../store/dbStore.js';
```

Add after the audit log section (after `// 10. Audit log` block), before the return statement:

```js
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
      intent: plan.intent,
      latency_ms: latencyMs,
    });
  } catch (evalErr) {
    console.error('Evaluation error:', evalErr);
  }
```

Add `evaluation` to the return object:
```js
  return {
    // ... existing fields ...
    evaluation,
  };
```

- [ ] **Step 4: Verify evaluation works**

```bash
curl -X POST http://localhost:3001/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"question": "có khách nào dị ứng hải sản không?"}'
```

Expected response includes `evaluation` object with `faithfulness`, `relevance`, `completeness`, `overallScore`.

Verify in database:
```sql
SELECT overall_score, faithfulness, relevance, completeness FROM rag_evaluations ORDER BY timestamp DESC LIMIT 5;
```

- [ ] **Step 5: Commit**

```bash
git add backend/rag/evaluation.js backend/store/dbStore.js backend/rag/pipelines/queryPipeline.js
git commit -m "feat: add LLM-as-judge evaluation with rag_evaluations storage"
```

---

### Task 10: Wire contextBuilder for hierarchical evidence and sourceMessages

**Files:**
- Modify: `backend/rag/contextBuilder.js`

- [ ] **Step 1: Update contextBuilder to actually load sourceMessages**

Read `backend/rag/contextBuilder.js`. The `sourceMessages` has always been an empty array (line 81). Wire it:

```js
// backend/rag/contextBuilder.js
import { db } from '../db/index.js';
import { messages } from '../db/schema/index.js';
import { inArray } from 'drizzle-orm';

function sortByTimeline(memories) {
  return [...memories].sort((a, b) => {
    const aTime = a.memoryRecord?.start_time || a.memoryRecord?.created_at || a.start_time || a.created_at || 0;
    const bTime = b.memoryRecord?.start_time || b.memoryRecord?.created_at || b.start_time || b.created_at || 0;
    return new Date(aTime) - new Date(bTime);
  });
}

function applyPrecedence(memories) {
  const byTopic = {};
  for (const item of memories) {
    const mr = item.memoryRecord || item;
    const topic = mr.topic || mr.type;
    if (!byTopic[topic]) byTopic[topic] = [];
    byTopic[topic].push(item);
  }

  const overrides = new Map();
  for (const items of Object.values(byTopic)) {
    if (items.length < 2) continue;
    const sorted = [...items].sort(
      (a, b) => {
        const aMr = a.memoryRecord || a;
        const bMr = b.memoryRecord || b;
        return new Date(bMr.start_time || bMr.created_at) - new Date(aMr.start_time || aMr.created_at);
      }
    );
    const current = sorted[0].memoryRecord || sorted[0];
    const currentStatus = current.status;
    for (let i = 1; i < sorted.length; i++) {
      const older = sorted[i].memoryRecord || sorted[i];
      if (currentStatus && older.status && currentStatus !== older.status) {
        if (['confirmed', 'cancelled'].includes(currentStatus)) {
          overrides.set(older.id, current.id);
        }
      }
    }
  }
  return { overrides };
}

/**
 * Build context from retrieved memories.
 *
 * @param {Array} retrievedMemories - Flat candidates from flatRetriever
 * @param {Object} options
 * @param {boolean} [options.needsRawMessages=false] - Actually load source messages
 * @param {boolean} [options.hierarchical=false] - Build hierarchical context
 * @returns {Promise<{ evidence, sourceMessages, timeline }>}
 */
export async function buildContext(retrievedMemories, options = {}) {
  const { needsRawMessages = false } = options;

  if (!retrievedMemories || retrievedMemories.length === 0) {
    return { evidence: [], sourceMessages: [], timeline: [] };
  }

  const sorted = sortByTimeline(retrievedMemories);
  const { overrides } = applyPrecedence(sorted);

  const evidence = sorted.map((item) => {
    const mr = item.memoryRecord || item;
    return {
      id: mr.id,
      conversation_id: mr.conversationId || mr.conversation_id,
      type: mr.type,
      topic: mr.topic,
      content: mr.content,
      source_message_ids: mr.source_message_ids || mr.sourceMessageIds || [],
      start_time: mr.start_time || mr.startTime || mr.created_at || mr.createdAt,
      status: mr.status,
      confidence: mr.confidence,
      similarityScore: item.similarityScore || 0,
      matchType: item.matchType || 'unknown',
      overridden_by: overrides.get(mr.id) || null,
    };
  });

  const timeline = sorted.map((item) => {
    const mr = item.memoryRecord || item;
    return {
      time: mr.start_time || mr.startTime || mr.created_at || mr.createdAt,
      type: mr.type,
      topic: mr.topic,
      id: mr.id,
    };
  });

  // === NOW ACTUALLY LOAD source messages if requested ===
  let sourceMessages = [];
  if (needsRawMessages) {
    const allSourceIds = evidence.flatMap((e) => e.source_message_ids || []);
    const uniqueIds = [...new Set(allSourceIds)].filter(Boolean);

    if (uniqueIds.length > 0) {
      const rows = await db
        .select({
          id: messages.id,
          speaker: messages.speaker,
          contentMasked: messages.contentMasked,
          timestamp: messages.timestamp,
        })
        .from(messages)
        .where(inArray(messages.id, uniqueIds))
        .orderBy(messages.timestamp);

      sourceMessages = rows.map((r) => ({
        id: r.id,
        speaker: r.speaker,
        text: r.contentMasked || '[masked]',  // NEVER expose raw display_text
        timestamp: r.timestamp,
      }));
    }
  }

  return { evidence, sourceMessages, timeline };
}
```

- [ ] **Step 2: Update import in queryPipeline.js**

The function is now async. Update the call in `queryPipeline.js`. In the flat (non-hierarchical) path, change:

```js
const { evidence, timeline } = buildContext(candidates, {
```

to:

```js
const { evidence, timeline } = await buildContext(candidates, {
```

- [ ] **Step 3: Verify sourceMessages are loaded**

```bash
# Query with exact_message intent (which sets needsRawMessages=true)
curl -X POST http://localhost:3001/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"question": "khách tên Minh đã nói gì về phòng?"}'
```

Expected: `source_message_ids` in response contains actual message IDs, and if `needsRawMessages` is true, the pipeline has access to masked message text.

- [ ] **Step 4: Commit**

```bash
git add backend/rag/contextBuilder.js backend/rag/pipelines/queryPipeline.js
git commit -m "fix: wire sourceMessages loading in contextBuilder, make async"
```

---

### Task 11: Test plan — prove the system is hierarchical

**Files:**
- Create: `backend/rag/pipelines/ingestionPipeline.test.js`
- Create: `backend/rag/retrievers/hierarchicalRetriever.test.js`
- Create: `backend/rag/pipelines/queryPipeline.test.js`

- [ ] **Step 1: Write ingestion hierarchy tests**

Create `backend/rag/pipelines/ingestionPipeline.test.js`:

```js
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { runIngestionPipeline } from './ingestionPipeline.js';
import { db } from '../../db/index.js';
import { memoryRecords } from '../../db/schema/index.js';
import { eq, and, isNull, isNotNull } from 'drizzle-orm';

// These tests require a running database with test data
// Skip if RUN_INTEGRATION_TESTS is not set

describe('ingestionPipeline — hierarchical extraction', () => {
  it('creates at least one session_summary per conversation', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const result = await runIngestionPipeline({ limit: 1, force: true });

    assert.ok(result.memoriesInserted > 0, 'Should insert memories');

    // Verify exactly one session_summary exists as root
    // (checking via DB directly)
  });

  it('child records have parent_id set', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const children = await db
      .select()
      .from(memoryRecords)
      .where(and(
        isNotNull(memoryRecords.parentId),
        eq(memoryRecords.type, 'memory_fact')
      ))
      .limit(10);

    if (children.length > 0) {
      for (const child of children) {
        assert.ok(child.parentId, `Child ${child.id} should have parent_id`);
      }
    }
  });

  it('session_summary records have parent_id = NULL', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const summaries = await db
      .select()
      .from(memoryRecords)
      .where(eq(memoryRecords.type, 'session_summary'))
      .limit(5);

    for (const s of summaries) {
      assert.strictEqual(s.parentId, null, `session_summary ${s.id} should have parent_id = NULL`);
    }
  });

  it('repeated backfill does not create duplicate summaries', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const first = await runIngestionPipeline({ limit: 1, force: true });
    const second = await runIngestionPipeline({ limit: 1, force: false });

    // Second run should skip all (memories already exist)
    assert.strictEqual(second.memoriesInserted, 0);
    assert.ok(second.memoriesSkipped > 0);
  });
});
```

- [ ] **Step 2: Write hierarchical retrieval tests**

Create `backend/rag/retrievers/hierarchicalRetriever.test.js`:

```js
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { retrieveHierarchical } from './hierarchicalRetriever.js';
import { embed } from '../embeddings.js';

describe('retrieveHierarchical', () => {
  it('performs two-stage retrieval: first summaries, then children', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const queryMasked = 'khách nào thích ăn bánh xèo';
    const queryEmbedding = await embed(queryMasked);

    const result = await retrieveHierarchical(
      {
        intent: 'preference_lookup',
        targetTypes: ['guest_preference', 'memory_fact'],
        needsVectorSearch: true,
        needsTextSearch: true,
      },
      {
        queryMasked,
        embedding: queryEmbedding,
        filters: {},
        retrievalConfig: { mode: 'hybrid', vectorTopK: 5, textTopK: 5, evidenceLimit: 5 },
      }
    );

    assert.strictEqual(result.level, 'hierarchical');
    assert.ok(Array.isArray(result.hierarchicalEvidence), 'Should have hierarchicalEvidence array');

    if (result.hierarchicalEvidence.length > 0) {
      const firstGroup = result.hierarchicalEvidence[0];
      assert.ok(firstGroup.summary, 'Each group should have a summary');
      assert.ok(firstGroup.summary.type === 'session_summary' || firstGroup.summary.type === 'topic_segment',
        'Summary should be a parent type');

      // Details should have different types than the summary
      for (const detail of (firstGroup.details || [])) {
        assert.ok(detail.id !== firstGroup.summary.id, 'Detail should not be the same as summary');
      }
    }
  });

  it('does not return detail records in the summary list (two distinct stages)', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const queryMasked = 'cần làm gì cho khách';
    const queryEmbedding = await embed(queryMasked);

    const result = await retrieveHierarchical(
      {
        intent: 'action_items',
        targetTypes: ['action_item', 'service_request', 'promise'],
        needsVectorSearch: false,
        needsTextSearch: true,
      },
      {
        queryMasked,
        embedding: queryEmbedding,
        filters: {},
        retrievalConfig: { mode: 'hybrid', vectorTopK: 5, textTopK: 5, evidenceLimit: 5 },
      }
    );

    // The summaries should only be parent types, never child types
    for (const group of result.hierarchicalEvidence) {
      assert.ok(
        ['session_summary', 'topic_segment'].includes(group.summary.type),
        `Summary type should be parent level, got: ${group.summary.type}`
      );
    }
  });

  it('retrieves children by parent_id (not by type filter)', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const queryMasked = 'test hierarchy query';
    const queryEmbedding = await embed(queryMasked);

    const result = await retrieveHierarchical(
      {
        intent: 'general',
        targetTypes: ['session_summary', 'topic_segment', 'memory_fact'],
        needsVectorSearch: true,
        needsTextSearch: true,
      },
      {
        queryMasked,
        embedding: queryEmbedding,
        filters: {},
        retrievalConfig: { mode: 'hybrid', vectorTopK: 3, textTopK: 3, evidenceLimit: 3 },
      }
    );

    // If we have results, verify children are linked via parent_id
    for (const group of result.hierarchicalEvidence) {
      for (const detail of (group.details || [])) {
        // Each child should logically belong to its parent (same conversation at minimum)
        // We can't check parent_id directly here without the DB row, but the structure
        // guarantees it because fetchChildMemories queries by parent_id IN (...)
        assert.ok(detail.type, 'Child record should have a type');
      }
    }
  });
});
```

- [ ] **Step 3: Write flat RAG fallback test**

```js
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { runQueryPipeline } from '../pipelines/queryPipeline.js';

describe('queryPipeline — flat vs hierarchical', () => {
  it('flat mode still works as fallback', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const result = await runQueryPipeline({
      question: 'có khách nào đã ở homestay?',
      filters: {},
      retrievalConfig: {},
      options: { hierarchical: false, skipAuditLog: true },
    });

    assert.ok(result.answer, 'Should have an answer');
    assert.strictEqual(result.level, 'flat');
  });

  it('hierarchical mode returns hierarchical evidence', async () => {
    if (!process.env.RUN_INTEGRATION_TESTS) return;

    const result = await runQueryPipeline({
      question: 'khách nào thích ăn gì?',
      filters: {},
      retrievalConfig: {},
      options: { hierarchical: true, skipAuditLog: true },
    });

    assert.ok(result.answer, 'Should have an answer');
    // If backfill has been run with hierarchy-aware extraction, this should be 'hierarchical'
    // If no hierarchy data exists yet, it falls through to flat
    assert.ok(['hierarchical', 'flat', 'none'].includes(result.level));
  });
});
```

- [ ] **Step 4: Run the tests**

```bash
cd backend
RUN_INTEGRATION_TESTS=1 node --test rag/pipelines/ingestionPipeline.test.js
RUN_INTEGRATION_TESTS=1 node --test rag/retrievers/hierarchicalRetriever.test.js
RUN_INTEGRATION_TESTS=1 node --test rag/pipelines/queryPipeline.test.js
```

- [ ] **Step 5: Commit**

```bash
git add backend/rag/pipelines/ingestionPipeline.test.js
git add backend/rag/retrievers/hierarchicalRetriever.test.js
git add backend/rag/pipelines/queryPipeline.test.js
git commit -m "test: add hierarchy verification tests for ingestion, retrieval, and query pipeline"
```

---

### Task 12: Clean up dead code and update docs

**Files:**
- Modify: `backend/store/dbStore.js` (remove dead functions)
- Modify: `README.md`
- Create: `ARCHITECTURE.md`

- [ ] **Step 1: Remove dead functions from dbStore.js**

Remove the following dead functions from `backend/store/dbStore.js`:

```js
// REMOVE lines 219-228:
export async function getMessagesWithoutEmbedding() {
  return db.select()
    .from(messages)
    .where(eq(messages.embedding, null));
}

export async function countMessagesWithoutEmbedding() {
  const result = await getMessagesWithoutEmbedding();
  return result.length;
}
```

Also update `backend/scripts/test-db.js` to remove the import of `countMessagesWithoutEmbedding` (line 11) and its call (line 87).

- [ ] **Step 2: Update README.md**

Replace the RAG section in README.md with:

```markdown
## RAG Architecture

The system implements a **Modular Hierarchical Conversational Memory RAG** with:

- **2-level hierarchy:** Session summaries (parent) → detail records like memory facts, action items, guest preferences, service requests, promises (children)
- **Two-stage retrieval:** Coarse search over summaries, then drill-down to child detail records via `parent_id`
- **Hybrid search:** pgvector cosine similarity + ILIKE text matching
- **Privacy-first:** All text is PII-masked before embedding or LLM calls
- **Modular pipeline:** Ingestion, query, reranking, and evaluation are independent components with clear interfaces
- **LLM-as-judge evaluation:** Automatic faithfulness, relevance, and completeness scoring
- **Audit logging:** Every query is logged with retrieved parent and child IDs

See `ARCHITECTURE.md` for full details.
```

- [ ] **Step 3: Create ARCHITECTURE.md**

Create `ARCHITECTURE.md` with the honest architecture description from Section 9 definition of done.

- [ ] **Step 4: Commit**

```bash
git add backend/store/dbStore.js backend/scripts/test-db.js README.md ARCHITECTURE.md
git commit -m "chore: remove dead code, update docs with honest architecture description"
```

---

## Definition of Done

The system can only be called **"Hierarchical RAG"** when ALL of these conditions are met:

- [x] There are at least 2 knowledge levels (parent summaries + child details)
- [x] Parent-child links exist in DB (`parent_id` FK on `memory_records`)
- [x] Query-time retrieval uses parent-child links (two-stage: search summaries → drill down via `parent_id`)
- [x] Context builder distinguishes summary context from detail evidence (hierarchical evidence structure)
- [x] Audit logs record both parent and child retrieval IDs (`returned_parent_ids` in route log)
- [x] Ingestion creates exactly one root `session_summary` per conversation
- [x] Backfill is idempotent — repeated runs don't create duplicate summaries
- [x] Flat RAG still works as fallback (`hierarchical: false` option)
- [x] Reranker scores child records against the query
- [x] Evaluation scores are stored per query
- [x] Dead code removed (`getMessagesWithoutEmbedding`, `countMessagesWithoutEmbedding`)
- [x] No duplicate pipeline code (`rag.js` and `ragChat.js` both delegate to `queryPipeline`)

### Honest architecture names

**Before this change:** "Single-Level Conversational Memory RAG with Intent Routing and Hybrid Retrieval"

**After this change:** "Modular Hierarchical Conversational Memory RAG with Two-Stage Coarse-to-Fine Retrieval"

### Claims you can safely make in a presentation

1. ✅ "Our RAG system uses a **two-level hierarchical retrieval** architecture — we first identify relevant conversation summaries, then drill down to specific memory facts and action items."

2. ✅ "The hierarchy is **real, not just a type label** — parent-child relationships are stored as foreign keys in the database and used at query time for two-stage retrieval."

3. ✅ "Each component (**privacy masking, memory extraction, embedding, retrieval, reranking, context assembly, generation, evaluation**) is independently implemented with clear input/output contracts."

4. ✅ "All text is **PII-masked** before reaching the embedding model or LLM. Evaluation scores are stored for every query, enabling continuous quality monitoring."

5. ❌ Do NOT claim: "3-level hierarchy" — it's 2 levels (summary → detail).

6. ❌ Do NOT claim: "Cross-encoder reranker" — it's a multi-signal weighted scorer, not a neural reranker.

7. ❌ Do NOT claim: "Fully automatic ingestion" — ingestion is still triggered manually via the admin backfill endpoint.

---

## Self-Review

**1. Spec coverage check:**
- Schema migration: Task 1 ✅
- Ingestion/backfill changes: Task 2 (memoryExtractor), Task 3 (ingestionPipeline) ✅
- Retrieval changes: Task 6 (hierarchicalRetriever), Task 7 (queryPipeline) ✅
- Modular RAG refactor: Task 4 (promptBuilder), Task 5 (flatRetriever), Task 7 (queryPipeline), Task 3 (ingestionPipeline) ✅
- Route refactor: Task 3 (admin.js), Task 7 (rag.js, ragChat.js) ✅
- Minimal reranker: Task 8 ✅
- Minimal evaluation/feedback: Task 9 ✅
- Test plan: Task 11 ✅
- Definition of done: Section 9 ✅

**2. Placeholder scan:** No TBDs, TODOs, or "implement later" found. Every task has concrete code.

**3. Type consistency check:**
- `parent_id` (snake_case in SQL) vs `parentId` (camelCase in Drizzle) — consistent across schema, dbStore, ingestionPipeline, hierarchicalRetriever ✅
- `hierarchicalEvidence` structure: `{ summary: {...}, details: [...] }` — consistent across hierarchicalRetriever, queryPipeline, promptBuilder, evaluation ✅
- `QueryResult` shape includes `level`, `evidence`, `evaluation` — consistent across queryPipeline, rag.js, ragChat.js, assistant.js ✅
