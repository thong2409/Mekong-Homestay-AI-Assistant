# Agent Data Access — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the AI agent read access (query/list) and cancel ability for existing booking data (rooms, market tours, lunch orders) via function calling.

**Architecture:** Add 6 new function tools (3 query + 3 cancel) following the existing pattern in `definitions.js`. Query tools use a 2-step LLM call pattern (like `translate_menu`): execute query → feed result back to LLM → LLM generates natural language. Cancel tools reuse the existing confirmation flow (pending_action → actions endpoint). Update system prompt so the LLM knows when to use each tool.

**Tech Stack:** Node.js, Express, OpenAI SDK (DeepSeek), JSON file store

---

### Task 1: Add 6 new function definitions

**Files:**
- Modify: `backend/tools/definitions.js` (append to TOOLS array)

- [ ] **Step 1: Add query and cancel tool definitions**

Append the following 6 tool definitions to the `TOOLS` array in `backend/tools/definitions.js`, right after the `order_lunch` definition (before the closing `];`):

```javascript
  {
    type: 'function',
    function: {
      name: 'list_rooms',
      description: 'Tra cứu danh sách đặt phòng. Dùng khi chủ nhà hỏi về các đặt phòng hiện có.',
      parameters: {
        type: 'object',
        properties: {
          guest_name: {
            type: 'string',
            description: 'Tên khách để lọc (optional)',
          },
          date: {
            type: 'string',
            description: 'Ngày để lọc (optional, match với check_in hoặc check_out)',
          },
          status: {
            type: 'string',
            enum: ['confirmed', 'cancelled'],
            description: 'Trạng thái đặt phòng (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_market_tours',
      description: 'Tra cứu danh sách tour chợ nổi đã đặt. Dùng khi chủ nhà hỏi về các tour hiện có.',
      parameters: {
        type: 'object',
        properties: {
          market_name: {
            type: 'string',
            description: 'Tên chợ nổi để lọc (optional), ví dụ: Chợ nổi Cái Răng',
          },
          date: {
            type: 'string',
            description: 'Ngày tour để lọc (optional)',
          },
          guest_name: {
            type: 'string',
            description: 'Tên khách để lọc (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_lunch_orders',
      description: 'Tra cứu danh sách đặt bữa trưa. Dùng khi chủ nhà hỏi về các đặt món hiện có.',
      parameters: {
        type: 'object',
        properties: {
          guest_name: {
            type: 'string',
            description: 'Tên khách để lọc (optional)',
          },
          date: {
            type: 'string',
            description: 'Ngày đặt để lọc (optional)',
          },
          dish: {
            type: 'string',
            description: 'Tên món để lọc (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_room',
      description: 'Hủy đặt phòng. Dùng khi chủ nhà yêu cầu hủy một đặt phòng hiện có.',
      parameters: {
        type: 'object',
        properties: {
          booking_id: {
            type: 'string',
            description: 'Mã đặt phòng (id) cần hủy',
          },
        },
        required: ['booking_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_market_tour',
      description: 'Hủy tour chợ nổi. Dùng khi chủ nhà yêu cầu hủy một tour đã đặt.',
      parameters: {
        type: 'object',
        properties: {
          booking_id: {
            type: 'string',
            description: 'Mã tour (id) cần hủy',
          },
        },
        required: ['booking_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_lunch_order',
      description: 'Hủy đặt bữa trưa. Dùng khi chủ nhà yêu cầu hủy một đặt món hiện có.',
      parameters: {
        type: 'object',
        properties: {
          order_id: {
            type: 'string',
            description: 'Mã đặt món (id) cần hủy',
          },
        },
        required: ['order_id'],
      },
    },
  },
```

- [ ] **Step 2: Verify the file parses correctly**

Run: `node -e "import('./backend/tools/definitions.js').then(m => console.log('TOOLS count:', m.TOOLS.length))"`
Expected: `TOOLS count: 13` (7 existing + 6 new)

