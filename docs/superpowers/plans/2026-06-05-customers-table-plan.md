# Customers Table & Tab — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `customers` table with CRUD API and a "Khách hàng" sub-tab inside OperationsView.

**Architecture:** Follows existing patterns exactly — Drizzle pgTable schema → dbStore CRUD → Express routes → apiClient → OperationsView sub-tab with columns/form/api maps. Also adds `customer_id` column to `rooms` table (nullable FK).

**Tech Stack:** Drizzle ORM (PostgreSQL), Express, React 18 + Tailwind CSS

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| CREATE | `backend/db/schema/customers.js` | Drizzle pgTable definition |
| MODIFY | `backend/db/schema/rooms.js` | Add `customerId` column |
| MODIFY | `backend/db/schema/index.js` | Export `customers` table |
| MODIFY | `backend/store/dbStore.js` | CRUD functions + seedAll update |
| MODIFY | `backend/routes/operations.js` | REST endpoints for `/customers` |
| MODIFY | `backend/routes/admin.js` | Read `customers.json` checkpoint |
| CREATE | `backend/data/sample_checkpoint/customers.json` | Sample customer data |
| GENERATE | `backend/migrations/` (auto) | Drizzle Kit migration SQL |
| MODIFY | `frontend/src/services/apiClient.js` | 4 fetch functions |
| MODIFY | `frontend/src/components/OperationsView.jsx` | Sub-tab, columns, form, API map |
| MODIFY | `frontend/src/App.jsx` | State, loader, handler, props |

---

### Task 1: Create customers schema file

**Files:**
- Create: `backend/db/schema/customers.js`

- [ ] **Step 1: Write the schema**

