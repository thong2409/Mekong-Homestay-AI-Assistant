# Chat Config Tab — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Cấu hình" tab in the sidebar that shows editable metadata (name, guest info) for the currently active chat.

**Architecture:** New `PUT /api/chats/:id` backend endpoint for updating chat metadata. New `ChatConfigPanel` frontend component rendered in the Sidebar when the config tab is active. Data flows from App through Sidebar to ChatConfigPanel, with updates going back through apiClient to the backend.

**Tech Stack:** Express (backend), React (frontend), plain fetch (api client)

---

### Task 1: Backend — PUT /api/chats/:id endpoint

**Files:**
- Modify: `backend/routes/chats.js`

- [ ] **Step 1: Add PUT route handler**

Add this after the DELETE route (line 93), before `export { router as chatsRouter }`:

```js
// PUT /api/chats/:id — update chat metadata (name, guest)
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const chats = readJSON('chats/index.json');
  const idx = chats.findIndex((c) => c.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Chat not found' });
  }

  const chat = chats[idx];
  const { name, guest } = req.body || {};

  // Merge only provided fields
  if (name !== undefined) {
    chat.name = name;
  }
  if (guest !== undefined) {
    chat.guest = {
      name: guest.name ?? chat.guest?.name ?? '',
      from: guest.from ?? chat.guest?.from ?? '',
      trait: guest.trait ?? chat.guest?.trait ?? '',
    };
    // Remove empty guest if all fields blank
    if (!chat.guest.name && !chat.guest.from && !chat.guest.trait) {
      delete chat.guest;
    }
  }

  // Update lastModifiedAt (preserve lastMessageAt for message-only tracking)
  chat.lastModifiedAt = new Date().toISOString();

  chats[idx] = chat;
  writeJSON('chats/index.json', chats);

  res.json(chat);
});
```

- [ ] **Step 2: Verify endpoint works**

Run the backend and test manually:

```bash
# In terminal 1: start server
cd backend && node server.js

# In terminal 2: test the endpoint
curl -X PUT http://localhost:3001/api/chats/<existing-chat-id> \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Renamed","guest":{"name":"John","from":"USA","trait":"photographer"}}'
```

Expected: Returns the updated chat object with merged fields.

- [ ] **Step 3: Commit**

```bash
git add backend/routes/chats.js
git commit -m "feat: add PUT /api/chats/:id endpoint for updating chat metadata"
```

---

### Task 2: Frontend — apiClient updateChat function

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add updateChat function**

Add after the `deleteChat` function (line 125):

