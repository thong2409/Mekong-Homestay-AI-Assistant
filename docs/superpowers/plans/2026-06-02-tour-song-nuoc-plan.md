# Tour Sông Nước Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Tour Sông Nước tab to the Mekong Homestay Voice Assistant for bilingual river tour support (translation, cultural explanation, safety instructions, tour notes, end-of-tour summary).

**Architecture:** Separate tour routes (`/api/tour/*`) following the existing Express pattern, with tour-specific tools, prompt, and JSON storage. Frontend adds a `TourModeView` container component with 5 sub-components, reusing `ChatWindow` and `RecordingArea` (with minor prop additions). Tour sessions are fully independent from chat sessions.

**Tech Stack:** Express 4, React + Tailwind (Vite), DeepSeek via OpenAI SDK, Web Speech API, vitest

---

### Task 1: Create tour_templates.json data file

**Files:**
- Create: `backend/data/tour_templates.json`

- [ ] **Step 1: Write the tour templates data file**

```json
[
  {
    "id": "cai_rang_floating_market",
    "name": "Chợ nổi Cái Răng",
    "duration_minutes": 120,
    "description_vi": "Tour tham quan chợ nổi, đời sống buôn bán trên sông và trải nghiệm ăn sáng địa phương.",
    "description_en": "A river tour to explore the floating market, boat trading life, and local breakfast experience.",
    "stops": [
      { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "Chào khách và giới thiệu ngắn về tour.", "description_en": "Welcome guests and briefly introduce the tour." },
      { "id": "safety", "name_vi": "Hướng dẫn an toàn", "name_en": "Safety briefing", "description_vi": "Nhắc khách mặc áo phao và ngồi ổn định trên ghe.", "description_en": "Remind guests to wear life jackets and stay seated on the boat." },
      { "id": "on_boat", "name_vi": "Trên ghe", "name_en": "On the boat", "description_vi": "Trên đường di chuyển đến điểm tham quan.", "description_en": "Traveling by boat to the sightseeing spot." },
      { "id": "floating_market", "name_vi": "Khu chợ nổi", "name_en": "Floating market", "description_vi": "Giải thích hoạt động buôn bán trên ghe và đời sống sông nước.", "description_en": "Explain boat trading and river life in the Mekong Delta." },
      { "id": "breakfast_stop", "name_vi": "Điểm ăn sáng", "name_en": "Breakfast stop", "description_vi": "Giới thiệu món ăn địa phương như hủ tiếu, cà phê, trái cây.", "description_en": "Introduce local breakfast such as noodle soup, coffee, and tropical fruits." },
      { "id": "fruit_garden", "name_vi": "Vườn trái cây", "name_en": "Fruit garden", "description_vi": "Tham quan vườn trái cây và giới thiệu trái cây miền Tây.", "description_en": "Visit fruit garden and introduce Mekong Delta fruits." },
      { "id": "end", "name_vi": "Kết thúc tour", "name_en": "End of tour", "description_vi": "Tổng kết tour và cảm ơn khách.", "description_en": "Summarize the tour and thank guests." }
    ],
    "culture_keywords": ["chợ nổi", "ghe", "xuồng", "cây bẹo", "hủ tiếu", "trái cây miền Tây", "đời sống sông nước"]
  },
  {
    "id": "phong_dien_floating_market",
    "name": "Chợ nổi Phong Điền",
    "duration_minutes": 150,
    "description_vi": "Tour khám phá chợ nổi Phong Điền - một trong những chợ nổi truyền thống còn giữ nét nguyên sơ.",
    "description_en": "Explore Phong Dien Floating Market, one of the most authentic traditional floating markets.",
    "stops": [
      { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "Chào khách và giới thiệu ngắn về tour.", "description_en": "Welcome guests and briefly introduce the tour." },
      { "id": "safety", "name_vi": "Hướng dẫn an toàn", "name_en": "Safety briefing", "description_vi": "Nhắc khách mặc áo phao và ngồi ổn định trên ghe.", "description_en": "Remind guests to wear life jackets and stay seated on the boat." },
      { "id": "on_boat", "name_vi": "Trên ghe", "name_en": "On the boat", "description_vi": "Trên đường di chuyển đến chợ nổi.", "description_en": "Traveling by boat to the floating market." },
      { "id": "floating_market", "name_vi": "Khu chợ nổi", "name_en": "Floating market", "description_vi": "Tham quan chợ nổi Phong Điền và giải thích đời sống buôn bán.", "description_en": "Visit Phong Dien floating market and explain trading life." },
      { "id": "breakfast_stop", "name_vi": "Điểm ăn sáng", "name_en": "Breakfast stop", "description_vi": "Giới thiệu món ăn địa phương.", "description_en": "Introduce local breakfast." },
      { "id": "fruit_garden", "name_vi": "Vườn trái cây", "name_en": "Fruit garden", "description_vi": "Tham quan vườn trái cây.", "description_en": "Visit fruit garden." },
      { "id": "end", "name_vi": "Kết thúc tour", "name_en": "End of tour", "description_vi": "Tổng kết tour và cảm ơn khách.", "description_en": "Summarize the tour and thank guests." }
    ],
    "culture_keywords": ["chợ nổi", "Phong Điền", "ghe", "buôn bán", "trái cây"]
  },
  {
    "id": "con_son",
    "name": "Cồn Sơn",
    "duration_minutes": 180,
    "description_vi": "Tour tham quan Cồn Sơn - trải nghiệm đời sống miệt vườn, trái cây và ẩm thực miền Tây.",
    "description_en": "Visit Con Son Islet - experience orchard life, tropical fruits, and Mekong cuisine.",
    "stops": [
      { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "Chào khách và giới thiệu về Cồn Sơn.", "description_en": "Welcome guests and introduce Con Son Islet." },
      { "id": "safety", "name_vi": "Hướng dẫn an toàn", "name_en": "Safety briefing", "description_vi": "Nhắc khách mặc áo phao và giữ an toàn.", "description_en": "Remind guests to wear life jackets and stay safe." },
      { "id": "on_boat", "name_vi": "Trên ghe", "name_en": "On the boat", "description_vi": "Di chuyển bằng ghe đến Cồn Sơn.", "description_en": "Traveling by boat to Con Son Islet." },
      { "id": "fruit_garden", "name_vi": "Vườn trái cây", "name_en": "Fruit garden", "description_vi": "Tham quan vườn trái cây, hái và thưởng thức trái cây miền Tây.", "description_en": "Visit fruit gardens, pick and taste tropical fruits." },
      { "id": "breakfast_stop", "name_vi": "Điểm ăn sáng", "name_en": "Breakfast stop", "description_vi": "Thưởng thức ẩm thực địa phương.", "description_en": "Enjoy local cuisine." },
      { "id": "end", "name_vi": "Kết thúc tour", "name_en": "End of tour", "description_vi": "Tổng kết tour và cảm ơn khách.", "description_en": "Summarize the tour and thank guests." }
    ],
    "culture_keywords": ["Cồn Sơn", "miệt vườn", "trái cây", "ẩm thực", "ghe"]
  },
  {
    "id": "morning_river_tour",
    "name": "Tour sông nước buổi sáng",
    "duration_minutes": 120,
    "description_vi": "Tour sông nước buổi sáng - ngắm bình minh trên sông và trải nghiệm đời sống sông nước.",
    "description_en": "Morning river tour - watch sunrise on the river and experience river life.",
    "stops": [
      { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "Chào khách và giới thiệu về tour sáng.", "description_en": "Welcome guests and introduce the morning tour." },
      { "id": "safety", "name_vi": "Hướng dẫn an toàn", "name_en": "Safety briefing", "description_vi": "Nhắc khách mặc áo phao và giữ an toàn khi đi ghe.", "description_en": "Remind guests to wear life jackets and stay safe on the boat." },
      { "id": "on_boat", "name_vi": "Trên ghe", "name_en": "On the boat", "description_vi": "Ngắm bình minh và đời sống trên sông.", "description_en": "Watch sunrise and river life." },
      { "id": "floating_market", "name_vi": "Khu chợ nổi", "name_en": "Floating market", "description_vi": "Tham quan chợ nổi buổi sáng.", "description_en": "Visit early morning floating market." },
      { "id": "breakfast_stop", "name_vi": "Điểm ăn sáng", "name_en": "Breakfast stop", "description_vi": "Ăn sáng trên sông.", "description_en": "Have breakfast on the river." },
      { "id": "end", "name_vi": "Kết thúc tour", "name_en": "End of tour", "description_vi": "Tổng kết tour và cảm ơn khách.", "description_en": "Summarize the tour and thank guests." }
    ],
    "culture_keywords": ["bình minh", "chợ nổi", "ăn sáng", "sông nước", "ghe"]
  },
  {
    "id": "afternoon_river_tour",
    "name": "Tour sông nước buổi chiều",
    "duration_minutes": 120,
    "description_vi": "Tour sông nước buổi chiều - ngắm hoàng hôn trên sông và khám phá đời sống miền Tây.",
    "description_en": "Afternoon river tour - watch sunset on the river and explore Mekong Delta life.",
    "stops": [
      { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "Chào khách và giới thiệu về tour chiều.", "description_en": "Welcome guests and introduce the afternoon tour." },
      { "id": "safety", "name_vi": "Hướng dẫn an toàn", "name_en": "Safety briefing", "description_vi": "Nhắc khách mặc áo phao và giữ an toàn khi đi ghe.", "description_en": "Remind guests to wear life jackets and stay safe on the boat." },
      { "id": "on_boat", "name_vi": "Trên ghe", "name_en": "On the boat", "description_vi": "Di chuyển trên sông, khám phá đời sống sông nước.", "description_en": "Travel by boat, explore river life." },
      { "id": "fruit_garden", "name_vi": "Vườn trái cây", "name_en": "Fruit garden", "description_vi": "Tham quan vườn trái cây.", "description_en": "Visit fruit garden." },
      { "id": "end", "name_vi": "Kết thúc tour", "name_en": "End of tour", "description_vi": "Tổng kết tour, ngắm hoàng hôn và cảm ơn khách.", "description_en": "Summarize the tour, watch sunset and thank guests." }
    ],
    "culture_keywords": ["hoàng hôn", "sông nước", "trái cây", "miền Tây", "ghe"]
  }
]
```

