# Inline Action Cards in Chat — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the modal ConfirmationDialog with inline action cards that appear as chat bubbles with confirm/cancel buttons.

**Architecture:** Action messages (`speaker: 'action'`) join the existing messages array. ChatBubble detects action messages and renders buttons instead of text. App.jsx pushes action messages and updates them in-place on user action instead of managing a separate `pendingAction` state.

**Tech Stack:** React 18, Vite, Tailwind CSS

---

## File Structure

| File | Responsibility | Action |
|------|---------------|--------|
| `frontend/src/App.jsx` | Message & action state management, API calls | Modify |
| `frontend/src/components/ChatBubble.jsx` | Render any message type including actions | Modify |
| `frontend/src/components/ChatWindow.jsx` | Map messages to bubbles, pass callbacks | Modify |
| `frontend/src/components/ConfirmationDialog.jsx` | — (kept, no longer rendered by App) | No change |

---

### Task 1: Update ChatBubble to render action messages

**Files:**
- Modify: `frontend/src/components/ChatBubble.jsx`

- [ ] **Step 1: Add action entry to BUBBLE_STYLES and LABELS**

Add the `action` style and label entries right after the existing `assistant` entries.

```jsx
const BUBBLE_STYLES = {
  host: 'ml-auto bg-green-500 text-white rounded-br-sm',
  guest: 'mr-auto bg-gray-200 text-gray-900 rounded-bl-sm',
  system: 'mx-auto bg-yellow-100 text-gray-700 italic text-center max-w-[80%] rounded-b-sm',
  assistant: 'mx-auto bg-blue-100 text-gray-800 max-w-[80%]',
  action: 'mx-auto bg-amber-50 border-2 border-amber-300 rounded-2xl max-w-[80%]',  // ADD
};

const LABELS = {
  host: 'Chủ nhà',
  guest: 'Guest',
  system: 'Hệ thống',
  assistant: 'Trợ lý',
  action: 'Hành động',  // ADD
};
```

- [ ] **Step 2: Destructure new props and add action rendering logic**

Update the function signature to accept new optional props:

```jsx
export default function ChatBubble({ message, onSpeak, isTTSSupported, onActionConfirm, onActionCancel }) {
```

Then, after the existing `handleSpeak` function, add the action-specific rendering before the main return:

```jsx
  const handleSpeak = () => {
    if (onSpeak) {
      onSpeak(message.displayText, message.language);
    }
  };

  // Action card rendering (replaces the standard bubble body)
  if (message.speaker === 'action') {
    const { status } = message;
    return (
      <div className="flex flex-col items-center mb-3">
        <span className="text-xs text-gray-400 mb-1 px-1">Hành động</span>
        <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-lg leading-relaxed shadow-sm ${BUBBLE_STYLES.action}`}>
          {status === 'resolved' ? (
            <p className="text-gray-700">{message.result?.message}</p>
          ) : (
            <>
              <p className="text-gray-800 mb-4">{message.displayText}</p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => onActionCancel && onActionCancel(message.id)}
                  disabled={status === 'loading'}
                  className="px-5 py-2 bg-red-100 text-red-700 rounded-xl text-base font-semibold hover:bg-red-200 disabled:opacity-50 min-h-[44px]"
                >
                  ❌ Hủy
                </button>
                <button
                  onClick={() => onActionConfirm && onActionConfirm(message.id, message.toolName, message.arguments)}
                  disabled={status === 'loading'}
                  className="px-5 py-2 bg-green-500 text-white rounded-xl text-base font-semibold hover:bg-green-600 disabled:opacity-50 min-h-[44px]"
                >
                  {status === 'loading' ? '⏳ Đang xử lý...' : '✅ Đồng ý'}
                </button>
              </div>
            </>
          )}
        </div>
        {isTTSSupported && (
          <button
            onClick={handleSpeak}
            className="mt-1 text-sm text-blue-500 hover:text-blue-700 px-2 py-1"
            aria-label="Đọc to"
          >
            🔊 Đọc
          </button>
        )}
      </div>
    );
  }
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ChatBubble.jsx
git commit -m "feat: add action message rendering to ChatBubble

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Update ChatWindow to pass action callbacks

**Files:**
- Modify: `frontend/src/components/ChatWindow.jsx`

- [ ] **Step 1: Accept and pass through new props**

Update the function signature to destructure `onActionConfirm` and `onActionCancel`, then pass them to `ChatBubble`:

```jsx
export default function ChatWindow({ messages, onSpeak, isTTSSupported, onActionConfirm, onActionCancel }) {
```

Update the ChatBubble usage inside the map:

```jsx
<ChatBubble
  key={msg.id}
  message={msg}
  onSpeak={onSpeak}
  isTTSSupported={isTTSSupported}
  onActionConfirm={onActionConfirm}
  onActionCancel={onActionCancel}
/>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatWindow.jsx
git commit -m "feat: pass action callbacks through ChatWindow

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Update App.jsx — replace modal with inline action messages

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Remove pendingAction state and ConfirmationDialog import**

Remove the `pendingAction` state line and its setter (line 19):
```jsx
// REMOVE:
const [pendingAction, setPendingAction] = useState(null);
```

Remove the ConfirmationDialog import (line 5):
```jsx
// REMOVE:
import ConfirmationDialog from './components/ConfirmationDialog';
```

- [ ] **Step 2: Replace handleSendTranscript action logic**

Replace the `pending_action` case in `handleSendTranscript` (lines 108-109) — instead of `setPendingAction(response.action)`, push an action message:

```jsx
} else if (response.type === 'pending_action') {
  setMessages((prev) => [
    ...prev,
    {
      id: nextId(),
      speaker: 'action',
      displayText: response.action.confirmationText,
      toolName: response.action.toolName,
      arguments: response.action.arguments,
      status: 'pending',
      result: null,
      language: 'vi',
      timestamp: new Date().toISOString(),
    },
  ]);
}
```

- [ ] **Step 3: Replace handleConfirmAction — operate on messages array**

Replace the entire `handleConfirmAction` callback (lines 129-165). The new version finds the action message by id, transitions it through loading → resolved:

```jsx
const handleActionConfirm = useCallback(async (msgId, toolName, args) => {
  setError(null);

  // Set loading
  setMessages((prev) =>
    prev.map((m) => (m.id === msgId ? { ...m, status: 'loading' } : m))
  );

  try {
    const result = await confirmAction(toolName, args);

    if (result.success) {
      // Update local state based on tool type
      if (toolName === 'book_boat_tour') {
        setTours((prev) => [...prev, result.savedItem]);
      } else if (toolName === 'add_guest_note') {
        setNotes((prev) => [...prev, result.savedItem]);
      } else if (toolName === 'set_reminder') {
        setReminders((prev) => [...prev, result.savedItem]);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
            : m
        )
      );
    } else {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: false, message: `❌ ${result.error || 'Hành động thất bại'}` } }
            : m
        )
      );
    }
  } catch (err) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, status: 'resolved', result: { success: false, message: `❌ Lỗi xác nhận: ${err.message}` } }
          : m
      )
    );
  } finally {
    setIsLoading(false);
  }
}, []);
```

- [ ] **Step 4: Replace handleCancelAction — operate on messages array**

Replace the entire `handleCancelAction` callback (lines 167-179):

```jsx
const handleActionCancel = useCallback((msgId) => {
  setMessages((prev) =>
    prev.map((m) =>
      m.id === msgId
        ? { ...m, status: 'resolved', result: { success: false, message: 'Đã hủy hành động.' } }
        : m
    )
  );
}, []);
```

- [ ] **Step 5: Remove ConfirmationDialog from JSX and wire new handlers**

Remove the `<ConfirmationDialog>` block from the JSX (lines 231-236):
```jsx
{/* REMOVE: */}
<ConfirmationDialog
  action={pendingAction}
  onConfirm={handleConfirmAction}
  onCancel={handleCancelAction}
  isLoading={isLoading}
/>
```

Update the `<ChatWindow>` JSX to pass the new callbacks (line 217):
```jsx
<ChatWindow
  messages={messages}
  onSpeak={handleSpeak}
  isTTSSupported={isTTSSupported}
  onActionConfirm={handleActionConfirm}
  onActionCancel={handleActionCancel}
/>
```

- [ ] **Step 6: Verify no remaining references to old symbols**

Run a grep to confirm no stale references:
```bash
grep -n "pendingAction\|ConfirmationDialog\|handleConfirmAction\|handleCancelAction" frontend/src/App.jsx
```

Expected: zero matches (or only the word "confirmAction" appears in the import from apiClient).

- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: replace modal confirmation with inline action cards in chat

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Smoke test — verify visually

**Files:**
- No changes — verification only

- [ ] **Step 1: Start the backend and frontend**

```bash
cd backend && node server.js &
cd frontend && npx vite --open
```

- [ ] **Step 2: Trigger a tool call and verify**

1. Click "Chủ nói" and say something that triggers a tool, e.g. "Đặt tour chợ nổi Cái Răng ngày mai lúc 5 giờ sáng cho 2 người"
2. Verify an amber-bordered action card appears in the chat (not a modal)
3. Click "❌ Hủy" — verify the card changes to "Đã hủy hành động."
4. Trigger another action and click "✅ Đồng ý" — verify the card shows the success result
5. Confirm the data appears in the Diary panel (click Nhật ký to check)

---

## Spec Coverage Checklist

| Requirement | Task |
|-------------|------|
| Action appears as chat bubble | Task 1 |
| Action card shows confirm/cancel buttons | Task 1 |
| Loading state disables buttons | Task 1, Task 3 |
| Resolved state shows result text | Task 1 |
| Confirm calls API and updates local state | Task 3 |
| Cancel resolves with cancel message | Task 3 |
| ConfirmationDialog no longer rendered | Task 3 |
| Backend unchanged | — (by design) |
