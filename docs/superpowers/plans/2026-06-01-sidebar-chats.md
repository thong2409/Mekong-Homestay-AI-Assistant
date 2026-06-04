# Sidebar with Chats & Vận Hành Tabs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a left sidebar with Chats (chat history, create, switch, delete) and Vận Hành (blank placeholder) tabs, with multi-chat persistence via JSON files on the backend.

**Architecture:** New backend route `backend/routes/chats.js` provides CRUD for multiple chats stored as one-JSON-file-per-chat under `backend/data/chats/`. Five new React components form the sidebar UI. App.jsx gains multi-chat state (`chats`, `activeChatId`, `messagesByChat`, `activeTab`) while ChatWindow narrows to showing only the active chat's messages.

**Tech Stack:** React 18, Express 4, Tailwind CSS 3, Vitest, uuid (already installed)

---

### Task 1: Backend — chats CRUD route (list + create)

**Files:**
- Create: `backend/routes/chats.js`
- Create: `backend/routes/chats.test.js`

- [ ] **Step 1: Write the failing test for GET /api/chats and POST /api/chats**

Create `backend/routes/chats.test.js`:

```js
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { chatsRouter } from './chats.js';

let server;
let baseUrl;
const DATA_DIR = path.join(process.cwd(), 'data');

beforeEach(() => {
  // Clean test data
  const chatsDir = path.join(DATA_DIR, 'chats');
  if (fs.existsSync(chatsDir)) {
    fs.rmSync(chatsDir, { recursive: true, force: true });
  }
});

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/chats', chatsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('GET /api/chats', () => {
  it('returns empty array when no chats exist', async () => {
    const res = await fetch(`${baseUrl}/api/chats`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it('returns chat list sorted by lastMessageAt desc', async () => {
    // Create two chats first
    const c1 = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat1 = await c1.json();

    const c2 = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat2 = await c2.json();

    const res = await fetch(`${baseUrl}/api/chats`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.length).toBe(2);
    // Most recent first
    expect(new Date(body[0].createdAt).getTime())
      .toBeGreaterThanOrEqual(new Date(body[1].createdAt).getTime());
  });
});

describe('POST /api/chats', () => {
  it('creates a new chat with expected shape', async () => {
    const res = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBeDefined();
    expect(typeof body.id).toBe('string');
    expect(body.name).toBe('New Chat');
    expect(body.createdAt).toBeDefined();
    expect(body.lastMessageAt).toBeDefined();
  });

  it('creates the chat messages file on disk', async () => {
    const res = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await res.json();
    const msgPath = path.join(DATA_DIR, 'chats', `chat-${chat.id}.json`);
    expect(fs.existsSync(msgPath)).toBe(true);
    const messages = JSON.parse(fs.readFileSync(msgPath, 'utf-8'));
    expect(messages).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- chats.test.js`
Expected: FAIL — "Cannot find module './chats.js'" or similar

- [ ] **Step 3: Write minimal implementation for GET and POST**

Create `backend/routes/chats.js`:

```js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { readJSON, writeJSON } from '../store/jsonStore.js';

const router = Router();
const DATA_DIR = path.join(process.cwd(), 'data');

function chatsDir() {
  return path.join(DATA_DIR, 'chats');
}

function indexPath() {
  return path.join(chatsDir(), 'index.json');
}

function chatFilePath(id) {
  return path.join(chatsDir(), `chat-${id}.json`);
}

// GET /api/chats — list all chats (metadata only)
router.get('/', (_req, res) => {
  const chats = readJSON('chats/index.json');
  // Sort by lastMessageAt descending (newest first)
  chats.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  res.json(chats);
});

// POST /api/chats — create new empty chat
router.post('/', (_req, res) => {
  const id = uuidv4();
  const now = new Date().toISOString();

  const chat = {
    id,
    name: 'New Chat',
    createdAt: now,
    lastMessageAt: now,
  };

  // Add to index
  const chats = readJSON('chats/index.json');
  chats.push(chat);
  writeJSON('chats/index.json', chats);

  // Create empty messages file
  writeJSON(`chats/chat-${id}.json`, []);

  res.status(201).json(chat);
});

export { router as chatsRouter };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- chats.test.js`
Expected: 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/routes/chats.js backend/routes/chats.test.js
git commit -m "feat: add chats CRUD route (list + create)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Backend — chats CRUD route (get by id + delete)