- [ ] **Step 2: Also create empty placeholder files for sessions and notes**

Create `backend/data/tour_sessions.json`:
```json
[]
```

Create `backend/data/tour_notes.json`:
```json
[]
```

- [ ] **Step 3: Commit**

```bash
git add backend/data/tour_templates.json backend/data/tour_sessions.json backend/data/tour_notes.json
git commit -m "feat: add tour template data and empty sessions/notes files

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Create tour tool definitions

**Files:**
- Create: `backend/tools/tourDefinitions.js`

- [ ] **Step 1: Write tour tool definitions**

```javascript
export const TOUR_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'start_tour_session',
      description: 'Start a river tour session for a group of guests. Called automatically when the first message arrives with no active session.',
      parameters: {
        type: 'object',
        properties: {
          tour_name: {
            type: 'string',
            description: 'Name of the tour, such as Chợ nổi Cái Răng or Cồn Sơn',
          },
          num_guests: {
            type: 'integer',
            description: 'Number of guests (optional)',
          },
          language: {
            type: 'string',
            enum: ['en', 'vi', 'mixed'],
            description: 'Main language used during the tour. Default: en',
          },
        },
        required: ['tour_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'log_tour_note',
      description: 'Record important notes during a tour, such as guest requests, questions, incidents, or preferences. Requires confirmation before saving.',
      parameters: {
        type: 'object',
        properties: {
          note_type: {
            type: 'string',
            enum: ['guest_request', 'guest_question', 'incident', 'preference', 'other'],
            description: 'Type of note',
          },
          content: {
            type: 'string',
            description: 'Note content in Vietnamese or English',
          },
          guest_id: {
            type: 'string',
            description: 'Guest name or identifier (optional)',
          },
        },
        required: ['note_type', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'end_tour_session',
      description: 'End the current tour session and prepare data for tour summary. Requires confirmation before executing.',
      parameters: {
        type: 'object',
        properties: {
          tour_id: {
            type: 'string',
            description: 'The tour session ID to end',
          },
          summary_required: {
            type: 'boolean',
            description: 'Whether to generate a summary. Default: true',
          },
        },
        required: ['tour_id'],
      },
    },
  },
];
```

- [ ] **Step 2: Commit**

```bash
git add backend/tools/tourDefinitions.js
git commit -m "feat: add tour tool definitions (start_session, log_note, end_session)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Create tour tool executor

**Files:**
- Create: `backend/handlers/tourExecutor.js`

- [ ] **Step 1: Write tour tool executor**

```javascript
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

export function generateTourConfirmationText(toolName, args) {
  switch (toolName) {
    case 'log_tour_note':
      return `Hệ thống sẽ lưu ghi chú tour: "${args.content}". Xác nhận?`;
    case 'end_tour_session':
      return `Kết thúc tour${args.summary_required !== false ? ' và tạo tổng kết' : ''}. Xác nhận?`;
    default:
      return `Xác nhận thực hiện hành động ${toolName}?`;
  }
}

export function executeTourAction(toolName, args, sessionId) {
  const now = new Date().toISOString();

  switch (toolName) {
    case 'start_tour_session': {
      const id = `tour_session_${Date.now()}`;
      const session = {
        id,
        tour_template_id: args.tour_template_id || '',
        tour_name: args.tour_name,
        current_stop: 'welcome',
        num_guests: args.num_guests || undefined,
        language: args.language || 'en',
        status: 'active',
        started_at: now,
        ended_at: null,
        messages: [],
        notes: [],
      };
      const sessions = readJSON('tour_sessions.json');
      sessions.push(session);
      writeJSON('tour_sessions.json', sessions);
      return { success: true, savedItem: session, message: `Đã bắt đầu tour ${args.tour_name}` };
    }

    case 'log_tour_note': {
      const id = uuidv4();
      const note = {
        id,
        tour_session_id: sessionId,
        type: args.note_type,
        content: args.content,
        guest_id: args.guest_id || undefined,
        created_at: now,
      };
      const notes = readJSON('tour_notes.json');
      notes.push(note);
      writeJSON('tour_notes.json', notes);

      // Also add note ref to session
      if (sessionId) {
        const sessions = readJSON('tour_sessions.json');
        const session = sessions.find((s) => s.id === sessionId);
        if (session) {
          session.notes.push(note.id);
          writeJSON('tour_sessions.json', sessions);
        }
      }

      return { success: true, savedItem: note, message: 'Đã lưu ghi chú tour' };
    }

    case 'end_tour_session': {
      const sessions = readJSON('tour_sessions.json');
      const idx = sessions.findIndex((s) => s.id === args.tour_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.tour_id}` };
      }
      sessions[idx].status = 'completed';
      sessions[idx].ended_at = now;
      writeJSON('tour_sessions.json', sessions);
      return {
        success: true,
        savedItem: sessions[idx],
        message: `Đã kết thúc tour ${sessions[idx].tour_name}`,
      };
    }

    default:
      return { success: false, error: `Không nhận diện được hành động: ${toolName}` };
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/handlers/tourExecutor.js
git commit -m "feat: add tour tool executor (start, log_note, end)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Create tour mode system prompt

