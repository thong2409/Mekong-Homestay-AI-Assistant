# Agent Data Access — Design Spec

**Date:** 2026-06-01
**Status:** Draft
**Author:** Dinh Truong

## Problem

The AI agent can **create** bookings (rooms, market tours, lunch orders, boat tours) via function calling, but it **cannot query, list, or cancel** existing records. When a host asks "Hôm nay có những ai đặt phòng?" or "Hủy đặt phòng của Harry", the agent cannot access or modify the stored data.

## Goal

Give the agent read access (query/list) and cancel ability for existing booking data: rooms, market tours, and lunch orders. Use the **function calling** pattern already established in the codebase.

## Design

### Approach: Dedicated Function Tools (Pattern-Matching Existing Architecture)

Add 6 new function tools following the exact pattern of existing tools (`book_room`, `book_market_tour`, `order_lunch`). The LLM calls these tools; the backend reads/writes JSON; results feed back to the LLM for natural language responses.

### New Tools

**Query Tools (read-only, no confirmation needed):**

| Tool | Required Params | Optional Params | Description |
|------|----------------|-----------------|-------------|
| `list_rooms` | — | `guest_name`, `date`, `status` | List room bookings with optional filters |
| `list_market_tours` | — | `market_name`, `date`, `guest_name` | List market tour bookings |
| `list_lunch_orders` | — | `guest_name`, `date`, `dish` | List lunch orders |

**Cancel Tools (require confirmation):**

| Tool | Required Params | Description |
|------|----------------|-------------|
| `cancel_room` | `booking_id` | Cancel a room booking (sets status to "cancelled") |
| `cancel_market_tour` | `booking_id` | Cancel a market tour booking |
| `cancel_lunch_order` | `order_id` | Cancel a lunch order |

### Chat Route Flow

**Query flow (2-step LLM call):**

```
User: "Hôm nay có ai đặt phòng?"
  → [1st LLM call] LLM calls list_rooms({date: "2026-06-01"})
  → Backend reads rooms.json, filters by date
  → [2nd LLM call] Result injected as tool result → LLM generates natural text
  → Response: "Hôm nay có 1 khách đặt phòng: anh Harry, phòng đơn, nhận 01/06, trả 02/06"
```

**Cancel flow (confirmation pattern, same as existing create tools):**

```
User: "Hủy đặt phòng của Harry"
  → LLM calls cancel_room({booking_id: "6a0e081b-..."})
  → Backend returns pending_action with confirmation text
  → User confirms → execute → status updated to "cancelled"
```

### System Prompt Changes

Update the TASK EXECUTION section to include query and cancel capabilities, and add a QUERY rule instructing the LLM to always query data rather than invent it.

### Files Changed

| File | Change |
|------|--------|
| `backend/tools/definitions.js` | Add 6 new function definitions |
| `backend/routes/chat.js` | Add query-tool handler (2-step LLM) and cancel-tool handler (confirmation flow) |
| `backend/handlers/toolExecutor.js` | Add `executeAction` cases: `list_rooms`, `list_market_tours`, `list_lunch_orders`, `cancel_room`, `cancel_market_tour`, `cancel_lunch_order` |
| `backend/prompts/mainAgent.js` | Update system prompt with query/cancel capabilities |

### Data Safety

- Query tools are **read-only** — they never modify data, so they skip confirmation
- Cancel tools use the **existing confirmation pattern** — pending_action → user confirm → execute
- Cancel operations set `status: "cancelled"` rather than deleting records (soft delete)
- All data reads go through the existing `readJSON` function which has `.bak` fallback

### Error Handling

- Query with no results → LLM informs host naturally: "Không tìm thấy đặt phòng nào"
- Invalid booking_id on cancel → return error, LLM informs host
- Missing filter params → return all records (capped at reasonable limit if needed later)