**Files:**
- Modify: `backend/routes/chats.js` — add GET /:id and DELETE /:id
- Modify: `backend/routes/chats.test.js` — add tests for new endpoints

- [ ] **Step 1: Write the failing tests for GET /:id and DELETE /:id**

Append to `backend/routes/chats.test.js`:

```js
describe('GET /api/chats/:id', () => {
  it('returns 404 for non-existent chat', async () => {
    const res = await fetch(`${baseUrl}/api/chats/nonexistent-id`);
    expect(res.status).toBe(404);
  });

  it('returns messages for an existing chat', async () => {
    // Create a chat first
    const cRes = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await cRes.json();

    const res = await fetch(`${baseUrl}/api/chats/${chat.id}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it('returns 404 when chat file is missing but index entry exists', async () => {
    // Manually create an index entry pointing to a missing file
    const chatsDir = path.join(DATA_DIR, 'chats');
    fs.mkdirSync(chatsDir, { recursive: true });
    const fakeId = 'deadbeef-0000-0000-0000-000000000000';
    fs.writeFileSync(
      path.join(chatsDir, 'index.json'),
      JSON.stringify([{
        id: fakeId,
        name: 'Ghost',
        createdAt: new Date().toISOString(),
        lastMessageAt: new Date().toISOString(),
      }])
    );

    const res = await fetch(`${baseUrl}/api/chats/${fakeId}`);
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/chats/:id', () => {
  it('returns 204 for non-existent chat (idempotent)', async () => {
    const res = await fetch(`${baseUrl}/api/chats/nonexistent-id`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(204);
  });

  it('deletes an existing chat and its messages', async () => {
    // Create a chat first
    const cRes = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await cRes.json();

    const res = await fetch(`${baseUrl}/api/chats/${chat.id}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(204);

    // Verify removed from index
    const listRes = await fetch(`${baseUrl}/api/chats`);
    const list = await listRes.json();
    expect(list.find((c) => c.id === chat.id)).toBeUndefined();

    // Verify file deleted
    const msgPath = path.join(DATA_DIR, 'chats', `chat-${chat.id}.json`);
    expect(fs.existsSync(msgPath)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- chats.test.js`
Expected: FAIL — 404 expected but got 404 (or 2-3 new failures)

- [ ] **Step 3: Add GET /:id and DELETE /:id to chats route**

Append to `backend/routes/chats.js` (before the `export` line):

```js
// GET /api/chats/:id — get messages for a specific chat
router.get('/:id', (req, res) => {
  const { id } = req.params;

  // Verify chat exists in index
  const chats = readJSON('chats/index.json');
  const chat = chats.find((c) => c.id === id);
  if (!chat) {
    return res.status(404).json({ error: 'Chat not found' });
  }

  // Read messages file (returns [] if missing/corrupted)
  const messages = readJSON(`chats/chat-${id}.json`);
  res.json(messages);
});

// DELETE /api/chats/:id — delete a chat and its messages
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  // Remove from index
  const chats = readJSON('chats/index.json');
  const filtered = chats.filter((c) => c.id !== id);

  if (filtered.length === chats.length) {
    // Chat not in index — idempotent success
    return res.status(204).end();
  }

  writeJSON('chats/index.json', filtered);

  // Delete messages file and its .bak
  const msgPath = chatFilePath(id);
  try { if (fs.existsSync(msgPath)) fs.unlinkSync(msgPath); } catch {}
  try { if (fs.existsSync(msgPath + '.bak')) fs.unlinkSync(msgPath + '.bak'); } catch {}

  res.status(204).end();
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- chats.test.js`
Expected: 9 tests PASS (5 from Task 1 + 4 new)

- [ ] **Step 5: Commit**

```bash
git add backend/routes/chats.js backend/routes/chats.test.js
git commit -m "feat: add GET /:id and DELETE /:id to chats route

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Backend — modify chat route for multi-chat support

**Files:**
- Modify: `backend/routes/chat.js` — accept chatId, auto-create chat if missing, auto-name, write to per-chat file

- [ ] **Step 1: Update chat.js to route messages to per-chat files**

Read `backend/routes/chat.js` first, then replace the message persistence logic. The key changes:
- Extract `chatId` from request body
- If no `chatId`, auto-create a new chat via the same logic as POST /api/chats
- Write messages to `chats/chat-<id>.json` instead of `chat-history.json`
- Auto-name: if chat name is "New Chat", update it to first ~40 chars of the user's first message

Edit `backend/routes/chat.js`:

Replace the import of `appendToChatHistory` and add uuid import. Change this block at the top:

```js
import { appendToChatHistory } from '../store/jsonStore.js';
```

To:

```js
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON, appendToChatHistory } from '../store/jsonStore.js';
```

Add a helper function after the imports:

```js
function ensureChat(chatId, text) {
  const chats = readJSON('chats/index.json');
  const now = new Date().toISOString();

  // If chatId provided and exists, use it
  if (chatId) {
    const existing = chats.find((c) => c.id === chatId);
    if (existing) {
      // Auto-name if still "New Chat"
      if (existing.name === 'New Chat' && text && text.trim()) {
        existing.name = text.trim().slice(0, 40);
        writeJSON('chats/index.json', chats);
      }
      return existing;
    }
  }

  // Auto-create new chat
  const id = uuidv4();
  const newChat = {
    id,
    name: text && text.trim() ? text.trim().slice(0, 40) : 'New Chat',
    createdAt: now,
    lastMessageAt: now,
  };
  chats.push(newChat);
  writeJSON('chats/index.json', chats);
  writeJSON(`chats/chat-${id}.json`, []);
  return newChat;
}
```

Then in the route handler, at the top of `router.post('/', ...)`, add after the validation block:

```js
let { chatId } = req.body;
const chat = ensureChat(chatId, text);
chatId = chat.id; // use the resolved id (auto-created if needed)
```

Replace ALL occurrences of `appendToChatHistory('chat-history.json', ...)` with `appendToChatHistory(`chats/chat-${chatId}.json`, ...)`.

After each append that saves a message, update lastMessageAt:

```js
// Update lastMessageAt in index
const chats = readJSON('chats/index.json');
const idx = chats.findIndex((c) => c.id === chatId);
if (idx !== -1) {
  chats[idx].lastMessageAt = new Date().toISOString();
  writeJSON('chats/index.json', chats);
}
```

Add this as a helper to avoid repetition:

```js
function touchChat(chatId) {
  const chats = readJSON('chats/index.json');
  const idx = chats.findIndex((c) => c.id === chatId);
  if (idx !== -1) {
    chats[idx].lastMessageAt = new Date().toISOString();
    writeJSON('chats/index.json', chats);
  }
}
```

Then call `touchChat(chatId)` after each `appendToChatHistory` call.

- [ ] **Step 2: Run existing chat tests**

Run: `cd backend && npm test -- chat.test.js`
Expected: Should still pass (the existing tests don't provide chatId, so they'll auto-create). Note: The AI-dependent test may return 500/503 without API key — that's expected.

- [ ] **Step 3: Commit**

```bash
git add backend/routes/chat.js
git commit -m "feat: support multi-chat in chat route with auto-create and auto-naming

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Backend — mount chats router in server.js

**Files:**
- Modify: `backend/server.js` — import and mount chatsRouter

- [ ] **Step 1: Add chats router to server.js**

Edit `backend/server.js`:

Add import after the existing route imports:

```js
import { chatsRouter } from './routes/chats.js';
```

Add route mounting after `app.use('/api/chat', chatRouter);`:

```js
app.use('/api/chats', chatsRouter);
```

- [ ] **Step 2: Verify server starts correctly**

Run: `cd backend && timeout 3 node server.js || true`
Expected: Should print "Mekong Homestay backend running on http://localhost:3001" without errors.

- [ ] **Step 3: Commit**

```bash
git add backend/server.js
git commit -m "feat: mount /api/chats router in server

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Frontend — add API client functions

**Files:**
- Modify: `frontend/src/services/apiClient.js` — add chat CRUD functions, modify sendChatMessage

- [ ] **Step 1: Add new API functions**

Edit `frontend/src/services/apiClient.js`. Modify `sendChatMessage` to accept `chatId`, and add 4 new functions:

```js
// Modified to accept optional chatId
export function sendChatMessage(speaker, text, conversationContext = [], chatId = null) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      ...(chatId ? { chatId } : {}),
    }),
  });
}

