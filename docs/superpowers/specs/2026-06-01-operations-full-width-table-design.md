# Operations Panel — Full-Width Table View Design Spec

**Dự án:** Mekong Homestay Voice Assistant
**Ngày:** 2026-06-01
**Phiên bản:** v1.0

---

## 1. Mục tiêu

Cập nhật UI tab Vận hành: khi click vào tab Vận hành, nội dung mở rộng toàn bộ màn hình chính (full-width). Màn hình chat chỉ hiển thị khi ở tab Chat. Dữ liệu trong tab Vận hành chuyển từ dạng card sang dạng bảng chuyên nghiệp, có đầy đủ CRUD (Create, Read, Update, Delete).

---

## 2. Thay đổi layout

### 2.1. Cấu trúc hiện tại

```
<div class="flex">
  <Sidebar>                           ← 280px (tab bar 40px + panel 240px)
    <SidebarTabs />
    <ChatsPanel /> | <OperationsPanel />
  </Sidebar>
  <main>                              ← flex-1
    <Header />
    <ChatWindow />
    <RecordingArea />
  </main>
</div>
```

### 2.2. Cấu trúc mới

```
<div class="flex">
  <Sidebar>                           ← 280px khi Chat, 40px khi Vận hành
    <SidebarTabs />                   ← luôn hiển thị
    {activeTab === 'chats' && <ChatsPanel />}  ← chỉ render khi Chat
  </Sidebar>
  <main>                              ← flex-1
    <Header />                        ← luôn hiển thị
    {activeTab === 'chats'
      ? <><ChatWindow /><RecordingArea /></>
      : <OperationsView />            ← full-width, không có sidebar panel
    }
    <DiaryPanel />
    <SummaryModal />
    <ErrorBanner />
  </main>
</div>
```

**Nguyên tắc:**
- Tab bar 40px luôn hiển thị bên trái để chuyển đổi qua lại giữa Chat và Vận hành
- Khi `activeTab === 'operations'`, panel 240px trong sidebar ẩn đi, main area chiếm toàn bộ phần còn lại
- ChatWindow và RecordingArea chỉ render khi `activeTab === 'chats'`

---

## 3. Component changes

### 3.1. Component tree mới

| Component | Hành động | Mô tả |
|-----------|-----------|-------|
| `Sidebar.jsx` | **Sửa** | Chỉ render panel khi `activeTab === 'chats'` |
| `OperationsPanel.jsx` | **Xóa** | Thay thế hoàn toàn bởi OperationsView |
| `OperationsView.jsx` | **Tạo mới** | Container: sub-tab bar + nút tạo mới + bảng |
| `OperationsTable.jsx` | **Tạo mới** | Bảng dữ liệu với header, rows, action buttons |
| `OperationFormModal.jsx` | **Tạo mới** | Modal form dùng chung cho Tạo mới & Chỉnh sửa |
| `App.jsx` | **Sửa** | Render có điều kiện ChatWindow+RecordingArea hoặc OperationsView |

### 3.2. OperationsView.jsx

Container chính của tab Vận hành:
- 3 sub-tab: 🏠 Phòng, 🚤 Chợ nổi, 🍜 Bữa trưa
- Truyền `rooms`, `marketTours`, `lunchOrders` từ App state
- Nút "+ Tạo mới" ở góc phải trên bảng
- Gọi `OperationsTable` để render dữ liệu

### 3.3. OperationsTable.jsx

Bảng dữ liệu dạng `<table>`:
- Props: `columns` (định nghĩa cột), `data` (dữ liệu), `onEdit`, `onDelete`
- Cột cuối: Thao tác (✏️ Sửa · 🗑️ Xóa)
- Trạng thái rỗng: hiển thị "Chưa có dữ liệu" ở giữa bảng
- Badge trạng thái: xanh lá (confirmed), vàng (pending), đỏ (cancelled)

### 3.4. OperationFormModal.jsx

Modal form dùng chung:
- Props: `isOpen`, `onClose`, `onSave`, `initialData`, `title`, `fields`
- Mode: Tạo mới (form trống) hoặc Chỉnh sửa (pre-fill từ `initialData`)
- Nút Hủy & Lưu
- Validate required fields trước khi submit

---

## 4. Bảng dữ liệu — Cột & Fields

### 4.1. Phòng (rooms)

| Cột | Field | Kiểu |
|-----|-------|------|
| Khách | `guest_name` | text |
| Loại phòng | `room_type` | text |
| Ngày nhận | `check_in` | text |
| Ngày trả | `check_out` | text |
| Trạng thái | `status` | badge |
| Thao tác | — | ✏️ Sửa · 🗑️ Xóa |

### 4.2. Chợ nổi (market_tours)

| Cột | Field | Kiểu |
|-----|-------|------|
| Tên chợ | `market_name` | text |
| Ngày | `date` | text |
| Giờ | `time` | text |
| Số khách | `num_guests` | number |
| Trạng thái | `status` | badge |
| Thao tác | — | ✏️ Sửa · 🗑️ Xóa |

### 4.3. Bữa trưa (lunch_orders)

| Cột | Field | Kiểu |
|-----|-------|------|
| Khách | `guest_name` | text |
| Món | `dish` | text |
| Ngày | `date` | text |
| Số người | `num_people` | number |
| Trạng thái | `status` | badge |
| Thao tác | — | ✏️ Sửa · 🗑️ Xóa |

---

## 5. API endpoints mới (Backend)

Tổng cộng 9 endpoint mới — mỗi resource 3 endpoint:

### 5.1. Rooms

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| `POST` | `/api/rooms` | Tạo phòng mới |
| `PUT` | `/api/rooms/:id` | Cập nhật phòng |
| `DELETE` | `/api/rooms/:id` | Xóa phòng |

### 5.2. Market Tours

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| `POST` | `/api/market_tours` | Tạo tour chợ nổi mới |
| `PUT` | `/api/market_tours/:id` | Cập nhật tour chợ nổi |
| `DELETE` | `/api/market_tours/:id` | Xóa tour chợ nổi |

### 5.3. Lunch Orders

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| `POST` | `/api/lunch_orders` | Tạo bữa trưa mới |
| `PUT` | `/api/lunch_orders/:id` | Cập nhật bữa trưa |
| `DELETE` | `/api/lunch_orders/:id` | Xóa bữa trưa |

### 5.4. Route handler pattern (dùng chung)

```js
// Pattern cho từng resource (ví dụ rooms)
router.post('/api/rooms', (req, res) => {
  const data = readJSON('rooms.json');
  const item = { id: uuidv4(), ...req.body, status: 'confirmed', createdAt: new Date().toISOString() };
  data.push(item);
  writeJSON('rooms.json', data);
  res.status(201).json(item);
});

router.put('/api/rooms/:id', (req, res) => {
  let data = readJSON('rooms.json');
  const idx = data.findIndex(item => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id }; // giữ nguyên id
  writeJSON('rooms.json', data);
  res.json(data[idx]);
});

router.delete('/api/rooms/:id', (req, res) => {
  let data = readJSON('rooms.json');
  const idx = data.findIndex(item => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data.splice(idx, 1);
  writeJSON('rooms.json', data);
  res.status(204).send();
});
```

---

## 6. Frontend API client additions

Thêm vào `apiClient.js`:

```js
// Rooms
export function createRoom(data) { return request('/rooms', { method: 'POST', body: JSON.stringify(data) }); }
export function updateRoom(id, data) { return request(`/rooms/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
export function deleteRoom(id) { return fetch(`${API_BASE}/rooms/${id}`, { method: 'DELETE' }).then(r => { if (!r.ok) throw new Error('Delete failed'); }); }

// Market Tours
export function createMarketTour(data) { return request('/market_tours', { method: 'POST', body: JSON.stringify(data) }); }
export function updateMarketTour(id, data) { return request(`/market_tours/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
export function deleteMarketTour(id) { return fetch(`${API_BASE}/market_tours/${id}`, { method: 'DELETE' }).then(r => { if (!r.ok) throw new Error('Delete failed'); }); }

// Lunch Orders
export function createLunchOrder(data) { return request('/lunch_orders', { method: 'POST', body: JSON.stringify(data) }); }
export function updateLunchOrder(id, data) { return request(`/lunch_orders/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
export function deleteLunchOrder(id) { return fetch(`${API_BASE}/lunch_orders/${id}`, { method: 'DELETE' }).then(r => { if (!r.ok) throw new Error('Delete failed'); }); }
```

---

## 7. Data flow — Ví dụ thao tác "Sửa phòng"

1. User bấm ✏️ Sửa trên dòng phòng → `OperationFormModal` mở với dữ liệu pre-fill
2. User sửa field và bấm ✅ Lưu
3. `OperationsView` gọi `updateRoom(id, data)` từ apiClient
4. Backend `PUT /api/rooms/:id` → đọc `rooms.json` → cập nhật item → ghi file
5. Response về → `OperationsView` cập nhật state `rooms` → bảng re-render

---

## 8. Xử lý lỗi

| Tình huống | Xử lý |
|-----------|-------|
| Xóa thất bại (404) | ErrorBanner: "Không tìm thấy mục để xóa" |
| Sửa thất bại (404) | ErrorBanner: "Không tìm thấy mục để sửa" |
| Tạo mới thiếu field | Validate ở frontend, không gửi request nếu thiếu required |
| Mất mạng | ErrorBanner đỏ + tự retry |
| JSON file corrupted | Backend fallback về `.bak` như hiện tại |

---

## 9. Testing

### 9.1. Backend tests

- `POST /api/rooms` → tạo phòng, verify response và file
- `PUT /api/rooms/:id` → sửa phòng, verify update
- `DELETE /api/rooms/:id` → xóa phòng, verify 204
- Lặp lại cho `/api/market_tours` và `/api/lunch_orders`
- Test 404 khi id không tồn tại
- Test validation thiếu required fields

### 9.2. Frontend tests

- Render OperationsView với dữ liệu rỗng → hiển thị "Chưa có dữ liệu"
- Render OperationsView với dữ liệu → hiển thị bảng đúng số dòng
- Click sub-tab → đổi bảng hiển thị
- Click nút Xóa → gọi API delete
- Click nút Sửa → mở modal pre-filled
- Click nút Tạo mới → mở modal trống

---

## 10. Thứ tự triển khai

1. **Backend API:** 9 endpoint CRUD trong `server.js`
2. **Backend tests:** Viết test cho các endpoint mới
3. **Frontend apiClient:** Thêm 9 hàm API mới
4. **OperationsTable.jsx:** Component bảng reusable
5. **OperationFormModal.jsx:** Modal form dùng chung
6. **OperationsView.jsx:** Container chính với sub-tabs
7. **Sidebar.jsx:** Ẩn panel khi `activeTab !== 'chats'`
8. **App.jsx:** Render có điều kiện Chat vs Operations
9. **Xóa OperationsPanel.jsx**
10. **Integration test:** Chạy app kiểm tra toàn bộ flow
