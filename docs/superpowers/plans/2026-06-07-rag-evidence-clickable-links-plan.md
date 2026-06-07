# RAG Evidence Clickable Links — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make RAG evidence items in assistant responses clickable — clicking navigates to the source conversation in the main chat tab, scrolls to the specific message, and highlights it.

**Architecture:** Backend: add `conversation_id` to evidence objects in `contextBuilder`, return structured evidence (not flat strings) from `runRagQuery`. Frontend: pass `rag` from API response to message object in `App.jsx`, make evidence items clickable buttons in `ChatBubble.jsx`, implement scroll-to-message with highlight in `ChatWindow.jsx`, wire navigation callback through `FloatingChat.jsx`.

**Tech Stack:** Express + Drizzle (backend), React + Tailwind (frontend)

---

### Task 1: Backend — Add `conversation_id` to evidence in `contextBuilder.js`

**Files:**
- Modify: `backend/rag/contextBuilder.js:59-71`

- [ ] **Step 1: Add `conversation_id` field to evidence mapping**

```js
// backend/rag/contextBuilder.js, inside buildContext(), replace the evidence mapping:

const evidence = sorted.map((item) => ({
  id: item.memoryRecord.id,
  conversation_id: item.memoryRecord.conversationId,
  type: item.memoryRecord.type,
  topic: item.memoryRecord.topic,
  content: item.memoryRecord.content,
  source_message_ids: item.memoryRecord.source_message_ids || [],
  start_time: item.memoryRecord.start_time || item.memoryRecord.created_at,
  status: item.memoryRecord.status,
  confidence: item.memoryRecord.confidence,
  similarityScore: item.similarityScore,
  matchType: item.matchType,
  overridden_by: overrides.get(item.memoryRecord.id) || null,
}));
```

- [ ] **Step 2: Run existing tests to verify no regression**

Run: `npx vitest run backend/rag/contextBuilder.test.js`
Expected: all tests PASS

- [ ] **Step 3: Commit**

```bash
git add backend/rag/contextBuilder.js
git commit -m "feat: add conversation_id to evidence in buildContext"
```

---

### Task 2: Backend — Return structured evidence from `runRagQuery`

**Files:**
- Modify: `backend/routes/ragChat.js:88-107`

- [ ] **Step 1: Update the evidence mapping to preserve structure**

```js
// backend/routes/ragChat.js, in runRagQuery(), replace lines 88-92

  // 7. Redact
  const answer = redactResponse(typeof rawAnswer === 'string' ? rawAnswer : String(rawAnswer));
  const redactedEvidence = Array.isArray(evidence)
    ? evidence.map((e) => ({
        id: e.id,
        content: redactResponse(e.content),
        conversation_id: e.conversation_id,
        source_message_ids: e.source_message_ids,
      }))
    : [];
```

- [ ] **Step 2: Run ragChat tests**

Run: `npx vitest run backend/routes/ragChat.test.js`
Expected: tests may fail due to changed evidence shape — proceed to Task 3 to update

- [ ] **Step 3: Commit**

```bash
git add backend/routes/ragChat.js
git commit -m "feat: return structured evidence with conversation_id from runRagQuery"
```

---

### Task 3: Backend — Update tests for new evidence shape

**Files:**
- Modify: `backend/routes/ragChat.test.js`
- Modify: `backend/routes/assistant.test.js`

- [ ] **Step 1: Update `ragChat.test.js` to expect structured evidence**

Find all assertions checking `result.evidence` and update to expect array of objects. For example, if a test has:

```js
expect(result.evidence).toEqual(['guest_preference / ...']);
```

Change to:

```js
expect(result.evidence).toEqual([
  {
    id: expect.any(String),
    content: expect.any(String),
    conversation_id: expect.any(String),
    source_message_ids: expect.any(Array),
  },
]);
```

Also find `ragResult.evidence` in mock values and update to structured format:

