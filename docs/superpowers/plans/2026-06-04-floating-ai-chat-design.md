# Floating AI Chat Button — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách trợ lý AI thành float button + popup chat widget ở góc dưới phải, dùng session riêng biệt với UI dịch thuật.

**Architecture:** Tạo 1 component mới `FloatingChat.jsx` (FloatButton + ChatPopup), sửa `App.jsx` để thêm float chat state + callbacks. Float chat dùng `floatChatId` và `floatMessages` riêng, không chia sẻ với `activeChatId`/`messagesByChat` của UI dịch. Reuse `ChatWindow` và `ChatBubble` không cần sửa.

**Tech Stack:** React 18 + Vite + Tailwind CSS

---

## File Structure

### Create
| File | Responsibility |
|------|---------------|
| `frontend/src/components/FloatingChat.jsx` | Float button + popup chat widget (header, body, input) |

### Modify
| File | Change |
|------|--------|
| `frontend/src/App.jsx` | Add float chat state, callbacks, and `<FloatingChat>` to layout |

### Unchanged (reused)
- `frontend/src/components/ChatWindow.jsx` — reused in popup body
- `frontend/src/components/ChatBubble.jsx` — reused for message rendering
- `frontend/src/components/RecordingArea.jsx` — stays in tab Chats only
- `frontend/src/components/DebugInput.jsx` — stays in tab Chats only
- `frontend/src/components/Sidebar.jsx` — no change
- `frontend/src/components/ChatsPanel.jsx` — no change (shows translation chats only)
- `frontend/src/services/apiClient.js` — no change needed

---

### Task 1: Create `FloatingChat.jsx` component

**Files:**
- Create: `frontend/src/components/FloatingChat.jsx`

- [ ] **Step 1: Write the FloatingChat component**

```jsx
import { useState, useRef, useEffect } from 'react';
import ChatWindow from './ChatWindow';

export default function FloatingChat({
  isOpen,
  onToggle,
  messages,
  onSend,
  isLoading,
  floatChatId,
  onCreateChat,
  onActionConfirm,
  onActionCancel,
  isTTSSupported,
  onSpeak,
  error,
  onDismissError,
}) {
  const [inputText, setInputText] = useState('');
  const inputRef = useRef(null);

  // Focus input when popup opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text || isLoading) return;
    setInputText('');
    onSend(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Float Button */}
      <button
        onClick={onToggle}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-green-500 text-white
                    shadow-lg hover:bg-green-600 transition-all duration-200
                    flex items-center justify-center text-2xl
                    ${isOpen ? 'rotate-45 scale-90' : 'scale-100'}`}
        aria-label={isOpen ? 'Đóng trợ lý AI' : 'Mở trợ lý AI'}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {/* Chat Popup */}
      {isOpen && (
        <div
          className="fixed bottom-20 right-6 z-50 w-96 h-[32rem] bg-white rounded-xl
                     shadow-2xl border border-gray-200 flex flex-col overflow-hidden
                     animate-[slideUp_0.2s_ease-out]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-green-50 border-b border-gray-200">
            <h2 className="text-lg font-bold text-green-800">🤖 Trợ lý AI</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={onCreateChat}
                disabled={isLoading}
                className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Tạo chat mới"
                title="Tạo chat mới"
              >
                + Mới
              </button>
              <button
                onClick={onToggle}
                className="px-2 py-1 text-sm text-gray-500 hover:bg-gray-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mx-3 mt-2 p-2 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
              <span className="text-sm text-red-700 truncate mr-2">{error}</span>
              <button
                onClick={onDismissError}
                className="text-red-500 hover:text-red-700 text-sm flex-shrink-0"
              >
                ✕
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-hidden">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-400 p-6 text-center">
                <div>
                  <p className="text-4xl mb-3">🤖</p>
                  <p className="text-base">Chào bạn! Tôi là trợ lý AI.</p>
                  <p className="text-sm mt-1">Hãy hỏi tôi bất cứ điều gì.</p>
                </div>
              </div>
            ) : (
              <ChatWindow
                messages={messages}
                onSpeak={onSpeak}
                isTTSSupported={isTTSSupported}
                onActionConfirm={onActionConfirm}
                onActionCancel={onActionCancel}
              />
            )}
          </div>

          {/* Input Area */}
          <div className="p-3 border-t border-gray-200 bg-gray-50">
            {/* Loading indicator */}
            {isLoading && (
              <div className="mb-2 text-center text-blue-600 text-sm">⏳ Đang xử lý...</div>
            )}
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isLoading ? 'Đang xử lý...' : 'Nhập tin nhắn...'}
                disabled={isLoading}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-base
                           focus:outline-none focus:ring-2 focus:ring-green-400
                           disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSend}
                disabled={!inputText.trim() || isLoading}
                className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold
                           hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed
                           transition-colors min-h-[40px]"
              >
                Gửi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-up animation */}
      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
