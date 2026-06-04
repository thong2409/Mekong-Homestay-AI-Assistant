# Big Calendar — Thiết kế

**Ngày:** 2026-06-01
**Trạng thái:** Đã duyệt

## Tổng quan

Thêm 1 tab "📅 Lịch" trên sidebar ngang hàng với "Chats" và "Vận hành". Tab hiển thị calendar dạng month view, gom tất cả sự kiện từ 5 nguồn dữ liệu vào 1 lưới lịch tập trung để quan sát.

## Kiến trúc

```
SidebarTabs.jsx          ← thêm tab { key: 'calendar', icon: '📅', label: 'Lịch' }
App.jsx                  ← render <CalendarView ...> khi activeTab === 'calendar'
BigCalendar.jsx (mới)    ← component month view tự build, không thư viện
```

BigCalendar nhận toàn bộ dữ liệu qua props từ App state (rooms, marketTours, lunchOrders, tours, reminders). Không cần API mới, không đụng backend.

## Data mapping — normalize về event

Từ 5 nguồn dữ liệu, mỗi mục được map thành 1 event object:

```js
{
  id: string,         // id gốc từ nguồn
  date: string,       // "YYYY-MM-DD"
  label: string,      // text ngắn hiển thị trong cell
  type: string,       // 'check_in' | 'check_out' | 'market_tour' | 'lunch' | 'boat_tour' | 'reminder'
  source: object,     // tham chiếu object gốc
}
```

| Nguồn | Điều kiện | Type | Label mẫu |
|---|---|---|---|
| Rooms | có `check_in` | `check_in` | `🏠 Nhận {guest_name}` |
| Rooms | có `check_out` | `check_out` | `🏠 Trả {guest_name}` |
| Market Tours | có `date` | `market_tour` | `🚤 {market_name} {time}` |
| Lunch Orders | có `date` | `lunch` | `🍜 {guest_name}` |
| Boat Tours | có `date` | `boat_tour` | `🛶 {tour_name}` |
| Reminders | có `time` | `reminder` | `⏰ {task}` |

**Hàm `parseDate(raw)` — chiến lược parse theo thứ tự ưu tiên:**
1. Nếu `raw` đã là ISO date `YYYY-MM-DD` → dùng trực tiếp
2. Nếu chứa pattern `(DD/MM/YYYY)` hoặc `DD/MM/YYYY` → trích xuất
3. Nếu là `new Date(raw)` parse được → format về `YYYY-MM-DD`
4. Còn lại → trả về `null`, bỏ qua event đó

**Reminder đặc biệt:** Reminder có field `time` (không phải `date`). Nếu `time` parse không ra date → mặc định dùng ngày hôm nay, kèm text "Hôm nay" trong label.

## Layout calendar

Month view dạng lưới 7 cột (T2 → CN). Header: `◀ Tháng N / NNNN ▶` + các nút điều hướng tháng.

```
┌─────────────────────────────────────────────────────────┐
│              ◀ Tháng 6 / 2026 ▶                        │
├──────┬──────┬──────┬──────┬──────┬──────┬──────┤
│  T2  │  T3  │  T4  │  T5  │  T6  │  T7  │  CN  │
├──────┼──────┼──────┼──────┼──────┼──────┼──────┤
│      │      │      │      │      │      │  1   │
│      │      │      │      │      │      │ 🏠.. │
├──────┼──────┼──────┼──────┼──────┼──────┼──────┤
│  2   │  3   │ ...                                    │
└─────────────────────────────────────────────────────────┘
```

**Quy tắc hiển thị cell:**
- Tối đa 3 event dạng text nhỏ / cell, vượt quá hiện badge `+N`
- Mỗi event 1 dòng: emoji loại + text ngắn, font xs, truncate nếu dài
- Ngày hôm nay: highlight viền/background khác biệt
- Ngày ngoài tháng hiện tại: text xám nhạt
- Cell cao tự linh hoạt theo nội dung

**Phân biệt loại event bằng màu:**
- `check_in`: 🏠 nền xanh lá nhạt
- `check_out`: 🏠 nền cam nhạt
- `market_tour`: 🚤 nền tím nhạt
- `lunch`: 🍜 nền vàng nhạt
- `boat_tour`: 🛶 nền xanh dương nhạt
- `reminder`: ⏰ nền đỏ nhạt

## Kỹ thuật

- **Date math:** Tự tính bằng `Date` object: ngày đầu tháng, số ngày trong tháng, thứ của ngày đầu
- **State:** `currentMonth` (Date object), mặc định hôm nay. Events tính bằng `useMemo` từ props.
- **Không thư viện:** Giữ bundle nhẹ, toàn quyền CSS Tailwind
- **Sidebar:** 3 tab — Chats, Vận hành, Lịch

## Files changed

| File | Change |
|---|---|
| `frontend/src/components/SidebarTabs.jsx` | Thêm tab thứ 3 `{ key: 'calendar', icon: '📅', label: 'Lịch' }` |
| `frontend/src/App.jsx` | Import BigCalendar, render khi `activeTab === 'calendar'` |
| `frontend/src/components/BigCalendar.jsx` | **Mới** — toàn bộ logic calendar month view |

## Không thay đổi

- Backend: 0 thay đổi
- API: 0 endpoint mới
- Các component hiện tại: không sửa (trừ SidebarTabs và App)