```js
evidence: [
  {
    id: 'mem-1',
    content: 'guest_preference / Ẩm thực / Khách Minh thích ăn chay',
    conversation_id: 'conv-1',
    source_message_ids: ['msg-1'],
  },
],
```

- [ ] **Step 2: Update `assistant.test.js` RAG gate test**

In line 277, update the mock evidence to structured format:

```js
// In the test "returns RAG answer when classifyRagIntent detects a preference query"
mocks.ragRunRagQuery.mockResolvedValueOnce({
  answer: 'Khách Minh thích ăn chay, đặc biệt là các món từ nấm.',
  uncertainty: 'low',
  intent: 'preference_lookup',
  evidence: [
    {
      id: 'mem-1',
      content: 'guest_preference / Ẩm thực / Khách Minh thích ăn chay',
      conversation_id: 'conv-1',
      source_message_ids: ['msg-1'],
    },
  ],
  source_message_ids: ['msg-1'],
  sensitive_flag: false,
  latency_ms: 500,
});
```

Update line 301 assertion to match structured shape:

```js
expect(body.rag.evidence).toEqual([
  {
    id: 'mem-1',
    content: 'guest_preference / Ẩm thực / Khách Minh thích ăn chay',
    conversation_id: 'conv-1',
    source_message_ids: ['msg-1'],
  },
]);
```

- [ ] **Step 3: Run all affected tests**

Run: `npx vitest run backend/routes/ragChat.test.js backend/routes/assistant.test.js`
Expected: all tests PASS

- [ ] **Step 4: Commit**

```bash
git add backend/routes/ragChat.test.js backend/routes/assistant.test.js
git commit -m "test: update tests for structured RAG evidence shape"
```

---

### Task 4: Frontend — Pass `rag` from response to message object in `App.jsx`

**Files:**
- Modify: `frontend/src/App.jsx:275-290` (handleFloatSend)
- Modify: `frontend/src/App.jsx:365-378` (handleFloatSendCorrected)

- [ ] **Step 1: Add `rag` to message in `handleFloatSend`**

In `handleFloatSend`, find the `response.type === 'message'` block (around line 275-290):

```jsx
// Before:
{
  id: nextId(),
  speaker: response.speaker || 'assistant',
  displayText: response.text,
  language: response.language || 'vi',
  speech,
  timestamp: new Date().toISOString(),
},

// After:
{
  id: nextId(),
  speaker: response.speaker || 'assistant',
  displayText: response.text,
  language: response.language || 'vi',
  speech,
  rag: response.rag || null,
  timestamp: new Date().toISOString(),
},
```

- [ ] **Step 2: Add `rag` to message in `handleFloatSendCorrected`**

Same change in `handleFloatSendCorrected` for the `response.type === 'message'` block (around line 365-378):

```jsx
{
  id: nextId(),
  speaker: response.speaker || 'assistant',
  displayText: response.text,
  language: response.language || 'vi',
  speech,
  rag: response.rag || null,
  timestamp: new Date().toISOString(),
},
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: pass rag data from API response to message object"
```

---

### Task 5: Frontend — Add `handleNavigateToConversation` callback in `App.jsx`

**Files:**
- Modify: `frontend/src/App.jsx` (add state + callback, wire to components)

- [ ] **Step 1: Add `scrollToMessageId` state**

Add near the other state declarations (around line 72):

```jsx
const [scrollToMessageId, setScrollToMessageId] = useState(null);
```

- [ ] **Step 2: Add `handleNavigateToConversation` callback**

Add after `handleFloatDeleteHistoryChat` (around line 518):