```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  birthYear: text('birth_year'),
  nationality: text('nationality'),
  phone: text('phone'),
  idNumber: text('id_number'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 2: Commit**

```bash
git add backend/db/schema/customers.js
git commit -m "feat: add customers schema definition"
```

---

### Task 2: Add customerId column to rooms schema

**Files:**
- Modify: `backend/db/schema/rooms.js`

- [ ] **Step 1: Add `customerId` column**

Change the `rooms` table from:
```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  roomType: text('room_type').notNull(),
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```
To:
```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  roomType: text('room_type').notNull(),
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  status: text('status').default('confirmed'),
  customerId: uuid('customer_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 2: Commit**

```bash
git add backend/db/schema/rooms.js
git commit -m "feat: add customer_id column to rooms schema"
```

---

### Task 3: Update schema index to export customers

**Files:**
- Modify: `backend/db/schema/index.js`

- [ ] **Step 1: Add export line**

Add after line 9 (`export { lunchOrders } from './lunch_orders.js';`):
```js
export { customers } from './customers.js';
```

- [ ] **Step 2: Commit**

```bash
git add backend/db/schema/index.js
git commit -m "feat: export customers table from schema index"
```

---

### Task 4: Add customers CRUD to dbStore

**Files:**
- Modify: `backend/store/dbStore.js`

- [ ] **Step 1: Add `customers` to the import**

Change the import block (lines 1-17) to add `customers`:
```js
import {
  guests,
  conversations,
  messages,
  tours,
  notes,
  reminders,
  rooms,
  marketTours,
  lunchOrders,
  tourSessions,
  tourNotes,
  tourTemplates,
  customers,
} from '../db/schema/index.js';
```

- [ ] **Step 2: Add CRUD functions for customers**

Insert after line 350 (after `deleteLunchOrder`) and before `// ---- Tour Sessions ----`:

```js
// ---- Customers ----

export async function listCustomers() {
  return db.select().from(customers).orderBy(desc(customers.createdAt));
}

export async function createCustomer(data) {
  const c = {
    id: data.id || uuidv4(),
    name: data.name || data.guest_name,
    birthYear: data.birthYear || data.birth_year || null,
    nationality: data.nationality || null,
    phone: data.phone || null,
    idNumber: data.idNumber || data.id_number || null,
    createdAt: toDate(data.createdAt),
  };
  await db.insert(customers).values(c);
  return c;
}

export async function updateCustomer(id, data) {
  const dbData = {};
  if (data.name !== undefined) dbData.name = data.name;
  if (data.birthYear !== undefined) dbData.birthYear = data.birthYear;
  if (data.nationality !== undefined) dbData.nationality = data.nationality;
  if (data.phone !== undefined) dbData.phone = data.phone;
  if (data.idNumber !== undefined) dbData.idNumber = data.idNumber;
  const rows = await db.update(customers).set(dbData).where(eq(customers.id, id)).returning();
  return rows[0] || null;
}

export async function deleteCustomer(id) {
  await db.delete(customers).where(eq(customers.id, id));
}
```

- [ ] **Step 3: Update `createRoom` to accept `customerId`**

In the `createRoom` function, add `customerId` to the room object (after `status` line):
```js
export async function createRoom(data) {
  const room = {
    id: data.id || uuidv4(),
    guestName: data.guestName || data.guest_name,
    roomType: data.roomType || data.room_type,
    checkIn: data.checkIn || data.check_in || null,
    checkOut: data.checkOut || data.check_out || null,
    status: data.status || 'confirmed',
    customerId: data.customerId || data.customer_id || null,
    createdAt: toDate(data.createdAt),
  };
  await db.insert(rooms).values(room);
  return room;
}
```

- [ ] **Step 4: Update `updateRoom` to accept `customerId`**

Add inside `updateRoom`'s `if` block (after `if (data.status !== undefined)`):
```js
  if (data.customerId !== undefined) dbData.customerId = data.customerId;
```

- [ ] **Step 5: Update `seedAll` to handle customers**

Change the function signature, destructure, delete, and insert:

Function signature — change:
```js
export async function seedAll({ tours: tData, notes: nData, reminders: rData, rooms: rmData, marketTours: mtData, lunchOrders: loData }) {
```
To:
```js
export async function seedAll({ tours: tData, notes: nData, reminders: rData, rooms: rmData, marketTours: mtData, lunchOrders: loData, customers: cData }) {
```

Delete block — add after `await db.delete(lunchOrders);`:
```js
  await db.delete(customers);
```

Insert block — add after `for (const l of (loData || [])) await createLunchOrder(l);`:
```js
  for (const c of (cData || [])) await createCustomer(c);
```

Return block — add `customers: cData?.length || 0,` to the returned object.

- [ ] **Step 6: Commit**

```bash
git add backend/store/dbStore.js
git commit -m "feat: add customers CRUD + update rooms for customerId + seedAll"
```

---

### Task 5: Add customers REST routes

**Files:**
- Modify: `backend/routes/operations.js`

- [ ] **Step 1: Add imports**

Change import line to include customer functions:
```js
import {
  listRooms, createRoom, updateRoom, deleteRoom,
  listMarketTours, createMarketTour, updateMarketTour, deleteMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder, deleteLunchOrder,
  listCustomers, createCustomer, updateCustomer, deleteCustomer,
} from '../store/dbStore.js';
```

- [ ] **Step 2: Add routes**

Insert after line 98 (after lunch orders delete route) and before `export { router as operationsRouter };`:

```js
// --- Customers ---

router.get('/customers', async (_req, res) => {
  res.json(await listCustomers());
});

router.post('/customers', async (req, res) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }
  const item = await createCustomer(req.body);
  res.status(201).json(item);
});

router.put('/customers/:id', async (req, res) => {
  const updated = await updateCustomer(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Customer not found' });
  res.json(updated);
});

router.delete('/customers/:id', async (req, res) => {
  try {
    await deleteCustomer(req.params.id);
    res.status(204).send();
  } catch {
    res.status(404).json({ error: 'Customer not found' });
  }
});
```

- [ ] **Step 3: Commit**

```bash
git add backend/routes/operations.js
git commit -m "feat: add /api/customers CRUD routes"
```

---

### Task 6: Create sample customer data

**Files:**
- Create: `backend/data/sample_checkpoint/customers.json`

- [ ] **Step 1: Write sample data**

```json
[
  {
    "id": "cust-001",
    "name": "John Smith",
    "birth_year": "1985",
    "nationality": "Mỹ",
    "phone": "+1-555-0101",
    "id_number": "P12345678",
    "createdAt": "2026-06-01T08:00:00.000Z"
  },
  {
    "id": "cust-002",
    "name": "Ahmed Al-Rashid",
    "birth_year": "1978",
    "nationality": "UAE",
    "phone": "+971-50-1234567",
    "id_number": "A98765432",
    "createdAt": "2026-06-01T08:05:00.000Z"
  },
  {
    "id": "cust-003",
    "name": "Sarah Johnson",
    "birth_year": "1992",
    "nationality": "Úc",
    "phone": "+61-4-1234-5678",
    "id_number": "N1234567",
    "createdAt": "2026-06-01T08:10:00.000Z"
  },
  {
    "id": "cust-004",
    "name": "Chen Wei",
    "birth_year": "1988",
    "nationality": "Trung Quốc",
    "phone": "+86-138-1234-5678",
    "id_number": "E12345678",
    "createdAt": "2026-06-01T08:15:00.000Z"
  },
  {
    "id": "cust-005",
    "name": "Chiara Rossi",
    "birth_year": "1995",
    "nationality": "Ý",
    "phone": "+39-333-1234567",
    "id_number": "YA1234567",
    "createdAt": "2026-06-01T08:20:00.000Z"
  },
  {
    "id": "cust-006",
    "name": "Lee Minho",
    "birth_year": "1990",
    "nationality": "Hàn Quốc",
    "phone": "+82-10-1234-5678",
    "id_number": "M12345678",
    "createdAt": "2026-06-01T08:25:00.000Z"
  },
  {
    "id": "cust-007",
    "name": "Hannah O'Brien",
    "birth_year": "1982",
    "nationality": "Ireland",
    "phone": "+353-87-123-4567",
    "id_number": "PT1234567",
    "createdAt": "2026-06-01T08:30:00.000Z"
  },
  {
    "id": "cust-008",
    "name": "David & Emily",
    "birth_year": "1993",
    "nationality": "Anh",
    "phone": "+44-7700-123456",
    "id_number": "GB1234567",
    "createdAt": "2026-06-01T08:35:00.000Z"
  }
]
```

- [ ] **Step 2: Commit**

```bash
git add backend/data/sample_checkpoint/customers.json
git commit -m "feat: add sample customer data checkpoint"
```

---

### Task 7: Update admin.js to read customers checkpoint

**Files:**
- Modify: `backend/routes/admin.js`

- [ ] **Step 1: Add customers to readCheckpoint and seedAll call**

In `POST /reset-sample-data`, add after line 33 (`const lunchOrders = readCheckpoint('lunch_orders.json');`):
```js
    const customers = readCheckpoint('customers.json');
```

Then update the `seedAll` call from:
```js
    const result = await seedAll({ tours, notes, reminders, rooms, marketTours, lunchOrders });
```
To:
```js
    const result = await seedAll({ tours, notes, reminders, rooms, marketTours, lunchOrders, customers });
```

- [ ] **Step 2: Commit**

```bash
git add backend/routes/admin.js
git commit -m "feat: load customers checkpoint in admin reset"
```

---

### Task 8: Generate and run database migration

**Files:**
- Generate: `backend/migrations/` (auto-generated SQL)

- [ ] **Step 1: Generate migration**

```bash
cd backend && npm run db:generate
```

Expected: Drizzle Kit generates a new SQL migration file in `backend/migrations/` containing `CREATE TABLE customers` and `ALTER TABLE rooms ADD COLUMN customer_id`.

- [ ] **Step 2: Run migration**

```bash
cd backend && npm run db:migrate
```

Expected: `Migrations complete`

- [ ] **Step 3: Commit**

```bash
git add backend/migrations/
git commit -m "feat: generate migration for customers table + rooms.customer_id"
```

---

### Task 9: Add customer API functions to apiClient

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add fetch and CRUD functions**

Insert after line 99 (after `fetchLunchOrders`) and before `fetchChats`:

```js
export function fetchCustomers() {
  return request('/customers');
}
```

Insert after line 217 (after the lunch orders CRUD block) and before `// --- Tour Sông Nước ---`:

```js
// --- Customers CRUD ---

export function createCustomer(data) {
  return request('/customers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateCustomer(id, data) {
  return request(`/customers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteCustomer(id) {
  return fetch(apiUrl(`/customers/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add customers API functions to apiClient"
```

---

### Task 10: Add customers sub-tab to OperationsView

**Files:**
- Modify: `frontend/src/components/OperationsView.jsx`

- [ ] **Step 1: Add imports**

Change import line to include customer API functions:
```js
import {
  createRoom, updateRoom, deleteRoom,
  createMarketTour, updateMarketTour, deleteMarketTour,
  createLunchOrder, updateLunchOrder, deleteLunchOrder,
  createCustomer, updateCustomer, deleteCustomer,
} from '../services/apiClient';
```

- [ ] **Step 2: Add to SUB_TABS array**

Add as last entry in `SUB_TABS`:
```js
const SUB_TABS = [
  { key: 'rooms', label: '🏠 Phòng' },
  { key: 'market_tours', label: '🚤 Chợ nổi' },
  { key: 'lunch_orders', label: '🍜 Bữa trưa' },
  { key: 'customers', label: '👤 Khách hàng' },
];
```

- [ ] **Step 3: Add to COLUMNS**

Add to `COLUMNS` object:
```js
  customers: [
    { key: 'name', label: 'Tên' },
    { key: 'birth_year', label: 'Năm sinh' },
    { key: 'nationality', label: 'Quốc tịch' },
    { key: 'phone', label: 'SĐT' },
    { key: 'id_number', label: 'CCCD/Hộ chiếu' },
  ],
```

- [ ] **Step 4: Add to FORM_FIELDS**

Add to `FORM_FIELDS` object:
```js
  customers: [
    { key: 'name', label: 'Tên khách', required: true, placeholder: 'VD: Nguyễn Văn A' },
    { key: 'birth_year', label: 'Năm sinh', placeholder: 'VD: 1990' },
    { key: 'nationality', label: 'Quốc tịch', placeholder: 'VD: Việt Nam' },
    { key: 'phone', label: 'SĐT', placeholder: 'VD: 0912345678' },
    { key: 'id_number', label: 'CCCD/Hộ chiếu', placeholder: 'VD: 123456789' },
  ],
```

- [ ] **Step 5: Add to API map**

Add to `API` object:
```js
  customers: { create: createCustomer, update: updateCustomer, delete: deleteCustomer },
```

- [ ] **Step 6: Accept `customers` prop and add to dataByTab**

Change component signature from:
```js
export default function OperationsView({ rooms, marketTours, lunchOrders, onDataChange, onError }) {
```
To:
```js
export default function OperationsView({ rooms, marketTours, lunchOrders, customers, onDataChange, onError }) {
```

Change `dataByTab` from:
```js
  const dataByTab = { rooms, market_tours: marketTours, lunch_orders: lunchOrders };
```
To:
```js
  const dataByTab = { rooms, market_tours: marketTours, lunch_orders: lunchOrders, customers };
```

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/OperationsView.jsx
git commit -m "feat: add customers sub-tab to OperationsView"
```

---

### Task 11: Update App.jsx with customers state and handlers

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add `fetchCustomers` to import**

Change the import line:
```js
import { apiUrl, sendChatMessage, sendChatMessageWithSkipCorrection, sendAssistantMessage, sendAssistantMessageWithSkipCorrection, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, updateChat, fetchRooms, fetchMarketTours, fetchLunchOrders, fetchCustomers, resetSampleData, embedChats } from './services/apiClient';
```

- [ ] **Step 2: Add `customers` state**

After line 59 (`const [lunchOrders, setLunchOrders] = useState([]);`):
```js
  const [customers, setCustomers] = useState([]);
```

- [ ] **Step 3: Load customers data on mount**

Add after line 116 (`fetchLunchOrders().then(setLunchOrders).catch(() => {});`):
```js
        fetchCustomers().then(setCustomers).catch(() => {});
```

- [ ] **Step 4: Add customers case in `handleOperationsDataChange`**

Add after the `lunch_orders` case (inside the switch block):
```js
      case 'customers':
        if (action === 'create') setCustomers((prev) => [...prev, payload]);
        else if (action === 'update') setCustomers((prev) => prev.map((c) => (c.id === payload.id ? payload : c)));
        else if (action === 'delete') setCustomers((prev) => prev.filter((c) => c.id !== payload));
        break;
```

- [ ] **Step 5: Reload customers on reset**

Add after line 1086 (`fetchLunchOrders().then(setLunchOrders).catch(() => {});` inside `handleResetSampleData`):
```js
      fetchCustomers().then(setCustomers).catch(() => {});
```

- [ ] **Step 6: Pass `customers` to OperationsView**

Change the OperationsView usage from:
```jsx
          <OperationsView
            rooms={rooms}
            marketTours={marketTours}
            lunchOrders={lunchOrders}
            onDataChange={handleOperationsDataChange}
            onError={setError}
          />
```
To:
```jsx
          <OperationsView
            rooms={rooms}
            marketTours={marketTours}
            lunchOrders={lunchOrders}
            customers={customers}
            onDataChange={handleOperationsDataChange}
            onError={setError}
          />
```

- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add customers state, loader, and handler in App"
```

---

### Task 12: Verify end-to-end

- [ ] **Step 1: Start backend and test API**

```bash
cd backend && node server.js &
```

In another terminal:
```bash
# List (should return empty or sample data)
curl http://localhost:3001/api/customers

# Create
curl -X POST http://localhost:3001/api/customers \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","birth_year":"1995","nationality":"Viet Nam","phone":"0909123456","id_number":"123456789"}'

# Update (replace ID)
curl -X PUT http://localhost:3001/api/customers/<id> \
  -H "Content-Type: application/json" \
  -d '{"phone":"0987654321"}'

# Delete (replace ID)
curl -X DELETE http://localhost:3001/api/customers/<id>
```

Expected: All return correct JSON / 204.

- [ ] **Step 2: Start frontend and test UI**

```bash
cd frontend && npm run dev
```

- Open browser, click tab "Vận hành"
- Click sub-tab "👤 Khách hàng"
- Verify: table displays, create/edit/delete modal works
- Verify: Rooms, Market Tours, Lunch Orders sub-tabs still work

- [ ] **Step 3: Final commit (if any fixes)**

```bash
git add -A
git commit -m "chore: final cleanup for customers feature"
```
