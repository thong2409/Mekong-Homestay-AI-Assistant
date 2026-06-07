# Direct-to-RAG `/ky_uc` — Design Spec

**Date:** 2026-06-07
**Status:** Approved

## Purpose

Allow users to bypass the RAG intent classification gate in the Assistant UI by typing `/ky_uc <query>`. The query goes directly through the full RAG pipeline, while still passing through the correction gate and sensitivity check.

## Background

The current `/api/assistant` flow has three gates before reaching RAG:

1. **Correction gate** — AI corrects Vietnamese speech-to-text errors
2. **RAG Classification gate** — `classifyRagIntent()` keyword-matches the query against known intents (feedback_lookup, action_items, preference_lookup, etc.). Only queries matching a specific pattern reach RAG; everything else goes to the full LLM with tools.
3. **Sensitivity check** — blocks queries asking for personal data (phone numbers, ID numbers, etc.)

Because the classification gate is keyword-based, it has false negatives: genuine RAG queries that don't match the keyword patterns get routed to the LLM instead of RAG. The `/ky_uc` prefix lets the user explicitly say "this is a RAG query."

## Design

### Trigger

Prefix `/ky_uc` at the start of the input text in the FloatingChat (Assistant UI).

```
/ky_uc ai đã khen phòng 101?
```

### Gate behavior

| Gate | `/ky_uc` | Normal route |
|------|----------|-------------|
| Correction | ✅ Runs | ✅ Runs |
| RAG Classification | ❌ Skipped | ✅ Runs |
| Sensitivity check | ✅ Runs | ✅ Runs |
| RAG Pipeline | ✅ Always | ✅ Only if classified |

### Data flow

```
User types "/ky_uc ai khen phòng 101?"
  → FloatingChat.handleSend: detect prefix, strip it
  → App.handleFloatSend: text="ai khen phòng 101?", directRag=true
  → apiClient.sendAssistantMessage: adds { direct_rag: true } to body
  → POST /api/assistant { speaker:"host", text:"ai khen phòng 101?", direct_rag:true, ... }
  → assistant route:
      1. Correction gate (runs as normal)
      2. If direct_rag → skip classifyRagIntent()
      3. If sensitive (isSensitiveQuery) → return refusal
      4. runRagQuery() → return result
```

### Response format

Same as existing RAG response:

```json
{
  "type": "message",
  "speaker": "assistant",
  "text": "...",
  "language": "vi",
  "speech": { ... },
  "rag": {
    "intent": "direct",
    "uncertainty": "low",
    "evidence": [...],
    "source_message_ids": [...],
    "via": "direct"
  }
}
```

The `via: "direct"` field distinguishes this from automatically-classified RAG results. The existing ChatBubble evidence display ("🔍 Nguồn (N)") is sufficient — no additional visual indicator is needed for now.

### Edge cases

| Case | Behavior |
|------|----------|
| `/ky_uc` with no text after | Return 400 "Please enter a question" |
| `/ky_uc` in middle of text | Not detected; treated as normal text |
| Extra spaces after prefix | `trim()` before prefix check |
| Very short query (< 3 chars) | Send to RAG; if no results, answer with high uncertainty |

## Files changed

| File | Change |
|------|--------|
| `frontend/src/components/FloatingChat.jsx` | Detect `/ky_uc` prefix in `handleSend`, strip it, pass `directRag: true` to `onSend` |
| `frontend/src/App.jsx` | `handleFloatSend` and `handleFloatSendCorrected`: accept and forward `directRag` flag |
| `frontend/src/services/apiClient.js` | `sendAssistantMessage()` and `sendAssistantMessageWithSkipCorrection()`: add `directRag` param to request body |
| `backend/rag/queryRouter.js` | Export new `isSensitiveQuery(text)` function |
| `backend/routes/assistant.js` | Add `direct_rag` branch: skip `classifyRagIntent()`, use `isSensitiveQuery()`, go directly to `runRagQuery()` |

## Non-goals

- No new UI elements (toggle, button, pill)
- No new API endpoint
- No change to the translation chat `/api/chat`
- No change to Tour Mode
- `/ky_uc` does not work in the main translation chat — only in the Assistant FloatingChat
