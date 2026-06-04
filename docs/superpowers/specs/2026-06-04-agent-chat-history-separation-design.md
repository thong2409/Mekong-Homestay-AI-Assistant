# Design: Tách Biệt Lịch Sử Chat AI Agent Khỏi Chat Dịch Thuật

**Date:** 2026-06-04
**Status:** Approved
**Related Specs:**
- `2026-06-04-floating-ai-chat-design.md` — FloatingChat UI
- `2026-06-04-ai-assistant-separation-design.md` — Backend agent separation

## Problem Statement

Hiện tại, lịch sử chat với AI agent (FloatingChat) được lưu chung với chat dịch thuật trong cùng `data/chats/index.json`. Cả hai loại chat đều hiển thị trong ChatsPanel sidebar bên trái, gây lẫn lộn và khó quản lý. Design spec của FloatingChat đã yêu cầu: "Float chat session does NOT appear in ChatsPanel sidebar" — nhưng điều này chưa được implement.

## Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Vị trí UI lịch sử | Trong popup FloatingChat (nút toggle) | Giữ FloatingChat độc lập, không làm clutter sidebar chính |
| View mặc định khi mở | Chat mới (như hiện tại) | Không thêm bước chọn lựa không cần thiết |
| Cách phân loại backend | Thêm trường `type` vào metadata | Sạch sẽ, dễ filter, không duplicate storage |

## Architecture

### Backend: Thêm Trường `type` Vào Chat Metadata

**`backend/data/chats/index.json`** — mỗi entry thêm field `type`:

```json
{
  "id": "abc123",
  "name": "Xin chào...",
  "createdAt": "2026-06-04T10:00:00Z",
  "lastMessageAt": "2026-06-04T10:05:00Z",
  "type": "translation"
}
```

`type` có 2 giá trị:
- `"translation"` — chat dịch thuật host-guest (tạo qua `POST /api/chat` hoặc `POST /api/chats`)
- `"assistant"` — chat với AI agent (tạo qua `POST /api/assistant`)

**Backward compatibility:** Chat cũ không có field `type` được coi như `"translation"`.

#### File Changes (Backend)

| File | Change |
|------|--------|
| `backend/routes/assistant.js` | `ensureChat()` set `type: 'assistant'` khi tạo chat mới |
| `backend/routes/chat.js` | `ensureChat()` set `type: 'translation'` khi tạo chat dịch mới |
| `backend/routes/chats.js` | `POST /api/chats` set `type: 'translation'`; `GET /api/chats` hỗ trợ query param `?type=` để filter |

#### API: `GET /api/chats?type=`

```
GET /api/chats?type=assistant   → chỉ trả chat type=assistant
GET /api/chats?type=translation → chỉ trả chat type=translation
GET /api/chats                  → trả tất cả (backward-compat)
```

Logic filter trong route handler:
```js
let chats = await readJSON('chats/index.json')
if (req.query.type) {
  chats = chats.filter(c => (c.type || 'translation') === req.query.type)
}
```

### Frontend: Lịch Sử Trong FloatingChat (Cách A — Toggle)

FloatingChat có 2 view, chuyển đổi qua lại bằng nút toggle.

#### View 1: Chat (mặc định)

```
┌─────────────────────────────┐
│ 🤖 Trợ lý AI  [🕐] [+] [✕] │  ← thêm nút lịch sử (🕐)
│─────────────────────────────│
│                             │
│  (ChatWindow messages)      │
│                             │
│─────────────────────────────│
│ [🎤] [___________] [➤]      │
└─────────────────────────────┘
```

#### View 2: Lịch sử

```
┌─────────────────────────────┐
│ 🕐 Lịch sử     [+ Mới] [✕]  │  ← header đổi
│─────────────────────────────│
│ 📝 Đặt tour sông nước...    │
│    Hôm qua 14:30       [🗑] │
│ 📝 Gọi món ăn trưa...       │
│    2 ngày trước         [🗑]│
│ 📝 Hỏi về phòng trống...    │
│    3 ngày trước         [🗑]│
│─────────────────────────────│
│ (không có input chat)       │
└─────────────────────────────┘
```

#### Hành vi người dùng:

1. Mở FloatingChat → view chat hiện tại / chat mới
2. Bấm nút 🕐 → fetch `GET /api/chats?type=assistant` → hiển thị danh sách lịch sử
3. Bấm vào một item lịch sử → fetch messages chat đó → quay về view chat với messages đã load
4. Bấm "＋ Mới" → tạo chat mới → quay về view chat
5. Bấm ✕ (đóng) hoặc bấm nút toggle lần nữa → quay về view chat hiện tại
6. Bấm 🗑 trên một item → gọi `DELETE /api/chats/:id` → xóa khỏi danh sách

#### State mới trong App.jsx:

```js
const [floatHistoryView, setFloatHistoryView] = useState(false) // true = đang xem lịch sử
const [assistantChats, setAssistantChats] = useState([])       // danh sách chat type=assistant
```

#### Props thêm vào FloatingChat:

| Prop | Type | Description |
|------|------|-------------|
| `historyView` | boolean | Đang ở view lịch sử hay không |
| `assistantChats` | ChatMeta[] | Danh sách chat assistant |
| `onOpenHistory` | () => void | Mở view lịch sử |
| `onCloseHistory` | () => void | Đóng view lịch sử, về chat |
| `onSelectHistoryChat` | (chatId: string) => void | Chọn 1 chat từ lịch sử |
| `onDeleteHistoryChat` | (chatId: string) => void | Xóa 1 chat khỏi lịch sử |

#### File Changes (Frontend)

| File | Change |
|------|--------|
| `frontend/src/components/FloatingChat.jsx` | Thêm 2 view (chat / history), nút toggle, danh sách lịch sử |
| `frontend/src/App.jsx` | Thêm state `floatHistoryView`, `assistantChats`; load assistant chats; xử lý callbacks |
| `frontend/src/services/apiClient.js` | `fetchChats(type?)` hỗ trợ param type |

### Frontend: Lọc Sidebar ChatsPanel

`ChatsPanel` chỉ hiển thị chat dịch thuật (`type=translation`).

**App.jsx — `loadChats()`:**
```js
const loadChats = async () => {
  const data = await fetchChats('translation')
  setChats(data)
}
```

**Kết quả:** Chat tạo từ FloatingChat assistant không bao giờ xuất hiện trong sidebar.

## Data Flow

```
┌─────────────────────────────────────────────────┐
│        FloatingChat (assistant)                  │
│                                                  │
│  View: Chat ◄──────── toggle ──────► View: History│
│    │                                    │         │
│    │ POST /api/assistant                │ GET /api/chats?type=assistant
│    │ (backend set type=assistant)       │ DELETE /api/chats/:id
│    ▼                                    ▼         │
│  chat-{id}.json ◄──── shared storage ──► index.json (type=assistant)
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│        Sidebar ChatsPanel (translation)          │
│                                                  │
│  GET /api/chats?type=translation                 │
│    │                                             │
│    ▼                                             │
│  index.json (type=translation only)              │
└─────────────────────────────────────────────────┘
```

## Edge Cases

| Edge Case | Handling |
|-----------|----------|
| Chat cũ không có field `type` | Backend fallback: coi như `"translation"` |
| Xóa chat đang active trong FloatingChat | Chuyển sang chat mới, xóa khỏi state |
| Danh sách lịch sử rỗng | Hiển thị "Chưa có chat nào" + nút "Tạo chat mới" |
| Lỗi khi fetch lịch sử | Hiển thị error banner (dùng lại pattern error hiện tại của FloatingChat) |
| FloatingChat đang mở, sidebar tạo chat mới | Không ảnh hưởng — hai hệ thống độc lập |
| Refresh trang khi đang xem lịch sử | FloatingChat mở lại ở view chat mặc định |

## Testing Criteria

1. Chat tạo từ FloatingChat KHÔNG xuất hiện trong ChatsPanel sidebar
2. Bấm nút lịch sử hiển thị đúng danh sách chat assistant cũ
3. Chọn 1 chat từ lịch sử load đúng messages
4. Xóa 1 chat từ lịch sử hoạt động (xóa khỏi index + file)
5. Chat dịch thuật vẫn hiển thị bình thường trong sidebar
6. Dữ liệu cũ (không có `type`) không bị mất, hiển thị như chat dịch thuật
