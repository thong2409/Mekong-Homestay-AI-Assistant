# RAG Evidence Clickable Links — Design Spec

**Date:** 2026-06-07
**Status:** Approved

## Summary

Khi assistant trả lời bằng RAG, evidence (dẫn chứng) hiển thị kèm link clickable. User click vào evidence → redirect đến cuộc hội thoại gốc, scroll đến và highlight tin nhắn cụ thể được dùng làm dẫn chứng.

## Context

- Hiện tại `ChatBubble.jsx` đã có UI hiển thị evidence dạng text nhưng chưa clickable
- `runRagQuery()` trả về evidence dạng mảng string đã redact, mất cấu trúc (thiếu `conversation_id`)
- `App.jsx` không truyền `rag` từ response vào message object → ChatBubble không thấy được evidence
- Navigation: redirect từ FloatingChat assistant → tab chats chính → mở conversation → scroll + highlight message

## Backend Changes

### 1. `backend/rag/contextBuilder.js` — Thêm `conversation_id` vào evidence

Thêm field `conversation_id` (từ `memoryRecord.conversationId`) vào mỗi evidence item trong `buildContext()`.

### 2. `backend/routes/ragChat.js` — Trả về evidence có cấu trúc

`runRagQuery()`: thay vì flatten evidence thành `string[]`, trả về mảng object:

```json
{
  "rag": {
    "evidence": [
      {
        "id": "mem-record-id",
        "content": "redacted text...",
        "conversation_id": "conv-uuid",
        "source_message_ids": ["msg-uuid-1", "msg-uuid-2"]
      }
    ]
  }
}
```

Vẫn áp dụng `redactResponse()` cho từng `content` như defense-in-depth, dù `memory_records.content` đã được mask sẵn từ khi extract.

## Frontend Changes

### 1. `App.jsx` — Truyền `rag` vào message object

Sửa `handleFloatSend` và `handleFloatSendCorrected`: thêm `rag: response.rag || null` vào message object khi `response.type === 'message'`.

### 2. `App.jsx` — Callback `handleNavigateToConversation`

```js
handleNavigateToConversation(conversationId, messageId):
  1. Đảm bảo conversation có trong danh sách chats sidebar
  2. Load messages nếu chưa có
  3. setActiveTab('chats') + setActiveChatId(conversationId)
  4. setScrollToMessageId(messageId) → ChatWindow xử lý scroll
```

State mới: `scrollToMessageId` (string | null).

### 3. `ChatBubble.jsx` — Evidence clickable

Mỗi evidence item là một `<button>` với style link (text-blue-700, hover:underline, hover:bg-blue-100). Khi click gọi `onNavigateToConversation(conversation_id, source_message_ids[0])`.

### 4. `ChatWindow.jsx` — Scroll + highlight message

- Nhận thêm prop `scrollToMessageId`
- Dùng `useRef` map để lưu ref từng message
- Khi `scrollToMessageId` thay đổi: scroll đến message với `behavior: 'smooth', block: 'center'`
- Highlight tạm thời: `ring-2 ring-yellow-400 bg-yellow-50`, tự xóa sau 3s
- Highlight chỉ áp dụng cho ChatWindow chính (không áp dụng trong FloatingChat)

### 5. `FloatingChat.jsx` — Pass-through callback

Nhận thêm prop `onNavigateToConversation`, truyền xuống ChatWindow → ChatBubble.

## Props Chain

```
App
├── handleNavigateToConversation
├── scrollToMessageId → ChatWindow (main)
└── FloatingChat
    └── onNavigateToConversation → ChatWindow (float)
        └── ChatBubble
            └── onClick evidence → onNavigateToConversation(convId, msgId)
```

## Edge Cases

- Conversation không tồn tại trong sidebar: tự động thêm vào đầu danh sách với type `'translation'`
- Conversation đã bị xóa: `fetchChatMessages` sẽ trả về lỗi, hiển thị error banner
- Evidence có nhiều `source_message_ids`: scroll đến message đầu tiên (`source_message_ids[0]`)
- Evidence không có `conversation_id` hoặc `source_message_ids`: vẫn hiển thị text nhưng không clickable
- Multiple evidence items từ cùng một conversation: click mỗi item scroll đến message tương ứng

## Test Plan

### Backend
- `ragChat.test.js`: verify evidence response có cấu trúc object với `conversation_id`, `source_message_ids`
- `assistant.test.js`: verify RAG gate response chứa structured evidence

### Frontend
- Manual test: gửi câu hỏi RAG trong FloatingChat → verify evidence hiển thị dạng link
- Click evidence → verify chuyển tab, scroll, highlight
- Edge case: conversation đã bị xóa → error banner
