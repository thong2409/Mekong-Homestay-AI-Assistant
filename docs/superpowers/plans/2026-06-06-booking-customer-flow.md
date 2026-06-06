# Booking Customer Flow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `find_or_create_customer` tool and enforce customer-before-booking flow for room, market tour, and boat tour bookings.

**Architecture:** Hybrid approach — tool schema requires `customer_id` on booking tools, forcing LLM to call `find_or_create_customer` first. Prompt guides LLM to collect customer info before booking details. `find_or_create_customer` auto-executes (no confirmation dialog), booking tools still require confirmation.

**Tech Stack:** Node.js/Express, Drizzle ORM (Neon PostgreSQL), GPT-4o-mini

---

## File Map

| File | Change | Responsibility |
|------|--------|----------------|
| `backend/store/dbStore.js` | Modify | Add `getCustomer()`, `findCustomer()` |
| `backend/tools/definitions.js` | Modify | Add `find_or_create_customer` tool, update `book_room`/`book_market_tour`/`book_boat_tour` |
| `backend/handlers/toolExecutor.js` | Modify | Add `find_or_create_customer` case, update booking executors to use `customer_id` |
| `backend/routes/assistant.js` | Modify | Add `find_or_create_customer` to auto-execute list, enrich customer name for booking confirmations |
| `backend/prompts/assistantAgent.js` | Modify | Add BOOKING FLOW section, update tool list |
| `backend/handlers/toolExecutor.test.js` | Modify | Add tests for `find_or_create_customer`, update booking tests |
| `backend/routes/assistant.test.js` | Modify | Add tests for `find_or_create_customer` auto-execute flow |

---

### Task 1: Add `getCustomer` and `findCustomer` to dbStore

**File:** Modify `backend/store/dbStore.js`

- [ ] **Step 1: Add `or` to drizzle-orm import**

At line 1, change:
```js
import { eq, and, desc } from 'drizzle-orm';
```
To:
```js
import { eq, and, or, desc } from 'drizzle-orm';
```

- [ ] **Step 2: Add `getCustomer(id)` function**

After the line `export async function deleteCustomer(id) {` block (around line 389), add:
```js
export async function getCustomer(id) {
  const rows = await db.select().from(customers).where(eq(customers.id, id));
  return rows[0] || null;
}
```

- [ ] **Step 3: Add `findCustomer(phone, idNumber)` function**

After the `getCustomer` block, add:
```js
export async function findCustomer(phone, idNumber) {
  const conditions = [];
  if (phone) conditions.push(eq(customers.phone, phone));
  if (idNumber) conditions.push(eq(customers.idNumber, idNumber));
  if (conditions.length === 0) return [];

  const rows = await db.select().from(customers)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions));
  return rows;
}
```

- [ ] **Step 4: Commit**

```bash
git add backend/store/dbStore.js
git commit -m "feat: add getCustomer and findCustomer to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Update tool definitions

**File:** Modify `backend/tools/definitions.js`

- [ ] **Step 1: Add `find_or_create_customer` tool definition**

Insert BEFORE the `book_boat_tour` definition (before the comment `// ---- Đặt phòng ----` doesn't exist; insert at the top of the TOOLS array, before `book_boat_tour`):

```js
  {
    type: 'function',
    function: {
      name: 'find_or_create_customer',
      description: 'Tìm khách hàng qua số điện thoại hoặc CMND/CCCD. Nếu đã tồn tại thì trả về thông tin khách cũ, nếu chưa có thì tạo mới. Dùng trước khi đặt phòng hoặc tour.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Họ tên khách hàng',
          },
          phone: {
            type: 'string',
            description: 'Số điện thoại',
          },
          id_number: {
            type: 'string',
            description: 'CMND/CCCD/Hộ chiếu',
          },
          birth_year: {
            type: 'string',
            description: 'Năm sinh (optional)',
          },
          nationality: {
            type: 'string',
            description: 'Quốc tịch (optional)',
          },
        },
        required: ['name', 'phone', 'id_number'],
      },
    },
  },
```

- [ ] **Step 2: Modify `book_room` — replace `guest_name` with `customer_id`**

