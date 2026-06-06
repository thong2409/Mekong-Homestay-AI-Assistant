# RAG Chat in AI Assistant — Design Spec

**Date:** 2026-06-06
**Status:** Approved
**Approach:** A — Backend Proxy with Automatic Routing

## Summary

Integrate the RAG query pipeline into the existing `POST /api/assistant` endpoint so users can ask memory-lookup questions (e.g., "Khách Minh thích ăn gì?") in the same FloatingChat they already use for booking actions. The assistant auto-detects RAG queries via `queryRouter.route()` and serves answers without an extra LLM round-trip for classification.

## Context

- **Backend:** Express 4 + Drizzle ORM + Neon PostgreSQL with pgvector
- **RAG Pipeline:** Already implemented — `queryRouter → retriever → contextBuilder → LLM answer` at `POST /api/rag/query`
- **Assistant:** `POST /api/assistant` handles action/booking requests via LLM tool-use
- **Frontend:** `FloatingChat` component renders assistant chat, `ChatBubble` renders individual messages
- **Customer identity:** `customer_id` is available on conversations and memory_records

## Architecture

```
User types "Khách Minh thích ăn gì?" in FloatingChat
     │
     ▼
POST /api/assistant { speaker: "host", text: "...", conversationContext, chatId }
     │
     ├─ AI Correction Gate (existing, unchanged)
     │
     ├─ RAG Classification Gate (NEW)
     │    queryRouter.route(maskedText, filters)
     │    └─ intent ≠ "general"? → RAG pipeline → return message + rag metadata
     │
     └─ Normal flow (unchanged)
          LLM + tools → action confirmation / text response
```

### Key design decisions

- **No extra LLM call for routing**: `queryRouter.route()` is keyword-based, runs in microseconds
- **Single response shape**: RAG answers use the same `{ type: "message", speaker: "assistant", ... }` format, with an added `rag` block for evidence display
- **RAG runs before LLM**: If keywords match, we skip the LLM tool-use call entirely — faster and cheaper
- **Existing RAG pipe reused as-is**: `route() → retrieve() → buildContext() → LLM answer` runs exactly as in `/api/rag/query`, just wrapped to produce assistant-compatible responses

## Backend Changes

### 1. New file: `backend/routes/ragChat.js`

Thin integration module — calls the existing RAG pipeline and formats output for the assistant.

```js
// ragChat.runRagQuery(question, { customer_id, conversation_id }) → {
//   answer, uncertainty, intent, evidence, source_message_ids, sensitive_flag
// }
```

Internally:
1. `privacy.maskText(question)` + `privacy.hashText(maskedQuery)`
2. `queryRouter.route(maskedQuery, filters)` → plan
3. If `plan.needsVectorSearch` → `embeddings.embed(maskedQuery)`
4. `retriever.retrieve(plan, { queryMasked, embedding, filters })` → candidates
5. `contextBuilder.buildContext(candidates)` → evidence
6. LLM answer generation with existing `buildAnswerPrompt()`
7. `privacy.redactResponse()` on answer + evidence

### 2. Modify: `backend/routes/assistant.js`

Insert a RAG classification gate **after** the correction gate but **before** the LLM call:

```
Correction Gate (existing)
    │
    ▼
RAG Classification Gate (NEW)
    ├─ const plan = route(maskText(text), { customer_id: chat?.customer_id })
    ├─ if plan.intent !== 'general'
    │    → const ragResult = await runRagQuery(text, filters)
    │    → appendMessages(chatId, [userMsg, assistantRagMsg])
    │    → return { type: 'message', ..., rag: { ... } }
    └─ else → continue to existing LLM flow
```

**Customer ID resolution**: If the current conversation has a `customer_id`, pass it as a filter to RAG. This scopes queries to the relevant guest automatically when in a customer-linked chat.

**Sensitive queries**: The `sensitive_flag` from `route()` is preserved. If `sensitivityLevel === 'sensitive'`, the assistant refuses to answer with a privacy message instead of running the RAG pipeline.

### 3. Response format

RAG responses extend the existing assistant message format with a `rag` block:

```json
{
  "type": "message",
  "speaker": "assistant",
  "text": "Khách Minh thích ăn chay, đặc biệt là các món từ nấm và đậu phụ. (độ tin cậy: cao)",
  "language": "vi",
  "speech": { "lang": "vi-VN", "voiceProfile": "vi_default" },
  "rag": {
    "intent": "preference_lookup",
    "uncertainty": "low",
    "evidence": [
      "guest_preference / Ẩm thực / Khách Minh ăn chay, không ăn thịt...",
      "memory_fact / Dị ứng / Minh dị ứng đậu phộng..."
    ],
    "source_message_ids": ["msg-123", "msg-456"]
  }
}
```

When `rag` is present, the frontend shows an expandable "🔍 Nguồn" section below the message.

## Frontend Changes