- [ ] **Step 3: Commit**

```bash
git add backend/tools/definitions.js
git commit -m "feat: add query and cancel function tool definitions

Add 6 new function tools:
- list_rooms, list_market_tours, list_lunch_orders (query)
- cancel_room, cancel_market_tour, cancel_lunch_order (cancel)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Add executeAction and generateConfirmationText cases

**Files:**
- Modify: `backend/handlers/toolExecutor.js`

- [ ] **Step 1: Add generateConfirmationText cases for cancel tools**

Add these 3 cases to the `generateConfirmationText` function, right before the `default` case:

```javascript
    case 'cancel_room':
      return `Hệ thống sẽ hủy đặt phòng${args.booking_id ? ` #${args.booking_id.slice(0, 8)}` : ''}. Xác nhận?`;
    case 'cancel_market_tour':
      return `Hệ thống sẽ hủy tour${args.booking_id ? ` #${args.booking_id.slice(0, 8)}` : ''}. Xác nhận?`;
    case 'cancel_lunch_order':
      return `Hệ thống sẽ hủy đặt món${args.order_id ? ` #${args.order_id.slice(0, 8)}` : ''}. Xác nhận?`;
```

- [ ] **Step 2: Add executeAction cases for query tools**

Add these 3 cases to the `executeAction` function, right before the `default` case. Add them between the `order_lunch` case and the `default` case:

```javascript
    case 'list_rooms': {
      const rooms = readJSON('rooms.json');
      let filtered = rooms;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((r) =>
          r.guest_name && r.guest_name.toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((r) =>
          r.check_in === args.date || r.check_out === args.date
        );
      }
      if (args.status) {
        filtered = filtered.filter((r) => r.status === args.status);
      }
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} đặt phòng` };
    }

    case 'list_market_tours': {
      const marketTours = readJSON('market_tours.json');
      let filtered = marketTours;
      if (args.market_name) {
        const nameFilter = args.market_name.toLowerCase();
        filtered = filtered.filter((t) =>
          t.market_name && t.market_name.toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((t) => t.date === args.date);
      }
      if (args.guest_name) {
        const guestFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((t) =>
          t.guest_name && t.guest_name.toLowerCase().includes(guestFilter)
        );
      }
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} tour` };
    }

    case 'list_lunch_orders': {
      const lunchOrders = readJSON('lunch_orders.json');
      let filtered = lunchOrders;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((o) =>
          o.guest_name && o.guest_name.toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((o) => o.date === args.date);
      }
      if (args.dish) {
        const dishFilter = args.dish.toLowerCase();
        filtered = filtered.filter((o) =>
          o.dish && o.dish.toLowerCase().includes(dishFilter)
        );
      }
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} đặt món` };
    }
```

- [ ] **Step 3: Add executeAction cases for cancel tools**

Add these 3 cases right after the query cases (still before `default`):

```javascript
    case 'cancel_room': {
      const rooms = readJSON('rooms.json');
      const idx = rooms.findIndex((r) => r.id === args.booking_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy đặt phòng với mã ${args.booking_id}` };
      }
      rooms[idx].status = 'cancelled';
      writeJSON('rooms.json', rooms);
      return { success: true, savedItem: rooms[idx], message: `Đã hủy đặt phòng của ${rooms[idx].guest_name}` };
    }

    case 'cancel_market_tour': {
      const marketTours = readJSON('market_tours.json');
      const idx = marketTours.findIndex((t) => t.id === args.booking_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.booking_id}` };
      }
      marketTours[idx].status = 'cancelled';
      writeJSON('market_tours.json', marketTours);
      return { success: true, savedItem: marketTours[idx], message: `Đã hủy tour ${marketTours[idx].market_name}` };
    }

    case 'cancel_lunch_order': {
      const lunchOrders = readJSON('lunch_orders.json');
      const idx = lunchOrders.findIndex((o) => o.id === args.order_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy đặt món với mã ${args.order_id}` };
      }
      lunchOrders[idx].status = 'cancelled';
      writeJSON('lunch_orders.json', lunchOrders);
      return { success: true, savedItem: lunchOrders[idx], message: `Đã hủy đặt món ${lunchOrders[idx].dish} của ${lunchOrders[idx].guest_name}` };
    }
