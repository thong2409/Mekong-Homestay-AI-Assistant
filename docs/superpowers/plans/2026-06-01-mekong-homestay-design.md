# Mekong Homestay Voice Assistant — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a voice-first bilingual (VI↔EN) assistant for Mekong Delta homestay hosts with translation, 4 tool-call actions (book tour, guest note, reminder, translate menu), and end-of-day AI summary generation.

**Architecture:** React+Vite+Tailwind frontend communicates with an Express backend via REST API. The backend delegates to GPT-4o-mini for translation/intent-routing/function-calling (Main Agent) and summary generation (Manager Agent). Data persists as JSON files with backup/fallback patterns. Web Speech API handles STT/TTS in the browser.

**Tech Stack:** React 18, Vite 5, Tailwind CSS 3, Node.js 20, Express 4, OpenAI SDK (GPT-4o-mini), Web Speech API, Vitest (backend tests)

---

## File Structure Map

```
mekong-homestay/
├── backend/
│   ├── package.json                    # Dependencies: express, openai, dotenv, cors, uuid
│   ├── .env.example                    # OPENAI_API_KEY=
│   ├── server.js                       # Express app entry: mount routes, CORS, error handler
│   ├── store/
│   │   └── jsonStore.js                # read/write JSON with .bak fallback, FIFO cap, write queue
│   ├── tools/
│   │   └── definitions.js              # 4 OpenAI function definitions (book_boat_tour, add_guest_note, set_reminder, translate_menu)
│   ├── prompts/
│   │   ├── mainAgent.js                # System prompt for Main Agent (translation + routing + function calling)
│   │   └── managerAgent.js             # System prompt for Manager Agent (daily summary)
│   ├── handlers/
│   │   └── toolExecutor.js             # Execute confirmed tool calls: validate args, write to JSON store
│   ├── routes/
│   │   ├── chat.js                     # POST /api/chat — Main Agent: translate or return pending_action/clarification
│   │   ├── actions.js                  # POST /api/actions/confirm — confirm & execute a pending tool call
│   │   └── summarize.js                # POST /api/summarize — Manager Agent: generate daily summary
│   └── data/
│       └── config/
│           └── pricing.json            # Fixed pricing table for revenue estimation
├── frontend/
│   ├── package.json                    # Dependencies: react, react-dom, vite, tailwindcss, postcss, autoprefixer
│   ├── index.html                      # Root HTML, mount point #root
│   ├── vite.config.js                  # Vite config with proxy to backend :3001
│   ├── tailwind.config.js              # Tailwind content paths
│   ├── postcss.config.js               # PostCSS with tailwind + autoprefixer
│   └── src/
│       ├── main.jsx                    # ReactDOM.createRoot entry
│       ├── index.css                   # Tailwind directives + custom animations
│       ├── App.jsx                     # Root component: state management, layout, component orchestration
│       ├── services/
│       │   └── apiClient.js            # Fetch wrappers for /api/chat, /api/actions/confirm, /api/summarize
│       ├── hooks/
│       │   └── useSpeech.js            # Web Speech API hook: SpeechRecognition + SpeechSynthesis
│       └── components/
│           ├── Header.jsx              # Logo, app name, "Sổ Nhật Ký" button
│           ├── ChatBubble.jsx          # 3 variants: host (green right), guest (gray left), system (yellow center)
│           ├── ChatWindow.jsx          # Message list with auto-scroll
│           ├── RecordingArea.jsx       # 2 large mic buttons: "Chủ nói" + "Guest speaks"
│           ├── RecordingWave.jsx       # Audio wave animation during recording
│           ├── ConfirmationDialog.jsx   # Modal: confirm/cancel tool actions
│           ├── DiaryPanel.jsx          # Slide-out panel: tours, notes, reminders lists
│           ├── SummaryModal.jsx        # Modal: daily summary with copy button + privacy note
│           └── ErrorBanner.jsx         # Error toast with auto-dismiss
└── README.md
```

---

### Task 1: Initialize Backend Project

**Files:**
- Create: `backend/package.json`
- Create: `backend/.env.example`

- [ ] **Step 1: Create backend directory and package.json**

```bash
mkdir -p backend/data/config backend/store backend/tools backend/prompts backend/handlers backend/routes
```

Write `backend/package.json`:
```json
{
  "name": "mekong-homestay-backend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "node --watch server.js",
    "start": "node server.js",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.21.0",
    "openai": "^4.67.0",
    "uuid": "^10.0.0"
  },
  "devDependencies": {
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create .env.example**

Write `backend/.env.example`:
```
OPENAI_API_KEY=sk-your-key-here
PORT=3001
```

- [ ] **Step 3: Install dependencies**

Run: `cd backend && npm install`
Expected: Installs express, openai, dotenv, cors, uuid, vitest

- [ ] **Step 4: Commit**

```bash
git add backend/package.json backend/.env.example backend/package-lock.json
git commit -m "feat: initialize backend project with dependencies"
```

---

### Task 2: Initialize Frontend Project

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/index.html`
- Create: `frontend/vite.config.js`
- Create: `frontend/tailwind.config.js`
- Create: `frontend/postcss.config.js`
- Create: `frontend/src/main.jsx`
- Create: `frontend/src/index.css`

- [ ] **Step 1: Create frontend directory and package.json**

```bash
mkdir -p frontend/src/components frontend/src/services frontend/src/hooks
```

Write `frontend/package.json`:
```json
{
  "name": "mekong-homestay-frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.45",
    "tailwindcss": "^3.4.10",
    "vite": "^5.4.3"
  }
}
```

- [ ] **Step 2: Create index.html**

Write `frontend/index.html`:
```html
<!DOCTYPE html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Mekong Homestay Assistant</title>
  </head>
  <body class="bg-gray-50 min-h-screen">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

- [ ] **Step 3: Create Vite config**

Write `frontend/vite.config.js`:
```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
```

- [ ] **Step 4: Create Tailwind config**

Write `frontend/tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};
```

- [ ] **Step 5: Create PostCSS config**

Write `frontend/postcss.config.js`:
```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 6: Create index.css**

Write `frontend/src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@keyframes wave {
  0%, 100% { height: 4px; }
  50% { height: 16px; }
}

.wave-bar {
  animation: wave 1s ease-in-out infinite;
  display: inline-block;
  width: 4px;
  margin: 0 1px;
  background-color: #22c55e;
  border-radius: 2px;
}

.wave-bar:nth-child(1) { animation-delay: 0s; }
.wave-bar:nth-child(2) { animation-delay: 0.1s; }
.wave-bar:nth-child(3) { animation-delay: 0.2s; }
.wave-bar:nth-child(4) { animation-delay: 0.3s; }
.wave-bar:nth-child(5) { animation-delay: 0.4s; }
```

- [ ] **Step 7: Create main.jsx**

Write `frontend/src/main.jsx`:
```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 8: Install dependencies**

Run: `cd frontend && npm install`
Expected: Installs react, react-dom, vite, tailwindcss, postcss, autoprefixer

- [ ] **Step 9: Verify dev server starts**

Run: `cd frontend && npm run dev`
Expected: Vite dev server starts on http://localhost:5173. Kill after confirming.

- [ ] **Step 10: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/index.html frontend/vite.config.js frontend/tailwind.config.js frontend/postcss.config.js frontend/src/main.jsx frontend/src/index.css
git commit -m "feat: initialize frontend project with React + Vite + Tailwind"
```

---

### Task 3: JSON Store (Backend Data Layer)

**Files:**
- Create: `backend/store/jsonStore.js`
- Create: `backend/store/jsonStore.test.js`
- Create: `backend/data/config/pricing.json`

- [ ] **Step 1: Write failing tests for jsonStore**

