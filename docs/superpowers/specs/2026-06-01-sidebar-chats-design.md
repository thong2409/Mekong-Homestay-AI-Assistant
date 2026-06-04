# Sidebar with Chats & Vận Hành Tabs — Design Spec

Date: 2026-06-01
Project: Mekong Homestay AI Assistant

## Summary

Add a left sidebar to the app with two tabs:
- **Chats** — browse chat history, create and switch between multiple chats, delete chats
- **Vận Hành** — empty placeholder for future operations features

Chats are persisted as JSON files on the backend (one file per chat + an index file for metadata).

## Layout

```
┌──────────┬──────────────┬─────────────────────────────────┐
│ Icon Bar │  Panel       │  Main Content                   │
│ (56px)   │  (240px)     │                                 │
│          │              │  Header                         │
│  💬      │  Chats       │  ─────────────────────────────  │
│          │  + New Chat  │                                 │
│  ⚙️      │  Chat 1      │  ChatWindow (messages)          │
│          │  Chat 2      │                                 │
│          │  Chat 3      │                                 │
│          │              │  ─────────────────────────────  │
│          │              │  RecordingArea                  │
└──────────┴──────────────┴─────────────────────────────────┘
```

- **Icon Bar** (leftmost, ~56px): vertical tab switcher with icon buttons
- **Panel** (240px): content of the active tab (chat list or blank)
- **Main Content**: shifts right to accommodate sidebar

## Component Architecture

```
App.jsx (modified)
├── Sidebar.jsx (NEW)
│   ├── SidebarTabs.jsx (NEW)       — icon buttons for tab switching
│   ├── ChatsPanel.jsx (NEW)        — chat list + "+ New Chat" button
│   │   └── ChatListItem.jsx (NEW)  — single chat row (name + delete button)
│   └── OperationsPanel.jsx (NEW)   — blank placeholder for "Vận hành"
├── Header.jsx (unchanged)
├── ChatWindow.jsx (modified)       — now receives only active chat's messages
├── RecordingArea.jsx (unchanged)
├── DiaryPanel.jsx (unchanged)
├── SummaryModal.jsx (unchanged)
└── ErrorBanner.jsx (unchanged)
```

### Component Responsibilities

- **SidebarTabs**: owns activeTab state ('chats' | 'operations'), renders icon buttons
- **ChatsPanel**: receives chats array, activeChatId, and callbacks (onSelect, onCreate, onDelete)
- **ChatListItem**: single row showing chat name (auto-named), delete button appears on hover
- **OperationsPanel**: static blank page component, no props

## Frontend State (App.jsx)

New state variables:

| State | Type | Default | Purpose |
|-------|------|---------|---------|
| `activeTab` | `'chats' \| 'operations'` | `'chats'` | Which tab is active in sidebar |
| `chats` | `Array<ChatMeta>` | `[]` | Chat list metadata from GET /api/chats |
| `activeChatId` | `string \| null` | `null` | Currently selected chat |
| `messagesByChat` | `Record<string, Message[]>` | `{}` | Messages keyed by chat ID |

Derived: `messages = activeChatId ? messagesByChat[activeChatId] || [] : []`

### Data Flow

1. **On mount**: GET /api/chats → populate chats, set activeChatId to most recent, load its messages via GET /api/chats/:id
2. **Create chat**: POST /api/chats → add to chats array, set as active, clear messages
3. **Send message**: POST /api/chat (with chatId) → add message to messagesByChat locally. If no chat exists, auto-create one first.
4. **Switch chat**: set activeChatId, load messages from cache or GET /api/chats/:id
5. **Delete chat**: DELETE /api/chats/:id → remove from chats and messagesByChat. If deleted chat was active, switch to most recent remaining.

Messages are cached in `messagesByChat` so switching between chats is instant after first load.

## Backend API

### New Routes: /api/chats

| Method | Path | Purpose |
|--------|------|---------|
| GET | /api/chats | List all chats (metadata only: id, name, createdAt, lastMessageAt) |
| POST | /api/chats | Create empty chat, returns { id, name: "New Chat", createdAt } |
| GET | /api/chats/:id | Get all messages for a specific chat |
| DELETE | /api/chats/:id | Delete chat file and remove from index |

### Modified Route: POST /api/chat

Adds optional `chatId` field to request body:
```json
{
  "speaker": "host",
  "text": "...",
  "chatId": "uuid-123",
  "conversationContext": [...]
}
```

If `chatId` provided, messages append to that chat's file. If the chat is still named "New Chat", the first message text becomes the chat name (auto-naming, truncated to ~40 chars).

### File Storage

```
backend/data/
├── chats/               (NEW directory)
│   ├── index.json       [{ id, name, createdAt, lastMessageAt }, ...]
│   ├── chat-<uuid>.json [{ id, speaker, displayText, ... }, ...]
│   └── ...
├── chat-history.json    (legacy, kept as-is, not migrated)
├── tours.json
├── notes.json
└── reminders.json
```

`index.json` holds lightweight metadata — the chat list loads without reading every message file. Each chat's messages live in their own file for easy deletion and bounded reads/writes.

`backend/store/jsonStore.js` handles all read/write operations — no new storage layer needed.

## Chat List (UI)

- **Minimal style**: each item shows only the chat name (auto-generated from first message)
- **"+ New Chat"** button at top of panel creates a new empty chat
- **Active chat** highlighted with background color
- **Delete (🗑)** icon appears on hover, removes chat and its messages

## Chat Naming

Chats are auto-named from the first message sent. Initially "New Chat", name updates to first ~40 characters of the first message after it's sent.

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| No chats exist | ChatWindow shows empty state. Chat list shows only "+ New Chat". First message auto-creates a chat. |
| All chats deleted | activeChatId → null. ChatWindow shows empty state. Next message auto-creates. |
| API call fails | ErrorBanner shows error. Chat list loads empty on GET failure (graceful). Delete failure leaves chat in list. |
| Long chat name | Truncated with ellipsis in list (max ~40 chars). |
| Empty chat (no messages) | Shows as "New Chat" until first message. |
| Concurrent writes | Acceptable risk — synchronous writes per file. Single-user homestay use case. |
| Legacy chat-history.json | Not migrated. Users start fresh with multi-chat system. |

## Files Changed

### New Files (frontend)
- `frontend/src/components/Sidebar.jsx`
- `frontend/src/components/SidebarTabs.jsx`
- `frontend/src/components/ChatsPanel.jsx`
- `frontend/src/components/ChatListItem.jsx`
- `frontend/src/components/OperationsPanel.jsx`

### New Files (backend)
- `backend/routes/chats.js` — CRUD routes for /api/chats

### Modified Files
- `frontend/src/App.jsx` — new state, sidebar integration, modified callbacks
- `frontend/src/components/ChatWindow.jsx` — receives only active chat messages
- `frontend/src/services/apiClient.js` — new API functions, modified sendChatMessage
- `frontend/src/index.css` — sidebar-related styles (if needed beyond Tailwind)
- `backend/routes/chat.js` — accept chatId in request body, write to per-chat file
- `backend/server.js` — mount new /api/chats router

### No Changes
- `backend/store/jsonStore.js` — existing API is sufficient
- All other components (Header, RecordingArea, DiaryPanel, SummaryModal, ErrorBanner, ChatBubble, ConfirmationDialog, RecordingWave)
- All hooks (useSpeech)
