# Booking Operations — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 3 demo tool-call tools (book_room, book_market_tour, order_lunch) with OperationsPanel tabs.

**Architecture:** Follow existing tool-call pattern — tool definition → confirmation card → executeAction → JSON file. Each tool gets its own JSON data file and GET endpoint. OperationsPanel replaces "Coming soon" with 3 tabs.

**Tech Stack:** Express.js + JSON file storage (backend), React + Vite + Tailwind CSS (frontend), Vitest (tests)

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `backend/tools/definitions.js` | Modify | Add 3 tool function definitions |
| `backend/handlers/toolExecutor.js` | Modify | Add 3 cases to generateConfirmationText + executeAction |
| `backend/server.js` | Modify | Add 3 GET endpoints |
| `backend/routes/actions.test.js` | Modify | Add tests for 3 new tools |
| `frontend/src/services/apiClient.js` | Modify | Add 3 fetch functions |
| `frontend/src/App.jsx` | Modify | Add state, data loading, confirm handler updates |
| `frontend/src/components/Sidebar.jsx` | Modify | Pass new props to OperationsPanel |
| `frontend/src/components/OperationsPanel.jsx` | Replace | Full rebuild with 3-tab layout |

---

### Task 1: Add 3 tool definitions

**Files:**
- Modify: `backend/tools/definitions.js`

- [ ] **Step 1: Append 3 function definitions to TOOLS array**

Add these 3 objects to the `TOOLS` array after the last entry (`translate_menu`), before `];`:

```js
  {
    type: 'function',
    function: {
      name: 'book_room',
      description: 'Đặt phòng lưu trú cho khách tại homestay. Dùng khi chủ nhà yêu cầu đặt phòng.',
      parameters: {
        type: 'object',
        properties: {
          guest_name: {
            type: 'string',
            description: 'Tên khách hàng',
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
        required: ['guest_name', 'room_type', 'check_in', 'check_out'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_market_tour',
      description: 'Đặt tour chợ nổi cho khách. Dùng khi chủ nhà yêu cầu đặt tour chợ nổi.',
      parameters: {
        type: 'object',
        properties: {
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
        required: ['market_name', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'order_lunch',
      description: 'Đặt trước bữa trưa cho khách. Dùng khi chủ nhà yêu cầu đặt món ăn trước.',
      parameters: {
        type: 'object',
        properties: {
          guest_name: {
            type: 'string',
            description: 'Tên khách hàng',
          },
          date: {
            type: 'string',
            description: 'Ngày đặt bữa trưa (định dạng tự nhiên hoặc ISO date)',
          },
          dish: {
            type: 'string',
            description: 'Tên món ăn yêu cầu, ví dụ: bánh xèo, cá kho tộ, canh chua',
          },
          num_people: {
            type: 'number',
            description: 'Số người ăn (optional)',
          },
        },
        required: ['guest_name', 'date', 'dish'],
      },
    },
  },
```

- [ ] **Step 2: Verify the file parses correctly**

Run: `node --check backend/tools/definitions.js`
Expected: No output (success)

- [ ] **Step 3: Commit**

```bash
git add backend/tools/definitions.js
git commit -m "feat: add book_room, book_market_tour, order_lunch tool definitions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Add tool executor cases

**Files:**
- Modify: `backend/handlers/toolExecutor.js`

- [ ] **Step 1: Add confirmation text cases**

In `generateConfirmationText`, add 3 new cases before the `default` line:

```js
    case 'book_room':
      return `Hệ thống sẽ đặt phòng ${args.room_type} cho ${args.guest_name}${args.check_in ? ` nhận ${args.check_in}` : ''}${args.check_out ? ` trả ${args.check_out}` : ''}. Xác nhận?`;
    case 'book_market_tour':
      return `Hệ thống sẽ đặt tour ${args.market_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
    case 'order_lunch':
      return `Hệ thống sẽ đặt ${args.dish}${args.date ? ` ngày ${args.date}` : ''}${args.num_people ? ` cho ${args.num_people} người` : ''}. Xác nhận?`;
```

- [ ] **Step 2: Add executeAction cases**

In `executeAction`, add 3 new cases before the `default` line:

```js
    case 'book_room': {
      const room = {
        id,
        guest_name: args.guest_name,
        room_type: args.room_type,
        check_in: args.check_in,
        check_out: args.check_out,
        status: 'confirmed',
        createdAt: now,
      };
      const rooms = readJSON('rooms.json');
      rooms.push(room);
      writeJSON('rooms.json', rooms);
      return { success: true, savedItem: room, message: `Đã đặt phòng ${args.room_type} cho ${args.guest_name}` };
    }

    case 'book_market_tour': {
      const marketTour = {
        id,
        market_name: args.market_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'confirmed',
        createdAt: now,
      };
      const marketTours = readJSON('market_tours.json');
      marketTours.push(marketTour);
      writeJSON('market_tours.json', marketTours);
      return { success: true, savedItem: marketTour, message: `Đã đặt tour ${args.market_name}` };
    }

    case 'order_lunch': {
      const lunch = {
        id,
        guest_name: args.guest_name,
        date: args.date,
        dish: args.dish,
        num_people: args.num_people || undefined,
        status: 'confirmed',
        createdAt: now,
      };
      const lunchOrders = readJSON('lunch_orders.json');
      lunchOrders.push(lunch);
      writeJSON('lunch_orders.json', lunchOrders);
      return { success: true, savedItem: lunch, message: `Đã đặt ${args.dish} cho ${args.guest_name}` };
    }
```

- [ ] **Step 3: Verify the file parses**

Run: `node --check backend/handlers/toolExecutor.js`
Expected: No output (success)

- [ ] **Step 4: Commit**

```bash
git add backend/handlers/toolExecutor.js
git commit -m "feat: add book_room, book_market_tour, order_lunch to tool executor

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Add GET endpoints for new data files

**Files:**
- Modify: `backend/server.js`

- [ ] **Step 1: Add 3 GET endpoints**

Add after the existing `/api/reminders` endpoint block (before the health check line):

```js
app.get('/api/rooms', (_req, res) => {
  res.json(readJSON('rooms.json'));
});

app.get('/api/market_tours', (_req, res) => {
  res.json(readJSON('market_tours.json'));
});

app.get('/api/lunch_orders', (_req, res) => {
  res.json(readJSON('lunch_orders.json'));
});
```

- [ ] **Step 2: Verify server starts without errors**

Run: `node --check backend/server.js`
Expected: No output (success)

- [ ] **Step 3: Quick startup test**

Run: `cd backend && node -e "import('./server.js').then(() => { console.log('started ok'); process.exit(0); }).catch(e => { console.error(e); process.exit(1); })"`
Expected: `started ok` (or port-in-use is fine)

- [ ] **Step 4: Commit**

```bash
git add backend/server.js
git commit -m "feat: add GET endpoints for rooms, market_tours, lunch_orders

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Add backend tests for new tools

**Files:**
- Modify: `backend/routes/actions.test.js`

- [ ] **Step 1: Add cleanup for new data files in beforeEach**

Update the `beforeEach` block to also clean new JSON files. Change the array from:
```js
['tours.json', 'notes.json', 'reminders.json']
```
to:
```js
['tours.json', 'notes.json', 'reminders.json', 'rooms.json', 'market_tours.json', 'lunch_orders.json']
```

- [ ] **Step 2: Add 3 test cases**

Add after the `add_guest_note` test, before `});` closing the describe:

```js
  it('executes a valid book_room action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_room',
        arguments: { guest_name: 'Anh Tuấn', room_type: 'phòng đơn', check_in: '2026-06-20', check_out: '2026-06-22' },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.guest_name).toBe('Anh Tuấn');
    expect(body.savedItem.room_type).toBe('phòng đơn');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });

  it('executes a valid book_market_tour action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_market_tour',
        arguments: { market_name: 'Chợ nổi Cái Răng', date: '2026-06-21', time: '05:00', num_guests: 3 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.market_name).toBe('Chợ nổi Cái Răng');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });

  it('executes a valid order_lunch action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'order_lunch',
        arguments: { guest_name: 'Chị Lan', date: '2026-06-20', dish: 'bánh xèo', num_people: 2 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.dish).toBe('bánh xèo');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });
```

- [ ] **Step 3: Run tests**

Run: `cd backend && npx vitest run routes/actions.test.js`
Expected: All 6 tests pass (3 existing + 3 new)

- [ ] **Step 4: Commit**

```bash
git add backend/routes/actions.test.js
git commit -m "test: add tests for book_room, book_market_tour, order_lunch actions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Add frontend API client functions

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add 3 fetch functions**

Add after the `checkHealth` function, before `fetchChats`:

```js
export function fetchRooms() {
  return request('/rooms');
}

export function fetchMarketTours() {
  return request('/market_tours');
}

export function fetchLunchOrders() {
  return request('/lunch_orders');
}
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx vite build`
Expected: Build succeeds, no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add fetchRooms, fetchMarketTours, fetchLunchOrders API functions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Add App state for new data

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add 3 state arrays**

Add after the `const [reminders, setReminders] = useState([]);` line:

```jsx
  const [rooms, setRooms] = useState([]);
  const [marketTours, setMarketTours] = useState([]);
  const [lunchOrders, setLunchOrders] = useState([]);
