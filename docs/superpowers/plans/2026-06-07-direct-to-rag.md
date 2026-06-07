# Direct-to-RAG `/ky_uc` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `/ky_uc` prefix command to the Assistant FloatingChat that forces queries directly into the RAG pipeline, skipping intent classification but keeping correction and sensitivity checks.

**Architecture:** Frontend detects `/ky_uc` prefix, sends full text with `direct_rag: true` flag. Backend strips the prefix before correction, skips `classifyRagIntent()`, and routes directly to `runRagQuery()`. A `useRef` in App.jsx preserves the `directRag` state across the correction preview flow. No new endpoints.

**Tech Stack:** Express (Node.js), React

**Files to modify (5):**
- `backend/rag/queryRouter.js:212-214` — export `isSensitiveQuery()`
- `backend/routes/assistant.js:1-10, 128, 175-236` — add `direct_rag` branch + strip prefix
- `frontend/src/services/apiClient.js:46-71` — add `directRag` param
- `frontend/src/App.jsx:272-461` — forward `directRag` via ref through float callbacks
- `frontend/src/components/FloatingChat.jsx:50-55, 72-76` — detect `/ky_uc` prefix

---

### Task 1: Export `isSensitiveQuery()` from queryRouter

**Files:**
- Modify: `backend/rag/queryRouter.js:212`

- [ ] **Step 1: Rename and export the private `isSensitive` function**

Change line 212:

```js
// FROM:
function isSensitive(queryLower) {
  return SENSITIVE_QUERY_KEYWORDS.some((kw) => queryLower.includes(kw));
}

// TO:
export function isSensitiveQuery(text) {
  const queryLower = text.toLowerCase().trim();
  return SENSITIVE_QUERY_KEYWORDS.some((kw) => queryLower.includes(kw));
}
```

Update the internal call site at line 225:

```js
// FROM:
const sensitivityLevel = isSensitive(queryLower) ? 'sensitive' : 'normal';

// TO:
const sensitivityLevel = isSensitiveQuery(queryLower) ? 'sensitive' : 'normal';
```

- [ ] **Step 2: Verify the file parses**

Run: `node --input-type=module -e "import { route, isSensitiveQuery } from './backend/rag/queryRouter.js'; console.log('route:', typeof route, 'isSensitiveQuery:', typeof isSensitiveQuery)"`
Note: Run from project root `D:\pets\AI\ky_thuat_ttnt`
Expected: `route: function isSensitiveQuery: function`

- [ ] **Step 3: Commit**

```bash
git add backend/rag/queryRouter.js
git commit -m "feat: export isSensitiveQuery from queryRouter

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Add `direct_rag` support in assistant route

**Files:**
- Modify: `backend/routes/assistant.js:10` (import)
- Modify: `backend/routes/assistant.js:128` (destructure)
- Modify: `backend/routes/assistant.js:138-236` (correction gate area + RAG gate)

- [ ] **Step 1: Add import for `isSensitiveQuery`**

Change line 10:

```js
// FROM:
import { classifyRagIntent, runRagQuery } from './ragChat.js';

// TO:
import { isSensitiveQuery } from '../rag/queryRouter.js';
import { classifyRagIntent, runRagQuery } from './ragChat.js';
```

- [ ] **Step 2: Destructure `direct_rag` from request body**

Change line 128:

```js
// FROM:
const { speaker, text, conversationContext = [], skip_correction = false, rag_config } = req.body;

// TO:
const { speaker, text, conversationContext = [], skip_correction = false, rag_config, direct_rag = false } = req.body;
```

- [ ] **Step 3: Strip `/ky_uc` prefix and update correction + textForLLM**

Insert after the validation block (after line 136) and before the correction gate (line 138), replace the correction gate setup to use stripped text for `direct_rag`:

First, add the strip block after validation (after line 136):

```js
    // ---- Direct RAG: strip prefix (before correction) ----
    const queryText = direct_rag
      ? text.replace(/^\/ky_uc\s*/i, '').trim()
      : text;
    if (direct_rag && !queryText) {
      return res.status(400).json({ error: 'Vui lòng nhập câu hỏi sau /ky_uc' });
    }
```

Then update the correction gate at lines 139-140 to use `queryText`:

```js
// Change line 140 from:
    let textForLLM = text;

// To:
    let textForLLM = queryText;