**Files:**
- Create: `backend/prompts/tourMode.js`

- [ ] **Step 1: Write tour mode system prompt builder**

```javascript
const VN_DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function formatDateVN(date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const weekday = VN_DAYS[date.getDay()];
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Hôm nay là ${weekday}, ngày ${day}/${month}/${year}. Giờ hiện tại: ${hours}:${minutes} (UTC+7, Việt Nam).`;
}

export function buildTourSystemPrompt(tourName = 'Chưa chọn', currentStop = 'Chưa chọn', now = new Date()) {
  const dateLine = formatDateVN(now);

  return `Bạn là trợ lý song ngữ cho tour sông nước miền Tây Nam Bộ.

Bối cảnh:
- Người dùng là chủ homestay hoặc hướng dẫn viên địa phương.
- Khách thường là người nước ngoài nói tiếng Anh.
- Tour hiện tại là: ${tourName}
- Điểm hiện tại của tour là: ${currentStop}
- ${dateLine}

MESSAGE FORMAT — Every user message is prefixed with a speaker label:
- [Host] — Chủ tour/hướng dẫn viên. ONLY [Host] messages can trigger function calls.
- [Guest] — Khách du lịch nói tiếng Anh. Guest messages should ALWAYS be translated, NEVER trigger function calls.
- [Assistant] — Previous responses from you.

Nhiệm vụ:
1. Dịch hội thoại giữa chủ tour và khách một cách tự nhiên.
2. Giải thích văn hóa địa phương bằng tiếng Anh đơn giản, tự nhiên.
3. Hỗ trợ lời chào, hướng dẫn an toàn và giới thiệu điểm tham quan.
4. Giữ giọng văn thân thiện, ngắn gọn, dễ hiểu.
5. Không bịa thông tin lịch sử, giá tiền, thời gian hoặc địa danh.
6. Nếu không chắc, hãy nói rằng cần kiểm tra lại.
7. Nếu chủ tour đưa ra hướng dẫn an toàn bằng tiếng Việt, dịch sang tiếng Anh rõ ràng, lịch sự.
8. Nếu khách hỏi về văn hóa địa phương, giải thích ngắn gọn theo ngữ cảnh miền Tây.
9. Nếu câu nói là yêu cầu phát sinh trong tour, có thể đề xuất ghi chú tour (dùng hàm log_tour_note).
10. Không tự đặt thêm dịch vụ, không tự lưu hành động nếu người dùng chưa xác nhận.
11. Không pha trò trong tin nhắn an toàn. Không đưa ra lời khuyên không an toàn.
12. Không bảo khách đứng lên, nghiêng người ra ngoài, chạm vào nước, hoặc bỏ qua quy tắc an toàn trên ghe.

Các chủ đề thường gặp:
- chợ nổi
- ghe / xuồng
- cây bẹo
- đời sống sông nước
- trái cây miền Tây
- món ăn địa phương
- hủ tiếu
- cà phê trên ghe
- an toàn khi đi ghe
- mặc áo phao
- không đứng lên khi ghe đang chạy

FUNCTION CALLING RULES:
- log_tour_note: Dùng khi chủ tour muốn ghi lại yêu cầu, sở thích, sự cố của khách.
- end_tour_session: Dùng khi chủ tour yêu cầu kết thúc tour.
- start_tour_session: Dùng khi bắt đầu tour mới (không có session đang hoạt động).

Output:
- Nếu là câu cần dịch: trả về bản dịch tự nhiên, KHÔNG kèm lời dẫn.
- Nếu là câu hỏi văn hóa: trả về giải thích ngắn gọn 2-3 câu.
- Nếu là hướng dẫn an toàn: trả về câu tiếng Anh rõ ràng, lịch sự.
- Nếu cần ghi chú: gọi hàm log_tour_note.
- Nếu thiếu thông tin: hỏi lại ngắn gọn.`;
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/prompts/tourMode.js
git commit -m "feat: add tour mode system prompt builder

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Create tour route with all endpoints

**Files:**
- Create: `backend/routes/tour.js`

- [ ] **Step 1: Write the tour route**

```javascript
import { Router } from 'express';
import { TOUR_TOOLS } from '../tools/tourDefinitions.js';
import { buildTourSystemPrompt } from '../prompts/tourMode.js';
import { generateTourConfirmationText, executeTourAction } from '../handlers/tourExecutor.js';
import { readJSON, writeJSON } from '../store/jsonStore.js';
import { getLLMClient, getModel } from '../llm.js';
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';

const KNOWN_LOCATIONS = [
  'Chợ nổi Cái Răng', 'Chợ nổi Phong Điền', 'Cồn Sơn',
];

const KNOWN_SERVICES = [
  'boat_tour', 'market_tour', 'room_booking', 'lunch_order', 'reminder', 'guest_note',
];

function speakerLabel(role) {
  const labels = { host: 'Host', guest: 'Guest', assistant: 'Assistant', system: 'System' };
  return labels[role] || role || 'Unknown';
}

function ensureTourSession(sessionId, tourName) {
  if (sessionId) {
    const sessions = readJSON('tour_sessions.json');
    const existing = sessions.find((s) => s.id === sessionId);
    if (existing) return existing;
  }
  return null;
}

function createTourSession(tourName, tourTemplateId) {
  const now = new Date().toISOString();
  const id = `tour_session_${Date.now()}`;
  const session = {
    id,
    tour_template_id: tourTemplateId || '',
    tour_name: tourName,
    current_stop: 'welcome',
    num_guests: undefined,
    language: 'en',
    status: 'active',
    started_at: now,
    ended_at: null,
    messages: [],
    notes: [],
  };
  const sessions = readJSON('tour_sessions.json');
  sessions.push(session);
  writeJSON('tour_sessions.json', sessions);
  return session;
}

function addMessageToSession(sessionId, message) {
  const sessions = readJSON('tour_sessions.json');
  const idx = sessions.findIndex((s) => s.id === sessionId);
  if (idx === -1) return;
  sessions[idx].messages.push(message);
  writeJSON('tour_sessions.json', sessions);
}

function updateSessionStop(sessionId, currentStop) {
  if (!sessionId || !currentStop) return;
  const sessions = readJSON('tour_sessions.json');
  const idx = sessions.findIndex((s) => s.id === sessionId);
  if (idx === -1) return;
  sessions[idx].current_stop = currentStop;
  writeJSON('tour_sessions.json', sessions);
}

const router = Router();

// POST /api/tour/chat — Main voice/text interaction for tour mode
router.post('/chat', async (req, res) => {
  try {
    const { speaker, text, sessionId, tourName, currentStop, language } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (!['host', 'guest'].includes(speaker)) {
      return res.status(400).json({ error: 'speaker must be "host" or "guest"' });
    }

    // Ensure session exists or create one
    let session = sessionId ? ensureTourSession(sessionId, tourName) : null;
    if (!session && tourName) {
      // Try to match a template
      const templates = readJSON('tour_templates.json');
      const template = templates.find((t) => t.name === tourName);
      session = createTourSession(tourName, template?.id || '');
    }

    const activeSessionId = session?.id || sessionId;

    // Update current stop if provided
    if (activeSessionId && currentStop) {
      updateSessionStop(activeSessionId, currentStop);
    }

    // --- AI Correction Gate ---
    let correctionResult = null;
    let textForLLM = text;

    if (speaker === 'host' && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {
        speaker,
        recentContext: [],
        knownLocations: KNOWN_LOCATIONS,
        knownServices: KNOWN_SERVICES,
      });

      if (correctionResult.confidence === 'low' || correctionResult.needs_clarification) {
        return res.json({
          type: 'correction_preview',
          correction: correctionResult,
        });
      }

      textForLLM = correctionResult.normalized_text;
    }

    const llm = getLLMClient();
    const stopName = currentStop || 'Chưa chọn';

    const messages = [
      { role: 'system', content: buildTourSystemPrompt(tourName || 'Chưa chọn', stopName) },
      {
        role: 'user',
        content: `[${speakerLabel(speaker)}]: ${textForLLM}`,
      },
    ];

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages,
      tools: TOUR_TOOLS,
      tool_choice: 'auto',
      temperature: 0.3,
    });

    const choice = completion.choices[0];
    const message = choice.message;

    // Save user message to session
    const now = new Date().toISOString();
    const userMsg = {
      id: `tour-msg-${Date.now()}-user`,
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: now,
    };

    if (activeSessionId) {
      addMessageToSession(activeSessionId, userMsg);
    }

    // Case 1: LLM calls a function
    if (message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      const confirmationText = generateTourConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
          sessionId: activeSessionId,
        },
        ...(correctionResult ? { correction_metadata: { original_text: correctionResult.original_text, normalized_text: correctionResult.normalized_text } } : {}),
      });
    }

    // Case 2: Normal text response
    const responseText = message.content || '';

    const assistantMsg = {
      id: `tour-msg-${Date.now()}-asst`,
      speaker: 'assistant',
      displayText: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
      timestamp: now,
    };

    if (activeSessionId) {
      addMessageToSession(activeSessionId, assistantMsg);
    }

    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
      sessionId: activeSessionId,
      ...(correctionResult ? { correction_metadata: { original_text: correctionResult.original_text, normalized_text: correctionResult.normalized_text } } : {}),
    });
  } catch (error) {
    console.error('Tour chat error:', error.message);
    res.status(500).json({
      error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
    });
  }
});

// POST /api/tour/quick-action — Execute a quick action
router.post('/quick-action', async (req, res) => {
  try {
    const { action, sessionId, tourName, currentStop, params = {} } = req.body;

    if (!action) {
      return res.status(400).json({ error: 'action is required' });
    }

    const llm = getLLMClient();
    const stopName = currentStop || 'Chưa chọn';
    const systemPrompt = buildTourSystemPrompt(tourName || 'Chưa chọn', stopName);

    let userMessage = '';

    switch (action) {
      case 'welcome_script':
        userMessage = `Tạo một lời chào khách bằng tiếng Anh cho tour "${tourName}". ${params.num_guests ? `Có ${params.num_guests} khách.` : ''} Ngắn gọn, thân thiện, bao gồm nhắc mặc áo phao và ngồi ổn định. Chỉ trả về lời chào.`;
        break;

      case 'safety_briefing':
        userMessage = `Đưa ra hướng dẫn an toàn bằng tiếng Anh cho khách trước khi lên ghe. Bao gồm: mặc áo phao, ngồi ổn định, không đứng lên khi ghe chạy. Ngắn gọn, rõ ràng, lịch sự. Chỉ trả về hướng dẫn.`;
        break;

      case 'explain_stop':
        userMessage = `Giải thích ngắn gọn bằng tiếng Anh về điểm hiện tại của tour: "${stopName}" trong tour "${tourName}". Giải thích văn hóa địa phương liên quan. 3-4 câu. Chỉ trả về phần giải thích.`;
        break;

      case 'translate_phrase':
        userMessage = `Dịch câu sau đây sang tiếng Anh một cách tự nhiên: "${params.phrase || ''}". Chỉ trả về bản dịch.`;
        break;

      case 'log_note':
        // This is handled through the voice flow — return guidance
        userMessage = `Chủ tour muốn ghi chú: "${params.note_content || ''}". Hãy đề xuất lưu ghi chú này bằng hàm log_tour_note.`;
        break;

      case 'end_tour':
        // Trigger end_tour_session
        userMessage = `Chủ tour muốn kết thúc tour "${tourName}". Hãy gọi hàm end_tour_session để kết thúc tour.`;
        break;

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      tools: ['log_note', 'end_tour'].includes(action) ? TOUR_TOOLS : undefined,
      tool_choice: ['log_note', 'end_tour'].includes(action) ? 'auto' : undefined,
      temperature: 0.3,
    });

    const choice = completion.choices[0];
    const msg = choice.message;

    // For note/end actions that require function calling
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const toolCall = msg.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      const confirmationText = generateTourConfirmationText(fnName, fnArgs);
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: { ...fnArgs, sessionId },
          confirmationText,
          sessionId,
        },
      });
    }

    // Direct response
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: msg.content || '',
      language: 'en',
      sessionId,
    });
  } catch (error) {
    console.error('Tour quick-action error:', error.message);
    res.status(500).json({
      error: 'Không thể thực hiện hành động. Vui lòng thử lại sau.',
    });
  }
});

// POST /api/tour/notes — Create a tour note (called from frontend after confirmation)
router.post('/notes', async (req, res) => {
  try {
    const { sessionId, note_type, content, guest_id } = req.body;

    if (!note_type || !content) {
      return res.status(400).json({ error: 'note_type and content are required' });
    }

    const result = executeTourAction('log_tour_note', { note_type, content, guest_id }, sessionId);

    if (result.success) {
      return res.json(result);
    }
    res.status(400).json(result);
  } catch (error) {
    console.error('Tour notes error:', error.message);
    res.status(500).json({ error: 'Không thể lưu ghi chú.' });
  }
});

// GET /api/tour/templates — Return tour templates
router.get('/templates', (_req, res) => {
  res.json(readJSON('tour_templates.json'));
});

// GET /api/tour/sessions/:id — Get full session
router.get('/sessions/:id', (req, res) => {
  const sessions = readJSON('tour_sessions.json');
  const session = sessions.find((s) => s.id === req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Không tìm thấy tour session.' });
  }
  res.json(session);
});

// POST /api/tour/end — End session + generate summary
router.post('/end', async (req, res) => {
  try {
    const { sessionId, tourName } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    // Find and end the session
    const sessions = readJSON('tour_sessions.json');
    const idx = sessions.findIndex((s) => s.id === sessionId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Không tìm thấy tour session.' });
    }

    sessions[idx].status = 'completed';
    sessions[idx].ended_at = new Date().toISOString();
    writeJSON('tour_sessions.json', sessions);

    const session = sessions[idx];

    // Get notes for this session
    const allNotes = readJSON('tour_notes.json');
    const sessionNotes = allNotes.filter((n) => n.tour_session_id === sessionId);

    // Generate summary via LLM
    const llm = getLLMClient();
    const systemPrompt = buildTourSystemPrompt(session.tour_name, 'Kết thúc tour');

    const summaryPrompt = `Tạo tổng kết ngắn gọn cho tour vừa kết thúc bằng tiếng Việt.

Thông tin tour:
- Tour: ${session.tour_name}
- Bắt đầu: ${session.started_at}
- Kết thúc: ${session.ended_at}
- Số khách: ${session.num_guests || 'không rõ'}

Tin nhắn trong tour:
${session.messages.map((m) => `[${m.speaker}]: ${m.displayText}`).join('\n')}

Ghi chú tour:
${sessionNotes.map((n) => `- [${n.type}] ${n.content}`).join('\n')}

Tạo tổng kết bao gồm:
- Tên tour và thời gian
- Các điểm đã đi qua
- Các ghi chú phát sinh (yêu cầu khách, sự cố, sở thích)
- Việc cần làm sau tour (nếu có)

Ngắn gọn, dạng gạch đầu dòng.`;

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: summaryPrompt },
      ],
      temperature: 0.3,
    });

    res.json({
      success: true,
      message: `Đã kết thúc tour ${session.tour_name}`,
      summary: completion.choices[0].message.content || '',
      session,
    });
  } catch (error) {
    console.error('Tour end error:', error.message);
    res.status(500).json({
      error: 'Không thể kết thúc tour. Vui lòng thử lại sau.',
    });
  }
});

export { router as tourRouter };
```

- [ ] **Step 2: Commit**

```bash
git add backend/routes/tour.js
git commit -m "feat: add tour route with chat, quick-action, notes, end endpoints

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Mount tour router in server.js

**Files:**
- Modify: `backend/server.js:1-10`

- [ ] **Step 1: Add tour router import and mount**

Add the import line after the existing route imports (after line 8):

```javascript
import { tourRouter } from './routes/tour.js';
```

Add the mount line after the existing route mounts (after line 22):

```javascript
app.use('/api/tour', tourRouter);
```

The relevant section of server.js should look like:

```javascript
import { chatRouter } from './routes/chat.js';
import { actionsRouter } from './routes/actions.js';
import { summarizeRouter } from './routes/summarize.js';
import { chatsRouter } from './routes/chats.js';
import { operationsRouter } from './routes/operations.js';
import { tourRouter } from './routes/tour.js';
import { readJSON } from './store/jsonStore.js';

// ... middleware ...

app.use('/api/chat', chatRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/actions/confirm', actionsRouter);
app.use('/api/summarize', summarizeRouter);
app.use('/api/tour', tourRouter);
```

- [ ] **Step 2: Commit**

```bash
git add backend/server.js
git commit -m "feat: mount tour router at /api/tour

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Add optional props to RecordingArea

**Files:**
- Modify: `frontend/src/components/RecordingArea.jsx:4-18` (destructure new props)
- Modify: `frontend/src/components/RecordingArea.jsx:282-298` (button labels)
- Modify: `frontend/src/components/RecordingArea.jsx:300-308` (summary button conditional)

- [ ] **Step 1: Add optional props with defaults to the function signature**

Change lines 4-18. The destructuring currently is:
```javascript
export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,
  correctionPreview,
  onSendCorrected,
  onDismissPreview,
  onManualEdit,
}) {
```

Add the new optional props:
```javascript
export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,
  correctionPreview,
  onSendCorrected,
  onDismissPreview,
  onManualEdit,
  hostLabel = 'Chủ nói',
  guestLabel = 'Guest speaks',
  showSummaryButton = true,
}) {
```

- [ ] **Step 2: Update button labels to use props**

Change lines 288-289 (the host button label):
```javascript
          🎤 {hostLabel}
```

Change lines 295-296 (the guest button label):
```javascript
          🎤 {guestLabel}
```

- [ ] **Step 3: Make summary button conditional**

Wrap the summary button (lines 300-308) with a conditional:

```javascript
      {/* Summary button — hidden in tour mode */}
      {showSummaryButton && (
        <div className="mt-3 flex justify-center">
          <button
            onClick={onOpenSummary}
            className="px-6 py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 shadow-md min-h-[48px]"
          >
            📋 Tổng kết hôm nay
          </button>
        </div>
      )}
```

- [ ] **Step 4: Verify existing behavior still works**

The default values (`'Chủ nói'`, `'Guest speaks'`, `true`) match the current hardcoded values, so the existing Chat tab is unaffected.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/RecordingArea.jsx
git commit -m "feat: add hostLabel, guestLabel, showSummaryButton props to RecordingArea

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Add tour API functions to apiClient

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add tour API functions at the end of the file**

```javascript
// --- Tour Sông Nước ---

export function sendTourChatMessage(speaker, text, sessionId, tourName, currentStop, language) {
  return request('/tour/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      sessionId,
      tourName,
      currentStop,
      language,
    }),
  });
}

export function sendTourChatMessageSkipCorrection(speaker, text, sessionId, tourName, currentStop, language) {
  return request('/tour/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      sessionId,
      tourName,
      currentStop,
      language,
      skip_correction: true,
    }),
  });
}

export function tourQuickAction(action, sessionId, tourName, currentStop, params = {}) {
  return request('/tour/quick-action', {
    method: 'POST',
    body: JSON.stringify({ action, sessionId, tourName, currentStop, params }),
  });
}

export function createTourNote(sessionId, note_type, content, guest_id) {
  return request('/tour/notes', {
    method: 'POST',
    body: JSON.stringify({ sessionId, note_type, content, guest_id }),
  });
}

export function fetchTourTemplates() {
  return request('/tour/templates');
}

export function fetchTourSession(sessionId) {
  return request(`/tour/sessions/${encodeURIComponent(sessionId)}`);
}

export function endTourSession(sessionId, tourName) {
  return request('/tour/end', {
    method: 'POST',
    body: JSON.stringify({ sessionId, tourName }),
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add tour API client functions

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: Create TourSelector component

**Files:**
- Create: `frontend/src/components/TourSelector.jsx`

- [ ] **Step 1: Write TourSelector**

```javascript
export default function TourSelector({ tours, selectedTourId, onSelect, disabled }) {
  return (
    <div className="flex-1">
      <label className="block text-xs text-gray-500 font-medium mb-1">Tour</label>
      <select
        value={selectedTourId || ''}
        onChange={(e) => {
          const tour = tours.find((t) => t.id === e.target.value);
          if (tour) onSelect(tour);
        }}
        disabled={disabled}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white disabled:opacity-50"
      >
        <option value="">-- Chọn tour --</option>
        {tours.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourSelector.jsx
git commit -m "feat: add TourSelector dropdown component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: Create TourStopSelector component

**Files:**
- Create: `frontend/src/components/TourStopSelector.jsx`

- [ ] **Step 1: Write TourStopSelector**

```javascript
export default function TourStopSelector({ stops, selectedStopId, onSelect, disabled }) {
  return (
    <div className="flex-1">
      <label className="block text-xs text-gray-500 font-medium mb-1">Điểm hiện tại</label>
      <select
        value={selectedStopId || ''}
        onChange={(e) => {
          const stop = stops.find((s) => s.id === e.target.value);
          if (stop) onSelect(stop);
        }}
        disabled={disabled || stops.length === 0}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white disabled:opacity-50"
      >
        <option value="">-- Chọn điểm --</option>
        {stops.map((s) => (
          <option key={s.id} value={s.id}>{s.name_vi}</option>
        ))}
      </select>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourStopSelector.jsx
git commit -m "feat: add TourStopSelector dropdown component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: Create TourQuickActions component

**Files:**
- Create: `frontend/src/components/TourQuickActions.jsx`

- [ ] **Step 1: Write TourQuickActions**

```javascript
export default function TourQuickActions({ onAction, disabled, hasSession }) {
  const actions = [
    { key: 'welcome_script', label: '👋 Chào khách', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'safety_briefing', label: '🦺 Áo phao', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'explain_stop', label: '📍 Giải thích', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'translate_phrase', label: '🔄 Dịch', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'log_note', label: '📝 Ghi chú', color: 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-700' },
    { key: 'end_tour', label: '🏁 Kết thúc', color: 'bg-red-50 border-red-300 hover:bg-red-100 text-red-700' },
  ];

  return (
    <div className="grid grid-cols-3 gap-2">
      {actions.map((a) => (
        <button
          key={a.key}
          onClick={() => onAction(a.key)}
          disabled={disabled}
          className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[44px] ${a.color} disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourQuickActions.jsx
git commit -m "feat: add TourQuickActions component with 6 action buttons

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: Create TourNotesPanel component

**Files:**
- Create: `frontend/src/components/TourNotesPanel.jsx`

- [ ] **Step 1: Write TourNotesPanel**

```javascript
const NOTE_TYPE_LABELS = {
  guest_request: 'Yêu cầu',
  guest_question: 'Câu hỏi',
  incident: 'Sự cố',
  preference: 'Sở thích',
  other: 'Khác',
};

const NOTE_TYPE_ICONS = {
  guest_request: '📋',
  guest_question: '❓',
  incident: '⚠️',
  preference: '⭐',
  other: '📌',
};

export default function TourNotesPanel({ notes }) {
  if (notes.length === 0) {
    return (
      <div className="px-4 py-2 text-sm text-gray-400 text-center">
        Chưa có ghi chú nào trong tour này.
      </div>
    );
  }

  return (
    <div className="px-2 max-h-32 overflow-y-auto">
      <div className="text-xs text-gray-500 font-medium mb-2 px-2">
        📋 Ghi chú tour ({notes.length})
      </div>
      {notes.map((note) => (
        <div
          key={note.id}
          className="flex items-start gap-2 px-3 py-2 mb-1 bg-white border border-gray-200 rounded-lg text-sm"
        >
          <span className="text-base mt-0.5 flex-shrink-0">
            {NOTE_TYPE_ICONS[note.type] || '📌'}
          </span>
          <div className="flex-1 min-w-0">
            <span className="text-xs text-gray-400 font-medium">
              {NOTE_TYPE_LABELS[note.type] || note.type}
            </span>
            <p className="text-gray-700 text-sm">{note.content}</p>
            {note.created_at && (
              <p className="text-xs text-gray-400 mt-0.5">
                {new Date(note.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourNotesPanel.jsx
git commit -m "feat: add TourNotesPanel component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 13: Create TourSummaryModal component

**Files:**
- Create: `frontend/src/components/TourSummaryModal.jsx`

- [ ] **Step 1: Write TourSummaryModal**

```javascript
export default function TourSummaryModal({ summary, isLoading, onClose }) {
  if (!summary && !isLoading) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">🏁 Tổng kết tour</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none px-2"
            aria-label="Đóng"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="text-center text-blue-600 text-lg py-8">⏳ Đang tạo tổng kết...</div>
          ) : (
            <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-800 leading-relaxed">
              {summary}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-green-500 text-white rounded-xl text-base font-semibold hover:bg-green-600"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourSummaryModal.jsx
git commit -m "feat: add TourSummaryModal component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 14: Create TourModeView container component

**Files:**
- Create: `frontend/src/components/TourModeView.jsx`

- [ ] **Step 1: Write TourModeView**

```javascript
import { useState, useCallback, useEffect } from 'react';
import ChatWindow from './ChatWindow';
import RecordingArea from './RecordingArea';
import ConfirmationDialog from './ConfirmationDialog';
import ErrorBanner from './ErrorBanner';
import TourSelector from './TourSelector';
import TourStopSelector from './TourStopSelector';
import TourQuickActions from './TourQuickActions';
import TourNotesPanel from './TourNotesPanel';
import TourSummaryModal from './TourSummaryModal';
import { useSpeech } from '../hooks/useSpeech';
import {
  sendTourChatMessage,
  tourQuickAction,
  createTourNote,
  fetchTourTemplates,
  endTourSession,
} from '../services/apiClient';

let messageIdCounter = 0;
function nextId() {
  return `tour-msg-${Date.now()}-${++messageIdCounter}`;
}

export default function TourModeView() {
  const [tours, setTours] = useState([]);
  const [selectedTour, setSelectedTour] = useState(null);
  const [currentStop, setCurrentStop] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [notes, setNotes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [correctionPreview, setCorrectionPreview] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState('host');

  const {
    isRecording,
    transcript,
    isSTTSupported,
    isTTSSupported,
    startRecording,
    clearTranscript,
    speak,
  } = useSpeech();

  // Load tour templates on mount
  useEffect(() => {
    fetchTourTemplates()
      .then(setTours)
      .catch(() => setError('Không thể tải danh sách tour.'));
  }, []);

  const handleSelectTour = useCallback((tour) => {
    setSelectedTour(tour);
    setCurrentStop(tour.stops?.[0] || null);
  }, []);

  const handleSelectStop = useCallback((stop) => {
    setCurrentStop(stop);
  }, []);

  const handleStartHost = useCallback(() => {
    setCurrentSpeaker('host');
    startRecording('vi-VN');
  }, [startRecording]);

  const handleStartGuest = useCallback(() => {
    setCurrentSpeaker('guest');
    startRecording('en-US');
  }, [startRecording]);

  const handleSendTranscript = useCallback(async (text) => {
    if (!text.trim()) return;
    clearTranscript();
    setIsLoading(true);
    setError(null);

    const speaker = currentSpeaker;

    const userMsg = {
      id: nextId(),
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await sendTourChatMessage(
        speaker,
        text,
        sessionId,
        selectedTour?.name || '',
        currentStop?.name_vi || '',
        speaker === 'host' ? 'vi-VN' : 'en-US'
      );

      if (response.type === 'correction_preview') {
        // Remove premature user message
        setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
        setCorrectionPreview(response.correction);
        setIsLoading(false);
        return;
      }

      if (!sessionId && response.sessionId) {
        setSessionId(response.sessionId);
      }

      if (response.type === 'message') {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: response.speaker || 'assistant',
            displayText: response.text,
            language: response.language || 'vi',
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, response.language === 'en' ? 'en-US' : 'vi-VN');
        }
      } else if (response.type === 'pending_action') {
        setConfirmAction({
          msgId: nextId(),
          toolName: response.action.toolName,
          arguments: response.action.arguments,
          confirmationText: response.action.confirmationText,
          sessionId: response.action.sessionId,
        });
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [currentSpeaker, sessionId, selectedTour, currentStop, clearTranscript, speak, isTTSSupported]);

  const handleQuickAction = useCallback(async (actionKey) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await tourQuickAction(
        actionKey,
        sessionId,
        selectedTour?.name || '',
        currentStop?.name_vi || ''
      );

      if (!sessionId && response.sessionId) {
        setSessionId(response.sessionId);
      }

      if (response.type === 'message') {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'assistant',
            displayText: response.text,
            language: response.language || 'en',
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, response.language === 'en' ? 'en-US' : 'vi-VN');
        }
      } else if (response.type === 'pending_action') {
        setConfirmAction({
          msgId: nextId(),
          toolName: response.action.toolName,
          arguments: response.action.arguments,
          confirmationText: response.action.confirmationText,
          sessionId: response.action.sessionId,
        });
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId, selectedTour, currentStop, speak, isTTSSupported]);

  const handleConfirmAction = useCallback(async (toolName, args) => {
    if (!confirmAction) return;

    const actionSessionId = confirmAction.sessionId;
    setConfirmAction(null);
    setIsLoading(true);
    setError(null);

    try {
      if (toolName === 'log_tour_note') {
        const result = await createTourNote(
          actionSessionId || sessionId,
          args.note_type,
          args.content,
          args.guest_id
        );
        if (result.success) {
          setNotes((prev) => [...prev, result.savedItem]);
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              speaker: 'system',
              displayText: `✅ ${result.message}`,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ]);
          if (isTTSSupported) speak(`✅ ${result.message}`, 'vi-VN');
        }
      } else if (toolName === 'end_tour_session') {
        setSummaryLoading(true);
        const result = await endTourSession(actionSessionId || sessionId, selectedTour?.name || '');
        if (result.success && result.summary) {
          setSummary(result.summary);
          setSessionId(null);
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              speaker: 'system',
              displayText: `✅ ${result.message}`,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ]);
          if (isTTSSupported) speak(`✅ ${result.message}`, 'vi-VN');
        }
        setSummaryLoading(false);
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [confirmAction, sessionId, selectedTour, speak, isTTSSupported]);

  const handleCancelAction = useCallback(() => {
    setConfirmAction(null);
  }, []);

  const handleSpeak = useCallback((text, language) => {
    speak(text, language === 'en' ? 'en-US' : 'vi-VN');
  }, [speak]);

  const handleRetry = useCallback(() => {
    clearTranscript();
    if (currentSpeaker === 'host') {
      startRecording('vi-VN');
    } else {
      startRecording('en-US');
    }
  }, [currentSpeaker, startRecording, clearTranscript]);

  const stops = selectedTour?.stops || [];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Tour context header */}
      <div className="flex gap-3 p-3 bg-green-50 border-b border-green-200">
        <TourSelector
          tours={tours}
          selectedTourId={selectedTour?.id || ''}
          onSelect={handleSelectTour}
          disabled={isLoading || isRecording}
        />
        <TourStopSelector
          stops={stops}
          selectedStopId={currentStop?.id || ''}
          onSelect={handleSelectStop}
          disabled={isLoading || isRecording}
        />
      </div>

      {/* Quick actions */}
      <div className="px-3 py-2 bg-white border-b border-gray-200">
        <TourQuickActions
          onAction={handleQuickAction}
          disabled={isLoading || isRecording}
          hasSession={!!sessionId}
        />
      </div>

      {/* Tour conversation */}
      <ChatWindow
        messages={messages}
        onSpeak={handleSpeak}
        isTTSSupported={isTTSSupported}
        onActionConfirm={() => {}}
        onActionCancel={() => {}}
      />

      {/* Tour notes */}
      <div className="border-t border-gray-200 py-2 bg-gray-50">
        <TourNotesPanel notes={notes} />
      </div>

      {/* Recording area */}
      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
        onOpenSummary={() => {}}
        correctionPreview={correctionPreview}
        onSendCorrected={(normalizedText) => {
          setCorrectionPreview(null);
          handleSendTranscript(normalizedText);
        }}
        onDismissPreview={() => setCorrectionPreview(null)}
        onManualEdit={(editedText) => {
          setCorrectionPreview(null);
          handleSendTranscript(editedText);
        }}
        hostLabel="Chủ tour nói"
        guestLabel="Guest speaks"
        showSummaryButton={false}
      />

      {/* Confirmation dialog — reuses existing ConfirmationDialog which expects { action, onConfirm, onCancel, isLoading } */}
      <ConfirmationDialog
        action={confirmAction}
        onConfirm={handleConfirmAction}
        onCancel={handleCancelAction}
        isLoading={isLoading}
      />

      {/* Tour summary modal */}
      <TourSummaryModal
        summary={summary}
        isLoading={summaryLoading}
        onClose={() => setSummary(null)}
      />

      {/* Error banner */}
      <ErrorBanner error={error} onDismiss={() => setError(null)} />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/TourModeView.jsx
git commit -m "feat: add TourModeView container component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 15: Integrate Tour tab into App.jsx and SidebarTabs

**Files:**
- Modify: `frontend/src/components/SidebarTabs.jsx:2-4`
- Modify: `frontend/src/App.jsx:1,10,671-687`

- [ ] **Step 1: Add Tour tab to SidebarTabs**

Change the tabs array in SidebarTabs.jsx:

```javascript
const tabs = [
  { key: 'chats', icon: '💬', label: 'Chats' },
  { key: 'tour', icon: '🚣', label: 'Tour Sông Nước' },
  { key: 'operations', icon: '⚙️', label: 'Vận hành' },
  { key: 'calendar', icon: '📅', label: 'Lịch' },
];
```

- [ ] **Step 2: Import TourModeView in App.jsx**

Add the import at the top of App.jsx (after the existing component imports):

```javascript
import TourModeView from './components/TourModeView';
```

- [ ] **Step 3: Add tour tab case to App.jsx render**

In the `activeTab` conditional (around line 640-687), add the tour case before the operations case:

```javascript
        {activeTab === 'chats' ? (
          // ... existing chat rendering ...
        ) : activeTab === 'tour' ? (
          <TourModeView />
        ) : activeTab === 'operations' ? (
          // ... existing operations rendering ...
```

The relevant section becomes:

```javascript
        {activeTab === 'chats' ? (
          <>
            <ChatWindow ... />
            <DebugInput ... />
            <RecordingArea ... />
          </>
        ) : activeTab === 'tour' ? (
          <TourModeView />
        ) : activeTab === 'operations' ? (
          <OperationsView ... />
        ) : (
          <BigCalendar ... />
        )}
```

- [ ] **Step 4: Verify no errors on build**

Run: `cd frontend && npx vite build`
Expected: Build succeeds with no errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/SidebarTabs.jsx frontend/src/App.jsx
git commit -m "feat: integrate Tour Sông Nước tab into sidebar and app

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 16: End-to-end verification

**Files:**
- No file changes — verification only

- [ ] **Step 1: Start the backend and verify health**

```bash
cd backend && node server.js &
sleep 2
curl -s http://localhost:3001/api/health | head -c 200
```

Expected: `{"status":"ok","timestamp":"..."}`

- [ ] **Step 2: Verify tour templates endpoint**

```bash
curl -s http://localhost:3001/api/tour/templates | head -c 500
```

Expected: JSON array with 5 tour templates.

- [ ] **Step 3: Verify tour chat endpoint (guest message)**

```bash
curl -s -X POST http://localhost:3001/api/tour/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"guest","text":"Why do people sell things on boats?","tourName":"Chợ nổi Cái Răng","currentStop":"Khu chợ nổi","language":"en-US"}' | head -c 500
```

Expected: `{"type":"message","speaker":"assistant","text":"...","language":"vi",...}` — text should explain floating market in Vietnamese.

- [ ] **Step 4: Verify tour chat endpoint (host safety message)**

```bash
curl -s -X POST http://localhost:3001/api/tour/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"host","text":"Nhắc khách mặc áo phao trước khi lên ghe","tourName":"Chợ nổi Cái Răng","currentStop":"Hướng dẫn an toàn","language":"vi-VN"}' | head -c 500
```

Expected: `{"type":"message","speaker":"assistant","text":"...","language":"en",...}` — text should be an English safety instruction about life jackets.

- [ ] **Step 5: Verify quick action — welcome script**

```bash
curl -s -X POST http://localhost:3001/api/tour/quick-action \
  -H "Content-Type: application/json" \
  -d '{"action":"welcome_script","tourName":"Chợ nổi Cái Răng","currentStop":"Đón khách","params":{"num_guests":4,"language":"en"}}' | head -c 500
```

Expected: `{"type":"message","speaker":"assistant","text":"...","language":"en",...}` — text should be an English welcome script mentioning the tour name and safety.

- [ ] **Step 6: Verify quick action — safety briefing**

```bash
curl -s -X POST http://localhost:3001/api/tour/quick-action \
  -H "Content-Type: application/json" \
  -d '{"action":"safety_briefing","tourName":"Chợ nổi Cái Răng","currentStop":"Hướng dẫn an toàn"}' | head -c 500
```

Expected: `{"type":"message",...}` — English safety instructions about life jackets.

- [ ] **Step 7: Verify quick action — explain stop**

```bash
curl -s -X POST http://localhost:3001/api/tour/quick-action \
  -H "Content-Type: application/json" \
  -d '{"action":"explain_stop","tourName":"Chợ nổi Cái Răng","currentStop":"Khu chợ nổi"}' | head -c 500
```

Expected: `{"type":"message",...}` — English explanation of floating market culture.

- [ ] **Step 8: Verify end-to-end flow: chat → note → end → summary**

```bash
# 1. Start a tour by sending a message
curl -s -X POST http://localhost:3001/api/tour/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"host","text":"Bắt đầu tour Chợ nổi Cái Răng","tourName":"Chợ nổi Cái Răng","currentStop":"Đón khách","language":"vi-VN"}' > /dev/null

# 2. Send a host message that should trigger a note
NOTE_RESPONSE=$(curl -s -X POST http://localhost:3001/api/tour/chat \
  -H "Content-Type: application/json" \
  -d '{"speaker":"host","text":"Ghi chú khách muốn ăn chay sau tour","tourName":"Chợ nổi Cái Răng","currentStop":"Khu chợ nổi","language":"vi-VN"}')
echo "Note response type: $(echo $NOTE_RESPONSE | python3 -c 'import sys,json; print(json.load(sys.stdin).get("type","?"))' 2>/dev/null || echo 'check manually')"
```

Expected: The note response should be `pending_action` type with `log_tour_note` tool.

- [ ] **Step 9: Run existing tests to verify no regressions**

```bash
cd backend && npm test 2>&1 | tail -20
```

Expected: All existing tests pass.

- [ ] **Step 10: Verify frontend builds successfully**

```bash
cd frontend && npx vite build 2>&1 | tail -20
```

Expected: Build completes with no errors.

- [ ] **Step 11: Kill background server**

```bash
kill $(lsof -ti:3001) 2>/dev/null; echo "Server stopped"
```