```js
export function updateChat(chatId, data) {
  return request(`/chats/${encodeURIComponent(chatId)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add updateChat to apiClient"
```

---

### Task 3: Frontend — ChatConfigPanel component

**Files:**
- Create: `frontend/src/components/ChatConfigPanel.jsx`

- [ ] **Step 1: Create ChatConfigPanel component**

```jsx
import { useState, useEffect } from 'react';

export default function ChatConfigPanel({ chat, onUpdateChat }) {
  const [name, setName] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestFrom, setGuestFrom] = useState('');
  const [guestTrait, setGuestTrait] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  // Sync local state when active chat changes
  useEffect(() => {
    if (chat) {
      setName(chat.name || '');
      setGuestName(chat.guest?.name || '');
      setGuestFrom(chat.guest?.from || '');
      setGuestTrait(chat.guest?.trait || '');
      setSaved(false);
      setError(null);
    } else {
      setName('');
      setGuestName('');
      setGuestFrom('');
      setGuestTrait('');
      setSaved(false);
      setError(null);
    }
  }, [chat?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!chat) return;
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const data = {
        name: name.trim() || 'New Chat',
        guest: {
          name: guestName.trim(),
          from: guestFrom.trim(),
          trait: guestTrait.trim(),
        },
      };
      // Remove empty guest if all blank
      if (!data.guest.name && !data.guest.from && !data.guest.trait) {
        delete data.guest;
      }

      await onUpdateChat(chat.id, data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // No chat selected
  if (!chat) {
    return (
      <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
        <div className="px-3 py-2 font-semibold text-sm text-gray-800 border-b border-gray-200">
          ⚙️ Cấu hình
        </div>
        <p className="text-xs text-gray-500 text-center mt-8 px-3">
          Chọn một chat để cấu hình
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
      <div className="px-3 py-2 font-semibold text-sm text-gray-800 border-b border-gray-200">
        ⚙️ Cấu hình
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {/* Chat name */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Tên chat
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                       focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
            placeholder="Nhập tên chat"
          />
        </div>

        {/* Guest info section */}
        <div>
          <div className="flex items-center gap-1 mb-2">
            <span className="text-xs">👤</span>
            <span className="text-xs font-medium text-gray-600">Thông tin khách</span>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Tên khách
              </label>
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
                placeholder="VD: John"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Quốc gia
              </label>
              <input
                type="text"
                value={guestFrom}
                onChange={(e) => setGuestFrom(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
                placeholder="VD: Mỹ"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Đặc điểm
              </label>
              <textarea
                value={guestTrait}
                onChange={(e) => setGuestTrait(e.target.value)}
                rows={3}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400
                           resize-none"
                placeholder="VD: thích chụp ảnh, đi cùng vợ"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer: save button + status */}
      <div className="px-3 py-3 border-t border-gray-200">
        {error && (
          <p className="text-xs text-red-500 mb-2">{error}</p>
        )}
        {saved && (
          <p className="text-xs text-green-600 mb-2">✅ Đã lưu</p>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-2 px-3 bg-green-500 text-white rounded-lg text-sm font-medium
                     hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                     min-h-[40px]"
        >
          {saving ? 'Đang lưu...' : '💾 Lưu'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatConfigPanel.jsx
git commit -m "feat: add ChatConfigPanel component for editing chat metadata"
```

---

### Task 4: Frontend — Add config tab to SidebarTabs

**Files:**
- Modify: `frontend/src/components/SidebarTabs.jsx`

- [ ] **Step 1: Add config tab**

Change the `tabs` array in `SidebarTabs.jsx` (line 2-6). Add `config` tab between `chats` and `operations`:

```jsx
const tabs = [
  { key: 'chats', icon: '💬', label: 'Chats' },
  { key: 'config', icon: '⚙️', label: 'Cấu hình' },
  { key: 'operations', icon: '⚙️', label: 'Vận hành' },
  { key: 'calendar', icon: '📅', label: 'Lịch' },
  { key: 'tour', icon: '🚣', label: 'Tour Sông Nước' },
];
```

Note: Now that we have two tabs with the ⚙️ icon (config and operations), change the operations icon to differentiate. Let's use 🏨 for operations:

```jsx
const tabs = [
  { key: 'chats', icon: '💬', label: 'Chats' },
  { key: 'config', icon: '⚙️', label: 'Cấu hình' },
  { key: 'operations', icon: '🏨', label: 'Vận hành' },
  { key: 'calendar', icon: '📅', label: 'Lịch' },
  { key: 'tour', icon: '🚣', label: 'Tour Sông Nước' },
];
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/SidebarTabs.jsx
git commit -m "feat: add config tab to SidebarTabs"
```

---

### Task 5: Frontend — Wire Sidebar to render ChatConfigPanel

**Files:**
- Modify: `frontend/src/components/Sidebar.jsx`

- [ ] **Step 1: Import ChatConfigPanel and add rendering logic**

The current Sidebar (shown below) only renders `ChatsPanel` when `activeTab === 'chats'`:

```jsx
import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';

export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
}) {
  const panelWidth = 240;

  return (
    <div className="flex h-full flex-shrink-0">
      <SidebarTabs activeTab={activeTab} onTabChange={onTabChange} />

      {activeTab === 'chats' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatsPanel
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={onSelectChat}
            onCreateChat={onCreateChat}
            onDeleteChat={onDeleteChat}
          />
        </div>
      )}
    </div>
  );
}
```

Replace the entire file with:

```jsx
import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';
import ChatConfigPanel from './ChatConfigPanel';

export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
  onUpdateChat,
}) {
  const panelWidth = 240;
  const activeChat = activeChatId ? chats.find((c) => c.id === activeChatId) || null : null;

  return (
    <div className="flex h-full flex-shrink-0">
      <SidebarTabs activeTab={activeTab} onTabChange={onTabChange} />

      {activeTab === 'chats' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatsPanel
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={onSelectChat}
            onCreateChat={onCreateChat}
            onDeleteChat={onDeleteChat}
          />
        </div>
      )}

      {activeTab === 'config' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatConfigPanel
            chat={activeChat}
            onUpdateChat={onUpdateChat}
          />
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/Sidebar.jsx
git commit -m "feat: render ChatConfigPanel when config tab is active"
```

---

### Task 6: Frontend — Wire App.jsx with handleUpdateChat

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add import for updateChat**

On line 15, add `updateChat` to the import from apiClient:

```js
import { apiUrl, sendChatMessage, sendChatMessageWithSkipCorrection, sendAssistantMessage, sendAssistantMessageWithSkipCorrection, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, updateChat, fetchRooms, fetchMarketTours, fetchLunchOrders, resetSampleData } from './services/apiClient';
```

- [ ] **Step 2: Add handleUpdateChat callback**

Add after `handleDeleteChat` (line 188), before the `// Float chat management` comment:

```js
const handleUpdateChat = useCallback(async (chatId, data) => {
  const updated = await updateChat(chatId, data);
  setChats((prev) => prev.map((c) => (c.id === chatId ? updated : c)));
}, []);
```

- [ ] **Step 3: Pass onUpdateChat to Sidebar**

On the Sidebar JSX (line 1092-1100), add the `onUpdateChat` prop:

```jsx
<Sidebar
  activeTab={activeTab}
  onTabChange={setActiveTab}
  chats={chats}
  activeChatId={activeChatId}
  onSelectChat={handleSelectChat}
  onCreateChat={handleCreateChat}
  onDeleteChat={handleDeleteChat}
  onUpdateChat={handleUpdateChat}
/>
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add handleUpdateChat callback and wire to Sidebar"
```

---

### Task 7: End-to-end verification

- [ ] **Step 1: Start backend and verify**

```bash
cd backend && node server.js
```

Expected: Server starts without errors on port 3001.

- [ ] **Step 2: Start frontend and verify**

```bash
cd frontend && npm run dev
```

Expected: Dev server starts, app loads in browser.

- [ ] **Step 3: Manual test checklist**

1. Open app in browser
2. Click tab "⚙️ Cấu hình" — should show "Chọn một chat để cấu hình"
3. Click tab "💬 Chats" — select a chat
4. Click tab "⚙️ Cấu hình" — should show form with chat name and guest info filled in
5. Edit chat name, click "💾 Lưu" — should show "✅ Đã lưu"
6. Switch back to Chats tab — chat name in list should be updated
7. Edit guest fields, click "💾 Lưu" — should persist
8. Refresh page — changes should still be there (persisted in index.json)

- [ ] **Step 4: Test error handling**

Stop the backend server, try to save — should show error message in red.

- [ ] **Step 5: Commit any fixes if needed**

```bash
git add -A
git commit -m "chore: final verification tweaks"
```
