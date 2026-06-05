# Customers Table & Tab — Design

**Date:** 2026-06-05
**Status:** Approved
**Context:** Thêm bảng `customers` lưu hồ sơ khách hàng + tab "Khách hàng" trong OperationsView.

---

## Goals

- Tạo bảng `customers` với các trường: Tên, Năm sinh, Quốc tịch, SĐT, CCCD/Hộ chiếu
- Liên kết `customers` ← `rooms` qua `customer_id` (nullable)
- Thêm sub-tab "Khách hàng" trong OperationsView (cạnh Phòng, Chợ, Cơm)
- CRUD đầy đủ cho customers

---

## 1. Database Schema

### Bảng mới `customers`

| Column | Type | Constraint | Notes |
|--------|------|------------|-------|
| `id` | UUID | PK | `uuidv4()` |
| `name` | text | NOT NULL | Tên khách |
| `birth_year` | text | | Năm sinh |
| `nationality` | text | | Quốc tịch |
| `phone` | text | | SĐT |
| `id_number` | text | | CCCD / Hộ chiếu |
| `created_at` | timestamptz | NOT NULL | `new Date()` |

### Cột mới trong `rooms`

| Column | Type | Constraint | Notes |
|--------|------|------------|-------|
| `customer_id` | UUID | nullable | FK tới `customers.id` |

Giữ nguyên `guest_name` để tương thích ngược với dữ liệu cũ.

---

## 2. Backend

### Schema file mới
- `backend/db/schema/customers.js` — `pgTable('customers', ...)`
- Cập nhật `backend/db/schema/rooms.js` — thêm `customerId`
- Cập nhật `backend/db/schema/index.js` — export `customers`

### CRUD trong `dbStore.js`
- `listCustomers()` — select all, order by created_at desc
- `createCustomer(data)` — insert, return item
- `updateCustomer(id, data)` — update, return updated
- `deleteCustomer(id)` — delete by id
- `createRoom` / `updateRoom` — hỗ trợ nhận `customerId`

### Routes trong `operations.js`
- `GET /api/customers` → `listCustomers()`
- `POST /api/customers` → `createCustomer(req.body)`
- `PUT /api/customers/:id` → `updateCustomer(req.params.id, req.body)`
- `DELETE /api/customers/:id` → `deleteCustomer(req.params.id)`

### Seed data
- Thêm `db.delete(customers)` và loop insert trong `seedAll()`
- Thêm sample data trong `admin.js` checkpoint reader

### Migration
- Generate qua `drizzle-kit generate`

---

## 3. Frontend

### Không tạo tab top-level mới
- Tab "Khách hàng" là sub-tab **trong OperationsView**, cùng cấp Phòng / Chợ / Cơm

### OperationsView.jsx — thêm sub-tab `customers`
- **SUB_TAB:** `{ key: 'customers', label: 'Khách hàng' }`
- **COLUMNS:** Tên, Năm sinh, Quốc tịch, SĐT, CCCD
- **FORM_FIELDS:** 5 fields (name required, còn lại optional)
- **API map:** fetchCustomers, createCustomer, updateCustomer, deleteCustomer

### apiClient.js — thêm 4 hàm
- `fetchCustomers()`, `createCustomer(data)`, `updateCustomer(id, data)`, `deleteCustomer(id)`

### App.jsx — thêm state
- `const [customers, setCustomers] = useState([])`
- Load trong useEffect
- Handler `handleOperationsDataChange` case `'customers'`
- Truyền `customers` vào `<OperationsView>`

### SidebarTabs.jsx — không đổi
- Tab `operations` đã có, không cần thêm tab top-level

---

## 4. Testing

- Migration lên/xuống được
- CRUD API trả về đúng status code
- UI hiển thị danh sách, tạo/sửa/xóa khách hoạt động
- Không break các tính năng hiện có (rooms, market_tours, lunch_orders)
