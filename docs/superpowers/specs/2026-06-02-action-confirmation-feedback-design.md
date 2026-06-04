# Action Confirmation Feedback — Design Spec

**Date:** 2026-06-02
**Status:** Draft
**Author:** Dinh Truong

## Problem

When the AI agent returns a tool call that requires confirmation (e.g., `book_room`), the frontend shows a confirmation dialog. After the user confirms and the action is executed via `POST /api/actions/confirm`, the conversation has no record that the tool was executed. Two consequences:

1. **LLM context gap:** The `conversationContext` sent with subsequent messages does not include any assistant confirmation message. The LLM has no memory that the action was completed, leading to confusion when the host continues the conversation.

2. **Stale action cards:** Action cards in the UI may reappear as "pending" if the chat is reloaded from persisted history, because their resolved status is not persisted.

## Goal

After a tool action is confirmed and executed, inject an assistant confirmation message into the chat history (persisted + returned to frontend), so that both the LLM and the UI have a record of the completed action.

## Design

### Backend: `actions.js`

Modify `POST /api/actions/confirm` to:
1. Accept an optional `chatId` in the request body
2. After `executeAction` succeeds, if `chatId` is provided, create an assistant message using `result.message` and persist it via `appendToChatHistory`
3. Return the assistant message as `chatMessage` in the response

```javascript
// actions.js
import { appendToChatHistory } from '../store/jsonStore.js';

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
    // Persist assistant confirmation message if chatId provided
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
```

### Frontend: `apiClient.js`

Add `chatId` parameter to `confirmAction`:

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

### Frontend: `App.jsx` — `handleActionConfirm`

After successful confirmation:
1. Pass `activeChatId` to `confirmAction`
2. Resolve the action card to `status: 'resolved'` (existing behavior)
3. Append the `chatMessage` from the response as a new message in `messagesByChat`

```javascript
const handleActionConfirm = useCallback(async (msgId, toolName, args) => {
  setError(null);

  setMessagesByChat((prev) => ({
    ...prev,
    [activeChatId]: (prev[activeChatId] || []).map((m) =>
      m.id === msgId ? { ...m, status: 'loading' } : m
    ),
  }));

  try {
    const result = await confirmAction(toolName, args, activeChatId);

    if (result.success) {
      // ... existing setRooms/setTours/setLunchOrders dispatches unchanged ...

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
    } else {
      // ... existing error handling unchanged ...
    }
  } catch (err) {
    // ... existing catch unchanged ...
  }
}, [activeChatId]);
```

### Data Flow

```
User sends "Đặt phòng cho Harry"
  → LLM calls book_room
  → Backend returns pending_action
  → Frontend shows confirmation card [status: pending]

User clicks "Đồng ý"
  → POST /api/actions/confirm { toolName, arguments, chatId }
  → executeAction → success
  → appendToChatHistory(chatId, "✅ Đã đặt phòng phòng đơn cho Harry")
  → Response: { success: true, chatMessage: { speaker: 'assistant', ... } }
  → Frontend: resolve action card + append "✅ Đã đặt phòng..." to messages

User sends next message
  → conversationContext includes "✅ Đã đặt phòng phòng đơn cho Harry"
  → LLM knows the booking was completed
  → LLM responds appropriately to follow-up
```

### Files Changed

| File | Change |
|------|--------|
| `backend/routes/actions.js` | Accept `chatId`, persist assistant message, return `chatMessage` |
| `frontend/src/services/apiClient.js` | Add `chatId` parameter to `confirmAction` |
| `frontend/src/App.jsx` | Pass `chatId` on confirm, append `chatMessage` to state |

### Backward Compatibility

- `chatId` is optional — calling `/api/actions/confirm` without `chatId` works identically to before
- `chatMessage` is only present when `chatId` is provided — frontend guards with `result.chatMessage ? ... : []`
- No changes to any other routes or components

### Not in Scope

- Persisting action card `resolved` status across page reload (separate concern, needs chat history schema change)
- Adding LLM-generated natural language confirmation (uses `result.message` from executeAction directly)