```

- [ ] **Step 2: Verify the file was created**

```
frontend/src/components/FloatingChat.jsx should exist
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/FloatingChat.jsx
git commit -m "feat: add FloatingChat component with float button + popup"

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
```

---

### Task 2: Add float chat state and callbacks to `App.jsx`

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add import for FloatingChat at top of App.jsx**

Add this import after the existing imports (at line 12, after `import TourModeView from './components/TourModeView';`):

```jsx
import FloatingChat from './components/FloatingChat';
```

- [ ] **Step 2: Add float chat state variables**

Add these 5 state lines after the existing `useState` declarations (after line 67 `const [correctionPreview, setCorrectionPreview] = useState(null);`):

```jsx
// Float AI Chat state
const [floatChatId, setFloatChatId] = useState(null);
const [floatMessages, setFloatMessages] = useState([]);
const [floatOpen, setFloatOpen] = useState(false);
const [floatLoading, setFloatLoading] = useState(false);
const [floatError, setFloatError] = useState(null);
```

- [ ] **Step 3: Add float chat callbacks**

Add these callbacks after `handleDeleteChat` (after line 175) and before `handleSendTranscript`:

```jsx
// Float chat management
const handleFloatCreateChat = useCallback(async () => {
  try {
    const newChat = await createChat();
    setFloatChatId(newChat.id);
    setFloatMessages([]);
    setFloatError(null);
  } catch (err) {
    setFloatError(`Lỗi tạo chat: ${err.message}`);
  }
}, []);

const handleFloatToggle = useCallback(() => {
  setFloatOpen((prev) => !prev);
}, []);

const handleFloatSend = useCallback(async (text) => {
  if (!text.trim()) return;
  setFloatLoading(true);
  setFloatError(null);

  // Auto-create chat if none exists
  let chatId = floatChatId;
  if (!chatId) {
    try {
      const newChat = await createChat();
      chatId = newChat.id;
      setFloatChatId(newChat.id);
    } catch (err) {
      setFloatError(`Lỗi tạo chat: ${err.message}`);
      setFloatLoading(false);
      return;
    }
  }

  // Add user message immediately
  const userMsg = {
    id: nextId(),
    speaker: 'host',
    displayText: text,
    language: 'vi',
    timestamp: new Date().toISOString(),
  };

  setFloatMessages((prev) => [...prev, userMsg]);

  try {
    const context = buildConversationContext(floatMessages);

    const response = await sendChatMessage('host', text, context, chatId);

    if (response.type === 'message') {
      const speech = speechForResponse(response);
      setFloatMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          speaker: response.speaker || 'assistant',
          displayText: response.text,
          language: response.language || 'vi',
          speech,
          timestamp: new Date().toISOString(),
        },
      ]);
      // Auto-speak for accessibility
      if (isTTSSupported && response.text) {
        speak(response.text, speech);
      }
    } else if (response.type === 'pending_action') {
      const speech = speechForAction(response.action);
      setFloatMessages((prev) => [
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
          speech,
          timestamp: new Date().toISOString(),
        },
      ]);
      if (isTTSSupported && response.action.confirmationText) {
        speak(response.action.confirmationText, speech);
      }
    } else if (response.type === 'clarification') {
      const speech = speechForResponse({ ...response, language: 'vi' });
      setFloatMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          speaker: 'system',
          displayText: response.text,
          language: 'vi',
          speech,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  } catch (err) {
    setFloatError(`Lỗi: ${err.message}`);
  } finally {
    setFloatLoading(false);
  }
}, [floatChatId, floatMessages, speak, isTTSSupported]);

const handleFloatActionConfirm = useCallback(async (msgId, toolName, args) => {
  setFloatError(null);

  setFloatMessages((prev) =>
    prev.map((m) =>
      m.id === msgId ? { ...m, status: 'loading' } : m
    )
  );

  try {
    const result = await confirmAction(toolName, args, floatChatId);
    const speech = result.speech || speechForAction();

    if (result.success) {
      // Update app-level data based on tool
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

      setFloatMessages((prev) =>
        prev
          .map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          )
          .concat(
            result.chatMessage ? [result.chatMessage] : []
          )
      );
      if (isTTSSupported && result.message) {
        speak(`✅ ${result.message}`, speech);
      }
    } else {
      setFloatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: false, message: `❌ ${result.error || 'Hành động thất bại'}` } }
            : m
        )
      );
      if (isTTSSupported) {
        speak(result.error || 'Hành động thất bại', speech);
      }
    }
  } catch (err) {
    setFloatMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, status: 'resolved', result: { success: false, message: `❌ Lỗi xác nhận: ${err.message}` } }
          : m
      )
    );
    if (isTTSSupported) {
      speak(`Lỗi xác nhận: ${err.message}`, speechForAction());
    }
  }
}, [floatChatId, speak, isTTSSupported]);

