# Operations Panel — Full-Width Table View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 240px sidebar OperationsPanel with a full-width table-based OperationsView with full CRUD (create, edit, delete) for rooms, market tours, and lunch orders.

**Architecture:** Add 9 REST endpoints in a new `operations.js` route file for CRUD on rooms, market_tours, and lunch_orders. Build three new React components (OperationsView → OperationsTable + OperationFormModal) that replace OperationsPanel. Modify Sidebar to hide its panel when on the Operations tab, and App.jsx to conditionally render ChatWindow+RecordingArea or OperationsView in the main area.

**Tech Stack:** Node.js/Express (backend), React 18 + Tailwind CSS (frontend), Vitest (backend tests), Vite (build)

---

### Task 1: Create backend CRUD route file for operations

**Files:**
- Create: `backend/routes/operations.js`

- [ ] **Step 1: Write the operations route file with all 9 CRUD endpoints**

```js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

const router = Router();

// --- Rooms ---

router.get('/rooms', (_req, res) => {
  res.json(readJSON('rooms.json'));
});

router.post('/rooms', (req, res) => {
  const { guest_name, room_type, check_in, check_out } = req.body;
  if (!guest_name || !room_type) {
    return res.status(400).json({ error: 'guest_name and room_type are required' });
  }
  const data = readJSON('rooms.json');
  const item = {
    id: uuidv4(),
    guest_name,
    room_type,
    check_in: check_in || '',
    check_out: check_out || '',
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('rooms.json', data);
  res.status(201).json(item);
});

router.put('/rooms/:id', (req, res) => {
  const data = readJSON('rooms.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Room not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('rooms.json', data);
  res.json(data[idx]);
});

router.delete('/rooms/:id', (req, res) => {
  const data = readJSON('rooms.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Room not found' });
  data.splice(idx, 1);
  writeJSON('rooms.json', data);
  res.status(204).send();
});

// --- Market Tours ---

router.get('/market_tours', (_req, res) => {
  res.json(readJSON('market_tours.json'));
});

router.post('/market_tours', (req, res) => {
  const { market_name, date, time, num_guests } = req.body;
  if (!market_name) {
    return res.status(400).json({ error: 'market_name is required' });
  }
  const data = readJSON('market_tours.json');
  const item = {
    id: uuidv4(),
    market_name,
    date: date || '',
    time: time || '',
    num_guests: num_guests || undefined,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('market_tours.json', data);
  res.status(201).json(item);
});

router.put('/market_tours/:id', (req, res) => {
  const data = readJSON('market_tours.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Market tour not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('market_tours.json', data);
  res.json(data[idx]);
});

router.delete('/market_tours/:id', (req, res) => {
  const data = readJSON('market_tours.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Market tour not found' });
  data.splice(idx, 1);
  writeJSON('market_tours.json', data);
  res.status(204).send();
});

// --- Lunch Orders ---

router.get('/lunch_orders', (_req, res) => {
  res.json(readJSON('lunch_orders.json'));
});

router.post('/lunch_orders', (req, res) => {
  const { guest_name, date, dish, num_people } = req.body;
  if (!guest_name || !dish) {
    return res.status(400).json({ error: 'guest_name and dish are required' });
  }
  const data = readJSON('lunch_orders.json');
  const item = {
    id: uuidv4(),
    guest_name,
    date: date || '',
    dish,
    num_people: num_people || undefined,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('lunch_orders.json', data);
  res.status(201).json(item);
});

router.put('/lunch_orders/:id', (req, res) => {
  const data = readJSON('lunch_orders.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lunch order not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('lunch_orders.json', data);
  res.json(data[idx]);
});

router.delete('/lunch_orders/:id', (req, res) => {
  const data = readJSON('lunch_orders.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lunch order not found' });
  data.splice(idx, 1);
  writeJSON('lunch_orders.json', data);
  res.status(204).send();
});

export { router as operationsRouter };
```

- [ ] **Step 2: Mount the new routes in server.js**

Modify `backend/server.js` — add import and mount:

Add after the existing route imports (line 7):
```js
import { operationsRouter } from './routes/operations.js';
```

Add before the health check route (before line 51):
```js
app.use('/api', operationsRouter);
```