```

- [ ] **Step 4: Verify the file exports both functions correctly**

Run: `node -e "import('./backend/handlers/toolExecutor.js').then(m => { console.log('generateConfirmationText:', typeof m.generateConfirmationText); console.log('executeAction:', typeof m.executeAction); })"`
Expected:
```
generateConfirmationText: function
executeAction: function
```

- [ ] **Step 5: Commit**

```bash
git add backend/handlers/toolExecutor.js
git commit -m "feat: add query and cancel handlers in toolExecutor

- generateConfirmationText: add cancel_room, cancel_market_tour, cancel_lunch_order
- executeAction: add list_rooms, list_market_tours, list_lunch_orders (read+filter)
- executeAction: add cancel_room, cancel_market_tour, cancel_lunch_order (soft delete)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Add query tool handler in chat route

**Files:**
- Modify: `backend/routes/chat.js` (add branch before "All other tools require confirmation" section)

- [ ] **Step 1: Add query tool handler**

In `chat.js`, replace the comment `// All other tools require confirmation` (around line 138) and the code that follows, with logic that checks for query tools first. The existing `translate_menu` check stays as-is. Insert the query tool block **after** the `translate_menu` block but **before** the "All other tools require confirmation" block.

Replace this section (lines 108-149, from the `translate_menu` block through the `pending_action` return):

```javascript
      // translate_menu goes directly (no confirmation needed — it's informational)
      if (fnName === 'translate_menu') {
        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            { role: 'system', content: buildMainAgentSystemPrompt() },
            {
              role: 'user',
              content: `Giải thích món "${fnArgs.dish_name}" cho khách nước ngoài bằng tiếng Anh. ${fnArgs.detail_level === 'detailed' ? 'Giải thích chi tiết.' : 'Ngắn gọn 1-2 câu.'}`,
            },
          ],
          temperature: 0.5,
        });
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: secondCompletion.choices[0].message.content,
          language: 'en',
          timestamp: now,
        };
        appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
        touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: secondCompletion.choices[0].message.content,
          language: 'en',
        });
      }

      // All other tools require confirmation
      appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg]);
      touchChat(chatId);
      const confirmationText = generateConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
        },
      });
```

With this (inserting the query tool block between `translate_menu` and "All other tools"):