const handleFloatActionCancel = useCallback((msgId) => {
  setFloatMessages((prev) =>
    prev.map((m) =>
      m.id === msgId
        ? { ...m, status: 'resolved', result: { success: false, message: 'Đã hủy hành động.' } }
        : m
    )
  );
}, []);
```

- [ ] **Step 4: Add `<FloatingChat>` component to JSX**

Add this line right before the closing `</div>` of the root container (before line 741 `</div>` which closes the `<div className="flex h-screen max-w-5xl mx-auto bg-gray-50">`):

```jsx
      <FloatingChat
        isOpen={floatOpen}
        onToggle={handleFloatToggle}
        messages={floatMessages}
        onSend={handleFloatSend}
        isLoading={floatLoading}
        floatChatId={floatChatId}
        onCreateChat={handleFloatCreateChat}
        onActionConfirm={handleFloatActionConfirm}
        onActionCancel={handleFloatActionCancel}
        isTTSSupported={isTTSSupported}
        onSpeak={handleSpeak}
        error={floatError}
        onDismissError={() => setFloatError(null)}
      />
```

Place it after the `</div>` that closes the main content area (after `<ErrorBanner error={error} onDismiss={() => setError(null)} />` and its parent `</div>`, and before the final root `</div>`). The exact insertion point is after line 740 `</div>` (closing of `<div className="flex flex-col flex-1 min-w-0">`) and before line 741 `</div>` (closing of the root flex container).

- [ ] **Step 5: Verify the file imports look correct**

Open `App.jsx` and verify:
- `FloatingChat` is imported at the top
- All new callbacks use only functions already in scope (`nextId`, `buildConversationContext`, `sendChatMessage`, `speechForResponse`, `speechForAction`, `confirmAction`, `createChat`)
- The JSX structure is valid (FloatingChat is inside the root div but outside the main content div)

- [ ] **Step 6: Check for build errors**

```bash
cd frontend && npx vite build
```

Expected: Build succeeds with no errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: integrate FloatingChat into App with separate float chat state"

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
```

---

### Task 3: Manual verification checklist

**Test:**
- Modify: None (verification only)

- [ ] **Step 1: Start the dev server**

```bash
cd frontend && npx vite
```

Expected: Dev server starts on localhost:5173

- [ ] **Step 2: Verify float button appears on all tabs**

Open app in browser:
- [ ] Float button (💬) visible at bottom-right corner
- [ ] Click Chats tab → button still visible
- [ ] Click Vận hành tab → button still visible
- [ ] Click Lịch tab → button still visible
- [ ] Click Tour tab → button still visible

- [ ] **Step 3: Verify popup behavior**

- [ ] Click float button → popup opens with "🤖 Trợ lý AI" header
- [ ] Empty state shows: "Chào bạn! Tôi là trợ lý AI. Hãy hỏi tôi bất cứ điều gì."
- [ ] Type text + Enter → message sends, input clears
- [ ] Click "Gửi" button → message sends
- [ ] Click float button again → popup closes (button shows ✕ when open)
- [ ] Click "✕" in header → popup closes

- [ ] **Step 4: Verify AI chat works**

- [ ] Send a message like "Xin chào" → AI responds in popup
- [ ] AI response shows 🔊 Đọc button (if TTS supported)
- [ ] Send a message that triggers an action (e.g. "đặt tour") → action card shows Confirm/Cancel

- [ ] **Step 5: Verify translation UI still works**

- [ ] Switch to Chats tab → translation UI works normally
- [ ] "Chủ nói" / "Guest speaks" buttons still functional
- [ ] Translation chat list in sidebar still works
- [ ] Float chat session does NOT appear in ChatsPanel sidebar

- [ ] **Step 6: Verify new chat button in float popup**

- [ ] Click "+ Mới" in popup header → creates new empty session
- [ ] Previous messages cleared
- [ ] New messages go to new session

- [ ] **Step 7: Stop dev server and commit if all checks pass**

```
All manual checks passed — no code changes needed.
```