### 1. `ChatBubble.jsx` — minor update

When `message.rag` exists, render a collapsible evidence section:

```
┌──────────────────────────────────────────┐
│ 🤖 Trợ lý AI                             │
│                                          │
│ Khách Minh thích ăn chay, đặc biệt là    │
│ các món từ nấm và đậu phụ.               │
│ (độ tin cậy: cao)                        │
│                                          │
│ 🔍 Nguồn (2)                    [▶]      │  ← collapsible toggle
│   ┌──────────────────────────────────┐   │
│   │ 📋 guest_preference / Ẩm thực    │   │
│   │ Khách Minh ăn chay...            │   │
│   ├──────────────────────────────────┤   │
│   │ 📋 memory_fact / Dị ứng          │   │
│   │ Minh dị ứng đậu phộng...         │   │
│   └──────────────────────────────────┘   │
└──────────────────────────────────────────┘
```

- Evidence section is **collapsed by default** — user taps "🔍 Nguồn (N)" to expand
- Each evidence item shows: type emoji, topic label, content snippet
- Only rendered when `message.rag.evidence.length > 0`

### 2. `FloatingChat.jsx` — no changes

The existing FloatingChat component already handles `type: 'message'` responses correctly. The `rag` field is passed through to ChatBubble without FloatingChat needing to know about it.

### 3. `App.jsx` — no changes

The float message handling in `handleFloatSend` and `handleFloatSendCorrected` already pass through all response fields to the message state. No modifications needed.

## Classification Logic

`queryRouter.route()` uses keyword matching against 5 intents:

| Intent | Trigger keywords | Example question |
|--------|-----------------|------------------|
| `stay_summary` | tổng kết, tóm tắt, ở, lưu trú, stay, summary | "Tổng kết chuyến ở của khách Minh" |
| `promise_lookup` | hứa, đã nói, promise, cam kết, hẹn | "Ai đã hứa đặt tour chợ nổi?" |
| `action_items` | chưa làm, cần làm, todo, task, nợ | "Còn việc gì chưa làm?" |
| `preference_lookup` | thích, không thích, sở thích, dị ứng, ghét | "Khách Minh thích ăn gì?" |
| `exact_message` | nói gì, đã nói, nhắn, tin nhắn, hỏi | "Khách Minh đã nói gì về phòng?" |

If none match → `intent: 'general'` → fall through to normal assistant LLM flow.

## Edge Cases

1. **No matching memories**: RAG returns empty evidence → LLM prompt says "no information found" → assistant answers "Không tìm thấy thông tin về ..."
2. **Sensitive query**: `sensitivityLevel === 'sensitive'` → respond with privacy refusal message, don't run RAG
3. **Empty conversation context**: No `customer_id` available → queries run without customer filter, may return broader results with uncertainty marked high
4. **RAG + action mixing**: A query like "Minh thích ăn gì? Đặt luôn món đó" — the `thích` and `ăn` keywords match preference_lookup, so RAG runs. The follow-up "đặt luôn" part would need a second message. This is acceptable for v1; the LLM answer prompt can be extended later to chain into tools.
5. **Backfill prerequisite**: If memory_records table is empty, RAG queries return no evidence. The backfill buttons in Settings are the user-facing solution for this.

## What Does NOT Change

- `POST /api/rag/query` — remains as standalone endpoint (programmatic use, admin panel)
- `POST /api/admin/rag/backfill` — unchanged
- Existing `chatRouter`, `actionsRouter`, `tourRouter` — untouched
- `FloatingChat` chat history, create/delete flows — unchanged
- Speech synthesis for RAG answers — uses same `speechForAssistantResponse()` as other messages

## Test Plan

### `backend/routes/ragChat.test.js`
- `runRagQuery()` returns properly formatted response
- RAG pipeline runs when intent is detected
- Returns "no information" when no memories match
- Redacts PII in answer and evidence
- Handles empty question gracefully

### `backend/routes/assistant.test.js` (new test cases)
- RAG query with preference keyword → returns RAG answer, skips LLM tool call
- RAG query with action_items keyword → returns RAG answer
- Non-RAG query ("đặt phòng") → falls through to normal LLM flow
- Sensitive query → returns privacy refusal
- Query with no RAG keywords → normal assistant flow (regression)
- Existing assistant tests continue passing (regression)

### Frontend (manual verification)
- ChatBubble renders evidence toggle when `rag` field present
- Evidence collapsed by default, expands on click
- ChatBubble renders normally when no `rag` field (regression)
- FloatingChat send/receive works end-to-end with RAG responses

## Assumptions

- The `queryRouter.route()` keyword matching is accurate enough for v1 — false positives (showing RAG when user wanted action) are less harmful than false negatives (missing RAG when user wanted lookup)
- Customer ID on conversations is set by the existing booking flow; RAG queries benefit from this automatically
- The embedder model is already loaded and cached (initialized on first RAG backfill or query)