Replace the `book_room` tool definition (lines 85-111 in the current file):

```js
  {
    type: 'function',
    function: {
      name: 'book_room',
      description: 'Đặt phòng lưu trú cho khách tại homestay. Dùng khi chủ nhà yêu cầu đặt phòng.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          room_type: {
            type: 'string',
            description: 'Loại phòng, ví dụ: phòng đơn, phòng đôi, phòng gia đình',
          },
          check_in: {
            type: 'string',
            description: 'Ngày nhận phòng (định dạng tự nhiên hoặc ISO date)',
          },
          check_out: {
            type: 'string',
            description: 'Ngày trả phòng (định dạng tự nhiên hoặc ISO date)',
          },
        },
        required: ['customer_id', 'room_type', 'check_in', 'check_out'],
      },
    },
  },
```

- [ ] **Step 3: Modify `book_market_tour` — add `customer_id` to required**

Replace the `book_market_tour` tool definition (currently has `market_name`, `date`, `time`, `num_guests`):

```js
  {
    type: 'function',
    function: {
      name: 'book_market_tour',
      description: 'Đặt tour chợ nổi cho khách. Dùng khi chủ nhà yêu cầu đặt tour chợ nổi.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          market_name: {
            type: 'string',
            description: 'Tên chợ nổi, ví dụ: Chợ nổi Cái Răng, Chợ nổi Phong Điền',
          },
          date: {
            type: 'string',
            description: 'Ngày đi tour (định dạng tự nhiên hoặc ISO date)',
          },
          time: {
            type: 'string',
            description: 'Giờ đi tour, ví dụ: 05:00, 7 giờ sáng',
          },
          num_guests: {
            type: 'number',
            description: 'Số lượng khách (optional)',
          },
        },
        required: ['customer_id', 'market_name', 'date', 'time'],
      },
    },
  },
```

- [ ] **Step 4: Modify `book_boat_tour` — add `customer_id` to required**

Replace the `book_boat_tour` tool definition (currently first in the TOOLS array):

```js
  {
    type: 'function',
    function: {
      name: 'book_boat_tour',
      description: 'Đặt tour thuyền/ghe cho khách. Dùng khi chủ nhà yêu cầu đặt tour.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          tour_name: {
            type: 'string',
            description: 'Tên tour, ví dụ: Chợ nổi Cái Răng, Chợ nổi Phong Điền, Cồn Sơn, Tour sông nước',
          },
          date: {
            type: 'string',
            description: 'Ngày tour (định dạng tự nhiên hoặc ISO date)',
          },
          time: {
            type: 'string',
            description: 'Giờ tour, ví dụ: 05:00, 7 giờ sáng',
          },
          num_guests: {
            type: 'number',
            description: 'Số lượng khách (optional)',
          },
        },
        required: ['customer_id', 'tour_name', 'date', 'time'],
      },
    },
  },
```

- [ ] **Step 5: Commit**

```bash
git add backend/tools/definitions.js
git commit -m "feat: add find_or_create_customer tool, update booking tools to require customer_id

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Update toolExecutor — add find_or_create_customer and update booking executors

**File:** Modify `backend/handlers/toolExecutor.js`

- [ ] **Step 1: Update imports to include findCustomer, createCustomer, getCustomer**

At line 1-8, change the import block:
```js
import {
  listTours, createTour,
  listNotes, createNote,
  listReminders, createReminder,
  listRooms, createRoom, updateRoom,
  listMarketTours, createMarketTour, updateMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder,
} from '../store/dbStore.js';
```
To:
```js
import {
  listTours, createTour,
  listNotes, createNote,
  listReminders, createReminder,
  listRooms, createRoom, updateRoom,
  listMarketTours, createMarketTour, updateMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder,
  findCustomer, createCustomer, getCustomer,
} from '../store/dbStore.js';
```

- [ ] **Step 2: Add `find_or_create_customer` case to `executeAction`**

Insert BEFORE the `case 'book_boat_tour':` line (around line 40):

```js
    case 'find_or_create_customer': {
      const customers = await findCustomer(args.phone, args.id_number);
      if (customers.length > 0) {
        const c = customers[0];
        return {
          success: true,
          data: c,
          alreadyExisted: true,
          message: `Đã tìm thấy khách: ${c.name}`,
        };
      }
      const newCustomer = await createCustomer({
        name: args.name,
        phone: args.phone,
        idNumber: args.id_number,
        birthYear: args.birth_year || null,
        nationality: args.nationality || null,
        createdAt: new Date(),
      });
      return {
        success: true,
        data: newCustomer,
        alreadyExisted: false,
        message: `Đã tạo khách mới: ${newCustomer.name}`,
      };
    }