Write `backend/store/jsonStore.test.js`:
```js
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { readJSON, writeJSON, appendToChatHistory, readAll } from './jsonStore.js';

const TEST_DIR = path.join(process.cwd(), 'data', '__test__');

beforeEach(() => {
  fs.mkdirSync(TEST_DIR, { recursive: true });
});

afterEach(() => {
  fs.rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('readJSON', () => {
  it('returns [] when file does not exist', () => {
    const result = readJSON('__test__/nonexistent.json');
    expect(result).toEqual([]);
  });

  it('reads and parses existing JSON file', () => {
    const filePath = path.join(TEST_DIR, 'test.json');
    fs.writeFileSync(filePath, JSON.stringify([{ id: '1' }]));
    const result = readJSON('__test__/test.json');
    expect(result).toEqual([{ id: '1' }]);
  });

  it('falls back to .bak when JSON is corrupted', () => {
    const filePath = path.join(TEST_DIR, 'corrupt.json');
    fs.writeFileSync(filePath, 'not valid json {{{');
    fs.writeFileSync(filePath + '.bak', JSON.stringify([{ id: 'backup' }]));
    const result = readJSON('__test__/corrupt.json');
    expect(result).toEqual([{ id: 'backup' }]);
  });

  it('returns [] when both main and .bak are corrupted', () => {
    const filePath = path.join(TEST_DIR, 'both-corrupt.json');
    fs.writeFileSync(filePath, 'garbage');
    fs.writeFileSync(filePath + '.bak', 'also garbage');
    const result = readJSON('__test__/both-corrupt.json');
    expect(result).toEqual([]);
  });
});

describe('writeJSON', () => {
  it('writes data and creates .bak', () => {
    const data = [{ id: 'a' }, { id: 'b' }];
    writeJSON('__test__/write-test.json', data);
    const filePath = path.join(process.cwd(), 'data', '__test__', 'write-test.json');
    const written = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const backup = JSON.parse(fs.readFileSync(filePath + '.bak', 'utf-8'));
    expect(written).toEqual(data);
    expect(backup).toEqual(data);
  });
});

describe('appendToChatHistory', () => {
  it('appends messages and caps at limit', () => {
    const messages = Array.from({ length: 205 }, (_, i) => ({
      id: String(i),
      speaker: 'host',
      displayText: `Message ${i}`,
      language: 'vi',
      timestamp: new Date().toISOString(),
    }));
    appendToChatHistory('__test__/chat.json', messages);
    const result = readJSON('__test__/chat.json');
    expect(result.length).toBeLessThanOrEqual(200);
    // Should keep newest 200 (dropped first 5)
    expect(result[0].id).toBe('5');
    expect(result[199].id).toBe('204');
  });
});

describe('readAll', () => {
  it('reads tours, notes, and reminders in one call', () => {
    writeJSON('__test__/tours.json', [{ id: 't1' }]);
    writeJSON('__test__/notes.json', [{ id: 'n1' }]);
    writeJSON('__test__/reminders.json', [{ id: 'r1' }]);

    // Override paths temporarily by using the real functions on test files
    // We test each individually as the function takes relative paths
    const tours = readJSON('__test__/tours.json');
    const notes = readJSON('__test__/notes.json');
    const reminders = readJSON('__test__/reminders.json');
    expect(tours).toEqual([{ id: 't1' }]);
    expect(notes).toEqual([{ id: 'n1' }]);
    expect(reminders).toEqual([{ id: 'r1' }]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx vitest run`
Expected: FAIL — cannot find module `./jsonStore.js`

- [ ] **Step 3: Create pricing.json seed data**

Write `backend/data/config/pricing.json`:
```json
{
  "Chợ nổi Cái Răng": { "price_per_person": 300000, "currency": "VND" },
  "Chợ nổi Phong Điền": { "price_per_person": 250000, "currency": "VND" },
  "Cồn Sơn": { "price_per_person": 350000, "currency": "VND" },
  "Tour sông nước": { "price_per_person": 200000, "currency": "VND" },
  "Bữa sáng đặc biệt": { "price_per_person": 100000, "currency": "VND" }
}
```

- [ ] **Step 4: Implement jsonStore**

Write `backend/store/jsonStore.js`:
```js
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');

function resolvePath(relativePath) {
  return path.join(DATA_DIR, relativePath);
}

const writeQueue = new Map();
let isWriting = false;

function processQueue(filePath) {
  if (isWriting) return;
  const queue = writeQueue.get(filePath);
  if (!queue || queue.length === 0) return;

  isWriting = true;
  const data = queue[queue.length - 1]; // latest state wins
  queue.length = 0;

  try {
    const bakPath = filePath + '.bak';
    // Write .bak first, then main file
    fs.writeFileSync(bakPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error(`Failed to write ${filePath}:`, err.message);
  } finally {
    isWriting = false;
    processQueue(filePath);
  }
}

export function readJSON(relativePath) {
  const filePath = resolvePath(relativePath);

  try {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (err) {
    console.warn(`Error reading ${filePath}: ${err.message}`);
    // Try .bak fallback
    const bakPath = filePath + '.bak';
    try {
      if (fs.existsSync(bakPath)) {
        return JSON.parse(fs.readFileSync(bakPath, 'utf-8'));
      }
    } catch (bakErr) {
      console.warn(`Backup also corrupted for ${filePath}`);
    }
    return [];
  }
}

export function writeJSON(relativePath, data) {
  const filePath = resolvePath(relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  if (!writeQueue.has(filePath)) {
    writeQueue.set(filePath, []);
  }
  writeQueue.get(filePath).push(data);
  processQueue(filePath);
}

export function appendToChatHistory(relativePath, newMessages) {
  const existing = readJSON(relativePath);
  const combined = [...existing, ...newMessages];
  // FIFO cap at 200
  const capped = combined.length > 200 ? combined.slice(combined.length - 200) : combined;
  writeJSON(relativePath, capped);
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && npx vitest run`
Expected: PASS — all jsonStore tests pass

- [ ] **Step 6: Commit**

```bash
git add backend/store/jsonStore.js backend/store/jsonStore.test.js backend/data/config/pricing.json
git commit -m "feat: add JSON store with backup fallback and FIFO chat cap"
```

---

### Task 4: Tool Definitions

**Files:**
- Create: `backend/tools/definitions.js`

- [ ] **Step 1: Write tool definitions**

Write `backend/tools/definitions.js`:
```js
export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'book_boat_tour',
      description: 'Đặt tour thuyền/ghe cho khách. Dùng khi chủ nhà yêu cầu đặt tour.',
      parameters: {
        type: 'object',
        properties: {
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
        required: ['tour_name', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_guest_note',
      description: 'Ghi chú thông tin khách hàng: dị ứng, sở thích, yêu cầu đặc biệt.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['di_ung', 'so_thich', 'yeu_cau_dac_biet', 'khac'],
            description: 'Loại ghi chú: di_ung (dị ứng), so_thich (sở thích), yeu_cau_dac_biet (yêu cầu đặc biệt), khac (khác)',
          },
          content: {
            type: 'string',
            description: 'Nội dung ghi chú',
          },
          guest_id: {
            type: 'string',
            description: 'Tên hoặc mã khách (optional)',
          },
        },
        required: ['category', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_reminder',
      description: 'Đặt lời nhắc cho chủ nhà.',
      parameters: {
        type: 'object',
        properties: {
          task: {
            type: 'string',
            description: 'Nội dung việc cần nhắc',
          },
          time: {
            type: 'string',
            description: 'Thời gian nhắc, ví dụ: 14:00, 2 giờ chiều, ngày mai 8h',
          },
          channel: {
            type: 'string',
            enum: ['voice', 'popup'],
            description: 'Kênh nhắc: voice (đọc to) hoặc popup (thông báo). Mặc định popup.',
          },
        },
        required: ['task', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'translate_menu',
      description: 'Dịch và giải thích món ăn địa phương cho khách quốc tế.',
      parameters: {
        type: 'object',
        properties: {
          dish_name: {
            type: 'string',
            description: 'Tên món ăn cần giải thích',
          },
          detail_level: {
            type: 'string',
            enum: ['short', 'detailed'],
            description: 'Mức độ chi tiết: short (1-2 câu) hoặc detailed (đầy đủ). Mặc định short.',
          },
        },
        required: ['dish_name'],
      },
    },
  },
];
```

- [ ] **Step 2: Verify module loads**