Note: The existing individual GET routes for `/api/rooms`, `/api/market_tours`, `/api/lunch_orders` in server.js (lines 39-49) are now redundant since `operations.js` provides the same GET endpoints. Remove lines 39-49 from server.js.

- [ ] **Step 3: Commit**

```bash
git add backend/routes/operations.js backend/server.js
git commit -m "feat: add CRUD endpoints for rooms, market_tours, lunch_orders"
```

---

### Task 2: Write backend tests for operations CRUD endpoints

**Files:**
- Create: `backend/routes/operations.test.js`

- [ ] **Step 1: Write the test file**

```js
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { operationsRouter } from './operations.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

let server;
let baseUrl;

beforeEach(() => {
  ['rooms.json', 'market_tours.json', 'lunch_orders.json'].forEach((f) => {
    const fp = path.join(DATA_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    if (fs.existsSync(fp + '.bak')) fs.unlinkSync(fp + '.bak');
  });
});

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api', operationsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

// --- Rooms ---

describe('Rooms CRUD', () => {
  it('POST /api/rooms creates a room', async () => {
    const res = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi', check_in: '2026-06-01', check_out: '2026-06-03' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.guest_name).toBe('Chị Thư');
    expect(body.room_type).toBe('phòng đôi');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/rooms returns 400 when guest_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_type: 'phòng đôi' }),
    });
    expect(res.status).toBe(400);
  });

  it('GET /api/rooms returns all rooms', async () => {
    // Create one first
    await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const res = await fetch(`${baseUrl}/api/rooms`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.length).toBe(1);
  });

  it('PUT /api/rooms/:id updates a room', async () => {
    const create = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/rooms/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư (đã sửa)', room_type: 'phòng VIP' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.guest_name).toBe('Chị Thư (đã sửa)');
    expect(body.room_type).toBe('phòng VIP');
  });

  it('PUT /api/rooms/:id returns 404 for unknown id', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/nonexistent-id`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'X' }),
    });
    expect(res.status).toBe(404);
  });

  it('DELETE /api/rooms/:id deletes a room', async () => {
    const create = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/rooms/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);

    // Verify it's gone
    const getRes = await fetch(`${baseUrl}/api/rooms`);
    const list = await getRes.json();
    expect(list.length).toBe(0);
  });

  it('DELETE /api/rooms/:id returns 404 for unknown id', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/nonexistent-id`, { method: 'DELETE' });
    expect(res.status).toBe(404);
  });
});

// --- Market Tours ---

describe('Market Tours CRUD', () => {
  it('POST /api/market_tours creates a market tour', async () => {
    const res = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng', date: '2026-06-20', time: '05:00', num_guests: 3 }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.market_name).toBe('Chợ nổi Cái Răng');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/market_tours returns 400 when market_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-06-20' }),
    });
    expect(res.status).toBe(400);
  });

  it('PUT /api/market_tours/:id updates a market tour', async () => {
    const create = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/market_tours/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ num_guests: 5 }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.num_guests).toBe(5);
  });

  it('DELETE /api/market_tours/:id deletes a market tour', async () => {
    const create = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/market_tours/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });
});

// --- Lunch Orders ---

describe('Lunch Orders CRUD', () => {
  it('POST /api/lunch_orders creates a lunch order', async () => {
    const res = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo', date: '2026-06-20', num_people: 2 }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.dish).toBe('bánh xèo');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/lunch_orders returns 400 when guest_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish: 'bánh xèo' }),
    });
    expect(res.status).toBe(400);
  });

  it('PUT /api/lunch_orders/:id updates a lunch order', async () => {
    const create = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/lunch_orders/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish: 'bún cá' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.dish).toBe('bún cá');
  });

  it('DELETE /api/lunch_orders/:id deletes a lunch order', async () => {
    const create = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/lunch_orders/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });
});
```

- [ ] **Step 2: Run backend tests to verify they pass**

```bash
cd backend && npx vitest run routes/operations.test.js
```

Expected: All 15 tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/routes/operations.test.js
git commit -m "test: add CRUD tests for rooms, market_tours, lunch_orders"
```

---

### Task 3: Add frontend API client functions for CRUD operations

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add 9 CRUD API functions**

Add the following code after the existing `deleteChat` function (after line 80) in `frontend/src/services/apiClient.js`:

```js
// --- Rooms CRUD ---

export function createRoom(data) {
  return request('/rooms', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateRoom(id, data) {
  return request(`/rooms/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteRoom(id) {
  return fetch(`${API_BASE}/rooms/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Market Tours CRUD ---

export function createMarketTour(data) {
  return request('/market_tours', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateMarketTour(id, data) {
  return request(`/market_tours/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteMarketTour(id) {
  return fetch(`${API_BASE}/market_tours/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Lunch Orders CRUD ---

export function createLunchOrder(data) {
  return request('/lunch_orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateLunchOrder(id, data) {
  return request(`/lunch_orders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteLunchOrder(id) {
  return fetch(`${API_BASE}/lunch_orders/${encodeURIComponent(id)}`, {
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
git commit -m "feat: add CRUD API functions for rooms, market_tours, lunch_orders"
```

---

### Task 4: Create OperationsTable component

**Files:**
- Create: `frontend/src/components/OperationsTable.jsx`

- [ ] **Step 1: Write the OperationsTable component**

```jsx
function StatusBadge({ status }) {
  const colors = {
    confirmed: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    cancelled: 'bg-red-100 text-red-800',
  };
  const labels = {
    confirmed: '✅ Đã xác nhận',
    pending: '⏳ Đang chờ',
    cancelled: '❌ Đã hủy',
  };

  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-600'}`}>
      {labels[status] || status}
    </span>
  );
}

export default function OperationsTable({ columns, data, onEdit, onDelete }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-400">
        <div className="text-center">
          <p className="text-3xl mb-2">📋</p>
          <p className="text-sm">Chưa có dữ liệu</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-gray-200 bg-gray-50">
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap"
              >
                {col.label}
              </th>
            ))}
            <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap w-[120px]">
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr
              key={item.id}
              className="border-b border-gray-100 hover:bg-blue-50/50 transition-colors"
            >
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-2.5 text-gray-700 whitespace-nowrap">
                  {col.key === 'status' ? (
                    <StatusBadge status={item[col.key]} />
                  ) : col.key === 'num_guests' || col.key === 'num_people' ? (
                    item[col.key] ?? '—'
                  ) : (
                    item[col.key] || '—'
                  )}
                </td>
              ))}
              <td className="px-4 py-2.5 whitespace-nowrap">
                <div className="flex gap-2">
                  <button
                    onClick={() => onEdit(item)}
                    className="text-blue-600 hover:text-blue-800 hover:underline text-xs font-medium min-h-[28px] min-w-[36px]"
                    aria-label="Sửa"
                  >
                    ✏️ Sửa
                  </button>
                  <button
                    onClick={() => onDelete(item)}
                    className="text-red-500 hover:text-red-700 hover:underline text-xs font-medium min-h-[28px] min-w-[36px]"
                    aria-label="Xóa"
                  >
                    🗑️ Xóa
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/OperationsTable.jsx
git commit -m "feat: add OperationsTable component with status badges and action buttons"
```

---

### Task 5: Create OperationFormModal component

**Files:**
- Create: `frontend/src/components/OperationFormModal.jsx`

- [ ] **Step 1: Write the OperationFormModal component**

```jsx
import { useState, useEffect } from 'react';

export default function OperationFormModal({ isOpen, onClose, onSave, initialData, title, fields }) {
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({ ...initialData });
      } else {
        const empty = {};
        fields.forEach((f) => {
          empty[f.key] = '';
        });
        setFormData(empty);
      }
      setErrors({});
    }
  }, [isOpen, initialData, fields]);

  if (!isOpen) return null;

  const handleChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    fields.forEach((f) => {
      if (f.required && !formData[f.key]?.trim()) {
        newErrors[f.key] = `${f.label} là bắt buộc`;
      }
    });
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <form onSubmit={handleSubmit}>
          {fields.map((f) => (
            <div key={f.key} className="mb-3">
              <label className="block text-sm font-medium text-gray-600 mb-1">
                {f.label}
                {f.required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              <input
                type={f.type || 'text'}
                value={formData[f.key] || ''}
                onChange={(e) => handleChange(f.key, e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[40px] ${
                  errors[f.key] ? 'border-red-400 bg-red-50' : 'border-gray-300'
                }`}
                placeholder={f.placeholder || ''}
              />
              {errors[f.key] && (
                <p className="text-xs text-red-500 mt-1">{errors[f.key]}</p>
              )}
            </div>
          ))}
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors min-h-[40px]"
            >
              ❌ Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors min-h-[40px]"
            >
              ✅ Lưu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/OperationFormModal.jsx
git commit -m "feat: add OperationFormModal component for create/edit forms"
```

---

### Task 6: Create OperationsView component

**Files:**
- Create: `frontend/src/components/OperationsView.jsx`

- [ ] **Step 1: Write the OperationsView component**

```jsx
import { useState, useCallback } from 'react';
import OperationsTable from './OperationsTable';
import OperationFormModal from './OperationFormModal';
import {
  createRoom, updateRoom, deleteRoom,
  createMarketTour, updateMarketTour, deleteMarketTour,
  createLunchOrder, updateLunchOrder, deleteLunchOrder,
} from '../services/apiClient';

const SUB_TABS = [
  { key: 'rooms', label: '🏠 Phòng' },
  { key: 'market_tours', label: '🚤 Chợ nổi' },
  { key: 'lunch_orders', label: '🍜 Bữa trưa' },
];

const COLUMNS = {
  rooms: [
    { key: 'guest_name', label: 'Khách' },
    { key: 'room_type', label: 'Loại phòng' },
    { key: 'check_in', label: 'Ngày nhận' },
    { key: 'check_out', label: 'Ngày trả' },
    { key: 'status', label: 'Trạng thái' },
  ],
  market_tours: [
    { key: 'market_name', label: 'Tên chợ' },
    { key: 'date', label: 'Ngày' },
    { key: 'time', label: 'Giờ' },
    { key: 'num_guests', label: 'Số khách' },
    { key: 'status', label: 'Trạng thái' },
  ],
  lunch_orders: [
    { key: 'guest_name', label: 'Khách' },
    { key: 'dish', label: 'Món' },
    { key: 'date', label: 'Ngày' },
    { key: 'num_people', label: 'Số người' },
    { key: 'status', label: 'Trạng thái' },
  ],
};

const FORM_FIELDS = {
  rooms: [
    { key: 'guest_name', label: 'Tên khách', required: true, placeholder: 'VD: Chị Thư' },
    { key: 'room_type', label: 'Loại phòng', required: true, placeholder: 'VD: phòng đôi' },
    { key: 'check_in', label: 'Ngày nhận', placeholder: 'VD: 2026-06-01' },
    { key: 'check_out', label: 'Ngày trả', placeholder: 'VD: 2026-06-03' },
  ],
  market_tours: [
    { key: 'market_name', label: 'Tên chợ', required: true, placeholder: 'VD: Chợ nổi Cái Răng' },
    { key: 'date', label: 'Ngày', placeholder: 'VD: 2026-06-20' },
    { key: 'time', label: 'Giờ', placeholder: 'VD: 05:00' },
    { key: 'num_guests', label: 'Số khách', type: 'number', placeholder: 'VD: 3' },
  ],
  lunch_orders: [
    { key: 'guest_name', label: 'Tên khách', required: true, placeholder: 'VD: Chị Lan' },
    { key: 'dish', label: 'Món', required: true, placeholder: 'VD: bánh xèo' },
    { key: 'date', label: 'Ngày', placeholder: 'VD: 2026-06-20' },
    { key: 'num_people', label: 'Số người', type: 'number', placeholder: 'VD: 2' },
  ],
};

const API = {
  rooms: { create: createRoom, update: updateRoom, delete: deleteRoom },
  market_tours: { create: createMarketTour, update: updateMarketTour, delete: deleteMarketTour },
  lunch_orders: { create: createLunchOrder, update: updateLunchOrder, delete: deleteLunchOrder },
};

export default function OperationsView({ rooms, marketTours, lunchOrders, onDataChange, onError }) {
  const [activeSubTab, setActiveSubTab] = useState('rooms');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const dataByTab = { rooms, market_tours: marketTours, lunch_orders: lunchOrders };
  const currentData = dataByTab[activeSubTab];
  const currentColumns = COLUMNS[activeSubTab];
  const currentFields = FORM_FIELDS[activeSubTab];
  const currentApi = API[activeSubTab];

  const handleCreate = useCallback(() => {
    setEditingItem(null);
    setModalOpen(true);
  }, []);

  const handleEdit = useCallback((item) => {
    setEditingItem(item);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback(async (item) => {
    if (!window.confirm(`Xóa mục này? Hành động này không thể hoàn tác.`)) return;
    try {
      await currentApi.delete(item.id);
      onDataChange(activeSubTab, 'delete', item.id);
    } catch (err) {
      onError(`Lỗi xóa: ${err.message}`);
    }
  }, [currentApi, activeSubTab, onDataChange, onError]);

  const handleSave = useCallback(async (formData) => {
    try {
      if (editingItem) {
        const updated = await currentApi.update(editingItem.id, formData);
        onDataChange(activeSubTab, 'update', updated);
      } else {
        const created = await currentApi.create(formData);
        onDataChange(activeSubTab, 'create', created);
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (err) {
      onError(`Lỗi lưu: ${err.message}`);
    }
  }, [editingItem, currentApi, activeSubTab, onDataChange, onError]);

  const modalTitle = editingItem ? `✏️ Sửa ${SUB_TABS.find((t) => t.key === activeSubTab)?.label?.replace(/^[^\s]+\s/, '') || ''}` : `+ Tạo mới`;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Sub-tab bar */}
      <div className="flex items-center justify-between px-4 border-b border-gray-200 bg-gray-50">
        <div className="flex gap-1">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors min-h-[44px] ${
                activeSubTab === tab.key
                  ? 'text-blue-600 border-blue-600 bg-white'
                  : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleCreate}
          className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors min-h-[40px]"
        >
          + Tạo mới
        </button>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto">
        <OperationsTable
          columns={currentColumns}
          data={currentData}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </div>

      {/* Form Modal */}
      <OperationFormModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingItem(null); }}
        onSave={handleSave}
        initialData={editingItem}
        title={modalTitle}
        fields={currentFields}
      />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/OperationsView.jsx
git commit -m "feat: add OperationsView component with sub-tabs, table, and CRUD"
```

---

### Task 7: Modify Sidebar to hide panel when on Operations tab

**Files:**
- Modify: `frontend/src/components/Sidebar.jsx`

- [ ] **Step 1: Update Sidebar.jsx to conditionally render the panel**

Modify `frontend/src/components/Sidebar.jsx`. Replace the file content:

```jsx
import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';

export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
}) {
  const panelWidth = 240;

  return (
    <div className="flex h-full flex-shrink-0">
      <SidebarTabs activeTab={activeTab} onTabChange={onTabChange} />

      {activeTab === 'chats' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatsPanel
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={onSelectChat}
            onCreateChat={onCreateChat}
            onDeleteChat={onDeleteChat}
          />
        </div>
      )}
    </div>
  );
}
```

Note: The `rooms`, `marketTours`, `lunchOrders` props are no longer needed since OperationsPanel is being removed. They should be removed from the Sidebar component and its callers.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/Sidebar.jsx
git commit -m "feat: hide sidebar panel when on Operations tab"
```

---

### Task 8: Modify App.jsx for conditional Chat vs Operations rendering

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Update App.jsx**

Make the following changes to `frontend/src/App.jsx`:

1. Add import for OperationsView (after existing imports, around line 9):
```jsx
import OperationsView from './components/OperationsView';
```

2. Add `handleOperationsDataChange` callback after `handleActionCancel` (after line 313):

```jsx
const handleOperationsDataChange = useCallback((tab, action, payload) => {
  switch (tab) {
    case 'rooms':
      if (action === 'create') setRooms((prev) => [...prev, payload]);
      else if (action === 'update') setRooms((prev) => prev.map((r) => (r.id === payload.id ? payload : r)));
      else if (action === 'delete') setRooms((prev) => prev.filter((r) => r.id !== payload));
      break;
    case 'market_tours':
      if (action === 'create') setMarketTours((prev) => [...prev, payload]);
      else if (action === 'update') setMarketTours((prev) => prev.map((m) => (m.id === payload.id ? payload : m)));
      else if (action === 'delete') setMarketTours((prev) => prev.filter((m) => m.id !== payload));
      break;
    case 'lunch_orders':
      if (action === 'create') setLunchOrders((prev) => [...prev, payload]);
      else if (action === 'update') setLunchOrders((prev) => prev.map((l) => (l.id === payload.id ? payload : l)));
      else if (action === 'delete') setLunchOrders((prev) => prev.filter((l) => l.id !== payload));
      break;
  }
}, []);
```

3. Update the Sidebar JSX to remove `rooms`, `marketTours`, `lunchOrders` props (in the return block, around line 347):

```jsx
<Sidebar
  activeTab={activeTab}
  onTabChange={setActiveTab}
  chats={chats}
  activeChatId={activeChatId}
  onSelectChat={handleSelectChat}
  onCreateChat={handleCreateChat}
  onDeleteChat={handleDeleteChat}
/>
```

4. Update the main area to conditionally render ChatWindow+RecordingArea or OperationsView (replace lines 360-381):

```jsx
<div className="flex flex-col flex-1 min-w-0">
  <Header onOpenDiary={() => setDiaryOpen(true)} />

  {activeTab === 'chats' ? (
    <>
      <ChatWindow
        messages={messages}
        onSpeak={handleSpeak}
        isTTSSupported={isTTSSupported}
        onActionConfirm={handleActionConfirm}
        onActionCancel={handleActionCancel}
      />

      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
        onOpenSummary={handleOpenSummary}
      />
    </>
  ) : (
    <OperationsView
      rooms={rooms}
      marketTours={marketTours}
      lunchOrders={lunchOrders}
      onDataChange={handleOperationsDataChange}
      onError={setError}
    />
  )}

  <DiaryPanel ... />
  <SummaryModal ... />
  <ErrorBanner ... />
</div>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: conditionally render Chat or Operations view based on active tab"
```

---

### Task 9: Remove old OperationsPanel component

**Files:**
- Delete: `frontend/src/components/OperationsPanel.jsx`

- [ ] **Step 1: Delete the old file**

```bash
git rm frontend/src/components/OperationsPanel.jsx
git commit -m "refactor: remove old OperationsPanel component, replaced by OperationsView"
```

---

### Task 10: Integration verification

**Files:** No changes — verify end-to-end

- [ ] **Step 1: Start the backend and run tests**

```bash
cd backend && npx vitest run
```

Expected: All existing tests + new operations tests pass.

- [ ] **Step 2: Start the app and manually verify**

Start backend:
```bash
cd backend && node server.js
```

Start frontend (separate terminal):
```bash
cd frontend && npx vite
```

Manual verification checklist:
1. Open app → Chat tab shows by default ✅
2. Chat panel in sidebar visible ✅
3. Click ⚙️ Vận hành tab → sidebar panel hides, main area shows full-width OperationsView ✅
4. 3 sub-tabs (🏠 Phòng, 🚤 Chợ nổi, 🍜 Bữa trưa) visible ✅
5. Click each sub-tab → table content switches ✅
6. Table shows "Chưa có dữ liệu" when empty ✅
7. Click "+ Tạo mới" → modal opens with empty form ✅
8. Fill form and save → new row appears in table ✅
9. Click "✏️ Sửa" → modal opens pre-filled ✅
10. Edit and save → row updates ✅
11. Click "🗑️ Xóa" → confirm dialog → row removed ✅
12. Click back to 💬 Chat tab → ChatWindow + RecordingArea reappear ✅
13. Previous operation data persists when switching back ✅

- [ ] **Step 3: Commit (if any final tweaks were needed)**

```bash
git add -A
git commit -m "chore: final integration verification tweaks"
```

---

### Task 11 (Optional): Stop and remove the visual companion server

- [ ] **Step 1: Stop the visual companion server**

```bash
bash "C:\Users\DinhTruongCong\.claude\plugins\cache\claude-plugins-official\superpowers\5.1.0\skills\brainstorming\scripts\stop-server.sh" "D:\pets\ai_thinking_2\.superpowers\brainstorm\1581-1780343949"
```
