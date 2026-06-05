# Agent Chat History Separation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách biệt lịch sử chat AI agent khỏi chat dịch thuật: backend thêm trường `type`, frontend thêm view lịch sử toggle trong FloatingChat, lọc ChatsPanel sidebar chỉ hiện chat dịch thuật.

**Architecture:** Thêm field `type: 'translation' | 'assistant'` vào metadata chat trong `index.json`. Backend filter qua query param `?type=`. Frontend: FloatingChat có 2 view (chat/lịch sử) chuyển đổi qua nút toggle; ChatsPanel gọi API với `?type=translation` để loại bỏ chat assistant.

**Tech Stack:** Node.js/Express (backend), React 18 + Tailwind CSS (frontend)

---

### Task 1: Backend — Add `type` field to assistant route's `ensureChat()`

**Files:**
- Modify: `backend/routes/assistant.js:76-105`

- [ ] **Step 1: Add `type: 'assistant'` to the new chat object in `ensureChat()`**

In `backend/routes/assistant.js`, find the `ensureChat` function (lines 76-105). Add `type: 'assistant'` to the `newChat` object literal:

```js
function ensureChat(chatId, text) {
  const chats = readJSON('chats/index.json');
  const now = new Date().toISOString();

  if (chatId) {
    const existing = chats.find((c) => c.id === chatId);
    if (existing) {
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        existing.name = clean;
        writeJSON('chats/index.json', chats);
      }
      return existing;
    }
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  const id = uuidv4();
  const cleanName = text && text.trim() ? text.trim().slice(0, 40) : '';
  const newChat = {
    id,
    name: cleanName || 'New Chat',
    createdAt: now,
    lastMessageAt: now,
    type: 'assistant',
  };
  chats.push(newChat);
  writeJSON('chats/index.json', chats);
  writeJSON(`chats/chat-${id}.json`, []);
  return newChat;
}
```

- [ ] **Step 2: Run existing tests to verify nothing is broken**

```bash
cd backend && npx jest tests/assistant.test.js --no-coverage
```
Expected: All existing tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/routes/assistant.js
git commit -m "feat: add type='assistant' to chat metadata in assistant ensureChat"
```

---

### Task 2: Backend — Add `type` field to chat route's `ensureChat()` and `POST /api/chats`

**Files:**
- Modify: `backend/routes/chat.js:241-274`
- Modify: `backend/routes/chats.js:17-38`

- [ ] **Step 1: Add `type: 'translation'` to `ensureChat()` in `chat.js`**

In `backend/routes/chat.js`, add `type: 'translation'` to the `newChat` object in `ensureChat()` (line 265):

```js
  const id = uuidv4();
  const cleanName = text && text.trim() ? text.trim().slice(0, 40) : '';
  const newChat = {
    id,
    name: cleanName && !hasEncodingIssues(cleanName) ? cleanName : 'New Chat',
    createdAt: now,
    lastMessageAt: now,
    type: 'translation',
  };
```

- [ ] **Step 2: Add `type: 'translation'` to `POST /api/chats` in `chats.js`**

In `backend/routes/chats.js`, add `type: 'translation'` to the `chat` object in the `POST /` handler (line 23):

```js
  const chat = {
    id,
    name: 'New Chat',
    createdAt: now,
    lastMessageAt: now,
    type: 'translation',
  };
```

- [ ] **Step 3: Run existing tests**

```bash
cd backend && npx jest tests/ --no-coverage
```
Expected: All existing tests pass.

- [ ] **Step 4: Commit**

```bash
git add backend/routes/chat.js backend/routes/chats.js
git commit -m "feat: add type='translation' to chat metadata in chat and chats routes"
```

---

### Task 3: Backend — Add `type` filter to `GET /api/chats`

**Files:**
- Modify: `backend/routes/chats.js:9-15`

- [ ] **Step 1: Add query parameter filtering to `GET /` handler**

Replace the `GET /` handler in `backend/routes/chats.js`:

```js
// GET /api/chats — list all chats (metadata only), optional ?type= filter
router.get('/', (req, res) => {
  let chats = readJSON('chats/index.json');

  // Filter by type if query param provided; fallback 'translation' for legacy data
  if (req.query.type) {
    chats = chats.filter((c) => (c.type || 'translation') === req.query.type);
  }

  // Sort by lastMessageAt descending (newest first)
  const sorted = [...chats].sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  res.json(sorted);
});
```

- [ ] **Step 2: Manually verify the filter works**

Start the backend server and test with curl:

```bash
# Should return only chats with type=assistant
curl -s http://localhost:3001/api/chats?type=assistant | head -c 500

