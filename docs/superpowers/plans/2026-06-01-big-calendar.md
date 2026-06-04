# Big Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "📅 Lịch" sidebar tab showing a month-view calendar that aggregates all events (rooms, market tours, lunch orders, boat tours, reminders) into a single observation view.

**Architecture:** Pure frontend — no backend changes. New `BigCalendar.jsx` component receives all data via props from App state. Self-built month grid using CSS Grid 7 columns + vanilla JS date math. No calendar libraries.

**Tech Stack:** React 18, Tailwind CSS, no new dependencies

---

### Task 1: Add calendar tab to SidebarTabs

**Files:**
- Modify: `frontend/src/components/SidebarTabs.jsx`

- [ ] **Step 1: Add calendar tab entry**

Open `frontend/src/components/SidebarTabs.jsx`. Add `{ key: 'calendar', icon: '📅', label: 'Lịch' }` to the `tabs` array, after the operations tab:

```jsx
export default function SidebarTabs({ activeTab, onTabChange }) {
  const tabs = [
    { key: 'chats', icon: '💬', label: 'Chats' },
    { key: 'operations', icon: '⚙️', label: 'Vận hành' },
    { key: 'calendar', icon: '📅', label: 'Lịch' },
  ];

  // ... rest unchanged
```

- [ ] **Step 2: Verify file compiles**

Run: `npx vite build --config frontend/vite.config.js 2>&1 | Select-String -Pattern "error|✓"`

Expected: Build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/SidebarTabs.jsx
git commit -m "feat: add calendar tab to sidebar

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Create BigCalendar component

**Files:**
- Create: `frontend/src/components/BigCalendar.jsx`

This is the largest task. Build the full component in one file.

- [ ] **Step 1: Create the file with all helper functions and component**

Create `frontend/src/components/BigCalendar.jsx`:

```jsx
import { useState, useMemo } from 'react';

// ─── Constants ──────────────────────────────────────────────────────────────

const DAY_NAMES = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const MONTH_NAMES = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

const TYPE_STYLES = {
  check_in:    { bg: 'bg-green-100', text: 'text-green-800' },
  check_out:   { bg: 'bg-orange-100', text: 'text-orange-800' },
  market_tour: { bg: 'bg-purple-100', text: 'text-purple-800' },
  lunch:       { bg: 'bg-yellow-100', text: 'text-yellow-800' },
  boat_tour:   { bg: 'bg-blue-100', text: 'text-blue-800' },
  reminder:    { bg: 'bg-red-100', text: 'text-red-800' },
};

// ─── Date helpers ───────────────────────────────────────────────────────────

/**
 * Parse flexible date strings into YYYY-MM-DD.
 * Returns null if unparseable.
 */
function parseDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;

  // 1. Already ISO date YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // 2. Parenthesized DD/MM/YYYY e.g. "ngày mai (02/06/2026)"
  const paren = s.match(/\((\d{2})\/(\d{2})\/(\d{4})\)/);
  if (paren) {
    const [, dd, mm, yyyy] = paren;
    return `${yyyy}-${mm}-${dd}`;
  }

  // 3. Bare DD/MM/YYYY
  const bare = s.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (bare) {
    const [, dd, mm, yyyy] = bare;
    return `${yyyy}-${mm}-${dd}`;
  }

  // 4. Try native Date parse (handles "2026-06-20", "June 20 2026", etc.)
  const d = new Date(s);
  if (!isNaN(d.getTime()) && d.getFullYear() > 2000) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return null;
}

/**
 * Format a Date to YYYY-MM-DD string.
 */
function fmtDate(year, month, day) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

// ─── Event normalization ────────────────────────────────────────────────────

/**
 * Convert all data sources into a flat array of calendar events.
 */
function normalizeEvents(rooms, marketTours, lunchOrders, tours, reminders) {
  const events = [];

  // Rooms → check-in + check-out events
  (rooms || []).forEach((r) => {
    const dIn = parseDate(r.check_in);
    if (dIn) {
      events.push({
        id: `${r.id}_in`,
        date: dIn,
        label: `🏠 Nhận ${r.guest_name}`,
        type: 'check_in',
      });
    }
    const dOut = parseDate(r.check_out);
    if (dOut) {
      events.push({
        id: `${r.id}_out`,
        date: dOut,
        label: `🏠 Trả ${r.guest_name}`,
        type: 'check_out',
      });
    }
  });

  // Market tours
  (marketTours || []).forEach((mt) => {
    const d = parseDate(mt.date);
    if (d) {
      const timePart = mt.time ? ` ${mt.time}` : '';
      events.push({
        id: mt.id,
        date: d,
        label: `🚤 ${mt.market_name}${timePart}`,
        type: 'market_tour',
      });
    }
  });

  // Lunch orders
  (lunchOrders || []).forEach((lo) => {
    const d = parseDate(lo.date);
    if (d) {
      events.push({
        id: lo.id,
        date: d,
        label: `🍜 ${lo.guest_name}`,
        type: 'lunch',
      });
    }
  });

  // Boat tours (from legacy tours data)
  (tours || []).forEach((t) => {
    const d = parseDate(t.date);
    if (d) {
      events.push({
        id: t.id,
        date: d,
        label: `🛶 ${t.tour_name}`,
        type: 'boat_tour',
      });
    }
  });

  // Reminders — if time doesn't parse to a date, default to today
  const todayISO = new Date().toISOString().slice(0, 10);
  (reminders || []).forEach((r) => {
    const d = parseDate(r.time) || todayISO;
    events.push({
      id: r.id || `rem_${Math.random().toString(36).slice(2, 8)}`,
      date: d,
      label: `⏰ ${r.task}`,
      type: 'reminder',
    });
  });

  return events;
}

/**
 * Group events array into { 'YYYY-MM-DD': [event, ...] } map.
 */
function groupByDate(events) {
  const map = {};
  events.forEach((e) => {
    if (!map[e.date]) map[e.date] = [];
    map[e.date].push(e);
  });
  return map;
}

// ─── Calendar grid generator ────────────────────────────────────────────────

/**
 * Build a flat array of cell descriptors for the month grid.
 * Each cell: { day: number, month: number, year: number, dateISO: string, isCurrentMonth: boolean }
 */
function buildMonthGrid(year, month) {
  const DAYS_IN_WEEK = 7;
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // getDay(): 0=Sun → map to Mon=0
  const jsDay = firstDay.getDay();
  const startOffset = jsDay === 0 ? 6 : jsDay - 1;

  const cells = [];

  // Previous month padding
  const prevDays = new Date(year, month, 0).getDate();
  const prevYear = month === 0 ? year - 1 : year;
  const prevMonth = month === 0 ? 11 : month - 1;
  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevDays - i;
    cells.push({
      day,
      month: prevMonth,
      year: prevYear,
      dateISO: fmtDate(prevYear, prevMonth, day),
      isCurrentMonth: false,
    });
  }

  // Current month
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      month,
      year,
      dateISO: fmtDate(year, month, day),
      isCurrentMonth: true,
    });
  }

  // Next month padding to fill last row
  const remaining = DAYS_IN_WEEK - (cells.length % DAYS_IN_WEEK);
  if (remaining < DAYS_IN_WEEK) {
    const nextYear = month === 11 ? year + 1 : year;
    const nextMonth = month === 11 ? 0 : month + 1;
    for (let day = 1; day <= remaining; day++) {
      cells.push({
        day,
        month: nextMonth,
        year: nextYear,
        dateISO: fmtDate(nextYear, nextMonth, day),
        isCurrentMonth: false,
      });
    }
  }

  return cells;
}

// ─── Event tag component ────────────────────────────────────────────────────

function EventTag({ event }) {
  const style = TYPE_STYLES[event.type] || { bg: 'bg-gray-100', text: 'text-gray-700' };
  return (
    <span
      className={`inline-block w-full truncate text-xs leading-relaxed px-1.5 py-0.5 rounded mb-0.5 ${style.bg} ${style.text}`}
      title={event.label}
    >
      {event.label}
    </span>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────

export default function BigCalendar({ rooms, marketTours, lunchOrders, tours, reminders }) {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  // Normalize and group events whenever any data source changes
  const eventsByDate = useMemo(() => {
    const events = normalizeEvents(rooms, marketTours, lunchOrders, tours, reminders);
    return groupByDate(events);
  }, [rooms, marketTours, lunchOrders, tours, reminders]);

  // Build the grid of day cells for current month
  const grid = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const todayISO = new Date().toISOString().slice(0, 10);

  const goPrev = () => setCurrentMonth(new Date(year, month - 1, 1));
  const goNext = () => setCurrentMonth(new Date(year, month + 1, 1));
  const goToday = () => setCurrentMonth(new Date());

  return (
    <div className="flex flex-col h-full bg-white">
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
        <button
          onClick={goPrev}
          className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors min-h-[36px]"
          aria-label="Tháng trước"
        >
          ◀
        </button>
        <h2 className="text-lg font-semibold text-gray-800">
          {MONTH_NAMES[month]} / {year}
        </h2>
        <button
          onClick={goNext}
          className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors min-h-[36px]"
          aria-label="Tháng sau"
        >
          ▶
        </button>
        <button
          onClick={goToday}
          className="ml-2 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-300 transition-colors min-h-[32px]"
        >
          Hôm nay
        </button>
      </div>

      {/* ── Day-of-week headers ── */}
      <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-100">
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="py-2 text-center text-xs font-semibold text-gray-600 uppercase tracking-wide"
          >
            {name}
          </div>
        ))}
      </div>

      {/* ── Calendar grid ── */}
      <div className="flex-1 grid grid-cols-7" style={{ gridAutoRows: '1fr' }}>
        {grid.map((cell, idx) => {
          const isToday = cell.dateISO === todayISO;
          const dayEvents = eventsByDate[cell.dateISO] || [];
          const visible = dayEvents.slice(0, 3);
          const overflow = dayEvents.length > 3 ? dayEvents.length - 3 : 0;

          return (
            <div
              key={`${cell.dateISO}-${idx}`}
              className={`
                border-b border-r border-gray-200 p-1 overflow-hidden
                ${cell.isCurrentMonth ? 'bg-white' : 'bg-gray-50'}
                ${isToday ? 'ring-2 ring-blue-400 ring-inset' : ''}
              `}
            >
              <div
                className={`text-xs font-medium mb-1 px-1 ${
                  cell.isCurrentMonth ? 'text-gray-700' : 'text-gray-400'
                } ${isToday ? 'text-blue-600 font-bold' : ''}`}
              >
                {cell.day}
              </div>
              <div className="space-y-0.5">
                {visible.map((ev) => (
                  <EventTag key={ev.id} event={ev} />
                ))}
                {overflow > 0 && (
                  <span className="inline-block text-xs text-gray-400 font-medium px-1">
                    +{overflow}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Legend ── */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-t border-gray-200 bg-gray-50 text-xs text-gray-600">
        <span className="font-medium">Chú giải:</span>
        {Object.entries(TYPE_STYLES).map(([key, style]) => (
          <span key={key} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${style.bg} ${style.text}`}>
            {key === 'check_in' && '🏠 Nhận'}
            {key === 'check_out' && '🏠 Trả'}
            {key === 'market_tour' && '🚤 Chợ nổi'}
            {key === 'lunch' && '🍜 Bữa trưa'}
            {key === 'boat_tour' && '🛶 Tour'}
            {key === 'reminder' && '⏰ Nhắc'}
          </span>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify file compiles**