```

- [ ] **Step 3: Update `book_room` case**

Replace the `case 'book_room':` block (around lines 72-81):

```js
    case 'book_room': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const room = await createRoom({
        guest_name: customer.name,
        room_type: args.room_type,
        check_in: args.check_in,
        check_out: args.check_out,
        status: 'confirmed',
        customer_id: args.customer_id,
        createdAt: now,
      });
      return { success: true, savedItem: room, message: `Đã đặt phòng ${args.room_type} cho ${customer.name}` };
    }
```

- [ ] **Step 4: Update `book_market_tour` case**

Replace the `case 'book_market_tour':` block (around lines 84-93):

```js
    case 'book_market_tour': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const marketTour = await createMarketTour({
        market_name: args.market_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'confirmed',
        createdAt: now,
      });
      return { success: true, savedItem: marketTour, message: `Đã đặt tour ${args.market_name} cho ${customer.name}` };
    }
```

- [ ] **Step 5: Update `book_boat_tour` case**

Replace the `case 'book_boat_tour':` block (around lines 39-49):

```js
    case 'book_boat_tour': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const tour = await createTour({
        tourName: args.tour_name,
        date: args.date,
        time: args.time || '',
        numGuests: args.num_guests || undefined,
        status: 'pending',
        createdAt: now,
      });
      return { success: true, savedItem: tour, message: `Đã đặt tour ${args.tour_name} cho ${customer.name}` };
    }
```

- [ ] **Step 6: Update `generateConfirmationText` for `book_room`**

Replace the `case 'book_room':` line:
```js
    case 'book_room':
      return `Hệ thống sẽ đặt phòng ${args.room_type} cho ${args.guest_name}${args.check_in ? ` nhận ${args.check_in}` : ''}${args.check_out ? ` trả ${args.check_out}` : ''}. Xác nhận?`;
