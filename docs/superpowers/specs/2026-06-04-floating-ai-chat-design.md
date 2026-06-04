# Design: Tách giao diện trợ lý AI thành Float Button

**Date:** 2026-06-04
**Status:** Approved

## Overview

Tách chức năng trợ lý AI ra khỏi tab "Chats" (UI dịch thuật) thành một float button + popup chat widget ở góc dưới bên phải application. UI dịch thuật giữ nguyên trong tab Chats với chức năng host↔guest translation.

- **Float AI Chat**: chat riêng với AI assistant (speaker: assistant/system/action), session riêng biệt
- **UI Dịch (tab Chats)**: giữ nguyên, dành cho host↔guest translation (speaker: host/guest)

## Architecture

```
App.jsx
├── Sidebar (tabs: Chats, Vận hành, Lịch, Tour)
│   └── ChatsPanel (danh sách chat dịch — không thay đổi)
├── Main Content
│   ├── Header (không thay đổi)
│   ├── [Tab content: ChatWindow dịch / Operations / Calendar / Tour]
│   └── RecordingArea + DebugInput (chỉ hiện trong tab Chats)
│
└── FloatingChat (LUÔN hiển thị, không phụ thuộc activeTab)
    ├── FloatButton (fixed bottom-6 right-6, nút tròn xanh 💬)
    └── ChatPopup (modal 380x500px, mở khi click nút)
        ├── Header: "Trợ lý AI" + nút đóng + nút chat mới
        ├── ChatWindow (reuse, hiển thị floatMessages)
        └── TextInput (ô nhập text + nút gửi, KHÔNG có ghi âm)
```

## Components

### New: `FloatingChat.jsx`
Container component gồm FloatButton + ChatPopup.
- **Props**: `isOpen`, `onToggle`, `messages`, `onSend`, `isLoading`, `floatChatId`, `onCreateChat`, `onActionConfirm`, `onActionCancel`, `isTTSSupported`, `onSpeak`
- **State nội bộ**: `inputText` (text input value)

### New state in `App.jsx`
```js
const [floatChatId, setFloatChatId] = useState(null);
const [floatMessages, setFloatMessages] = useState([]);
const [floatOpen, setFloatOpen] = useState(false);
const [floatLoading, setFloatLoading] = useState(false);
```

### Reused (no changes)
- `ChatWindow.jsx` — dùng cho cả float chat và UI dịch
- `ChatBubble.jsx` — dùng cho cả 2 bên
- `RecordingArea.jsx` — chỉ dùng trong tab Chats
- `DebugInput.jsx` — chỉ dùng trong tab Chats
- `ChatsPanel.jsx` — chỉ dùng trong sidebar cho UI dịch
- `ConfirmationDialog.jsx` — dùng cho cả 2 bên (nếu có action confirm)

### Modified

| File | Change |
|------|--------|
| `App.jsx` | Thêm float chat state + callbacks (handleFloatSend, handleFloatActionConfirm, handleFloatActionCancel) + `<FloatingChat>` vào layout |
| `apiClient.js` | **Không cần sửa** — float chat dùng `speaker='host'` như hiện tại |

## Data Flow

### Float AI Chat — Gửi tin nhắn
1. User gõ text trong TextInput → bấm Gửi
2. Nếu `floatChatId == null` → auto `createChat()` → set `floatChatId`
3. Gọi `sendChatMessage('host', text, context, floatChatId)` (user là chủ homestay nói chuyện với AI)
4. Append user message vào `floatMessages`
5. Nhận response → append assistant/system/action message vào `floatMessages`
6. Nếu response có `pending_action` → hiện nút Confirm/Cancel
7. Nếu response có TTS → gọi `speak()`

### UI Dịch — Gửi transcript (giữ nguyên)
1. Chọn chat từ ChatsPanel
2. Bấm "Chủ nói" / "Guest speaks" → ghi âm
3. Gửi transcript → `sendChatMessage(speaker, text, context, chatId)`
4. Hiển thị kết quả dịch + assistant response

### Hai bên hoàn toàn độc lập
- `floatChatId` và `activeChatId` là 2 session riêng biệt
- `floatMessages` và `messagesByChat[chatId]` là 2 state riêng
- Cả 2 dùng chung `apiClient.js` (cùng các hàm `sendChatMessage`, `createChat`, `confirmAction`)

## CSS / Layout

- FloatButton: `fixed bottom-6 right-6 z-50`, `w-14 h-14 rounded-full`, `bg-green-500`, shadow-lg, hover:bg-green-600
- Badge: `absolute -top-1 -right-1`, `bg-red-500 text-white rounded-full w-5 h-5 text-xs`
- ChatPopup: `fixed bottom-20 right-6 z-50`, `w-96 h-[32rem]`, `bg-white rounded-xl shadow-2xl border`
- Animation: fade-in + slide-up khi mở (CSS transition hoặc Tailwind animate)
- Popup có thể kéo để thay đổi kích thước? **Không** (giữ đơn giản, cố định)

## Error Handling

- Float chat lỗi → hiển thị inline trong popup (có thể reuse ErrorBanner pattern nhỏ hơn)
- Không ảnh hưởng đến UI chính
- Float chat loading state → spinner nhỏ trong input area

## Testing

- Float button hiển thị ở mọi tab (Chats, Vận hành, Lịch, Tour)
- Bấm nút → popup mở, bấm lại → đóng
- Gửi text → AI phản hồi trong popup
- Action confirm trong float chat hoạt động
- UI dịch (tab Chats) vẫn hoạt động bình thường, không bị ảnh hưởng
- Float chat session không xuất hiện trong ChatsPanel sidebar
- TTS hoạt động trong cả 2 bên