```javascript
      // translate_menu goes directly (no confirmation needed — it's informational)
      if (fnName === 'translate_menu') {
        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            { role: 'system', content: buildMainAgentSystemPrompt() },
            {
              role: 'user',
              content: `Giải thích món "${fnArgs.dish_name}" cho khách nước ngoài bằng tiếng Anh. ${fnArgs.detail_level === 'detailed' ? 'Giải thích chi tiết.' : 'Ngắn gọn 1-2 câu.'}`,
            },
          ],
          temperature: 0.5,
        });
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: secondCompletion.choices[0].message.content,
          language: 'en',
          timestamp: now,
        };
        appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
        touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: secondCompletion.choices[0].message.content,
          language: 'en',
        });
      }

      // Query tools: execute read-only query, feed result back to LLM for natural language response
      if (['list_rooms', 'list_market_tours', 'list_lunch_orders'].includes(fnName)) {
        const queryResult = executeAction(fnName, fnArgs);

        const secondCompletion = await llm.chat.completions.create({
          model: getModel(),
          messages: [
            { role: 'system', content: buildMainAgentSystemPrompt() },
            ...conversationContext.slice(-10).map((m) => ({
              role: 'user',
              content: `[${m.role === 'host' ? 'Host' : 'Guest'}]: ${m.text}`,
            })),
            {
              role: 'user',
              content: `[${speaker === 'host' ? 'Host' : 'Guest'}]: ${text}`,
            },
            {
              role: 'assistant',
              content: null,
              tool_calls: [
                {
                  id: message.tool_calls[0].id,
                  type: 'function',
                  function: {
                    name: fnName,
                    arguments: JSON.stringify(fnArgs),
                  },
                },
              ],
            },
            {
              role: 'tool',
              tool_call_id: message.tool_calls[0].id,
              content: JSON.stringify(queryResult.data),
            },
          ],
          temperature: 0.5,
        });

        const responseText = secondCompletion.choices[0].message.content || '';
        const assistantChatMsg = {
          id: `chat-${Date.now()}-asst`,
          speaker: 'assistant',
          displayText: responseText,
          language: speaker === 'host' ? 'vi' : 'en',
          timestamp: now,
        };
        appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg, assistantChatMsg]);
        touchChat(chatId);
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: responseText,
          language: speaker === 'host' ? 'vi' : 'en',
        });
      }

      // All other tools require confirmation (create + cancel)
      appendToChatHistory(`chats/chat-${chatId}.json`, [userChatMsg]);
      touchChat(chatId);
      const confirmationText = generateConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
        },
      });
```

- [ ] **Step 2: Add the missing import**

The query handler needs `executeAction`. Update the import at line 4:

Change:
```javascript
import { generateConfirmationText } from '../handlers/toolExecutor.js';
```

To:
```javascript
import { generateConfirmationText, executeAction } from '../handlers/toolExecutor.js';
```

- [ ] **Step 3: Verify existing tests still pass**

Run: `npx vitest run backend/routes/chat.test.js`
Expected: All existing tests pass

- [ ] **Step 4: Commit**

```bash
git add backend/routes/chat.js
git commit -m "feat: add query tool handler with 2-step LLM call in chat route

Query tools (list_rooms, list_market_tours, list_lunch_orders) are
read-only: execute query -> feed result back to LLM -> natural response.
Cancel tools fall through to existing confirmation flow.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Update system prompt

**Files:**
- Modify: `backend/prompts/mainAgent.js`

- [ ] **Step 1: Update TASK EXECUTION section**

In `mainAgent.js`, replace lines 40-43:

```
	3. TASK EXECUTION:
	When the host gives a command to book a tour, record guest info, or set a reminder,
	call the appropriate function instead of translating.
	Available actions: book_boat_tour, add_guest_note, set_reminder, translate_menu
```

With:

```
	3. TASK EXECUTION:
	When the host gives a command to book, query, cancel, or manage records,
	call the appropriate function instead of translating.
	
	BOOKING: book_boat_tour, book_room, book_market_tour, order_lunch
	QUERY:   list_rooms, list_market_tours, list_lunch_orders
	CANCEL:  cancel_room, cancel_market_tour, cancel_lunch_order
	NOTES:   add_guest_note, set_reminder
	INFO:    translate_menu
```

- [ ] **Step 2: Add QUERY rule before SAFETY section**

Insert a new rule 6 (before existing SAFETY rule, renumber SAFETY to 7):

```
	6. QUERY:
	- When the host asks about existing bookings, tours, or orders, call the query tool
	- Pass only the filters the host mentions (date, guest name, etc.)
	- The query result will be provided, then summarize it naturally in Vietnamese
	- NEVER invent booking data — always query first
	
	7. SAFETY:
```

And update the SAFETY rule number from `4. SAFETY:` to `7. SAFETY:`.

- [ ] **Step 3: Export consistency check**

The function `buildMainAgentSystemPrompt` is already exported. The constant `MAIN_AGENT_SYSTEM_PROMPT` is also exported for backward compatibility. No export changes needed.

Run: `node -e "import('./backend/prompts/mainAgent.js').then(m => console.log('Prompt length:', m.buildMainAgentSystemPrompt().length, 'chars'))"`
Expected: Prompt length increases (should be > 1500 chars)

- [ ] **Step 4: Commit**

```bash
git add backend/prompts/mainAgent.js
git commit -m "feat: update system prompt with query and cancel capabilities

- Update TASK EXECUTION with categorized action list
- Add QUERY rule instructing LLM to query data before answering

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Unit tests for new toolExecutor cases

**Files:**
- Create: `backend/handlers/toolExecutor.test.js`

- [ ] **Step 1: Create test file with query tool tests**

Create `backend/handlers/toolExecutor.test.js`:

```javascript
import { describe, it, expect, beforeEach } from 'vitest';
import { executeAction, generateConfirmationText } from './toolExecutor.js';
import { writeJSON } from '../store/jsonStore.js';

describe('generateConfirmationText', () => {
  it('generates cancel_room confirmation text', () => {
    const result = generateConfirmationText('cancel_room', { booking_id: '6a0e081b-a2be-423b-938a-7715b234657c' });
    expect(result).toContain('Hủy đặt phòng');
    expect(result).toContain('6a0e081b');
    expect(result).toContain('Xác nhận?');
  });

  it('generates cancel_market_tour confirmation text', () => {
    const result = generateConfirmationText('cancel_market_tour', { booking_id: 'b496a231-9403-4682-add4-36e68e376820' });
    expect(result).toContain('Hủy tour');
    expect(result).toContain('b496a231');
    expect(result).toContain('Xác nhận?');
  });

  it('generates cancel_lunch_order confirmation text', () => {
    const result = generateConfirmationText('cancel_lunch_order', { order_id: '03b093a1-6c10-4393-9821-26f1c976be9d' });
    expect(result).toContain('Hủy đặt món');
    expect(result).toContain('03b093a1');
    expect(result).toContain('Xác nhận?');
  });
});

describe('executeAction — query tools', () => {
  // Seed some test data before each test
  beforeEach(() => {
    writeJSON('rooms.json', [
      {
        id: 'room-1',
        guest_name: 'Harry',
        room_type: 'phòng đơn',
        check_in: '2026-06-01',
        check_out: '2026-06-02',
        status: 'confirmed',
        createdAt: '2026-06-01T21:01:06.017Z',
      },
      {
        id: 'room-2',
        guest_name: 'Maria',
        room_type: 'phòng đôi',
        check_in: '2026-06-03',
        check_out: '2026-06-05',
        status: 'cancelled',
        createdAt: '2026-06-01T20:00:00.000Z',
      },
    ]);

    writeJSON('market_tours.json', [
      {
        id: 'tour-1',
        market_name: 'Chợ nổi Cái Răng',
        date: '2026-06-02',
        time: '05:00',
        num_guests: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T21:02:36.564Z',
      },
    ]);

    writeJSON('lunch_orders.json', [
      {
        id: 'lunch-1',
        guest_name: 'Lan',
        date: '2026-06-01',
        dish: 'Bánh xèo',
        num_people: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T20:34:54.935Z',
      },
    ]);
  });

  it('list_rooms returns all rooms when no filters', () => {
    const result = executeAction('list_rooms', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(2);
    expect(result.message).toContain('2');
  });

  it('list_rooms filters by guest_name (case-insensitive)', () => {
    const result = executeAction('list_rooms', { guest_name: 'harry' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].guest_name).toBe('Harry');
  });

  it('list_rooms filters by date (matches check_in or check_out)', () => {
    const result = executeAction('list_rooms', { date: '2026-06-01' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-1');
  });

  it('list_rooms filters by status', () => {
    const result = executeAction('list_rooms', { status: 'cancelled' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-2');
  });

  it('list_rooms returns empty array when no matches', () => {
    const result = executeAction('list_rooms', { guest_name: 'Nobody' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(0);
    expect(result.message).toContain('0');
  });

  it('list_market_tours returns all tours', () => {
    const result = executeAction('list_market_tours', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_market_tours filters by market_name', () => {
    const result = executeAction('list_market_tours', { market_name: 'Cái Răng' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].market_name).toContain('Cái Răng');
  });

  it('list_lunch_orders returns all orders', () => {
    const result = executeAction('list_lunch_orders', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_lunch_orders filters by dish (case-insensitive)', () => {
    const result = executeAction('list_lunch_orders', { dish: 'bánh xèo' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].dish).toBe('Bánh xèo');
  });
});

describe('executeAction — cancel tools', () => {
  beforeEach(() => {
    writeJSON('rooms.json', [
      {
        id: 'room-1',
        guest_name: 'Harry',
        room_type: 'phòng đơn',
        check_in: '2026-06-01',
        check_out: '2026-06-02',
        status: 'confirmed',
        createdAt: '2026-06-01T21:01:06.017Z',
      },
    ]);

    writeJSON('market_tours.json', [
      {
        id: 'tour-1',
        market_name: 'Chợ nổi Cái Răng',
        date: '2026-06-02',
        time: '05:00',
        num_guests: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T21:02:36.564Z',
      },
    ]);

    writeJSON('lunch_orders.json', [
      {
        id: 'lunch-1',
        guest_name: 'Lan',
        date: '2026-06-01',
        dish: 'Bánh xèo',
        num_people: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T20:34:54.935Z',
      },
    ]);
  });

  it('cancel_room sets status to cancelled', () => {
    const result = executeAction('cancel_room', { booking_id: 'room-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
    expect(result.message).toContain('Harry');
  });

  it('cancel_room returns error for unknown id', () => {
    const result = executeAction('cancel_room', { booking_id: 'nonexistent' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Không tìm thấy');
  });

  it('cancel_market_tour sets status to cancelled', () => {
    const result = executeAction('cancel_market_tour', { booking_id: 'tour-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });

  it('cancel_lunch_order sets status to cancelled', () => {
    const result = executeAction('cancel_lunch_order', { order_id: 'lunch-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });
});
```