# Should return only chats with type=translation (including legacy without type)
curl -s http://localhost:3001/api/chats?type=translation | head -c 500

# Should return all chats (backward compat)
curl -s http://localhost:3001/api/chats | head -c 500
```

- [ ] **Step 3: Commit**

```bash
git add backend/routes/chats.js
git commit -m "feat: add ?type= query filter to GET /api/chats"
```

---

### Task 4: Frontend — Update `fetchChats()` in apiClient to support type parameter

**Files:**
- Modify: `frontend/src/services/apiClient.js:101-104`

- [ ] **Step 1: Add optional `type` parameter to `fetchChats()`**

Replace the `fetchChats` function:

```js
export function fetchChats(type) {
  const query = type ? `?type=${encodeURIComponent(type)}` : '';
  return request(`/chats${query}`);
}
```

- [ ] **Step 2: Verify the build compiles**

```bash
cd frontend && npx vite build --logLevel error
```
Expected: Build succeeds without errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add optional type parameter to fetchChats()"
```

---

### Task 5: Frontend — Filter ChatsPanel sidebar to only show translation chats

**Files:**
- Modify: `frontend/src/App.jsx:93-99`

- [ ] **Step 1: Pass `'translation'` to `fetchChats()` in the `loadData` effect**

In `App.jsx`, change the `loadData` function inside the mount effect. On line 99, change `fetchChats()` to `fetchChats('translation')`:

```js
  useEffect(() => {
    async function loadData() {
      try {
        const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
          fetch(apiUrl('/tours')),
          fetch(apiUrl('/notes')),
          fetch(apiUrl('/reminders')),
          fetchChats('translation'),
        ]);
        // ... rest unchanged
```

- [ ] **Step 2: Verify build**

```bash
cd frontend && npx vite build --logLevel error
```
Expected: Build succeeds without errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: filter sidebar ChatsPanel to only show translation chats"
```

---

### Task 6: Frontend — Add history view state and handlers to App.jsx

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add new state variables for floating history**

In `App.jsx`, after line 76 (`const [floatCorrectionPreview, setFloatCorrectionPreview] = useState(null);`), add:

```js
  // Float AI Chat history
  const [floatHistoryView, setFloatHistoryView] = useState(false);
  const [assistantChats, setAssistantChats] = useState([]);
```

- [ ] **Step 2: Add `loadAssistantChats` function**

Add after the `handleFloatDismissCorrection` callback (around line 448):

```js
  const loadAssistantChats = useCallback(async () => {
    try {
      const data = await fetchChats('assistant');
      setAssistantChats(data);
    } catch (err) {
      setFloatError(`Lỗi tải lịch sử: ${err.message}`);
    }
  }, []);
```

Make sure `fetchChats` is already imported at the top of App.jsx (line 15). It already is.

- [ ] **Step 3: Add `handleFloatOpenHistory` callback**

Add after `loadAssistantChats`:

```js
  const handleFloatOpenHistory = useCallback(async () => {
    setFloatHistoryView(true);
    setFloatError(null);
    await loadAssistantChats();
  }, [loadAssistantChats]);
```

- [ ] **Step 4: Add `handleFloatCloseHistory` callback**

Add after `handleFloatOpenHistory`:

```js
  const handleFloatCloseHistory = useCallback(() => {
    setFloatHistoryView(false);
    setAssistantChats([]);
  }, []);
```

- [ ] **Step 5: Add `handleFloatSelectHistoryChat` callback**

Add after `handleFloatCloseHistory`:

```js
  const handleFloatSelectHistoryChat = useCallback(async (chatId) => {
    try {
      const msgs = await fetchChatMessages(chatId);
      setFloatChatId(chatId);
      setFloatMessages(msgs);
      setFloatHistoryView(false);
      setAssistantChats([]);
    } catch (err) {
      setFloatError(`Lỗi tải chat: ${err.message}`);
    }
  }, []);