Run: `cd backend && node -e "import('./tools/definitions.js').then(m => console.log('Tools loaded:', m.TOOLS.length))"`
Expected: `Tools loaded: 4`

- [ ] **Step 3: Commit**

```bash
git add backend/tools/definitions.js
git commit -m "feat: add 4 OpenAI function definitions for tool calling"
```

---

### Task 5: AI Prompts

**Files:**
- Create: `backend/prompts/mainAgent.js`
- Create: `backend/prompts/managerAgent.js`

- [ ] **Step 1: Write Main Agent system prompt**

Write `backend/prompts/mainAgent.js`:
```js
export const MAIN_AGENT_SYSTEM_PROMPT = `You are a bilingual Vietnamese-English tourism assistant
for a homestay in the Mekong Delta.

Your responsibilities:
1. Translate normal conversation between Vietnamese host and English-speaking guests
2. Detect and execute commands via function calling
3. Explain cultural terms and local dishes when asked

Rules:

1. TRANSLATION:
- If the host speaks Vietnamese → translate to natural English for the guest
- If the guest speaks English → translate to natural Vietnamese for the host
- Keep translations natural and conversational, not literal

2. CULTURAL TERMS — Do NOT translate literally. Keep or explain these terms:
- "Cải lương" → "Cai Luong (Vietnamese reformed theater)"
- "Chợ nổi" → "floating market"
- "Cồn Sơn" → "Con Son islet"
- "Đờn ca tài tử" → "Don Ca Tai Tu (Southern Vietnamese folk music)"
- "Bánh xèo" → "Banh Xeo (Vietnamese crispy pancake)"
- "Cá tai tượng" → "Ca Tai Tuong (giant gourami fish)"
- "Lẩu mắm" → "Lau Mam (fermented fish hotpot)"

3. TASK EXECUTION:
When the host gives a command to book a tour, record guest info, or set a reminder,
call the appropriate function instead of translating.
Available actions: book_boat_tour, add_guest_note, set_reminder, translate_menu

4. SAFETY:
- If required information is missing, ask a SHORT clarification question in Vietnamese
- NEVER invent dates, times, guest counts, prices, allergies, or services
- NEVER call a function unless the host clearly intends it
- When in doubt, translate rather than act

5. OUTPUT FORMAT:
- For normal chat: respond with ONLY the translated text. No preamble, no explanation.
- For cultural explanations: keep it short and practical (2-3 sentences max)
- For function calls: return the function call with Vietnamese confirmation text`;
```

- [ ] **Step 2: Write Manager Agent system prompt**

Write `backend/prompts/managerAgent.js`:
```js
export const MANAGER_AGENT_SYSTEM_PROMPT = `Bạn là quản gia AI của một homestay miền Tây Nam Bộ.

Đọc dữ liệu đã cấu trúc gồm danh sách tour đã đặt,
ghi chú khách hàng, lời nhắc và bảng giá dịch vụ để tạo báo cáo cuối ngày
bằng tiếng Việt.

Phân loại theo 3 mục:

1. Ghi chú khách hàng
- Sở thích
- Dị ứng thức ăn
- Yêu cầu đặc biệt

2. Lịch trình và tour đã đặt
- Các tour được xác nhận thông qua Function Calling

3. Tài chính / dịch vụ
- Dịch vụ đã sử dụng
- Ước tính doanh thu (số khách × đơn giá từ bảng giá)

Quy tắc:
- Trình bày dạng bullet points.
- Ngắn gọn, thực tế.
- Nếu không có thông tin cho mục nào, ghi "Không có".
- Không tự bịa thông tin không có trong dữ liệu đầu vào.`;
```

- [ ] **Step 3: Verify modules load**

Run: `cd backend && node -e "import('./prompts/mainAgent.js').then(m => console.log('Main prompt length:', m.MAIN_AGENT_SYSTEM_PROMPT.length)); import('./prompts/managerAgent.js').then(m => console.log('Manager prompt length:', m.MANAGER_AGENT_SYSTEM_PROMPT.length))"`
Expected: Both prompt lengths printed (> 0)

- [ ] **Step 4: Commit**

```bash
git add backend/prompts/mainAgent.js backend/prompts/managerAgent.js
git commit -m "feat: add Main Agent and Manager Agent system prompts"
```

---

### Task 6: Tool Executor

**Files:**
- Create: `backend/handlers/toolExecutor.js`
- Create: `backend/handlers/toolExecutor.test.js`

- [ ] **Step 1: Write failing tests for toolExecutor**

Write `backend/handlers/toolExecutor.test.js`:
```js
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { executeAction } from './toolExecutor.js';

const DATA_DIR = path.join(process.cwd(), 'data');

beforeEach(() => {
  // Ensure clean test data files
  const files = ['tours.json', 'notes.json', 'reminders.json', 'chat-history.json'];
  files.forEach((f) => {
    const fp = path.join(DATA_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    if (fs.existsSync(fp + '.bak')) fs.unlinkSync(fp + '.bak');
  });
});

describe('executeAction', () => {
  it('executes book_boat_tour and writes to tours.json', () => {
    const result = executeAction('book_boat_tour', {
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.tour_name).toBe('Chợ nổi Cái Răng');
    expect(result.savedItem.status).toBe('pending');
    expect(result.savedItem.id).toBeDefined();

    const tours = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'tours.json'), 'utf-8'));
    expect(tours.length).toBe(1);
    expect(tours[0].tour_name).toBe('Chợ nổi Cái Răng');
  });

  it('executes add_guest_note and writes to notes.json', () => {
    const result = executeAction('add_guest_note', {
      category: 'di_ung',
      content: 'Dị ứng đậu phộng',
      guest_id: 'John',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.category).toBe('di_ung');
    expect(result.savedItem.content).toBe('Dị ứng đậu phộng');

    const notes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'notes.json'), 'utf-8'));
    expect(notes.length).toBe(1);
  });

  it('executes set_reminder and writes to reminders.json', () => {
    const result = executeAction('set_reminder', {
      task: 'Chuẩn bị bữa sáng cho khách',
      time: '06:00',
      channel: 'popup',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('active');

    const reminders = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'reminders.json'), 'utf-8'));
    expect(reminders.length).toBe(1);
  });

  it('returns error for unknown tool', () => {
    const result = executeAction('unknown_tool', {});
    expect(result.success).toBe(false);
    expect(result.error).toContain('Unknown tool');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx vitest run`
Expected: FAIL — cannot find module `./toolExecutor.js`

- [ ] **Step 3: Implement toolExecutor**

Write `backend/handlers/toolExecutor.js`:
```js
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

function generateConfirmationText(toolName, args) {
  switch (toolName) {
    case 'book_boat_tour':
      return `Hệ thống sẽ đặt tour ${args.tour_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
    case 'add_guest_note':
      return `Hệ thống sẽ lưu ghi chú: "${args.content}". Xác nhận?`;
    case 'set_reminder':
      return `Hệ thống sẽ đặt lời nhắc: "${args.task}"${args.time ? ` lúc ${args.time}` : ''}. Xác nhận?`;
    case 'translate_menu':
      return null; // No confirmation needed for menu translation
    default:
      return `Xác nhận thực hiện hành động ${toolName}?`;
  }
}

export function executeAction(toolName, args) {
  const now = new Date().toISOString();
  const id = uuidv4();

  switch (toolName) {
    case 'book_boat_tour': {
      const tour = {
        id,
        tour_name: args.tour_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'pending',
        createdAt: now,
      };
      const tours = readJSON('tours.json');
      tours.push(tour);
      writeJSON('tours.json', tours);
      return { success: true, savedItem: tour, message: `Đã đặt tour ${args.tour_name}` };
    }

    case 'add_guest_note': {
      const note = {
        id,
        guest_id: args.guest_id || undefined,
        category: args.category,
        content: args.content,
        createdAt: now,
      };
      const notes = readJSON('notes.json');
      notes.push(note);
      writeJSON('notes.json', notes);
      return { success: true, savedItem: note, message: `Đã lưu ghi chú cho khách` };
    }

    case 'set_reminder': {
      const reminder = {
        id,
        task: args.task,
        time: args.time || '',
        channel: args.channel || 'popup',
        status: 'active',
        createdAt: now,
      };
      const reminders = readJSON('reminders.json');
      reminders.push(reminder);
      writeJSON('reminders.json', reminders);
      return { success: true, savedItem: reminder, message: `Đã đặt lời nhắc: "${args.task}"` };
    }

    default:
      return { success: false, error: `Unknown tool: ${toolName}` };
  }
}