```

- [ ] **Step 2: Import new API functions**

Update the import from `./services/apiClient` to include the new functions. Change:
```js
import { sendChatMessage, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat } from './services/apiClient';
```
to:
```js
import { sendChatMessage, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, fetchRooms, fetchMarketTours, fetchLunchOrders } from './services/apiClient';
```

- [ ] **Step 3: Load data on mount**

In the `loadData` function inside `useEffect`, add fetches for the new data. Change the `Promise.all` block from:
```js
const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
  fetch('/api/tours'),
  fetch('/api/notes'),
  fetch('/api/reminders'),
  fetchChats(),
]);
if (toursRes.ok) setTours(await toursRes.json());
if (notesRes.ok) setNotes(await notesRes.json());
if (remindersRes.ok) setReminders(await remindersRes.json());
```
to:
```js
const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
  fetch('/api/tours'),
  fetch('/api/notes'),
  fetch('/api/reminders'),
  fetchChats(),
]);

// Also load new operation data in parallel
fetchRooms().then(setRooms).catch(() => {});
fetchMarketTours().then(setMarketTours).catch(() => {});
fetchLunchOrders().then(setLunchOrders).catch(() => {});

if (toursRes.ok) setTours(await toursRes.json());
if (notesRes.ok) setNotes(await notesRes.json());
if (remindersRes.ok) setReminders(await remindersRes.json());
```

- [ ] **Step 4: Update handleActionConfirm for new tools**

In `handleActionConfirm`, add state updates for the 3 new tools. Change the `if/else` block inside `if (result.success)` from:
```js
if (toolName === 'book_boat_tour') {
  setTours((prev) => [...prev, result.savedItem]);
} else if (toolName === 'add_guest_note') {
  setNotes((prev) => [...prev, result.savedItem]);
} else if (toolName === 'set_reminder') {
  setReminders((prev) => [...prev, result.savedItem]);
}
```
to:
```js
if (toolName === 'book_boat_tour') {
  setTours((prev) => [...prev, result.savedItem]);
} else if (toolName === 'add_guest_note') {
  setNotes((prev) => [...prev, result.savedItem]);
} else if (toolName === 'set_reminder') {
  setReminders((prev) => [...prev, result.savedItem]);
} else if (toolName === 'book_room') {
  setRooms((prev) => [...prev, result.savedItem]);
} else if (toolName === 'book_market_tour') {
  setMarketTours((prev) => [...prev, result.savedItem]);
} else if (toolName === 'order_lunch') {
  setLunchOrders((prev) => [...prev, result.savedItem]);
}
```

- [ ] **Step 5: Pass new props to Sidebar**

In the JSX, update the `<Sidebar` component usage. Add the 3 new props (after `onDeleteChat={handleDeleteChat}`):

```jsx
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={handleSelectChat}
          onCreateChat={handleCreateChat}
          onDeleteChat={handleDeleteChat}
          rooms={rooms}
          marketTours={marketTours}
          lunchOrders={lunchOrders}
        />
