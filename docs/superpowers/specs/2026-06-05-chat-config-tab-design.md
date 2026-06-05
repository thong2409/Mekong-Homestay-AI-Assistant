# Chat Config Tab — Thiết kế

**Ngày:** 2026-06-05
**Trạng thái:** Approved

## Mục tiêu

Thêm tab "Cấu hình" vào sidebar để xem và chỉnh sửa metadata của chat (name, guest info) ngay trong giao diện, không cần modal.

## Thiết kế

### 1. Backend — `PUT /api/chats/:id`

Thêm route mới trong `backend/routes/chats.js`:

- **Method:** PUT
- **URL:** `/api/chats/:id`
- **Body (tất cả field optional):**
  ```json
  {
    "name": "Tên chat mới",
    "guest": {
      "name": "Tên khách",
      "from": "Quốc gia",
      "trait": "Đặc điểm"
    }
  }
  ```
- **Response:** Chat object đã update
- **Logic:** Merge các field được gửi vào chat record trong `index.json`, cập nhật `lastMessageAt` nếu cần, ghi lại file

### 2. Frontend — `ChatConfigPanel` component mới

File: `frontend/src/components/ChatConfigPanel.jsx`

**Giao diện:**
- Panel rộng 240px, nền xám nhạt, có border phải
- Header: "⚙️ Cấu hình"
- Khi **có** chat active:
  - Input "Tên chat" (text)
  - Section "👤 Thông tin khách" với 4 input: Tên khách, Quốc gia, Đặc điểm (textarea nhỏ)
  - Nút "💾 Lưu" để submit
- Khi **không có** chat active: hiển thị dòng chữ "Chọn một chat để cấu hình" ở giữa

**Props:**
```js
{
  chat,           // chat object hiện tại (null nếu không có)
  onUpdateChat,   // callback (chatId, data) => Promise<void>
}
```

**State nội bộ:**
- `name`, `guestName`, `guestFrom`, `guestTrait` — khởi tạo từ `chat` prop, sync lại khi `chat.id` thay đổi
- `saving` — boolean, disable nút khi đang save
- `saved` — boolean, hiển thị "✅ Đã lưu" nhỏ sau khi lưu thành công, tự ẩn sau 2s

### 3. Sửa `SidebarTabs`

Thêm tab mới:
```js
{ key: 'config', icon: '⚙️', label: 'Cấu hình' }
```
Vị trí: sau tab "Chats", trước tab "Vận hành".

### 4. Sửa `Sidebar`

Khi `activeTab === 'config'`, render `ChatConfigPanel`:
```jsx
{activeTab === 'config' && (
  <div style={{ width: panelWidth }} className="flex-shrink-0">
    <ChatConfigPanel
      chat={activeChatId ? chats.find(c => c.id === activeChatId) : null}
      onUpdateChat={onUpdateChat}
    />
  </div>
)}
```
Thêm prop `onUpdateChat` vào Sidebar.

### 5. Sửa `App.jsx`

Thêm callback `handleUpdateChat`:
```js
const handleUpdateChat = useCallback(async (chatId, data) => {
  const updated = await updateChat(chatId, data);
  setChats(prev => prev.map(c => c.id === chatId ? updated : c));
}, []);
```
Truyền `onUpdateChat={handleUpdateChat}` vào Sidebar.

### 6. Sửa `apiClient.js`

Thêm hàm:
```js
export function updateChat(chatId, data) {
  return request(`/chats/${encodeURIComponent(chatId)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}
```

## Data flow

```
App (chats state, handleUpdateChat)
  └─ Sidebar (activeTab, chats, activeChatId, onUpdateChat)
       ├─ ChatsPanel (khi tab='chats')
       └─ ChatConfigPanel (khi tab='config', chat=activeChat, onUpdateChat)
            └─ PUT /api/chats/:id → cập nhật chats/index.json → trả về chat updated
                 └─ App: setChats cập nhật state
```

## File thay đổi

| File | Hành động |
|---|---|
| `backend/routes/chats.js` | Thêm `router.put('/:id', ...)` |
| `frontend/src/services/apiClient.js` | Thêm `updateChat()` |
| `frontend/src/components/ChatConfigPanel.jsx` | **Tạo mới** |
| `frontend/src/components/SidebarTabs.jsx` | Thêm tab `config` |
| `frontend/src/components/Sidebar.jsx` | Render `ChatConfigPanel` khi tab config, thêm prop |
| `frontend/src/App.jsx` | Thêm `handleUpdateChat`, import `updateChat` |

## Cân nhắc

- **Loading/error state:** Hiển thị trạng thái saving và thông báo lỗi (dùng ErrorBanner pattern hiện có)
- **Sync với ChatListItem:** Khi update name trong Config tab, tên trong ChatListItem (tab Chats) phải tự cập nhật — điều này xảy ra tự nhiên vì `chats` state được update
- **Không auto-save:** Dùng nút Lưu rõ ràng để tránh ghi file liên tục khi user đang gõ