```
To:
```js
    case 'book_room': {
      const roomCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt phòng ${args.room_type} cho ${roomCustLabel}${args.check_in ? ` nhận ${args.check_in}` : ''}${args.check_out ? ` trả ${args.check_out}` : ''}. Xác nhận?`;
    }
```

- [ ] **Step 7: Update `generateConfirmationText` for `book_market_tour`**

Replace the `case 'book_market_tour':` line:
```js
    case 'book_market_tour':
      return `Hệ thống sẽ đặt tour ${args.market_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
```
To:
```js
    case 'book_market_tour': {
      const mtCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt tour ${args.market_name} cho ${mtCustLabel}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? `, ${args.num_guests} khách` : ''}. Xác nhận?`;
    }
```

- [ ] **Step 8: Update `generateConfirmationText` for `book_boat_tour`**

Replace the `case 'book_boat_tour':` line:
```js
    case 'book_boat_tour':
      return `Hệ thống sẽ đặt tour ${args.tour_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
```
To:
```js
    case 'book_boat_tour': {
      const btCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt tour ${args.tour_name} cho ${btCustLabel}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? `, ${args.num_guests} khách` : ''}. Xác nhận?`;
    }
```

- [ ] **Step 9: Commit**

```bash
git add backend/handlers/toolExecutor.js
git commit -m "feat: add find_or_create_customer executor, update booking executors for customer_id

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Update assistant route — auto-execute find_or_create_customer, enrich confirmation

**File:** Modify `backend/routes/assistant.js`

- [ ] **Step 1: Add `getCustomer` to imports**

At line 5, change:
```js
import { getConversation, createConversation, updateConversation, touchConversation, appendMessages } from '../store/dbStore.js';
```
To:
```js
import { getConversation, createConversation, updateConversation, touchConversation, appendMessages, getCustomer } from '../store/dbStore.js';
```

- [ ] **Step 2: Add `find_or_create_customer` to auto-execute query list**

At line 194, change:
```js
      if (['list_rooms', 'list_market_tours', 'list_lunch_orders'].includes(fnName)) {
```
To:
```js
      if (['list_rooms', 'list_market_tours', 'list_lunch_orders', 'find_or_create_customer'].includes(fnName)) {
```

- [ ] **Step 3: Add customer name enrichment before confirmation for booking tools**

Before the line `await appendMessages(chatId, [userChatMsg]);` (around line 251, inside the non-query tool branch), add:

```js
      // Enrich booking args with customer name for confirmation text
      if (['book_room', 'book_market_tour', 'book_boat_tour'].includes(fnName) && fnArgs.customer_id) {
        try {
          const customer = await getCustomer(fnArgs.customer_id);
          if (customer) {
            fnArgs._customer_name = customer.name;
          }
        } catch {
          // Keep going without customer name if lookup fails
        }
      }
```

Note: This block must go AFTER the closing `}` of the query-tools `if` block and BEFORE `await appendMessages(chatId, [userChatMsg]);`.

- [ ] **Step 4: Commit**

```bash
git add backend/routes/assistant.js
git commit -m "feat: add find_or_create_customer auto-execute, enrich booking confirmation with customer name

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Update assistant prompt — add BOOKING FLOW section

**File:** Modify `backend/prompts/assistantAgent.js`

- [ ] **Step 1: Update the TASK EXECUTION tool list**

At line 63 (in section 2. TASK EXECUTION), change:
```
BOOKING:   book_boat_tour, book_room, book_market_tour, order_lunch
```
To:
```
CUSTOMER:  find_or_create_customer
BOOKING:   book_boat_tour, book_room, book_market_tour, order_lunch
```

- [ ] **Step 2: Add section 7. BOOKING FLOW before the date line**

Insert before the line `\`${dateLine}\`;` (around line 101), add the new section. The section 6 CORRECTION METADATA ends around line 99. Insert:

```js

  ### 7. BOOKING FLOW (room, market_tour, boat_tour)

  When the host wants to book a room, market tour, or boat tour, you MUST
  follow this order:

  Step 1 — GET CUSTOMER FIRST:
  - Ask for 3 required fields: HỌ TÊN + SỐ ĐIỆN THOẠI + CMND/CCCD/HỘ CHIẾU
  - Also ask for optional: năm sinh, quốc tịch
  - BEFORE asking about room type, check-in date, or any booking detail
  - Once host provides the info, call find_or_create_customer FIRST
  - This tool auto-executes (no confirmation). You'll get back the customer_id.

  Step 2 — THEN GET BOOKING DETAILS:
  - After receiving customer_id from Step 1, ask for booking details:
    * room_type, check_in, check_out (for rooms)
    * market_name, date, time (for market tours)
    * tour_name, date, time (for boat tours)
  - Ask for ALL missing booking parameters at once

  Step 3 — EXECUTE:
  - Call book_room / book_market_tour / book_boat_tour with customer_id
    from Step 1 (UUID string), NOT a name
  - These tools go through confirmation dialog

  If the host provides both customer info AND booking info in one message
  (e.g., "Đặt phòng cho anh A 0912345678 CCCD 079123456789, phòng đôi,
  nhận 7/6 trả 9/6"), call find_or_create_customer ONLY in this turn.
  In the NEXT turn, after receiving the customer_id, call the booking tool.
```

- [ ] **Step 3: Commit**

```bash
git add backend/prompts/assistantAgent.js
git commit -m "feat: add BOOKING FLOW section to assistant prompt

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Update toolExecutor tests

**File:** Modify `backend/handlers/toolExecutor.test.js`

- [ ] **Step 1: Add mocks for `findCustomer`, `createCustomer`, `getCustomer`**

In the `mocks` object (inside `vi.hoisted`), add:
```js
  findCustomer: vi.fn(),
  createCustomer: vi.fn(),
  getCustomer: vi.fn(),
```

- [ ] **Step 2: Add them to the mock module**

In the `vi.mock('../store/dbStore.js', ...)` block, add:
```js
  findCustomer: mocks.findCustomer,
  createCustomer: mocks.createCustomer,
  getCustomer: mocks.getCustomer,
```

- [ ] **Step 3: Update test data to use `customer_id` instead of `guest_name`**

In the `executeAction — query tools` describe block, update `testRooms` to include `customer_id`:
```js
  const testRooms = [
    {
      id: 'room-1',
      guestName: 'Harry',
      guest_name: 'Harry',
      room_type: 'phòng đơn',
      check_in: '2026-06-01',
      check_out: '2026-06-02',
      status: 'confirmed',
      customerId: 'customer-uuid-1',
      customer_id: 'customer-uuid-1',
      createdAt: '2026-06-01T21:01:06.017Z',
    },
    ...
  ];
```

- [ ] **Step 4: Update `book_boat_tour` test to use `customer_id`**

Replace the `book_boat_tour` test (around line 39) with:

```js
  it('executes book_boat_tour with customer_id', async () => {
    const mockCustomer = {
      id: 'customer-uuid-1',
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      idNumber: '079123456789',
    };
    const mockTour = {
      id: 'test-tour-id',
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    mocks.getCustomer.mockResolvedValue(mockCustomer);
    mocks.createTour.mockResolvedValue(mockTour);

    const result = await executeAction('book_boat_tour', {
      customer_id: 'customer-uuid-1',
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.tour_name).toBe('Chợ nổi Cái Răng');
    expect(result.message).toContain('Nguyễn Văn A');
    expect(mocks.getCustomer).toHaveBeenCalledWith('customer-uuid-1');
    expect(mocks.createTour).toHaveBeenCalledTimes(1);
  });
```

- [ ] **Step 5: Add `find_or_create_customer` tests**

Add a new `describe` block before the closing of the file:

```js
describe('executeAction — find_or_create_customer', () => {
  beforeEach(() => {
    mocks.findCustomer.mockReset();
    mocks.createCustomer.mockReset();
  });

  it('returns existing customer when found by phone', async () => {
    const existingCustomer = {
      id: 'existing-cust-id',
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      idNumber: '079123456789',
      birthYear: '1990',
      nationality: 'Việt Nam',
      createdAt: new Date().toISOString(),
    };
    mocks.findCustomer.mockResolvedValue([existingCustomer]);

    const result = await executeAction('find_or_create_customer', {
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      id_number: '079123456789',
    });

    expect(result.success).toBe(true);
    expect(result.alreadyExisted).toBe(true);
    expect(result.data.name).toBe('Nguyễn Văn A');
    expect(result.message).toContain('Đã tìm thấy khách');
    expect(mocks.createCustomer).not.toHaveBeenCalled();
  });

  it('creates new customer when not found', async () => {
    mocks.findCustomer.mockResolvedValue([]);

    const newCustomer = {
      id: 'new-cust-id',
      name: 'Trần Thị B',
      phone: '0987654321',
      idNumber: '123456789012',
      birthYear: null,
      nationality: null,
      createdAt: new Date().toISOString(),
    };
    mocks.createCustomer.mockResolvedValue(newCustomer);

    const result = await executeAction('find_or_create_customer', {
      name: 'Trần Thị B',
      phone: '0987654321',
      id_number: '123456789012',
    });

    expect(result.success).toBe(true);
    expect(result.alreadyExisted).toBe(false);
    expect(result.data.name).toBe('Trần Thị B');
    expect(result.message).toContain('Đã tạo khách mới');
    expect(mocks.createCustomer).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 6: Add `book_room` test with customer_id**

Add to the existing executeAction describe:

```js
  it('executes book_room with customer_id', async () => {
    mocks.getCustomer.mockResolvedValue({ id: 'cust-1', name: 'Nguyễn Văn A' });

    const result = await executeAction('book_room', {
      customer_id: 'cust-1',
      room_type: 'phòng đôi',
      check_in: '2026-06-07',
      check_out: '2026-06-09',
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain('Nguyễn Văn A');
    expect(mocks.getCustomer).toHaveBeenCalledWith('cust-1');
  });

  it('book_room returns error for unknown customer_id', async () => {
    mocks.getCustomer.mockResolvedValue(null);

    const result = await executeAction('book_room', {
      customer_id: 'nonexistent-cust',
      room_type: 'phòng đơn',
      check_in: '2026-06-07',
      check_out: '2026-06-08',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Không tìm thấy khách');
  });
```

- [ ] **Step 7: Run tests to verify**

```bash
cd backend && npx vitest run handlers/toolExecutor.test.js
```
Expected: all tests pass.

- [ ] **Step 8: Commit**

```bash
git add backend/handlers/toolExecutor.test.js
git commit -m "test: add find_or_create_customer tests, update booking tests for customer_id

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Update assistant route tests

**File:** Modify `backend/routes/assistant.test.js`

- [ ] **Step 1: Add `getCustomer` mock**

In the `vi.mock('../store/dbStore.js'` block, add:
```js
  getCustomer: vi.fn(),
```

And in the `mocks` object (inside `vi.hoisted`), add:
```js
  getCustomer: vi.fn(),
```

- [ ] **Step 2: Add a mock for the execute import**

Since the assistant route imports `executeAction` and `generateConfirmationText` from `../handlers/toolExecutor.js`, we need to mock it. Actually wait — the test currently doesn't mock toolExecutor because it only tests the LLM response parsing. The `executeAction` is called for query tools. Let me look at what needs mocking...

Actually, the existing test only mocks `llm.js` and `dbStore.js`. It does NOT mock `toolExecutor.js`. For the `find_or_create_customer` flow through the assistant route, it calls `executeAction('find_or_create_customer', fnArgs)` which goes through a real `executeAction`, which calls real `findCustomer`/`createCustomer` from the mocked dbStore. So I need to make available those mocks.

Let me add the necessary mocks to the test file:

In the `vi.mock('../store/dbStore.js'` block, add:
```js
  findCustomer: vi.fn().mockResolvedValue([]),
  createCustomer: vi.fn().mockResolvedValue({ id: 'new-cust', name: 'Test Customer' }),
  getCustomer: vi.fn().mockResolvedValue({ id: 'cust-1', name: 'Test Customer' }),
```

- [ ] **Step 3: Add test for find_or_create_customer auto-execute**

Add to the describe block:

```js
  it('auto-executes find_or_create_customer and returns result', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            tool_calls: [
              {
                id: 'call_456',
                type: 'function',
                function: {
                  name: 'find_or_create_customer',
                  arguments: JSON.stringify({
                    name: 'Nguyễn Văn A',
                    phone: '0912345678',
                    id_number: '079123456789',
                  }),
                },
              },
            ],
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'đặt phòng cho anh A 0912345678 CCCD 079123456789',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('message');
    expect(body.speaker).toBe('assistant');
    expect(body.language).toBe('vi');
  });
```

- [ ] **Step 4: Run tests to verify**

```bash
cd backend && npx vitest run routes/assistant.test.js
```
Expected: all tests pass (including existing ones).

- [ ] **Step 5: Commit**

```bash
git add backend/routes/assistant.test.js
git commit -m "test: add find_or_create_customer assistant route test

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Run full test suite

- [ ] **Step 1: Run all backend tests**

```bash
cd backend && npx vitest run
```

Expected: all tests pass, no regressions.

- [ ] **Step 2: Manual smoke test (if app is running)**

```bash
# Start the backend if not running
cd backend && node server.js
```

Test flow via curl:
```bash
# Turn 1: Host asks to book a room
curl -X POST http://localhost:3001/api/assistant \
  -H 'Content-Type: application/json' \
  -d '{"speaker":"host","text":"đặt phòng cho anh A","conversationContext":[],"skip_correction":true}'
# Expected: clarification asking for customer info (name, phone, CCCD)

# Turn 2: Host provides customer info
curl -X POST http://localhost:3001/api/assistant \
  -H 'Content-Type: application/json' \
  -d '{"speaker":"host","text":"Nguyễn Văn A, 0912345678, 079123456789","conversationContext":[],"skip_correction":true}'
# Expected: find_or_create_customer auto-executes, LLM asks for booking details
```

- [ ] **Step 3: Commit any final changes**