- [ ] **Step 2: Run the tests and verify they pass**

Run: `npx vitest run backend/handlers/toolExecutor.test.js`
Expected: All 14 tests pass

- [ ] **Step 3: Commit**

```bash
git add backend/handlers/toolExecutor.test.js
git commit -m "test: add unit tests for query and cancel tool actions

14 tests covering list_rooms, list_market_tours, list_lunch_orders,
cancel_room, cancel_market_tour, cancel_lunch_order, and
generateConfirmationText for all cancel tools.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Manual smoke test

- [ ] **Step 1: Start the backend server**

Run: `cd backend && node server.js`
Expected: Server starts without errors

- [ ] **Step 2: Send a query request via curl**

In another terminal:
```
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"host","text":"Hôm nay có những ai đặt phòng?","chatId":"test-query"}'
```
Expected: Response contains natural Vietnamese text listing any room bookings for today (or "Không tìm thấy" if none).

- [ ] **Step 3: Send a cancel request via curl**

```
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"host","text":"Hủy đặt phòng của Harry","chatId":"test-cancel"}'
```
Expected: Response type is `pending_action` with confirmation text.

- [ ] **Step 4: Confirm the cancel action**

Use the `toolName` and `arguments` from the previous response:
```
curl -X POST http://localhost:3001/api/actions \
  -H "Content-Type: application/json" \
  -d '{"toolName":"cancel_room","arguments":{"booking_id":"<id-from-data>"}}'
```
Expected: `{"success":true,"savedItem":{...},"message":"Đã hủy đặt phòng của ..."}`

- [ ] **Step 5: Verify data file updated**

Check that `data/rooms.json` has the booking status changed to `"cancelled"`.
