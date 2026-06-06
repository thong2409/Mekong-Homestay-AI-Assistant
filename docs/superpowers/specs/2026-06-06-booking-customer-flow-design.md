# Booking Customer Flow — Design Spec

**Ngày:** 2026-06-06
**Trạng thái:** Design approved
**Liên quan:** [Mekong Homestay Design Spec](./2026-06-01-mekong-homestay-design.md)

---

## 1. Vấn đề

Hiện tại, khi chủ nhà đặt phòng (`book_room`), LLM chỉ yêu cầu `guest_name` dạng text. Không có thông tin khách hàng có cấu trúc (SĐT, CCCD) để quản lý lâu dài hoặc nhận diện khách quay lại. Bảng `customers` và field `rooms.customer_id` đã tồn tại trong DB nhưng chưa có tool để LLM tận dụng.

## 2. Giải pháp — Hybrid (Prompt + Tool Schema)

Tool schema ràng buộc cứng `customer_id` cho các booking tool. LLM buộc phải gọi `find_or_create_customer` trước để lấy `customer_id`, không thể book nếu thiếu.

Prompt hướng dẫn LLM hỏi thông tin khách hàng trước, sau đó mới hỏi chi tiết booking.

## 3. Thiết kế chi tiết

### 3.1. Tool mới: `find_or_create_customer`

**Loại:** Auto-execute (không cần confirmation dialog)
**Mục đích:** Tìm khách qua SĐT/CCCD, tạo mới nếu chưa có

| Parameter | Required | Mô tả |
|-----------|----------|-------|
| `name` | ✅ | Họ tên khách |
| `phone` | ✅ | Số điện thoại |
| `id_number` | ✅ | CMND/CCCD/Hộ chiếu |
| `birth_year` | ❌ | Năm sinh |
| `nationality` | ❌ | Quốc tịch |

**Logic phía backend:**
1. `SELECT` customer WHERE `phone = ?` OR `id_number = ?`
2. Nếu tìm thấy → trả về customer + `alreadyExisted: true`
3. Nếu không → `INSERT` customer mới → trả về + `alreadyExisted: false`

### 3.2. Tool sửa: `book_room`

| Parameter | Change |
|-----------|--------|
| `guest_name` | ❌ Xóa |
| `customer_id` | ✅ Thêm (required, UUID string) |
| `room_type` | Giữ nguyên (required) |
| `check_in` | Giữ nguyên (required) |
| `check_out` | Giữ nguyên (required) |

### 3.3. Tool sửa: `book_market_tour`

Không có field `guest_name` trước đây. Thêm `customer_id` (required).

### 3.4. Tool sửa: `book_boat_tour`

Không có field `guest_name` trước đây. Thêm `customer_id` (required).

### 3.5. Tool giữ nguyên: `order_lunch`

Vẫn dùng `guest_name` text như cũ. Không áp dụng customer flow.

## 4. Flow hội thoại

```
Chủ: "Đặt phòng cho anh A"
LLM:  "Cho tôi thông tin của anh A: họ tên, SĐT, CCCD?"

Chủ: "Nguyễn Văn A, 0912345678, 079123456789"
LLM:  → gọi find_or_create_customer → auto-execute → có customer_id
LLM:  "Đã lưu thông tin anh A. Anh A muốn loại phòng nào, ngày nhận/trả?"

Chủ: "Phòng đôi, nhận 7/6, trả 9/6"
LLM:  → gọi book_room(customer_id, "phòng đôi", "7/6", "9/6")
      → pending_action → confirmation dialog
```

Nếu chủ nhà cung cấp tất cả trong 1 câu (customer info + booking info), LLM phải gọi `find_or_create_customer` trước, nhận kết quả, rồi turn sau mới gọi book. Không thể gọi song song vì `book_room` cần `customer_id` từ kết quả của `find_or_create_customer`.

## 5. Prompt changes

Thêm section mới trong `assistantAgent.js`:

```
### 7. BOOKING FLOW (room, market_tour, boat_tour)

When the host wants to book a room, market tour, or boat tour, you MUST
follow this order:

Step 1 — GET CUSTOMER FIRST:
- Ask for 3 required fields: HỌ TÊN + SỐ ĐIỆN THOẠI + CMND/CCCD/HỘ CHIẾU
- Also ask for optional: năm sinh, quốc tịch
- BEFORE asking about room type, dates, or anything about the booking
- Once host provides, call find_or_create_customer FIRST
- This tool auto-executes, no confirmation needed

Step 2 — THEN GET BOOKING DETAILS:
- room_type, check_in, check_out (for rooms)
- market_name, date, time (for market tours)
- tour_name, date, time (for boat tours)
- Ask for ALL missing booking parameters at once

Step 3 — EXECUTE:
- Call book_room / book_market_tour / book_boat_tour
- These require customer_id from Step 1 (UUID string), NOT a name
- These tools go through confirmation dialog
```

## 6. Files thay đổi

| # | File | Thay đổi |
|---|------|---------|
| 1 | `backend/store/dbStore.js` | Thêm `findCustomer(phone, idNumber)` |
| 2 | `backend/tools/definitions.js` | Thêm `find_or_create_customer`, sửa `book_room`/`book_market_tour`/`book_boat_tour` dùng `customer_id` |
| 3 | `backend/handlers/toolExecutor.js` | Thêm case `find_or_create_customer` (auto-execute), sửa confirmation text & executor của 3 booking tool |
| 4 | `backend/routes/assistant.js` | Thêm `find_or_create_customer` vào danh sách auto-execute query tools |
| 5 | `backend/prompts/assistantAgent.js` | Thêm section BOOKING FLOW, cập nhật tool list |

## 7. Thứ tự triển khai

1. **DB layer** — `findCustomer()` trong `dbStore.js`
2. **Tool definitions** — thêm `find_or_create_customer`, sửa 3 booking tool
3. **Tool executor** — logic find-or-create, cập nhật executor & confirmation
4. **Assistant route** — thêm vào auto-execute list
5. **Prompt** — thêm BOOKING FLOW section
6. **Kiểm tra thủ công** — chạy app, test flow