```jsx
const handleNavigateToConversation = useCallback(async (conversationId, messageId) => {
  // 1. Ensure conversation is in the sidebar list
  setChats((prev) => {
    if (prev.some((c) => c.id === conversationId)) return prev;
    return [{ id: conversationId, name: 'Cuộc hội thoại', type: 'translation' }, ...prev];
  });

  // 2. Load messages if not already loaded
  if (!messagesByChat[conversationId]) {
    try {
      const msgs = await fetchChatMessages(conversationId);
      setMessagesByChat((prev) => ({ ...prev, [conversationId]: msgs }));
    } catch (err) {
      setError(`Lỗi tải chat: ${err.message}`);
      return;
    }
  }

  // 3. Switch to chats tab + set active chat
  setActiveTab('chats');
  setActiveChatId(conversationId);

  // 4. Trigger scroll to message in ChatWindow
  setScrollToMessageId(messageId);
}, [messagesByChat]);
```

- [ ] **Step 3: Pass `scrollToMessageId` to main ChatWindow**

Find the main ChatWindow usage (around line 1154):

```jsx
<ChatWindow
  messages={messages}
  onSpeak={handleSpeak}
  isTTSSupported={isTTSSupported}
  onActionConfirm={handleActionConfirm}
  onActionCancel={handleActionCancel}
  scrollToMessageId={scrollToMessageId}
/>
```

- [ ] **Step 4: Pass `onNavigateToConversation` to FloatingChat**

Find the FloatingChat usage (around line 1245):

```jsx
<FloatingChat
  // ... existing props ...
  onNavigateToConversation={handleNavigateToConversation}
/>
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add handleNavigateToConversation with scroll-to-message"
```

---

### Task 6: Frontend — Make evidence clickable in `ChatBubble.jsx`

**Files:**
- Modify: `frontend/src/components/ChatBubble.jsx:88-113` (evidence section)

- [ ] **Step 1: Add `onNavigateToConversation` prop destructuring**

Update the function signature (line 19):

```jsx
export default function ChatBubble({ message, onSpeak, isTTSSupported, onActionConfirm, onActionCancel, onNavigateToConversation }) {
```

- [ ] **Step 2: Replace evidence rendering with clickable items**

Replace the evidence section (lines 89-113):

```jsx
      {/* RAG Evidence Section */}
      {message.rag && message.rag.evidence && message.rag.evidence.length > 0 && (
        <div className="mt-1 w-full max-w-[75%]">
          <button
            onClick={() => setEvidenceOpen((prev) => !prev)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 px-1 py-0.5 rounded"
          >
            <span>{evidenceOpen ? '▼' : '▶'}</span>
            <span>🔍 Nguồn ({message.rag.evidence.length})</span>
          </button>
          {evidenceOpen && (
            <div className="mt-1 bg-blue-50 border border-blue-200 rounded-lg overflow-hidden">
              {message.rag.evidence.map((item, i) => {
                const msgId = item.source_message_ids?.[0];
                const isClickable = item.conversation_id && msgId;
                return isClickable ? (
                  <button
                    key={i}
                    onClick={() => onNavigateToConversation?.(item.conversation_id, msgId)}
                    className={`w-full text-left px-3 py-2 text-xs text-blue-700 hover:bg-blue-100
                                 hover:underline cursor-pointer transition-colors
                                 ${i > 0 ? 'border-t border-blue-100' : ''}`}
                    title="Mở cuộc hội thoại gốc"
                  >
                    {item.content}
                  </button>
                ) : (
                  <div
                    key={i}
                    className={`px-3 py-2 text-xs text-gray-700 ${
                      i > 0 ? 'border-t border-blue-100' : ''
                    }`}
                  >
                    {item.content}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ChatBubble.jsx
git commit -m "feat: make RAG evidence items clickable with navigation callback"
```

---

### Task 7: Frontend — Add scroll-to-message + highlight in `ChatWindow.jsx`

**Files:**
- Modify: `frontend/src/components/ChatWindow.jsx`

- [ ] **Step 1: Add `scrollToMessageId` prop and scroll/highlight logic**

Replace the entire file:

```jsx
import { useEffect, useRef, useCallback } from 'react';
import ChatBubble from './ChatBubble';

export default function ChatWindow({ messages, onSpeak, isTTSSupported, onActionConfirm, onActionCancel, scrollToMessageId, onNavigateToConversation }) {
  const bottomRef = useRef(null);
  const messageRefs = useRef({});

  const setMessageRef = useCallback((id, el) => {
    if (el) {
      messageRefs.current[id] = el;
    }
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Scroll to and highlight a specific message
  useEffect(() => {
    if (!scrollToMessageId) return;
    const el = messageRefs.current[scrollToMessageId];
    if (!el) return;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-yellow-400', 'bg-yellow-50');
    const timer = setTimeout(() => {
      el.classList.remove('ring-2', 'ring-yellow-400', 'bg-yellow-50');
    }, 3000);

    return () => clearTimeout(timer);
  }, [scrollToMessageId]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500 text-lg p-6 text-center">
        <div>
          <p className="text-4xl mb-4">🏡</p>
          <p>Nhấn nút <strong>"Chủ nói"</strong> hoặc <strong>"Guest speaks"</strong></p>
          <p className="mt-1">để bắt đầu trò chuyện</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 bg-white rounded-xl shadow-inner">
      {messages.map((msg) => (
        <div
          key={msg.id}
          ref={(el) => setMessageRef(msg.id, el)}
        >
          <ChatBubble
            message={msg}
            onSpeak={onSpeak}
            isTTSSupported={isTTSSupported}
            onActionConfirm={onActionConfirm}
            onActionCancel={onActionCancel}
            onNavigateToConversation={onNavigateToConversation}
          />
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatWindow.jsx
git commit -m "feat: add scroll-to-message with highlight in ChatWindow"
```

---

### Task 8: Frontend — Pass `onNavigateToConversation` through `FloatingChat.jsx`

**Files:**
- Modify: `frontend/src/components/FloatingChat.jsx:4-31` (props)
- Modify: `frontend/src/components/FloatingChat.jsx:314-321` (ChatWindow usage)

- [ ] **Step 1: Add prop to destructuring**

Add `onNavigateToConversation` to the destructured props (line 4-31):

```jsx
export default function FloatingChat({
  // ... existing props ...
  onDeleteHistoryChat,
  onNavigateToConversation,
}) {
```

- [ ] **Step 2: Pass prop to ChatWindow**

In the ChatWindow usage (around line 314-321):

```jsx
<ChatWindow
  messages={messages}
  onSpeak={onSpeak}
  isTTSSupported={isTTSSupported}
  onActionConfirm={onActionConfirm}
  onActionCancel={onActionCancel}
  onNavigateToConversation={onNavigateToConversation}
/>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/FloatingChat.jsx
git commit -m "feat: pass onNavigateToConversation through FloatingChat to ChatBubble"
```

---

### Task 9: Integration — Verify end-to-end

- [ ] **Step 1: Start backend and verify API response shape**

Run: `cd backend && node server.js`
Test: `curl -X POST http://localhost:3001/api/assistant -H "Content-Type: application/json" -d '{"speaker":"host","text":"Khách Minh thích ăn gì","skip_correction":true}'`
Expected: Response includes `rag.evidence` as array of `{id, content, conversation_id, source_message_ids}`

- [ ] **Step 2: Start frontend and manual test**

Run: `cd frontend && npm run dev`
1. Open app, open FloatingChat
2. Send a RAG query (e.g., "Khách Minh thích ăn gì")
3. Verify evidence appears with "🔍 Nguồn (N)" toggle
4. Click evidence item
5. Verify: app switches to chats tab, conversation loads, message scrolls into view with yellow highlight

- [ ] **Step 3: Run full test suite**

Run: `npx vitest run`
Expected: all tests PASS

- [ ] **Step 4: Commit if any final tweaks needed**

```bash
git add .
git commit -m "chore: final integration tweaks for RAG evidence clickable links"
```