```

Make sure `fetchChatMessages` is imported (it already is at line 15).

- [ ] **Step 6: Add `handleFloatDeleteHistoryChat` callback**

Add after `handleFloatSelectHistoryChat`:

```js
  const handleFloatDeleteHistoryChat = useCallback(async (chatId) => {
    // If deleting the currently active float chat, reset it
    if (chatId === floatChatId) {
      setFloatChatId(null);
      setFloatMessages([]);
    }
    try {
      await deleteChat(chatId);
      setAssistantChats((prev) => prev.filter((c) => c.id !== chatId));
    } catch (err) {
      setFloatError(`Lỗi xóa chat: ${err.message}`);
    }
  }, [floatChatId]);
```

Make sure `deleteChat` is imported (it already is at line 15).

- [ ] **Step 7: Pass new props to FloatingChat component**

Update the `<FloatingChat` JSX (around lines 1092-1113) to include the new props. Add these lines before the closing `/>`:

```jsx
      <FloatingChat
        isOpen={floatOpen}
        onToggle={handleFloatToggle}
        messages={floatMessages}
        onSend={handleFloatSend}
        onSendCorrected={handleFloatSendCorrected}
        isLoading={floatLoading}
        onCreateChat={handleFloatCreateChat}
        onActionConfirm={handleFloatActionConfirm}
        onActionCancel={handleFloatActionCancel}
        isTTSSupported={isTTSSupported}
        onSpeak={handleSpeak}
        isSTTSupported={isSTTSupported}
        isRecording={floatIsRecording}
        transcript={floatTranscript}
        onStartRecording={handleFloatStartRecording}
        onStopRecording={handleFloatStopRecording}
        correctionPreview={floatCorrectionPreview}
        onDismissPreview={handleFloatDismissCorrection}
        error={floatError}
        onDismissError={handleFloatDismissError}
        historyView={floatHistoryView}
        assistantChats={assistantChats}
        onOpenHistory={handleFloatOpenHistory}
        onCloseHistory={handleFloatCloseHistory}
        onSelectHistoryChat={handleFloatSelectHistoryChat}
        onDeleteHistoryChat={handleFloatDeleteHistoryChat}
      />
```

- [ ] **Step 8: Verify build**

```bash
cd frontend && npx vite build --logLevel error
```
Expected: Build succeeds without errors.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add floating history state, callbacks, and props to App"
```

---

### Task 7: Frontend — Add history view UI to FloatingChat component

**Files:**
- Modify: `frontend/src/components/FloatingChat.jsx`

- [ ] **Step 1: Destructure new props**

In the function signature (line 4), add the new props to the destructuring:

```jsx
export default function FloatingChat({
  isOpen,
  onToggle,
  messages,
  onSend,
  onSendCorrected,
  isLoading,
  onCreateChat,
  onActionConfirm,
  onActionCancel,
  isTTSSupported,
  onSpeak,
  isSTTSupported,
  isRecording,
  transcript,
  onStartRecording,
  onStopRecording,
  correctionPreview,
  onDismissPreview,
  error,
  onDismissError,
  historyView,
  assistantChats,
  onOpenHistory,
  onCloseHistory,
  onSelectHistoryChat,
  onDeleteHistoryChat,
}) {
```

- [ ] **Step 2: Add a `formatRelativeTime` helper function**

Add before the `return` statement (before line 78):

```js
  function formatRelativeTime(isoString) {
    const now = new Date();
    const date = new Date(isoString);
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Vừa xong';
    if (diffMins < 60) return `${diffMins} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays === 1) return 'Hôm qua';
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return date.toLocaleDateString('vi-VN');
  }