```

And change the `containsVietnameseChars` and `correctTranscript` calls at lines 142-143 to use `queryText`:

```js
// Change lines 142-143 from:
    if (!skip_correction && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {

// To:
    if (!skip_correction && containsVietnameseChars(queryText)) {
      correctionResult = await correctTranscript(queryText, {
```

Note: `userChatMsg.displayText` at line 165 still uses `text` (the raw request body value), so the bubble displays the full `/ky_uc ai khen phòng 101` text.

- [ ] **Step 4: Verify `userChatMsg` still uses original `text`**

At line 164-168, confirm the code reads:

```js
    const userChatMsg = {
      id: `chat-${Date.now()}-user`,
      speaker: 'host',
      displayText: text,   // <-- original text with /ky_uc prefix preserved
      language: 'vi',
      timestamp: now,
    };
```

No change needed here — just verifying it's correct.

- [ ] **Step 5: Add `direct_rag` branch before the RAG Classification Gate**

Replace lines 175-178 (the `console.log` + `classifyRagIntent` call + the two branches down to line ~236) with:

```js
    // ---- RAG Classification Gate ----
    if (direct_rag) {
      console.log('[assistant] Direct RAG query:', textForLLM.slice(0, 60));

      if (isSensitiveQuery(textForLLM)) {
        console.log('[assistant] Direct RAG blocked by sensitivity check');
        const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
        const refusalMsg = {
          id: `chat-${Date.now()}-sys`,
          speaker: 'system',
          displayText: 'Xin lỗi, tôi không thể trả lời câu hỏi liên quan đến thông tin cá nhân nhạy cảm.',
          language: 'vi',
          speech,
          timestamp: now,
        };
        await appendMessages(chatId, [userChatMsg, refusalMsg]);
        await touchChat(chatId);
        return res.json({
          type: 'clarification',
          text: refusalMsg.displayText,
          language: 'vi',
          speech,
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
      }

      const ragFilters = {};
      if (chat.customerId) {
        ragFilters.customer_id = chat.customerId;
      }

      const ragResult = await runRagQuery(textForLLM, ragFilters, rag_config);
      console.log('[assistant] Direct RAG result uncertainty:', ragResult.uncertainty);

      const speech = speechForAssistantResponse({ language: 'vi', mode: 'message' });
      const assistantRagMsg = {
        id: `chat-${Date.now()}-asst`,
        speaker: 'assistant',
        displayText: ragResult.answer,
        language: 'vi',
        speech,
        timestamp: now,
      };

      await appendMessages(chatId, [userChatMsg, assistantRagMsg]);
      await touchChat(chatId);

      return res.json({
        type: 'message',
        speaker: 'assistant',
        text: ragResult.answer,
        language: 'vi',
        speech,
        rag: {
          intent: 'direct',
          uncertainty: ragResult.uncertainty,
          evidence: ragResult.evidence,
          source_message_ids: ragResult.source_message_ids,
          via: 'direct',
        },
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
    }

    // Original flow (unchanged):
    console.log('[assistant] Classifying RAG intent for:', textForLLM.slice(0, 60));
    const ragPlan = classifyRagIntent(textForLLM);
    console.log('[assistant] RAG plan:', ragPlan ? JSON.stringify({ intent: ragPlan.intent, sensitivityLevel: ragPlan.sensitivityLevel }) : 'null');
    if (ragPlan && ragPlan.sensitivityLevel !== 'sensitive') {
```

**IMPORTANT:** Do NOT delete or modify the existing RAG + LLM branches below this point. Only insert the `direct_rag` block ABOVE the existing `classifyRagIntent` line.

- [ ] **Step 6: Verify the file parses**

Run (from project root): `node --input-type=module -e "import('./backend/routes/assistant.js').then(() => console.log('OK')).catch(e => console.error(e.message))"`
Expected: `OK`

- [ ] **Step 7: Commit**

```bash
git add backend/routes/assistant.js
git commit -m "feat: add direct_rag bypass branch to assistant route

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Add `directRag` param to API client functions

**Files:**
- Modify: `frontend/src/services/apiClient.js:46-71`

- [ ] **Step 1: Add `directRag` to `sendAssistantMessage`**

Change lines 46-57:

```js
// FROM:
export function sendAssistantMessage(speaker, text, conversationContext = [], chatId = null, ragConfig = null) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
    }),
  });
}

// TO:
export function sendAssistantMessage(speaker, text, conversationContext = [], chatId = null, ragConfig = null, directRag = false) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
      ...(directRag ? { direct_rag: true } : {}),
    }),
  });
}
```

- [ ] **Step 2: Add `directRag` to `sendAssistantMessageWithSkipCorrection`**

Change lines 59-71:

```js
// FROM:
export function sendAssistantMessageWithSkipCorrection(speaker, text, conversationContext = [], chatId = null, ragConfig = null) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      skip_correction: true,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
    }),
  });
}

// TO:
export function sendAssistantMessageWithSkipCorrection(speaker, text, conversationContext = [], chatId = null, ragConfig = null, directRag = false) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      skip_correction: true,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
      ...(directRag ? { direct_rag: true } : {}),
    }),
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add directRag param to assistant API client functions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Forward `directRag` through App.jsx float callbacks

**Files:**
- Modify: `frontend/src/App.jsx:122` (add ref near other float state)
- Modify: `frontend/src/App.jsx:272-370` (`handleFloatSend`)
- Modify: `frontend/src/App.jsx:372-461` (`handleFloatSendCorrected`)

- [ ] **Step 1: Add `pendingDirectRag` ref**

At line 122 (after `const [floatError, setFloatError] = useState(null);`), add:

```js
  const floatPendingDirectRag = useRef(false);
```

- [ ] **Step 2: Update `handleFloatSend` signature and logic**

Change lines 272-275:

```js
// FROM:
const handleFloatSend = useCallback(async (text) => {
  if (!text.trim()) return;

// TO:
const handleFloatSend = useCallback(async (text, options = {}) => {
  const { directRag = false } = options;
  if (!text.trim()) return;
```

At line 274 (after the `if (!text.trim()) return;`), store the ref:

```js
  floatPendingDirectRag.current = directRag;
```

At line 306, change the API call:

```js
// FROM:
const response = await sendAssistantMessage('host', text, context, chatId, ragSettings);

// TO:
const response = await sendAssistantMessage('host', text, context, chatId, ragSettings, directRag);
```

At line ~327 (inside the `if (response.type === 'correction_preview')` branch, around line 308-312), ensure the correction preview stores correctly. No change needed — the ref preserves `directRag` for the follow-up call.

- [ ] **Step 3: Update `handleFloatSendCorrected` signature and logic**

Change lines 372-375:

```js
// FROM:
const handleFloatSendCorrected = useCallback(async (normalizedText) => {
  setFloatCorrectionPreview(null);

// TO:
const handleFloatSendCorrected = useCallback(async (normalizedText, options = {}) => {
  const directRag = options.directRag ?? floatPendingDirectRag.current;
  floatPendingDirectRag.current = false;
  setFloatCorrectionPreview(null);
```

At line 403, change the API call:

```js
// FROM:
const response = await sendAssistantMessageWithSkipCorrection('host', normalizedText, context, chatId, ragSettings);

// TO:
const response = await sendAssistantMessageWithSkipCorrection('host', normalizedText, context, chatId, ragSettings, directRag);
```

- [ ] **Step 4: Verify Vite build succeeds**

Run: `cd frontend; npx vite build`
Expected: Build completes without errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: forward directRag through float chat callbacks

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Detect `/ky_uc` prefix in FloatingChat

**Files:**
- Modify: `frontend/src/components/FloatingChat.jsx:50-55` (`handleSend`)

- [ ] **Step 1: Update `handleSend` to detect `/ky_uc` prefix**

Replace lines 50-55:

```js
// FROM:
const handleSend = () => {
  const text = inputText.trim();
  if (!text || isLoading) return;
  setInputText('');
  onSend(text);
};

// TO:
const handleSend = () => {
  const text = inputText.trim();
  if (!text || isLoading) return;
  setInputText('');

  if (text.startsWith('/ky_uc')) {
    const afterPrefix = text.slice(6).trim();
    if (!afterPrefix) {
      return; // silently ignore empty /ky_uc
    }
    onSend(text, { directRag: true });
    return;
  }

  onSend(text);
};
```

Note: `handleCorrectedSend` (line 72) needs no changes. The `directRag` flag is preserved via App.jsx's `floatPendingDirectRag` ref (set in `handleFloatSend`, consumed in `handleFloatSendCorrected`). When the user accepts a correction, `handleCorrectedSend` calls `onSendCorrected(normalizedText)` without options, and `handleFloatSendCorrected` reads the ref.

- [ ] **Step 2: Verify Vite build**

Run: `cd frontend; npx vite build`
Expected: Build completes without errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/FloatingChat.jsx
git commit -m "feat: detect /ky_uc prefix in FloatingChat input

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Integration Test

After all tasks, manually verify:

- [ ] Open the app, click the 💬 FloatingChat button
- [ ] Type `/ky_uc ai đã khen phòng 101?` and press Enter
- [ ] User bubble shows: `/ky_uc ai đã khen phòng 101?`
- [ ] Assistant responds with RAG results (shows 🔍 Nguồn evidence)
- [ ] Type a normal message like `đặt phòng 101 cho anh Nam`
- [ ] Assistant responds normally (LLM + tools, not forced RAG)
- [ ] Type `/ky_uc` alone (no query) — should be silently ignored