Run: `npx vite build --config frontend/vite.config.js 2>&1 | Select-String -Pattern "error|✓"`

Expected: Build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/BigCalendar.jsx
git commit -m "feat: add BigCalendar component with month view

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Wire BigCalendar into App

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Import BigCalendar**

Add the import near other component imports (line ~9 after the OperationsView import):

```jsx
import BigCalendar from './components/BigCalendar';
```

- [ ] **Step 2: Add render branch for calendar tab**

In the render section, the current logic is:

```jsx
{activeTab === 'chats' ? (
  <>
    <ChatWindow ... />
    <RecordingArea ... />
  </>
) : (
  <OperationsView ... />
)}
```

Change to a three-way branch:

```jsx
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
) : activeTab === 'operations' ? (
  <OperationsView
    rooms={rooms}
    marketTours={marketTours}
    lunchOrders={lunchOrders}
    onDataChange={handleOperationsDataChange}
    onError={setError}
  />
) : (
  <BigCalendar
    rooms={rooms}
    marketTours={marketTours}
    lunchOrders={lunchOrders}
    tours={tours}
    reminders={reminders}
  />
)}
```

- [ ] **Step 3: Verify build**

Run: `npx vite build --config frontend/vite.config.js 2>&1 | Select-String -Pattern "error|✓"`

Expected: Build succeeds with no errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: wire BigCalendar into App for calendar tab

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Start app and smoke test

**Files:** None (verification only)

- [ ] **Step 1: Start the backend**

Run in background:
```bash
cd backend; node server.js
```

- [ ] **Step 2: Start the frontend**

Run in background:
```bash
cd frontend; npx vite --port 5173
```

- [ ] **Step 3: Manual checklist**

Open the app in browser. Verify:

1. Sidebar shows 3 tabs: 💬 Chats, ⚙️ Vận hành, 📅 Lịch
2. Click "📅 Lịch" — BigCalendar appears with current month
3. Calendar shows day-of-week headers T2..CN
4. Navigation arrows work (prev/next month)
5. "Hôm nay" button jumps to current month
6. Today's cell has blue ring highlight
7. Events from rooms appear (if any check_in/check_out dates are set)
8. Events from market tours / lunch orders appear
9. Legend at bottom shows all event types with correct colors
10. Cells with >3 events show "+N" badge
11. Days outside current month are grayed out

- [ ] **Step 4: Final commit (if any fixes)**

If changes were needed, commit them.

---

## Summary

| Task | Files | Description |
|------|-------|-------------|
| 1 | `SidebarTabs.jsx` | +1 line: add calendar tab |
| 2 | `BigCalendar.jsx` (new) | ~210 lines: full calendar component |
| 3 | `App.jsx` | Import + 3-way tab render |

**No new dependencies. No backend changes.**