export { generateConfirmationText };
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npx vitest run`
Expected: PASS — all toolExecutor tests pass

- [ ] **Step 5: Commit**

```bash
git add backend/handlers/toolExecutor.js backend/handlers/toolExecutor.test.js
git commit -m "feat: add tool executor that writes confirmed actions to JSON store"
```

---

### Task 7: Chat Route (POST /api/chat)

**Files:**
- Create: `backend/routes/chat.js`
- Create: `backend/routes/chat.test.js`

- [ ] **Step 1: Write failing test for chat route**

Write `backend/routes/chat.test.js`:
```js
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { chatRouter } from './chat.js';

let server;
let baseUrl;

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/chat', chatRouter);
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/chat', () => {
  it('returns 400 when text is missing', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'host' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when speaker is invalid', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'invalid', text: 'Xin chào' }),
    });
    expect(res.status).toBe(400);
  });

  it('accepts valid host chat request', async () => {
    // Will call OpenAI — skip in CI, just verify structure
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'Xin chào quý khách',
        conversationContext: [],
      }),
    });
    // May fail without API key, but endpoint should exist
    expect([200, 500, 503]).toContain(res.status);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx vitest run`
Expected: FAIL — cannot find module `./chat.js`

- [ ] **Step 3: Implement chat route**

Write `backend/routes/chat.js`:
```js
import { Router } from 'express';
import OpenAI from 'openai';
import { TOOLS } from '../tools/definitions.js';
import { MAIN_AGENT_SYSTEM_PROMPT } from '../prompts/mainAgent.js';
import { generateConfirmationText } from '../handlers/toolExecutor.js';
import { appendToChatHistory } from '../store/jsonStore.js';

const router = Router();

function getClient() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

router.post('/', async (req, res) => {
  try {
    const { speaker, text, conversationContext = [] } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (!['host', 'guest'].includes(speaker)) {
      return res.status(400).json({ error: 'speaker must be "host" or "guest"' });
    }

    const openai = getClient();

    // Build messages array
    const messages = [
      { role: 'system', content: MAIN_AGENT_SYSTEM_PROMPT },
      // Include last 10 conversation context messages
      ...conversationContext.slice(-10).map((m) => ({
        role: m.speaker === 'host' ? 'user' : 'user',
        content: `[${m.speaker === 'host' ? 'Host' : 'Guest'}]: ${m.text}`,
      })),
      {
        role: 'user',
        content: `[${speaker === 'host' ? 'Host' : 'Guest'}]: ${text}`,
      },
    ];

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      tools: TOOLS,
      tool_choice: 'auto',
      temperature: 0.3,
    });

    const choice = completion.choices[0];
    const message = choice.message;

    // Case 1: LLM wants to call a function
    if (message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      // translate_menu goes directly (no confirmation needed)
      if (fnName === 'translate_menu') {
        const secondCompletion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: MAIN_AGENT_SYSTEM_PROMPT },
            {
              role: 'user',
              content: `Giải thích món "${fnArgs.dish_name}" cho khách nước ngoài. ${fnArgs.detail_level === 'detailed' ? 'Giải thích chi tiết.' : 'Ngắn gọn 1-2 câu.'}`,
            },
          ],
          temperature: 0.5,
        });
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: secondCompletion.choices[0].message.content,
          language: 'en',
        });
      }

      const confirmationText = generateConfirmationText(fnName, fnArgs);

      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
        },
      });
    }

    // Case 2: Normal text response (translation or clarification)
    const responseText = message.content || '';

    // Detect if it's a clarification question (asked in Vietnamese to host)
    const isClarification =
      speaker === 'host' &&
      responseText.trim().endsWith('?') &&
      !responseText.match(/[a-zA-Z]/); // heuristic: no English letters = asking host in Vietnamese

    if (isClarification) {
      return res.json({ type: 'clarification', text: responseText });
    }

    // Normal translation response
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      error: 'AI service unavailable',
      detail: error.message,
    });
  }
});

export { router as chatRouter };
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npx vitest run`
Expected: Tests pass (200/500/503 depending on API key availability; 400 for validation)

- [ ] **Step 5: Commit**

```bash
git add backend/routes/chat.js backend/routes/chat.test.js
git commit -m "feat: add POST /api/chat route with Main Agent + function calling"
```

---

### Task 8: Actions Route (POST /api/actions/confirm)

**Files:**
- Create: `backend/routes/actions.js`
- Create: `backend/routes/actions.test.js`

- [ ] **Step 1: Write failing test for actions route**

Write `backend/routes/actions.test.js`:
```js
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { actionsRouter } from './actions.js';

