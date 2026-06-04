# Action Confirmation Feedback — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a tool action is confirmed, inject an assistant confirmation message into chat history so the LLM and UI both know the action was completed.

**Architecture:** Backend `actions.js` accepts optional `chatId`, persists assistant message via `appendToChatHistory`, returns `chatMessage` in response. Frontend `apiClient.js` adds `chatId` param. Frontend `App.jsx` passes `chatId` on confirm and appends `chatMessage` to state.

**Tech Stack:** Node.js, Express, React

---

### Task 1: Backend — Add chatId handling to actions route

**Files:**
- Modify: `backend/routes/actions.js`

- [ ] **Step 1: Add import and update confirm endpoint**

Read `backend/routes/actions.js` and replace the entire file with:

```javascript
import { Router } from 'express';
import { executeAction } from '../handlers/toolExecutor.js';
import { appendToChatHistory } from '../store/jsonStore.js';

const router = Router();

router.post('/', (req, res) => {
  const { toolName, arguments: args, chatId } = req.body;

  if (!toolName) {
    return res.status(400).json({ error: 'toolName is required' });
  }
  if (!args || typeof args !== 'object') {
    return res.status(400).json({ error: 'arguments object is required' });
  }

  const result = executeAction(toolName, args);

  if (result.success) {
    if (chatId) {
      const assistantMsg = {
        id: `chat-${Date.now()}-asst`,
        speaker: 'assistant',
        displayText: `✅ ${result.message}`,
        language: 'vi',
        timestamp: new Date().toISOString(),
      };
      appendToChatHistory(`chats/chat-${chatId}.json`, [assistantMsg]);
      return res.json({ ...result, chatMessage: assistantMsg });
    }
    return res.json(result);
  }

  return res.status(400).json(result);
});

export { router as actionsRouter };
```

Changes from original:
- Added `appendToChatHistory` import (line 3)
- Destructured `chatId` from `req.body` (line 9)
- After `result.success`, if `chatId` exists: create assistant message, persist to chat history, return with `chatMessage`

- [ ] **Step 2: Run existing actions test**

Run: `npx vitest run backend/routes/actions.test.js`
Expected: All existing tests pass (backward compatible — `chatId` is optional)

- [ ] **Step 3: Commit**

```bash
git add backend/routes/actions.js
git commit -m "feat: persist assistant confirmation message on action confirm

When chatId is provided, append an assistant message to chat history
after successful action execution and return it as chatMessage.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Frontend — Update apiClient

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add chatId parameter to confirmAction**

Read `frontend/src/services/apiClient.js`. Find the `confirmAction` function and update it.

Current function signature (approximate):
```javascript
export async function confirmAction(toolName, args) {
  const res = await fetch(`${API_BASE}/actions/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ toolName, arguments: args }),
  });
  if (!res.ok) throw new Error(`Action failed: ${res.status}`);
  return res.json();
}
```

Replace with:
```javascript
export async function confirmAction(toolName, args, chatId) {
  const res = await fetch(`${API_BASE}/actions/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ toolName, arguments: args, chatId }),
  });
  if (!res.ok) throw new Error(`Action failed: ${res.status}`);
  return res.json();
}
```

Changes:
- Added `chatId` parameter to function signature
- Added `chatId` to the JSON body (when `undefined`, JSON.stringify omits it — backward compatible)

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add chatId parameter to confirmAction API client

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Frontend — Update App.jsx handleActionConfirm

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Read current handleActionConfirm**

The function is in `frontend/src/App.jsx` around lines 248-304. The key section to change is the `confirmAction` call (currently line 259) and the success state update (lines 276-283).

Current code (approximate, around lines 258-283):
```javascript
    try {
      const result = await confirmAction(toolName, args);

      if (result.success) {
        if (toolName === 'book_boat_tour') {
          setTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'add_guest_note') {
          setNotes((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'set_reminder') {
          setReminders((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_room') {
          setRooms((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_market_tour') {
          setMarketTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'order_lunch') {
          setLunchOrders((prev) => [...prev, result.savedItem]);
        }

        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          ),
        }));
      }
```

- [ ] **Step 2: Update to pass chatId and append chatMessage**

Change the `confirmAction` call line from:
```javascript
      const result = await confirmAction(toolName, args);
```
To:
```javascript
      const result = await confirmAction(toolName, args, activeChatId);
```

Change the success `setMessagesByChat` block from:
```javascript
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          ),
        }));
```
To:
```javascript
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          ).concat(
            result.chatMessage ? [result.chatMessage] : []
          ),
        }));
```

The only change is:
1. Line 259: `confirmAction(toolName, args)` → `confirmAction(toolName, args, activeChatId)`
2. Lines 276-283: `.map(...)` → `.map(...).concat(result.chatMessage ? [result.chatMessage] : [])`

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: append assistant confirmation message after action confirm

Pass activeChatId to confirmAction and append the returned chatMessage
to messagesByChat so both the LLM context and UI reflect the completed action.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Manual smoke test

- [ ] **Step 1: Start backend and frontend**

```bash
# Terminal 1
cd backend && node server.js

# Terminal 2
cd frontend && npm run dev
```

- [ ] **Step 2: Test the flow**

1. Open the app in browser
2. Send a message that triggers a tool call requiring confirmation (e.g., "Đặt phòng đơn cho khách tên Maria, nhận ngày mai, trả ngày kia")
3. Verify confirmation dialog appears
4. Click "Đồng ý" to confirm
5. Verify: Action card changes to resolved ✅
6. Verify: A new assistant message "✅ Đã đặt phòng..." appears in the chat
7. Send a follow-up message (e.g., "Khách này còn cần gì thêm không?")
8. Verify: LLM responds appropriately, aware that the room was already booked

- [ ] **Step 3: Test backward compatibility**

Send a confirm request without chatId:
```bash
curl -X POST http://localhost:3001/api/actions/confirm \
  -H "Content-Type: application/json" \
  -d '{"toolName":"book_room","arguments":{"guest_name":"Test","room_type":"phòng đơn","check_in":"2026-06-03","check_out":"2026-06-04"}}'
```
Expected: `{"success":true,"savedItem":{...},"message":"..."}` — no `chatMessage` field
