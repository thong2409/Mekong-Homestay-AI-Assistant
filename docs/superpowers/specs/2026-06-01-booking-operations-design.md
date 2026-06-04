# Booking & Operations Management — Design Spec

**Date:** 2026-06-01
**Purpose:** Demo tool-calling with 3 new tools for room booking, floating market tours, and lunch pre-orders.
**Approach:** Follow existing tool-call pattern (A). Simple JSON file storage, no database.

## Overview

Add 3 tools to the Mekong Homestay AI assistant, each backed by its own JSON data file, API endpoint, and OperationsPanel tab. The flow matches the existing `book_boat_tour` → `add_guest_note` → `set_reminder` pattern exactly.

## Architecture

```
LLM (tool definition in definitions.js)
   → frontend confirmation card
     → user confirms
       → POST /api/actions/confirm (actions.js)
         → toolExecutor.js (executeAction)
           → write JSON file
             → frontend updates state
```

## Data Models

### `book_room` — Room Booking

File: `data/rooms.json`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `guest_name` | string | Yes | Guest name |
| `room_type` | string | Yes | Room type (single/double/family) |
| `check_in` | string | Yes | Check-in date (free-form or ISO) |
| `check_out` | string | Yes | Check-out date (free-form or ISO) |

Auto-generated: `id` (uuid), `status` ("confirmed"), `createdAt` (ISO timestamp).

### `book_market_tour` — Floating Market Tour Booking

File: `data/market_tours.json`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `market_name` | string | Yes | Market name (e.g. Cái Răng, Phong Điền) |
| `date` | string | Yes | Tour date |
| `time` | string | Yes | Tour time |
| `num_guests` | number | No | Number of guests |

Auto-generated: `id` (uuid), `status` ("confirmed"), `createdAt` (ISO timestamp).

### `order_lunch` — Lunch Pre-order

File: `data/lunch_orders.json`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `guest_name` | string | Yes | Guest name |
| `date` | string | Yes | Order date |
| `dish` | string | Yes | Dish name |
| `num_people` | number | No | Number of people |

Auto-generated: `id` (uuid), `status` ("confirmed"), `createdAt` (ISO timestamp).

## Backend Changes

### 1. Tool Definitions (`backend/tools/definitions.js`)

Add 3 function definitions to the `TOOLS` array:
- `book_room` with `guest_name`, `room_type`, `check_in`, `check_out` (required: all 4)
- `book_market_tour` with `market_name`, `date`, `time`, `num_guests` (required: first 3)
- `order_lunch` with `guest_name`, `date`, `dish`, `num_people` (required: first 3)

### 2. Tool Executor (`backend/handlers/toolExecutor.js`)

Add 3 cases to both `generateConfirmationText` and `executeAction`:
- `book_room` → push to `rooms.json`
- `book_market_tour` → push to `market_tours.json`
- `order_lunch` → push to `lunch_orders.json`

Each returns `{ success: true, savedItem, message }`.

### 3. GET Endpoints (`backend/server.js`)

Add 3 read-only endpoints so frontend can reload data on refresh:
- `GET /api/rooms` → `readJSON('rooms.json')`
- `GET /api/market_tours` → `readJSON('market_tours.json')`
- `GET /api/lunch_orders` → `readJSON('lunch_orders.json')`

## Frontend Changes

### 1. API Client (`frontend/src/services/apiClient.js`)

Add 3 fetch functions following the existing pattern:
- `fetchRooms()` → `GET /api/rooms`
- `fetchMarketTours()` → `GET /api/market_tours`
- `fetchLunchOrders()` → `GET /api/lunch_orders`

### 2. App State (`frontend/src/App.jsx`)

- Add 3 state arrays: `rooms`, `marketTours`, `lunchOrders`
- Load from API on mount (in the existing `useEffect`)
- Update in `handleActionConfirm` when the corresponding tool succeeds
- Pass down to `OperationsPanel`

### 3. OperationsPanel (`frontend/src/components/OperationsPanel.jsx`)

Replace "Coming soon" placeholder with a 3-tab layout:

```
┌──────────────────┐
│ ⚙️ Vận hành       │
├──────────────────┤
│ [🏠 Phòng] [🚤 Chợ nổi] [🍜 Bữa trưa] │
├──────────────────┤
│                  │
│  List of cards   │
│  (empty state    │
│   if no data)    │
│                  │
└──────────────────┘
```

Each tab shows a scrollable list of cards. Each card displays the record fields in a compact format with a status badge. Empty state shows an italic placeholder message.

## Tool Call Flow (Runtime)

1. User speaks or types: "Đặt phòng đơn cho anh Tuấn, nhận 20/6 trả 22/6"
2. LLM returns a `book_room` tool call with extracted arguments
3. Backend `/api/chat` returns `{ type: "pending_action", action: { toolName: "book_room", confirmationText: "...", arguments: {...} } }`
4. Frontend renders a confirmation card in the chat
5. User clicks "Xác nhận" → `handleActionConfirm` calls `POST /api/actions/confirm`
6. Backend executes, saves to `rooms.json`, returns success
7. Frontend adds the `savedItem` to `rooms` state array
8. OperationsPanel tab "Phòng" now shows the new booking

## Error Handling

- Backend write failures: caught by `toolExecutor.js` → `{ success: false, error }` → frontend shows error in chat
- Frontend API failures: caught in `handleActionConfirm` → error message in chat bubble
- JSON file corruption: `readJSON` falls back to `.bak` file, returns `[]` if both corrupted

## What's NOT Included (YAGNI)

- No edit/delete of bookings (demo only, data persists in JSON)
- No capacity/availability checks
- No date validation
- No relationship between room booking and market tour (independent tools)
- No visual companion / fancy UI — simple list display matching existing DiaryPanel style