```

- [ ] **Step 6: Verify build**

Run: `cd frontend && npx vite build`
Expected: Build succeeds, no errors

- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add rooms, marketTours, lunchOrders state and data loading

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Update Sidebar to pass props to OperationsPanel

**Files:**
- Modify: `frontend/src/components/Sidebar.jsx`

- [ ] **Step 1: Accept new props and pass to OperationsPanel**

Update the function signature to include the 3 new props. Change:
```jsx
export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
}) {
```
to:
```jsx
export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
  rooms,
  marketTours,
  lunchOrders,
}) {
```

And change the `<OperationsPanel />` usage from:
```jsx
          <OperationsPanel />
```
to:
```jsx
          <OperationsPanel
            rooms={rooms}
            marketTours={marketTours}
            lunchOrders={lunchOrders}
          />
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx vite build`
Expected: Build succeeds, no errors (OperationsPanel import will still work, even though component isn't updated yet — it just won't use the props)

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Sidebar.jsx
git commit -m "feat: pass rooms, marketTours, lunchOrders to OperationsPanel

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Build OperationsPanel with 3 tabs

**Files:**
- Modify: `frontend/src/components/OperationsPanel.jsx`

- [ ] **Step 1: Replace entire file with 3-tab layout**

Replace the entire file content with:

```jsx
import { useState } from 'react';

const TABS = [
  { key: 'rooms', label: '🏠 Phòng' },
  { key: 'market_tours', label: '🚤 Chợ nổi' },
  { key: 'lunch_orders', label: '🍜 Bữa trưa' },
];

function RoomCard({ item }) {
  return (
    <div className="p-2 bg-green-50 rounded-lg text-sm">
      <p className="font-medium">{item.guest_name} — {item.room_type}</p>
      <p className="text-gray-600">
        Nhận: {item.check_in} · Trả: {item.check_out}
      </p>
      <p className="text-xs text-green-700 font-medium mt-1">✅ Đã xác nhận</p>
    </div>
  );
}

function MarketTourCard({ item }) {
  return (
    <div className="p-2 bg-blue-50 rounded-lg text-sm">
      <p className="font-medium">{item.market_name}</p>
      <p className="text-gray-600">
        {item.date} {item.time && `lúc ${item.time}`}
        {item.num_guests && ` · ${item.num_guests} khách`}
      </p>
      <p className="text-xs text-blue-700 font-medium mt-1">✅ Đã xác nhận</p>
    </div>
  );
}

function LunchOrderCard({ item }) {
  return (
    <div className="p-2 bg-amber-50 rounded-lg text-sm">
      <p className="font-medium">{item.dish}</p>
      <p className="text-gray-600">
        {item.guest_name} — {item.date}
        {item.num_people && ` · ${item.num_people} người`}
      </p>
      <p className="text-xs text-amber-700 font-medium mt-1">✅ Đã xác nhận</p>
    </div>
  );
}

export default function OperationsPanel({ rooms = [], marketTours = [], lunchOrders = [] }) {
  const [activeTab, setActiveTab] = useState('rooms');

  const dataByTab = {
    rooms,
    market_tours: marketTours,
    lunch_orders: lunchOrders,
  };

  const renderList = () => {
    const data = dataByTab[activeTab];

    if (data.length === 0) {
      return <p className="text-gray-400 italic text-sm p-3">Chưa có dữ liệu</p>;
    }

    return (
      <ul className="space-y-1.5 p-2">
        {data.map((item) => {
          if (activeTab === 'rooms') return <RoomCard key={item.id} item={item} />;
          if (activeTab === 'market_tours') return <MarketTourCard key={item.id} item={item} />;
          if (activeTab === 'lunch_orders') return <LunchOrderCard key={item.id} item={item} />;
          return null;
        })}
      </ul>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="px-3 py-2 font-semibold text-sm text-gray-700 border-b border-gray-200">
        ⚙️ Vận hành
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-200">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-1.5 text-xs font-medium text-center min-h-[36px] ${
              activeTab === tab.key
                ? 'text-blue-600 border-b-2 border-blue-600 bg-white'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {renderList()}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx vite build`
Expected: Build succeeds, no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/OperationsPanel.jsx
git commit -m "feat: replace OperationsPanel placeholder with 3-tab booking layout

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: Integration smoke test

**Files:**
- None (manual verification)

- [ ] **Step 1: Start backend**

Run: `cd backend && node server.js`
Expected: `Mekong Homestay backend running on http://localhost:3001`

- [ ] **Step 2: Test GET endpoints return empty arrays**

In another terminal:
Run: `curl -s http://localhost:3001/api/rooms`
Expected: `[]`

Run: `curl -s http://localhost:3001/api/market_tours`
Expected: `[]`

Run: `curl -s http://localhost:3001/api/lunch_orders`
Expected: `[]`

- [ ] **Step 3: Test POST actions endpoint with new tools**

Run: `curl -s -X POST http://localhost:3001/api/actions/confirm -H "Content-Type: application/json" -d "{\"toolName\":\"book_room\",\"arguments\":{\"guest_name\":\"Test Guest\",\"room_type\":\"phòng đôi\",\"check_in\":\"2026-06-21\",\"check_out\":\"2026-06-23\"}}"`
Expected: `{"success":true,"savedItem":{"id":"...","guest_name":"Test Guest",...},"message":"Đã đặt phòng..."}`

Run: `curl -s http://localhost:3001/api/rooms`
Expected: Array with 1 room booking

- [ ] **Step 4: Start frontend and verify UI**

Run: `cd frontend && npx vite`
Expected: Dev server starts

Open http://localhost:5173, click the "Vận hành" tab in sidebar. Verify 3 tabs appear and show empty states. Create a chat, trigger a tool call (or use curl to create data), verify cards appear in the correct tab.

- [ ] **Step 5: Commit any remaining changes if needed**

```bash
git status
```

If clean, no commit needed. If changes from smoke test verification, commit them.
