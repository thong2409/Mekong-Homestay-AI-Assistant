# Inline Action Cards in Chat — Design

**Date:** 2026-06-01
**Status:** Approved

## Goal

Replace the blocking modal `ConfirmationDialog` with inline action cards that appear as chat bubbles. When the AI detects a tool that needs confirmation (e.g., `book_boat_tour`, `add_guest_note`, `set_reminder`), the action appears as a message in the chat with confirm/cancel buttons. After user action, the card transitions inline to show the result.

## What Stays the Same

- **Backend** — zero changes. The `/api/chat` endpoint already returns `{ type: 'pending_action', action: { toolName, arguments, confirmationText } }`. The `/api/actions/confirm` endpoint works as before.
- **`ConfirmationDialog.jsx`** — kept in the codebase but no longer rendered in `App.jsx`.
- **All other components** — `RecordingArea`, `DiaryPanel`, `SummaryModal`, `ErrorBanner`, `Header` unchanged.

## What Changes

### 1. Data Model — New Action Message

A new message shape joins the `messages` array:

```js
{
  id: "msg-...",
  speaker: "action",
  displayText: "Bạn muốn đặt tour Chợ nổi Cái Răng vào ngày mai lúc 5:00?",
  toolName: "book_boat_tour",
  arguments: { tour_name: "Chợ nổi Cái Răng", date: "ngày mai", time: "05:00" },
  status: "pending",   // "pending" | "loading" | "resolved"
  result: null,        // { success: true/false, message: "..." }
  timestamp: "2026-06-01T...",
  language: "vi",
}
```

Fields:
- `speaker: "action"` — triggers the action-card rendering path in `ChatBubble`
- `displayText` — comes from `action.confirmationText`
- `status` — `"pending"` (show buttons), `"loading"` (buttons disabled), `"resolved"` (show result text)
- `result` — null until resolved, then `{ success, message }`

### 2. ChatBubble Changes

New entry in `BUBBLE_STYLES`:
```js
action: 'mx-auto bg-amber-50 border-2 border-amber-300 rounded-2xl max-w-[80%]',
```

New entry in `LABELS`:
```js
action: 'Hành động',
```

When `speaker === 'action'`:
- **`status === 'pending'`**: render `displayText` + two buttons (✅ Đồng ý / ❌ Hủy)
- **`status === 'loading'`**: same layout but buttons disabled with loading indicator
- **`status === 'resolved'`**: render `result.message` (looks like a system bubble — just text, no buttons)

New optional props: `onActionConfirm(msgId, toolName, args)` and `onActionCancel(msgId)`.

### 3. ChatWindow Changes

Passes `onActionConfirm` and `onActionCancel` through to `ChatBubble`. No conditional rendering changes needed — the action messages are just entries in the `messages` array.

### 4. App.jsx Changes

**`handleSendTranscript`:**
- When `response.type === 'pending_action'`, push an action message into `messages` instead of calling `setPendingAction()`

**New `handleActionConfirm(msgId, toolName, args)`:**
- Find the action message by `id` in `messages`
- Set its `status` to `"loading"`
- Call `/api/actions/confirm`
- On success: update related state (`tours`/`notes`/`reminders`), set `status` to `"resolved"` with success result
- On failure: set `status` to `"resolved"` with error message

**New `handleActionCancel(msgId)`:**
- Find the action message by `id` in `messages`
- Set `status` to `"resolved"` with cancel message

**Remove:**
- `pendingAction` state (`useState(null)`)
- `<ConfirmationDialog>` from JSX

### 5. API Flow (Unchanged)

```
User speaks → POST /api/chat → LLM decides to call tool
  → Backend returns { type: 'pending_action', action: {...} }
  → Frontend pushes action message to chat
  → User clicks confirm → POST /api/actions/confirm
  → Backend executes tool, returns { success: true, message: "..." }
  → Frontend updates the message inline to show result
```

## Error Handling

- API call fails during confirmation: the action card shows "❌ Lỗi xác nhận: ..." resolved inline
- If the action message can't be found by id (race condition), silently ignore

## File Manifest

| File | Action |
|------|--------|
| `frontend/src/App.jsx` | Modify — message handling, remove dialog |
| `frontend/src/components/ChatBubble.jsx` | Modify — add action rendering |
| `frontend/src/components/ChatWindow.jsx` | Modify — pass new callbacks |
| `frontend/src/components/ConfirmationDialog.jsx` | No change (kept, not rendered) |