// New functions
export function fetchChats() {
  return request('/chats');
}

export function createChat() {
  return request('/chats', { method: 'POST' });
}

export function fetchChatMessages(chatId) {
  return request(`/chats/${encodeURIComponent(chatId)}`);
}

export function deleteChat(chatId) {
  return fetch(`${API_BASE}/chats/${encodeURIComponent(chatId)}`, {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      throw new Error(`Delete failed with status ${res.status}`);
    }
    // 204 No Content — return nothing
  });
}
```

Note: `deleteChat` doesn't use the `request` helper because it returns 204 with no body, which would fail `res.json()` parsing in the existing helper.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add chat CRUD API client functions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Frontend — create SidebarTabs component

**Files:**
- Create: `frontend/src/components/SidebarTabs.jsx`

- [ ] **Step 1: Create SidebarTabs component**

Create `frontend/src/components/SidebarTabs.jsx`:

```jsx
export default function SidebarTabs({ activeTab, onTabChange }) {
  const tabs = [
    { key: 'chats', icon: '💬', label: 'Chats' },
    { key: 'operations', icon: '⚙️', label: 'Vận hành' },
  ];

  return (
    <div className="flex flex-col items-center py-2 gap-1 bg-green-50 border-r border-gray-200">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`
              w-10 h-10 flex items-center justify-center rounded-lg text-lg
              transition-colors min-h-[40px] min-w-[40px]
              ${isActive
                ? 'bg-green-500 text-white shadow-sm'
                : 'text-gray-400 hover:bg-green-100 hover:text-gray-600'
              }
            `}
            aria-label={tab.label}
            title={tab.label}
          >
            {tab.icon}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/SidebarTabs.jsx
git commit -m "feat: add SidebarTabs component with Chats and Vận hành tabs

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Frontend — create ChatListItem component

**Files:**
- Create: `frontend/src/components/ChatListItem.jsx`

- [ ] **Step 1: Create ChatListItem component**

Create `frontend/src/components/ChatListItem.jsx`:

```jsx
import { useState } from 'react';

export default function ChatListItem({ chat, isActive, onSelect, onDelete }) {
  const [showDelete, setShowDelete] = useState(false);

  return (
    <div
      className={`
        flex items-center justify-between px-3 py-2 mx-1 rounded-md cursor-pointer
        transition-colors min-h-[40px]
        ${isActive
          ? 'bg-gray-200 text-gray-900'
          : 'text-gray-600 hover:bg-gray-100'
        }
      `}
      onClick={() => onSelect(chat.id)}
      onMouseEnter={() => setShowDelete(true)}
      onMouseLeave={() => setShowDelete(false)}
    >
      <span className="text-sm truncate flex-1">💬 {chat.name}</span>
      {showDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(chat.id);
          }}
          className="ml-2 text-gray-400 hover:text-red-500 text-xs min-w-[24px] min-h-[24px] flex items-center justify-center"
          aria-label={`Delete chat "${chat.name}"`}
          title="Delete chat"
        >
          🗑
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatListItem.jsx
git commit -m "feat: add ChatListItem component with hover delete

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Frontend — create ChatsPanel component

**Files:**
- Create: `frontend/src/components/ChatsPanel.jsx`

- [ ] **Step 1: Create ChatsPanel component**

Create `frontend/src/components/ChatsPanel.jsx`:

```jsx
import ChatListItem from './ChatListItem';

export default function ChatsPanel({ chats, activeChatId, onSelectChat, onCreateChat, onDeleteChat }) {
  return (
    <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
      {/* Header */}
      <div className="px-3 py-2 font-semibold text-sm text-gray-700 border-b border-gray-200">
        💬 Chats
      </div>

      {/* New Chat button */}
      <div className="px-2 py-2">
        <button
          onClick={onCreateChat}
          className="w-full py-2 px-3 border border-dashed border-green-400 bg-green-50 text-green-700
                     rounded-lg text-sm font-medium hover:bg-green-100 transition-colors
                     min-h-[40px]"
          aria-label="Create new chat"
        >
          + New Chat
        </button>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto px-1 pb-2">
        {chats.length === 0 ? (
          <p className="text-xs text-gray-400 text-center mt-8 px-2">
            No chats yet. Create one to start.
          </p>
        ) : (
          chats.map((chat) => (
            <ChatListItem
              key={chat.id}
              chat={chat}
              isActive={chat.id === activeChatId}
              onSelect={onSelectChat}
              onDelete={onDeleteChat}
            />
          ))
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatsPanel.jsx
git commit -m "feat: add ChatsPanel component with new chat button and list

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: Frontend — create OperationsPanel component

**Files:**
- Create: `frontend/src/components/OperationsPanel.jsx`

- [ ] **Step 1: Create OperationsPanel component**

Create `frontend/src/components/OperationsPanel.jsx`:

```jsx
export default function OperationsPanel() {
  return (
    <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
      <div className="px-3 py-2 font-semibold text-sm text-gray-700 border-b border-gray-200">
        ⚙️ Vận hành
      </div>
      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
        Coming soon
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/OperationsPanel.jsx
git commit -m "feat: add OperationsPanel placeholder component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: Frontend — create Sidebar container component

**Files:**
- Create: `frontend/src/components/Sidebar.jsx`

- [ ] **Step 1: Create Sidebar component**

Create `frontend/src/components/Sidebar.jsx`:

```jsx
import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';
import OperationsPanel from './OperationsPanel';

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
      {/* Icon bar */}
      <SidebarTabs activeTab={activeTab} onTabChange={onTabChange} />

      {/* Content panel */}
      <div style={{ width: panelWidth }} className="flex-shrink-0">
        {activeTab === 'chats' ? (
          <ChatsPanel
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={onSelectChat}
            onCreateChat={onCreateChat}
            onDeleteChat={onDeleteChat}
          />
        ) : (
          <OperationsPanel />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/Sidebar.jsx
git commit -m "feat: add Sidebar container with tab switching

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: Frontend — modify App.jsx for multi-chat state

**Files:**
- Modify: `frontend/src/App.jsx` — add new state, sidebar integration, modify callbacks

- [ ] **Step 1: Modify App.jsx**

Read the current `frontend/src/App.jsx`. Apply these changes:

**(a)** Add the new imports at the top:

```jsx
import Sidebar from './components/Sidebar';
import { fetchChats, createChat, fetchChatMessages, deleteChat } from './services/apiClient';
```

**(b)** Replace the `messages` state and add new state after `const [currentSpeaker, setCurrentSpeaker] = useState('host');`:

```jsx
const [activeTab, setActiveTab] = useState('chats');
const [chats, setChats] = useState([]);
const [activeChatId, setActiveChatId] = useState(null);
const [messagesByChat, setMessagesByChat] = useState({});

// Derive current messages
const messages = activeChatId ? messagesByChat[activeChatId] || [] : [];
```

**(c)** Replace the existing `useEffect` for loading persisted data with one that also loads chats:

```jsx
// Load persisted data and chats on mount
useEffect(() => {
  async function loadData() {
    try {
      const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
        fetch('/api/tours'),
        fetch('/api/notes'),
        fetch('/api/reminders'),
        fetchChats(),
      ]);
      if (toursRes.ok) setTours(await toursRes.json());
      if (notesRes.ok) setNotes(await notesRes.json());
      if (remindersRes.ok) setReminders(await remindersRes.json());

      // chatsRes is already parsed by fetchChats
      if (chatsRes && chatsRes.length > 0) {
        setChats(chatsRes);
        const mostRecent = chatsRes[0]; // already sorted desc
        setActiveChatId(mostRecent.id);
        const msgs = await fetchChatMessages(mostRecent.id);
        setMessagesByChat((prev) => ({ ...prev, [mostRecent.id]: msgs }));
      }
    } catch {
      // Silently ignore — data will be empty
    }
  }
  loadData();
}, []);
```

**(d)** Add chat management callbacks. Add after `handleStartGuest`:

```jsx
const handleCreateChat = useCallback(async () => {
  try {
    const newChat = await createChat();
    setChats((prev) => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
  } catch (err) {
    setError(`Lỗi tạo chat mới: ${err.message}`);
  }
}, []);

const handleSelectChat = useCallback(async (chatId) => {
  setActiveChatId(chatId);
  // Load messages if not cached
  if (!messagesByChat[chatId]) {
    try {
      const msgs = await fetchChatMessages(chatId);
      setMessagesByChat((prev) => ({ ...prev, [chatId]: msgs }));
    } catch (err) {
      setError(`Lỗi tải chat: ${err.message}`);
    }
  }
}, [messagesByChat]);

const handleDeleteChat = useCallback(async (chatId) => {
  try {
    await deleteChat(chatId);
    setChats((prev) => {
      const remaining = prev.filter((c) => c.id !== chatId);
      // If deleted chat was active, switch to most recent remaining
      if (chatId === activeChatId) {
        if (remaining.length > 0) {
          setActiveChatId(remaining[0].id);
          // Load remaining chat's messages if not cached
          if (!messagesByChat[remaining[0].id]) {
            fetchChatMessages(remaining[0].id).then((msgs) => {
              setMessagesByChat((prev) => ({ ...prev, [remaining[0].id]: msgs }));
            }).catch(() => {});
          }
        } else {
          setActiveChatId(null);
        }
      }
      return remaining;
    });
    setMessagesByChat((prev) => {
      const copy = { ...prev };
      delete copy[chatId];
      return copy;
    });
  } catch (err) {
    setError(`Lỗi xóa chat: ${err.message}`);
  }
}, [activeChatId, messagesByChat]);
```

**(e)** Modify `handleSendTranscript` to pass `chatId`. Change the `sendChatMessage` call line from:

```jsx
const response = await sendChatMessage(speaker, text, context);
```

To:

```jsx
const response = await sendChatMessage(speaker, text, context, activeChatId);
```

Also need to handle the case where `activeChatId` is null (auto-create). Add right before the `sendChatMessage` call:

```jsx
// Auto-create chat if none exists
let chatId = activeChatId;
if (!chatId) {
  try {
    const newChat = await createChat();
    setChats((prev) => [newChat, ...prev]);
    chatId = newChat.id;
    setActiveChatId(newChat.id);
    setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
  } catch (err) {
    setError(`Lỗi tạo chat: ${err.message}`);
    setIsLoading(false);
    return;
  }
}
```

Then use `chatId` instead of `activeChatId` in `sendChatMessage`.

All `setMessages` calls need updating too — they should mutate `messagesByChat[chatId]` instead of a flat array. Replace all `setMessages((prev) => [...prev, ...])` with:

```jsx
setMessagesByChat((prev) => ({
  ...prev,
  [chatId]: [...(prev[chatId] || []), newMsg],
}));
```

And `setMessages((prev) => prev.map(...))` with:

```jsx
setMessagesByChat((prev) => ({
  ...prev,
  [chatId]: (prev[chatId] || []).map(...),
}));
```

**(f)** Update `handleActionConfirm` and `handleActionCancel` to use `setMessagesByChat` with `activeChatId`.

In `handleActionConfirm`, replace every `setMessages((prev) => prev.map(...))` with `setMessagesByChat` using the `activeChatId` key. Add `activeChatId` to its dependency array. Same for `handleActionCancel`.

Full updated `handleActionConfirm`:

```jsx
const handleActionConfirm = useCallback(async (msgId, toolName, args) => {
    setError(null);

    setMessagesByChat((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).map((m) =>
        m.id === msgId ? { ...m, status: 'loading' } : m
      ),
    }));

    try {
      const result = await confirmAction(toolName, args);

      if (result.success) {
        if (toolName === 'book_boat_tour') {
          setTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'add_guest_note') {
          setNotes((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'set_reminder') {
          setReminders((prev) => [...prev, result.savedItem]);
        }

        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          ),
        }));
      } else {
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: false, message: `❌ ${result.error || 'Hành động thất bại'}` } }
              : m
          ),
        }));
      }
    } catch (err) {
      setMessagesByChat((prev) => ({
        ...prev,
        [activeChatId]: (prev[activeChatId] || []).map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: false, message: `❌ Lỗi xác nhận: ${err.message}` } }
            : m
        ),
      }));
    }
  }, [activeChatId]);
```

Full updated `handleActionCancel`:

```jsx
const handleActionCancel = useCallback((msgId) => {
    setMessagesByChat((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).map((m) =>
        m.id === msgId
          ? { ...m, status: 'resolved', result: { success: false, message: 'Đã hủy hành động.' } }
          : m
      ),
    }));
  }, [activeChatId]);
```

**(g)** Modify the JSX return statement. Wrap the existing layout inside a flex row with the Sidebar:

```jsx
return (
  <div className="flex h-screen max-w-2xl mx-auto bg-gray-50">
    <Sidebar
      activeTab={activeTab}
      onTabChange={setActiveTab}
      chats={chats}
      activeChatId={activeChatId}
      onSelectChat={handleSelectChat}
      onCreateChat={handleCreateChat}
      onDeleteChat={handleDeleteChat}
    />

    <div className="flex flex-col flex-1 min-w-0">
      <Header onOpenDiary={() => setDiaryOpen(true)} />

      <ChatWindow
        messages={messages}
        onSpeak={handleSpeak}
        isTTSSupported={isTTSSupported}
        onActionConfirm={handleActionConfirm}
        onActionCancel={handleActionCancel}
      />

      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
        onOpenSummary={handleOpenSummary}
      />

      <DiaryPanel
        isOpen={diaryOpen}
        onClose={() => setDiaryOpen(false)}
        tours={tours}
        notes={notes}
        reminders={reminders}
        onOpenSummary={() => {
          setDiaryOpen(false);
          handleOpenSummary();
        }}
      />

      <SummaryModal
        summary={summary}
        isLoading={summaryLoading}
        onClose={() => setSummary(null)}
      />

      <ErrorBanner error={error} onDismiss={() => setError(null)} />
    </div>
  </div>
);
```

- [ ] **Step 2: Verify frontend builds without errors**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: integrate sidebar and multi-chat state into App

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: Frontend — verify ChatWindow compatibility

**Files:**
- Check: `frontend/src/components/ChatWindow.jsx` — confirm it works with the derived `messages` prop

- [ ] **Step 1: Review ChatWindow.jsx**

Read `frontend/src/components/ChatWindow.jsx`. The component already receives `messages` as a prop and renders them. Since App.jsx now derives `messages` from `messagesByChat[activeChatId]`, the ChatWindow doesn't need modification — it receives the same prop shape (an array of message objects). No changes needed.

- [ ] **Step 2: Run full build**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: verify ChatWindow compatibility with multi-chat messages

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 13: Integration verification

**Files:**
- No new files — manual verification

- [ ] **Step 1: Start the backend**

Run: `cd backend && node server.js`
Expected: "Mekong Homestay backend running on http://localhost:3001"

- [ ] **Step 2: Test API endpoints manually**

In another terminal:

```bash
# List chats (should be empty initially)
curl -s http://localhost:3001/api/chats | python -m json.tool

# Create a chat
curl -s -X POST http://localhost:3001/api/chats | python -m json.tool

# List chats (should show 1)
curl -s http://localhost:3001/api/chats | python -m json.tool

# Get messages (should be empty array)
curl -s http://localhost:3001/api/chats/<id-from-above> | python -m json.tool

# Delete the chat
curl -s -o /dev/null -w "%{http_code}" -X DELETE http://localhost:3001/api/chats/<id-from-above>
# Expected: 204
```

- [ ] **Step 3: Check frontend serves correctly**

Run: `cd frontend && npm run dev`
Open in browser: `http://localhost:5173`

Verify:
- Sidebar visible on the left with icon tabs (💬, ⚙️)
- Chats panel shows "+ New Chat" button
- Clicking "+ New Chat" adds to the list
- Clicking a chat selects it (highlighted)
- Hovering shows delete icon
- Delete removes the chat
- Switching to Vận hành tab shows "Coming soon"
- The main chat area still works for sending messages

- [ ] **Step 4: Run all backend tests**

Run: `cd backend && npm test`
Expected: All tests PASS (chats.test.js, chat.test.js, actions.test.js, summarize.test.js, jsonStore.test.js)

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore: integration verification complete

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```