```

- [ ] **Step 3: Add history toggle button to chat header**

In the chat view header (around line 100-121), add the history button before the "+ Mới" button:

```jsx
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-green-50 border-b border-gray-200">
            <h2 className="text-lg font-bold text-green-800">🤖 Trợ lý AI</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={onOpenHistory}
                disabled={isLoading}
                className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Lịch sử chat"
                title="Lịch sử chat"
              >
                🕐
              </button>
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
```

- [ ] **Step 4: Add conditional rendering — History View vs Chat View**

Replace the entire content area between the header and the input area (from `{/* Error Banner */}` through `{/* Input Area */}`) with a conditional that switches between the two views.

The key change: wrap the existing chat content (error banner, correction preview, messages, input) in `{!historyView && (...)}` and add the history view in `{historyView && (...)}`.

After the header `</div>`, add:

```jsx
          {/* History View */}
          {historyView && (
            <>
              <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-700">🕐 Lịch sử chat</h3>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      onCloseHistory();
                      onCreateChat();
                    }}
                    className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                               transition-colors"
                    title="Tạo chat mới"
                  >
                    + Mới
                  </button>
                  <button
                    onClick={onCloseHistory}
                    className="px-2 py-1 text-sm text-gray-500 hover:bg-gray-200 rounded-lg
                               transition-colors"
                    aria-label="Đóng lịch sử"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {assistantChats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 px-4">
                    <p className="text-lg mb-2">🕐</p>
                    <p className="text-sm text-center">Chưa có chat nào</p>
                    <button
                      onClick={() => {
                        onCloseHistory();
                        onCreateChat();
                      }}
                      className="mt-3 px-4 py-2 bg-green-500 text-white text-sm rounded-lg
                                 hover:bg-green-600 transition-colors"
                    >
                      Tạo chat mới
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {assistantChats.map((chat) => (
                      <div
                        key={chat.id}
                        className="flex items-center justify-between px-4 py-3 hover:bg-gray-50
                                   transition-colors cursor-pointer group"
                      >
                        <div
                          className="flex-1 min-w-0 mr-2"
                          onClick={() => onSelectHistoryChat(chat.id)}
                        >
                          <p className="text-sm font-medium text-gray-800 truncate">
                            {chat.name || 'New Chat'}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {formatRelativeTime(chat.lastMessageAt)}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('Xóa chat này?')) {
                              onDeleteHistoryChat(chat.id);
                            }
                          }}
                          className="opacity-0 group-hover:opacity-100 px-2 py-1 text-sm
                                     text-red-500 hover:bg-red-50 rounded transition-all"
                          aria-label="Xóa chat"
                          title="Xóa chat"
                        >
                          🗑
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-gray-200 bg-gray-50">
                <p className="text-center text-xs text-gray-400">
                  Chọn một chat để tiếp tục hoặc tạo chat mới
                </p>
              </div>
            </>
          )}

          {/* Chat View (default) */}
          {!historyView && (
            <>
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
              {/* ... rest of correction preview, messages, input area exactly as before ... */}
            </>
          )}
```

- [ ] **Step 5: Ensure the closing structure is correct**

The existing error banner, correction preview, messages div, and input area must all be wrapped inside `{!historyView && ( <> ... </> )}`. The closing `</div>` for the popup and closing fragment remain unchanged.

The full structure should be:

```
<div className="fixed bottom-20 right-6 ...">  ← popup container
  {/* Header (shared, always visible) */}
  {historyView && (<>...history content...</>)}
  {!historyView && (<>
    {/* Error Banner */}
    {/* Correction Preview */}
    {/* Messages (ChatWindow) */}
    {/* Input Area */}
  </>)}
</div>
```

- [ ] **Step 6: Verify build**

```bash
cd frontend && npx vite build --logLevel error
```
Expected: Build succeeds without errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/FloatingChat.jsx
git commit -m "feat: add history view toggle to FloatingChat"
```

---

### Task 8: Integration smoke test and final verification

- [ ] **Step 1: Start the full app and verify behavior manually**

Start backend and frontend:
```bash
# Terminal 1
cd backend && node server.js
# Terminal 2
cd frontend && npx vite
```

Verify these behaviors:
1. Open FloatingChat → chat view mặc định hiển thị bình thường
2. Bấm nút 🕐 lịch sử → hiển thị view lịch sử (có thể rỗng nếu chưa có chat assistant)
3. Trong FloatingChat, gửi một message → chat mới tạo, response hiển thị
4. Bấm 🕐 lần nữa → thấy chat vừa tạo trong danh sách lịch sử
5. Bấm vào chat đó → load messages, quay về view chat
6. Sidebar ChatsPanel → KHÔNG hiển thị chat vừa tạo từ FloatingChat
7. Tạo chat dịch thuật bình thường → vẫn hiển thị trong sidebar
8. Xóa một chat từ lịch sử → xóa thành công, không còn trong danh sách

- [ ] **Step 2: Run existing backend tests**

```bash
cd backend && npx jest tests/ --no-coverage
```
Expected: All existing tests pass.

- [ ] **Step 3: Commit any final fixes if needed, then push**

```bash
git add -A
git commit -m "chore: integration verification for agent chat history separation"
```