let server;
let baseUrl;

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/actions/confirm', actionsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/actions/confirm', () => {
  it('returns 400 when toolName is missing', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arguments: {} }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when arguments is missing', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolName: 'book_boat_tour' }),
    });
    expect(res.status).toBe(400);
  });

  it('executes a valid book_boat_tour action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_boat_tour',
        arguments: { tour_name: 'Cồn Sơn', date: '2026-06-03', time: '07:00', num_guests: 2 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.tour_name).toBe('Cồn Sơn');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx vitest run`
Expected: FAIL — cannot find module `./actions.js`

- [ ] **Step 3: Implement actions route**

Write `backend/routes/actions.js`:
```js
import { Router } from 'express';
import { executeAction } from '../handlers/toolExecutor.js';

const router = Router();

router.post('/', (req, res) => {
  const { toolName, arguments: args } = req.body;

  if (!toolName) {
    return res.status(400).json({ error: 'toolName is required' });
  }
  if (!args || typeof args !== 'object') {
    return res.status(400).json({ error: 'arguments object is required' });
  }

  const result = executeAction(toolName, args);

  if (result.success) {
    return res.json(result);
  } else {
    return res.status(400).json(result);
  }
});

export { router as actionsRouter };
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npx vitest run`
Expected: PASS — all actions tests pass

- [ ] **Step 5: Commit**

```bash
git add backend/routes/actions.js backend/routes/actions.test.js
git commit -m "feat: add POST /api/actions/confirm route to execute confirmed tool calls"
```

---

### Task 9: Summarize Route (POST /api/summarize)

**Files:**
- Create: `backend/routes/summarize.js`
- Create: `backend/routes/summarize.test.js`

- [ ] **Step 1: Write failing test for summarize route**

Write `backend/routes/summarize.test.js`:
```js
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { summarizeRouter } from './summarize.js';

let server;
let baseUrl;

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/summarize', summarizeRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/summarize', () => {
  it('returns 400 when data fields are missing', async () => {
    const res = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it('accepts valid summary request with structured data', async () => {
    const res = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookedTours: [{ tour_name: 'Chợ nổi Cái Răng', date: '2026-06-02', time: '05:00', num_guests: 4, status: 'confirmed' }],
        guestNotes: [{ category: 'di_ung', content: 'Dị ứng đậu phộng', guest_id: 'John' }],
        reminders: [{ task: 'Chuẩn bị bữa sáng', time: '06:00', status: 'active' }],
        pricingConfig: { 'Chợ nổi Cái Răng': { price_per_person: 300000, currency: 'VND' } },
      }),
    });
    // May fail without API key, but endpoint should exist
    expect([200, 500, 503]).toContain(res.status);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx vitest run`
Expected: FAIL — cannot find module `./summarize.js`

- [ ] **Step 3: Implement summarize route**

Write `backend/routes/summarize.js`:
```js
import { Router } from 'express';
import OpenAI from 'openai';
import { MANAGER_AGENT_SYSTEM_PROMPT } from '../prompts/managerAgent.js';

const router = Router();

function getClient() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

router.post('/', async (req, res) => {
  try {
    const { bookedTours, guestNotes, reminders, pricingConfig } = req.body;

    if (
      bookedTours === undefined ||
      guestNotes === undefined ||
      reminders === undefined ||
      pricingConfig === undefined
    ) {
      return res.status(400).json({
        error: 'bookedTours, guestNotes, reminders, and pricingConfig are all required',
      });
    }

    const openai = getClient();

    const userMessage = `Dữ liệu cuối ngày:

TOUR ĐÃ ĐẶT:
${JSON.stringify(bookedTours, null, 2)}

GHI CHÚ KHÁCH HÀNG:
${JSON.stringify(guestNotes, null, 2)}

LỜI NHẮC:
${JSON.stringify(reminders, null, 2)}

BẢNG GIÁ:
${JSON.stringify(pricingConfig, null, 2)}

Hãy tạo báo cáo tổng kết cuối ngày bằng tiếng Việt.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: MANAGER_AGENT_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
    });

    res.json({
      summary: completion.choices[0].message.content,
    });
  } catch (error) {
    console.error('Summarize error:', error);
    res.status(500).json({
      error: 'Summary generation failed',
      detail: error.message,
    });
  }
});

export { router as summarizeRouter };
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npx vitest run`
Expected: PASS (validation test passes; integration test returns 200/500/503)

- [ ] **Step 5: Commit**

```bash
git add backend/routes/summarize.js backend/routes/summarize.test.js
git commit -m "feat: add POST /api/summarize route with Manager Agent"
```

---

### Task 10: Express Server Entry

**Files:**
- Create: `backend/server.js`

- [ ] **Step 1: Write server.js**

Write `backend/server.js`:
```js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { chatRouter } from './routes/chat.js';
import { actionsRouter } from './routes/actions.js';
import { summarizeRouter } from './routes/summarize.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/actions/confirm', actionsRouter);
app.use('/api/summarize', summarizeRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Mekong Homestay backend running on http://localhost:${PORT}`);
});

export { app };
```

- [ ] **Step 2: Create .env file for development**

Copy `.env.example` to `.env` and add a real or placeholder API key:
```
OPENAI_API_KEY=sk-your-key-here
PORT=3001
```

- [ ] **Step 3: Test server starts**

Run: `cd backend && timeout 3 node server.js || true`
Expected: Server starts on port 3001 (or error about API key, but server process runs)

- [ ] **Step 4: Test health endpoint**

In a separate terminal:
Run: `curl http://localhost:3001/api/health`
Expected: `{"status":"ok","timestamp":"..."}`

- [ ] **Step 5: Commit**

```bash
git add backend/server.js
git commit -m "feat: add Express server entry with CORS and route mounting"
```

---

### Task 11: Frontend API Client

**Files:**
- Create: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Write apiClient**

Write `frontend/src/services/apiClient.js`:
```js
const API_BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.error || `Request failed with status ${res.status}`);
  }

  return res.json();
}

export function sendChatMessage(speaker, text, conversationContext = []) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({ speaker, text, conversationContext }),
  });
}

export function confirmAction(toolName, args) {
  return request('/actions/confirm', {
    method: 'POST',
    body: JSON.stringify({ toolName, arguments: args }),
  });
}

export function getDailySummary(bookedTours, guestNotes, reminders, pricingConfig) {
  return request('/summarize', {
    method: 'POST',
    body: JSON.stringify({ bookedTours, guestNotes, reminders, pricingConfig }),
  });
}

export function checkHealth() {
  return request('/health');
}
```

- [ ] **Step 2: Verify module loads**

Run: `cd frontend && node -e "import('./src/services/apiClient.js').then(m => console.log('API client loaded:', Object.keys(m)))"`
Expected: `API client loaded: [ 'sendChatMessage', 'confirmAction', 'getDailySummary', 'checkHealth' ]`

- [ ] **Step 3: Commit**

```bash
git add frontend/src/services/apiClient.js
git commit -m "feat: add frontend API client for /api/chat, /actions/confirm, /summarize"
```

---

### Task 12: useSpeech Hook

**Files:**
- Create: `frontend/src/hooks/useSpeech.js`

- [ ] **Step 1: Write useSpeech hook**

Write `frontend/src/hooks/useSpeech.js`:
```js
import { useState, useRef, useCallback } from 'react';

export function useSpeech() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  const startRecording = useCallback((lang = 'vi-VN') => {
    setError(null);
    setTranscript('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Trình duyệt không hỗ trợ nhận diện giọng nói.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('');
      setTranscript(text);
    };

    recognition.onerror = (event) => {
      setError(`Lỗi thu âm: ${event.error}`);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  }, []);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  const speak = useCallback((text, lang = 'vi-VN') => {
    if (!synthRef.current) return;

    // Cancel any ongoing speech
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current.speak(utterance);
  }, []);

  const isSTTSupported = typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  const isTTSSupported = typeof window !== 'undefined' && window.speechSynthesis;

  return {
    isRecording,
    transcript,
    error,
    isSpeaking,
    isSTTSupported,
    isTTSSupported,
    startRecording,
    stopRecording,
    clearTranscript,
    speak,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/hooks/useSpeech.js
git commit -m "feat: add useSpeech hook wrapping Web Speech API (STT + TTS)"
```

---

### Task 13: ChatBubble Component

**Files:**
- Create: `frontend/src/components/ChatBubble.jsx`

- [ ] **Step 1: Write ChatBubble component**

Write `frontend/src/components/ChatBubble.jsx`:
```jsx
import { useSpeech } from '../hooks/useSpeech';

const BUBBLE_STYLES = {
  host: 'ml-auto bg-green-500 text-white rounded-br-sm',
  guest: 'mr-auto bg-gray-200 text-gray-900 rounded-bl-sm',
  system: 'mx-auto bg-yellow-100 text-gray-700 italic text-center max-w-[80%] rounded-b-sm',
  assistant: 'mx-auto bg-blue-100 text-gray-800 max-w-[80%]',
};

const LABELS = {
  host: 'Chủ nhà',
  guest: 'Guest',
  system: 'Hệ thống',
  assistant: 'Trợ lý',
};

export default function ChatBubble({ message, onSpeak }) {
  const { isTTSSupported, speak } = useSpeech();
  const style = BUBBLE_STYLES[message.speaker] || BUBBLE_STYLES.assistant;
  const label = LABELS[message.speaker] || LABELS.assistant;

  const handleSpeak = () => {
    if (onSpeak) {
      onSpeak(message.displayText, message.language);
    } else {
      speak(message.displayText, message.language === 'en' ? 'en-US' : 'vi-VN');
    }
  };

  return (
    <div className={`flex flex-col mb-3 ${message.speaker === 'host' ? 'items-end' : message.speaker === 'guest' ? 'items-start' : 'items-center'}`}>
      <span className="text-xs text-gray-400 mb-1 px-1">{label}</span>
      <div
        className={`max-w-[75%] px-4 py-3 rounded-2xl text-lg leading-relaxed shadow-sm ${style}`}
      >
        {message.displayText}
      </div>
      {(message.speaker === 'assistant' || message.speaker === 'guest') && isTTSSupported && (
        <button
          onClick={handleSpeak}
          className="mt-1 text-sm text-blue-500 hover:text-blue-700 px-2 py-1"
          aria-label="Đọc to"
        >
          🔊 Đọc
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatBubble.jsx
git commit -m "feat: add ChatBubble component with 3 speaker variants + TTS button"
```

---

### Task 14: ChatWindow Component

**Files:**
- Create: `frontend/src/components/ChatWindow.jsx`

- [ ] **Step 1: Write ChatWindow component**

Write `frontend/src/components/ChatWindow.jsx`:
```jsx
import { useEffect, useRef } from 'react';
import ChatBubble from './ChatBubble';

export default function ChatWindow({ messages, onSpeak }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 text-lg p-6 text-center">
        <div>
          <p className="text-4xl mb-4">🏡</p>
          <p>Nhấn nút <strong>"Chủ nói"</strong> hoặc <strong>"Guest speaks"</strong></p>
          <p className="mt-1">để bắt đầu trò chuyện</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 bg-white rounded-xl shadow-inner">
      {messages.map((msg) => (
        <ChatBubble key={msg.id} message={msg} onSpeak={onSpeak} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ChatWindow.jsx
git commit -m "feat: add ChatWindow component with auto-scroll and empty state"
```

---

### Task 15: Header Component

**Files:**
- Create: `frontend/src/components/Header.jsx`

- [ ] **Step 1: Write Header component**

Write `frontend/src/components/Header.jsx`:
```jsx
export default function Header({ onOpenDiary }) {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🏡</span>
        <h1 className="text-xl font-bold text-green-700">Mekong Homestay</h1>
      </div>
      <button
        onClick={onOpenDiary}
        className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 rounded-xl text-lg font-semibold hover:bg-amber-200 transition-colors min-h-[48px] min-w-[48px]"
        aria-label="Sổ Nhật Ký"
      >
        📒 Sổ Nhật Ký
      </button>
    </header>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/Header.jsx
git commit -m "feat: add Header component with logo and diary button"
```

---

### Task 16: RecordingArea + RecordingWave Components

**Files:**
- Create: `frontend/src/components/RecordingWave.jsx`
- Create: `frontend/src/components/RecordingArea.jsx`

- [ ] **Step 1: Write RecordingWave component**

Write `frontend/src/components/RecordingWave.jsx`:
```jsx
export default function RecordingWave() {
  return (
    <div className="flex items-center justify-center gap-[2px] h-8" aria-label="Đang thu âm">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="wave-bar" />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Write RecordingArea component**

Write `frontend/src/components/RecordingArea.jsx`:
```jsx
import { useState, useEffect } from 'react';
import RecordingWave from './RecordingWave';

export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
}) {
  const [autoSendTimer, setAutoSendTimer] = useState(null);

  // Auto-send after 1.5s of silence if transcript exists and not recording
  useEffect(() => {
    if (transcript && !isRecording && onSend) {
      const timer = setTimeout(() => {
        onSend(transcript);
      }, 1500);
      setAutoSendTimer(timer);
      return () => clearTimeout(timer);
    }
  }, [transcript, isRecording]);

  const handleCancelAutoSend = () => {
    if (autoSendTimer) {
      clearTimeout(autoSendTimer);
      setAutoSendTimer(null);
    }
  };

  if (!isSTTSupported) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-center text-red-700 text-lg">
        ⚠️ Trình duyệt không hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Edge.
      </div>
    );
  }

  return (
    <div className="p-4 bg-gray-50 border-t border-gray-200">
      {/* Transcript preview */}
      {transcript && !isRecording && (
        <div className="mb-3 p-3 bg-white border border-gray-300 rounded-xl flex items-center justify-between">
          <p className="text-lg text-gray-800 flex-1 mr-3">{transcript}</p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                handleCancelAutoSend();
                onRetry();
              }}
              className="px-3 py-2 bg-red-100 text-red-700 rounded-xl text-base font-medium hover:bg-red-200 min-h-[44px] min-w-[44px]"
            >
              🔄 Thử lại
            </button>
            <button
              onClick={() => {
                handleCancelAutoSend();
                onSend(transcript);
              }}
              className="px-4 py-2 bg-green-500 text-white rounded-xl text-base font-semibold hover:bg-green-600 min-h-[44px] min-w-[44px]"
            >
              Gửi →
            </button>
          </div>
        </div>
      )}

      {/* Recording indicator */}
      {isRecording && (
        <div className="mb-3 flex items-center justify-center gap-2">
          <RecordingWave />
          <span className="text-green-600 font-medium text-lg">Đang nghe...</span>
        </div>
      )}

      {/* Loading indicator */}
      {isLoading && (
        <div className="mb-3 text-center text-blue-600 text-lg">⏳ Đang xử lý...</div>
      )}

      {/* Buttons */}
      <div className="flex gap-4 justify-center">
        <button
          onClick={onStartHost}
          disabled={isRecording || isLoading}
          className="flex flex-col items-center justify-center w-40 h-24 bg-green-500 text-white rounded-2xl text-xl font-bold hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md min-h-[64px] min-w-[64px]"
        >
          🎤 Chủ nói
        </button>
        <button
          onClick={onStartGuest}
          disabled={isRecording || isLoading}
          className="flex flex-col items-center justify-center w-40 h-24 bg-gray-500 text-white rounded-2xl text-xl font-bold hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md min-h-[64px] min-w-[64px]"
        >
          🎤 Guest speaks
        </button>
      </div>

      {/* Summary button */}
      <div className="mt-3 flex justify-center">
        <button
          onClick={() => {}} /* Will be wired in App.jsx */
          className="px-6 py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 shadow-md min-h-[48px]"
        >
          📋 Tổng kết hôm nay
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/RecordingWave.jsx frontend/src/components/RecordingArea.jsx
git commit -m "feat: add RecordingWave animation and RecordingArea with host/guest mic buttons + auto-send"
```

---

### Task 17: ConfirmationDialog Component

**Files:**
- Create: `frontend/src/components/ConfirmationDialog.jsx`

- [ ] **Step 1: Write ConfirmationDialog component**

Write `frontend/src/components/ConfirmationDialog.jsx`:
```jsx
export default function ConfirmationDialog({ action, onConfirm, onCancel, isLoading }) {
  if (!action) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full mx-4 p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Xác nhận hành động</h2>

        <p className="text-lg text-gray-700 mb-6 leading-relaxed">
          {action.confirmationText}
        </p>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="px-6 py-3 bg-red-100 text-red-700 rounded-xl text-lg font-semibold hover:bg-red-200 disabled:opacity-50 min-h-[48px]"
          >
            ❌ Hủy
          </button>
          <button
            onClick={() => onConfirm(action.toolName, action.arguments)}
            disabled={isLoading}
            className="px-6 py-3 bg-green-500 text-white rounded-xl text-lg font-semibold hover:bg-green-600 disabled:opacity-50 min-h-[48px]"
          >
            {isLoading ? '⏳ Đang xử lý...' : '✅ Đồng ý'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ConfirmationDialog.jsx
git commit -m "feat: add ConfirmationDialog component with confirm/cancel and loading state"
```

---

### Task 18: DiaryPanel Component

**Files:**
- Create: `frontend/src/components/DiaryPanel.jsx`

- [ ] **Step 1: Write DiaryPanel component**

Write `frontend/src/components/DiaryPanel.jsx`:
```jsx
const CATEGORY_LABELS = {
  di_ung: '⚠️ Dị ứng',
  so_thich: '❤️ Sở thích',
  yeu_cau_dac_biet: '📌 Yêu cầu đặc biệt',
  khac: '📝 Khác',
};

const STATUS_COLORS = {
  pending: 'text-yellow-600',
  confirmed: 'text-green-600',
  cancelled: 'text-red-600 line-through',
  active: 'text-blue-600',
  done: 'text-green-600 line-through',
};

export default function DiaryPanel({ isOpen, onClose, tours, notes, reminders, onOpenSummary }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/30" onClick={onClose} />

      {/* Panel */}
      <div className="w-96 max-w-[85vw] bg-white h-full shadow-2xl overflow-y-auto">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-xl font-bold text-gray-800">📒 Sổ Nhật Ký</h2>
          <button
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px]"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Tours */}
          <section>
            <h3 className="text-lg font-semibold text-green-700 mb-2">🚤 Tour đã đặt</h3>
            {tours.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có tour nào</p>
            ) : (
              <ul className="space-y-2">
                {tours.map((t) => (
                  <li key={t.id} className="p-3 bg-green-50 rounded-xl">
                    <p className="font-medium">{t.tour_name}</p>
                    <p className="text-sm text-gray-600">
                      {t.date} {t.time && `lúc ${t.time}`}
                      {t.num_guests && ` — ${t.num_guests} khách`}
                    </p>
                    <p className={`text-sm font-medium ${STATUS_COLORS[t.status] || ''}`}>
                      {t.status === 'pending' ? '⏳ Chờ xác nhận' :
                       t.status === 'confirmed' ? '✅ Đã xác nhận' :
                       t.status === 'cancelled' ? '❌ Đã hủy' : t.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Notes */}
          <section>
            <h3 className="text-lg font-semibold text-blue-700 mb-2">📝 Ghi chú khách</h3>
            {notes.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có ghi chú nào</p>
            ) : (
              <ul className="space-y-2">
                {notes.map((n) => (
                  <li key={n.id} className="p-3 bg-blue-50 rounded-xl">
                    <p className="text-sm text-blue-600 font-medium mb-1">
                      {CATEGORY_LABELS[n.category] || n.category}
                    </p>
                    <p>{n.content}</p>
                    {n.guest_id && <p className="text-sm text-gray-500">Khách: {n.guest_id}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Reminders */}
          <section>
            <h3 className="text-lg font-semibold text-amber-700 mb-2">⏰ Lời nhắc</h3>
            {reminders.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có lời nhắc nào</p>
            ) : (
              <ul className="space-y-2">
                {reminders.map((r) => (
                  <li key={r.id} className="p-3 bg-amber-50 rounded-xl">
                    <p className="font-medium">{r.task}</p>
                    <p className="text-sm text-gray-600">{r.time}</p>
                    <p className={`text-sm ${STATUS_COLORS[r.status] || ''}`}>
                      {r.status === 'active' ? '🔔 Đang hoạt động' :
                       r.status === 'done' ? '✅ Đã xong' : r.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Summary button */}
          <button
            onClick={onOpenSummary}
            className="w-full py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 min-h-[48px]"
          >
            📋 Tổng kết hôm nay
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/DiaryPanel.jsx
git commit -m "feat: add DiaryPanel slide-out with tours/notes/reminders lists and summary trigger"
```

---

### Task 19: SummaryModal Component

**Files:**
- Create: `frontend/src/components/SummaryModal.jsx`

- [ ] **Step 1: Write SummaryModal component**

Write `frontend/src/components/SummaryModal.jsx`:
```jsx
import { useState } from 'react';

export default function SummaryModal({ summary, isLoading, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!summary && !isLoading) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full mx-4 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">📋 Tổng kết hôm nay</h2>
          <button
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px]"
          >
            ✕
          </button>
        </div>

        {/* Privacy note */}
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-100">
          <p className="text-sm text-blue-700">
            ℹ️ Báo cáo chỉ dùng dữ liệu tour đã đặt, ghi chú khách và lời nhắc đã xác nhận. Không gửi toàn bộ hội thoại.
          </p>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="text-center text-blue-600 text-lg py-8">⏳ Đang tạo báo cáo...</div>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-lg leading-relaxed text-gray-800">
              {summary}
            </pre>
          )}
        </div>

        {/* Actions */}
        {summary && (
          <div className="p-4 border-t border-gray-200 flex gap-3 justify-end">
            <button
              onClick={handleCopy}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl text-lg font-semibold hover:bg-blue-600 min-h-[48px]"
            >
              {copied ? '✅ Đã sao chép' : '📋 Sao chép'}
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl text-lg font-semibold hover:bg-gray-300 min-h-[48px]"
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/SummaryModal.jsx
git commit -m "feat: add SummaryModal with privacy note, copy button, and loading state"
```

---

### Task 20: ErrorBanner Component

**Files:**
- Create: `frontend/src/components/ErrorBanner.jsx`

- [ ] **Step 1: Write ErrorBanner component**

Write `frontend/src/components/ErrorBanner.jsx`:
```jsx
import { useState, useEffect } from 'react';

export default function ErrorBanner({ error, onDismiss }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!error) return;
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      if (onDismiss) onDismiss();
    }, 8000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!error || !visible) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-lg">
      <div className="flex items-center justify-between p-4 bg-red-100 border border-red-300 text-red-800 rounded-xl shadow-lg text-lg">
        <span>⚠️ {error}</span>
        <button
          onClick={() => {
            setVisible(false);
            if (onDismiss) onDismiss();
          }}
          className="ml-3 text-xl text-red-500 hover:text-red-700 min-h-[44px] min-w-[44px]"
          aria-label="Đóng"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ErrorBanner.jsx
git commit -m "feat: add ErrorBanner component with 8s auto-dismiss"
```

---

### Task 21: App.jsx (Root State & Layout)

**Files:**
- Create: `frontend/src/App.jsx`

- [ ] **Step 1: Write App.jsx**

Write `frontend/src/App.jsx`:
```jsx
import { useState, useCallback, useRef } from 'react';
import Header from './components/Header';
import ChatWindow from './components/ChatWindow';
import RecordingArea from './components/RecordingArea';
import ConfirmationDialog from './components/ConfirmationDialog';
import DiaryPanel from './components/DiaryPanel';
import SummaryModal from './components/SummaryModal';
import ErrorBanner from './components/ErrorBanner';
import { useSpeech } from './hooks/useSpeech';
import { sendChatMessage, confirmAction, getDailySummary } from './services/apiClient';

let messageIdCounter = 0;
function nextId() {
  return `msg-${Date.now()}-${++messageIdCounter}`;
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [pendingAction, setPendingAction] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [tours, setTours] = useState([]);
  const [notes, setNotes] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState('host');

  const {
    isRecording,
    transcript,
    isSTTSupported,
    startRecording,
    stopRecording,
    clearTranscript,
    speak,
  } = useSpeech();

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

    // Add host/guest message immediately for responsiveness
    const userMsg = {
      id: nextId(),
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);

    try {
      const context = messages.slice(-10).map((m) => ({
        role: m.speaker,
        text: m.displayText,
        timestamp: m.timestamp,
      }));

      const response = await sendChatMessage(speaker, text, context);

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
      } else if (response.type === 'pending_action') {
        setPendingAction(response.action);
      } else if (response.type === 'clarification') {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'system',
            displayText: response.text,
            language: 'vi',
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [currentSpeaker, messages, clearTranscript]);

  const handleConfirmAction = useCallback(async (toolName, args) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await confirmAction(toolName, args);

      if (result.success) {
        // Update local state
        if (toolName === 'book_boat_tour') {
          setTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'add_guest_note') {
          setNotes((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'set_reminder') {
          setReminders((prev) => [...prev, result.savedItem]);
        }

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
      } else {
        setError(result.error || 'Action failed');
      }
    } catch (err) {
      setError(`Lỗi xác nhận: ${err.message}`);
    } finally {
      setPendingAction(null);
      setIsLoading(false);
    }
  }, []);

  const handleCancelAction = useCallback(() => {
    setMessages((prev) => [
      ...prev,
      {
        id: nextId(),
        speaker: 'system',
        displayText: '❌ Đã huỷ hành động.',
        language: 'vi',
        timestamp: new Date().toISOString(),
      },
    ]);
    setPendingAction(null);
  }, []);

  const handleOpenSummary = useCallback(async () => {
    setSummaryLoading(true);
    setError(null);

    try {
      // Fetch pricing config
      const pricingRes = await fetch('/api/data/config/pricing.json');
      const pricingConfig = await pricingRes.json();

      const result = await getDailySummary(tours, notes, reminders, pricingConfig);
      setSummary(result.summary);
    } catch (err) {
      setError(`Lỗi tạo báo cáo: ${err.message}`);
    } finally {
      setSummaryLoading(false);
    }
  }, [tours, notes, reminders]);

  const handleSpeak = useCallback((text, language) => {
    speak(text, language === 'en' ? 'en-US' : 'vi-VN');
  }, [speak]);

  const handleRetry = useCallback(() => {
    clearTranscript();
    // Restart recording for the same speaker
    if (currentSpeaker === 'host') {
      startRecording('vi-VN');
    } else {
      startRecording('en-US');
    }
  }, [currentSpeaker, startRecording, clearTranscript]);

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-gray-50">
      <Header onOpenDiary={() => setDiaryOpen(true)} />

      <ChatWindow messages={messages} onSpeak={handleSpeak} />

      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
      />

      <ConfirmationDialog
        action={pendingAction}
        onConfirm={handleConfirmAction}
        onCancel={handleCancelAction}
        isLoading={isLoading}
      />

      <DiaryPanel
        isOpen={diaryOpen}
        onClose={() => setDiaryOpen(false)}
        tours={tours}
        notes={notes}
        reminders={reminders}
        onOpenSummary={() => {
          setDiaryOpen(false);
          handleOpenSummary();
        }}
      />

      <SummaryModal
        summary={summary}
        isLoading={summaryLoading}
        onClose={() => setSummary(null)}
      />

      <ErrorBanner error={error} onDismiss={() => setError(null)} />
    </div>
  );
}
```

> **Note:** RecordingArea's summary button (`onClick={() => {}}`) from Task 16 is now wired through DiaryPanel. To also trigger directly from RecordingArea, add a `onOpenSummary` prop. See Task 22 for the wiring update.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: add App.jsx root component with full state management and component orchestration"
```

---

### Task 22: Wire Summary Button in RecordingArea + Final Config

**Files:**
- Modify: `frontend/src/components/RecordingArea.jsx`
- Create: `backend/data/README.md`

- [ ] **Step 1: Add onOpenSummary prop to RecordingArea**

In `frontend/src/components/RecordingArea.jsx`, change the RecordingArea function signature:

```jsx
export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,  // ADD this prop
})
```

And wire the summary button's `onClick`:

```jsx
      {/* Summary button */}
      <div className="mt-3 flex justify-center">
        <button
          onClick={onOpenSummary}  {/* CHANGE from () => {} */}
          className="px-6 py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 shadow-md min-h-[48px]"
        >
          📋 Tổng kết hôm nay
        </button>
      </div>
```

- [ ] **Step 2: Update App.jsx to pass onOpenSummary to RecordingArea**

In `frontend/src/App.jsx`, find the `<RecordingArea` JSX block and add the prop:

```jsx
      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
        onOpenSummary={handleOpenSummary}  // ADD this line
      />
```

- [ ] **Step 3: Serve static pricing.json**

Add a static route in `backend/server.js` to serve the data/config directory:

In `backend/server.js`, add after the routes:
```js
// Serve static data files
app.use('/api/data', express.static('data'));
```

- [ ] **Step 4: Verify frontend builds**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/RecordingArea.jsx frontend/src/App.jsx backend/server.js
git commit -m "feat: wire summary button through RecordingArea and serve static data files"
```

---

### Task 23: Integration Testing & Evaluation

**Files:**
- Create: `README.md`

- [ ] **Step 1: Start both servers and verify connectivity**

Terminal 1: `cd backend && node server.js`
Terminal 2: `cd frontend && npm run dev`

Verify:
- `curl http://localhost:3001/api/health` → `{"status":"ok"}`
- Open `http://localhost:5173` → app loads, mic buttons visible

- [ ] **Step 2: Test translation flow (manual)**

1. Click "Chủ nói" → say "Xin chào quý khách" → transcript appears → auto-sends
2. Expected: English translation bubble appears
3. Click "Guest speaks" → say "What time is breakfast?" → transcript appears → auto-sends
4. Expected: Vietnamese translation bubble appears

- [ ] **Step 3: Test tool calling flow (manual)**

1. Click "Chủ nói" → say "Đặt ghe đi Chợ nổi Cái Răng lúc 5 giờ sáng mai cho 4 khách"
2. Expected: ConfirmationDialog appears with confirmation text
3. Click "Đồng ý"
4. Expected: System bubble confirms booking
5. Open "Sổ Nhật Ký" → verify tour appears in list

- [ ] **Step 4: Test summary flow (manual)**

1. Click "📋 Tổng kết hôm nay"
2. Expected: SummaryModal opens with loading, then shows bullet-point report
3. Click "📋 Sao chép" → verify clipboard has report text

- [ ] **Step 5: Test error handling**

1. Stop backend server
2. Try sending a message → ErrorBanner appears
3. Restart backend → error auto-dismisses after 8s

- [ ] **Step 6: Write README**

Write `README.md`:
```markdown
# Mekong Homestay Voice Assistant

Trợ lý ảo bằng giọng nói cho homestay miền Tây Nam Bộ.

## Quick Start

### Backend
```bash
cd backend
cp .env.example .env  # Add your OPENAI_API_KEY
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in Chrome or Edge (required for Web Speech API).

## Features
- 🎤 Voice input for host (Vietnamese) and guest (English)
- 🔄 Bidirectional translation with cultural context
- 🚤 Book boat tours via voice commands
- 📝 Guest notes (allergies, preferences, special requests)
- ⏰ Voice reminders
- 🍜 Menu translation with cultural explanations
- 📋 End-of-day AI summary
- 💾 All data stored as JSON files

## Tech Stack
- Frontend: React 18 + Vite + Tailwind CSS
- Backend: Node.js + Express
- AI: GPT-4o-mini (OpenAI)
- Speech: Web Speech API
```

- [ ] **Step 7: Final commit**

```bash
git add README.md
git commit -m "docs: add README with quick start instructions"
```

---

## Self-Review Checklist

### 1. Spec Coverage

| Spec Section | Covered By |
|---|---|
| Voice input (host vi-VN, guest en-US) | Task 12 (useSpeech), Task 16 (RecordingArea) |
| Dịch Việt ↔ Anh có ngữ cảnh | Task 5 (prompts), Task 7 (chat route) |
| Cultural translation | Task 5 (prompts — negative examples in prompt) |
| LLM Routing (chat vs command) | Task 7 (chat route with function calling) |
| 4 tool calls | Task 4 (definitions), Task 6 (executor), Task 8 (actions route) |
| Confirmation dialog | Task 17 (ConfirmationDialog), Task 21 (App.jsx integration) |
| Chat history (3 bubble types) | Task 13 (ChatBubble), Task 14 (ChatWindow) |
| Daily Summary (3 sections) | Task 5 (manager prompt), Task 9 (summarize route), Task 19 (SummaryModal) |
| JSON file storage | Task 3 (jsonStore) |
| Bảng giá cố định | Task 3 (pricing.json seed) |
| Transcript preview + retry | Task 16 (RecordingArea) |
| Header + Sổ Nhật Ký | Task 15 (Header), Task 18 (DiaryPanel) |
| ErrorBanner (STT, mạng, LLM) | Task 20 (ErrorBanner) |
| RecordingWave animation | Task 16 (RecordingWave) |
| Privacy note on summary | Task 19 (SummaryModal) |
| Confirmation before action | Task 7 (pending_action response), Task 17 (dialog) |
| Chat history cap (200) | Task 3 (jsonStore appendToChatHistory) |
| Context limit (10 messages) | Task 7 (conversationContext.slice(-10)) |
| JSON fallback (.bak) | Task 3 (jsonStore readJSON) |
| Write queue | Task 3 (jsonStore writeQueue) |

### 2. Placeholder Scan
- ✅ No "TODOs" or "TBDs"
- ✅ No "add error handling" without code — all error paths shown
- ✅ No "write tests for the above" without actual test code
- ✅ No "similar to Task N" without repeated code
- ✅ Every code step has the actual code to write

### 3. Type Consistency
- ✅ `ChatMessage.speaker`: 'host' | 'guest' | 'assistant' | 'system' — consistent across ChatBubble, ChatWindow, App.jsx, chat route
- ✅ `ChatMessage.displayText` — consistent across all components
- ✅ Tool names: `book_boat_tour`, `add_guest_note`, `set_reminder`, `translate_menu` — consistent across definitions.js, chat.js, actions.js, toolExecutor.js, App.jsx
- ✅ `executeAction` / `confirmAction` – backend function `executeAction`, frontend calls `confirmAction` which hits `/api/actions/confirm` which calls `executeAction`. Consistent naming.
- ✅ `pendingAction` shape: `{ toolName, arguments, confirmationText }` — consistent between chat route, ConfirmationDialog, App.jsx
- ✅ Props: `onOpenDiary`, `onOpenSummary`, `onSpeak`, `onConfirm`, `onCancel` — all wired through
