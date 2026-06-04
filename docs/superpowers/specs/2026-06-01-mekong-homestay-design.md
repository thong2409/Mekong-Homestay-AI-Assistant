# Mekong Homestay Voice Assistant — Design Spec

**Đồ án môn học:** AI Thinking  
**Đề tài:** Trợ lý ảo đa năng cho homestay miền Tây Nam Bộ  
**Ngày:** 2026-06-01  
**Phiên bản:** v1.0  

---

## 1. Tổng quan sản phẩm

**Mekong Homestay Voice Assistant** là trợ lý ảo bằng giọng nói dành cho chủ homestay tại miền Tây Nam Bộ. Hệ thống giúp chủ nhà giao tiếp với khách quốc tế qua dịch thuật hai chiều Việt ↔ Anh, nhận diện câu lệnh vận hành (đặt tour, ghi chú khách, đặt lời nhắc), và tạo báo cáo tổng kết cuối ngày.

**Nguyên tắc thiết kế cốt lõi:**
- Voice-first & Elderly-first: nút lớn (≥ 64px), font ≥ 18px, tương phản cao, không menu đa cấp
- AI có kiểm soát: LLM quyết định intent nhưng luôn có confirmation trước action quan trọng
- Privacy-aware: Daily Summary chỉ gửi structured data đã xác nhận, không gửi raw conversation

---

## 2. Bài toán & Phạm vi MVP

### 2.1. Ba vấn đề chính

| # | Vấn đề | Giải pháp AI |
|---|--------|-------------|
| 1 | Rào cản ngôn ngữ với khách quốc tế | Dịch Việt ↔ Anh qua GPT-4o-mini, có ngữ cảnh văn hóa |
| 2 | Dịch máy móc sai thuật ngữ văn hóa | Prompt engineering với negative examples, giữ tên gốc + giải thích |
| 3 | Quản lý tour/dịch vụ thủ công | Function Calling biến câu nói tự nhiên thành structured action |

### 2.2. In scope (MVP)

- Voice input: Web Speech API cho chủ (vi-VN) và khách (en-US)
- Dịch Việt ↔ Anh có ngữ cảnh homestay
- Cultural translation: giải thích món ăn, địa danh, hoạt động miền Tây
- LLM Routing: phân biệt hội thoại thường ↔ câu lệnh
- 4 tool calls: `book_boat_tour`, `add_guest_note`, `set_reminder`, `translate_menu`
- Confirmation dialog trước mọi action quan trọng
- Chat history với 3 loại bubble: host, guest, system
- Daily Summary 3 mục: ghi chú khách, lịch trình tour, tài chính
- Lưu trữ JSON file (persistent, dễ inspect)
- Bảng giá cố định cho ước tính doanh thu
- Transcript preview + nút thử lại (không sửa text inline)

### 2.3. Out of scope (non-goals)

- Thanh toán online, quản lý phòng, đồng bộ calendar/OTA
- Fine-tune STT cho giọng miền Tây
- Hỗ trợ tiếng Hàn/Nhật (chỉ Anh ↔ Việt)
- Mobile app native, offline mode
- Multi-tenant SaaS

---

## 3. Kiến trúc hệ thống

### 3.1. Sơ đồ tổng thể

```
[Microphone] → [Web Speech API STT] → [React UI]
                                           ↓
                                    POST /api/chat
                                           ↓
                                 [Express Backend]
                                           ↓
                             [GPT-4o-mini + Tool Defs]
                                  ↓              ↓
                           Text Response    Tool Call
                                  ↓              ↓
                           [TTS đọc]    [Confirmation Dialog]
                                                ↓
                                     POST /api/actions/confirm
                                                ↓
                                       [Lưu JSON file]
                                                ↓
                              Nút "Tổng kết" → POST /api/summarize
                                                ↓
                                     [Manager Agent + Pricing]
                                                ↓
                                       [Summary Modal]
```

### 3.2. Multi-Agent Design

| Agent | Vai trò | Công nghệ | Trigger |
|-------|---------|-----------|---------|
| Main Agent | Dịch, phân loại intent, gọi tool | GPT-4o-mini + Function Calling | Mỗi lượt nói |
| Manager Agent | Tổng kết cuối ngày | GPT-4o-mini | Bấm "Tổng kết hôm nay" |
| STT/TTS Agent | Speech-to-Text / Text-to-Speech | Web Speech API | Thu âm / đọc kết quả |

**Lý do tách agent:** Giảm xung đột vai trò, giảm hallucination, dễ test từng module, giảm token cost (Manager Agent chỉ chạy khi cần).

---

## 4. Lựa chọn công nghệ & Trade-offs

| Thành phần | Lựa chọn | Lý do |
|-----------|----------|------|
| STT/TTS | Web Speech API | Miễn phí, tích hợp browser, đủ cho MVP |
| LLM | GPT-4o-mini | Cân bằng chi phí/chất lượng, function calling ổn định |
| Frontend | ReactJS + Tailwind + Vite | Quản lý state phức tạp (recording, loading, chat) |
| Backend | Node.js/Express | Cùng hệ sinh thái JS, non-blocking I/O |
| Data Store | JSON files | Persistent, dễ inspect khi demo, không cần setup DB |

---

## 5. Data Model & Lưu trữ

### 5.1. Cấu trúc thư mục data

```
backend/data/
├── chat-history.json    # Mảng ChatMessage (giới hạn 200 gần nhất)
├── chat-history.json.bak
├── tours.json           # Mảng BookedTour
├── notes.json           # Mảng GuestNote
├── reminders.json       # Mảng Reminder
└── config/
    └── pricing.json     # Bảng giá cố định
```

### 5.2. Data Types

**ChatMessage:**
```ts
{
  id: string;
  speaker: 'host' | 'guest' | 'assistant' | 'system';
  displayText: string;
  originalText?: string;
  language: 'vi' | 'en';
  timestamp: string;
  relatedActionId?: string;
}
```

**BookedTour:**
```ts
{
  id: string;
  tour_name: string;
  date: string;
  time: string;
  num_guests?: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: string;
}
```

**GuestNote:**
```ts
{
  id: string;
  guest_id?: string;
  category: 'di_ung' | 'so_thich' | 'yeu_cau_dac_biet' | 'khac';
  content: string;
  createdAt: string;
}
```

**Reminder:**
```ts
{
  id: string;
  task: string;
  time: string;
  channel: 'voice' | 'popup';
  status: 'active' | 'done' | 'cancelled';
  createdAt: string;
}
```

**Pricing (pricing.json):**
```json
{
  "Chợ nổi Cái Răng": { "price_per_person": 300000, "currency": "VND" },
  "Chợ nổi Phong Điền": { "price_per_person": 250000, "currency": "VND" },
  "Cồn Sơn": { "price_per_person": 350000, "currency": "VND" },
  "Tour sông nước": { "price_per_person": 200000, "currency": "VND" },
  "Bữa sáng đặc biệt": { "price_per_person": 100000, "currency": "VND" }
}
```

### 5.3. JSON file operations

- **Đọc:** Load file → parse → nếu lỗi (corrupted), load `.bak` → nếu vẫn lỗi, fallback về `[]`
- **Ghi:** Ghi tuần tự qua queue đơn giản, tạo `.bak` trước khi overwrite
- **Chat history cap:** Giới hạn 200 messages, xoay vòng (FIFO)

---

## 6. AI Design

### 6.1. Main Agent Prompt

```text
You are a bilingual Vietnamese-English tourism assistant
for a homestay in the Mekong Delta.

Rules:

1. Translation:
If the user inputs normal conversation, translate Vietnamese to English
or English to Vietnamese based on speaker role.

Do not translate cultural terms literally.
For example, keep or explain terms like:
- Ca tai tuong
- Cho noi
- Con Son
- Don ca tai tu

2. Task execution:
If the host gives a command to book a tour, record guest information,
or set a reminder, use the available tools through function calling
instead of translating.

3. Safety:
If required information is missing, ask a short clarification question.
Do not invent dates, times, guest counts, prices, allergies, or services.

4. Output format:
For normal chat, respond only with the translated text.
Do not add explanation or preamble.
For cultural explanations, keep the answer short and practical.
```

### 6.2. Manager Agent Prompt

```text
Bạn là quản gia AI của một homestay miền Tây Nam Bộ.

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
- Không tự bịa thông tin không có trong dữ liệu đầu vào.
```

### 6.3. LLM Routing Decision Matrix

| Input type | Expected output |
|-----------|-----------------|
| Hội thoại thường (host) | Translation (EN) |
| Hội thoại thường (guest) | Translation (VI) |
| Câu hỏi văn hóa/món ăn | Cultural explanation hoặc `translate_menu` |
| Câu lệnh đặt tour | `book_boat_tour` |
| Câu lệnh ghi chú khách | `add_guest_note` |
| Câu lệnh nhắc việc | `set_reminder` |
| Thiếu thông tin | Clarification question |
| Không rõ intent | Translation (ưu tiên, không tự ý tạo action) |

### 6.4. Tool Definitions

Định nghĩa 4 tool trong `backend/tools/definitions.js`:

- **`book_boat_tour`** — required: `tour_name`, `time`, `date`; optional: `num_guests`
- **`add_guest_note`** — required: `category` (enum: di_ung/so_thich/yeu_cau_dac_biet/khac), `content`; optional: `guest_id`
- **`set_reminder`** — required: `task`, `time`; optional: `channel` (enum: voice/popup, default: popup)
- **`translate_menu`** — required: `dish_name`; optional: `detail_level` (enum: short/detailed, default: short)

### 6.5. AI Guardrails

| Rủi ro | Guardrail |
|--------|-----------|
| Dịch sai thuật ngữ văn hóa | Prompt có negative examples |
| Gọi tool nhầm (false positive) | Confirmation dialog bắt buộc |
| Thiếu tham số tool | Hỏi clarification, không tự bịa |
| Summary bịa thông tin | Chỉ gửi structured data, prompt yêu cầu "Không có" |
| Privacy leak | Không gửi raw conversation, UI note rõ dữ liệu gửi đi |
| STT sai giọng miền Tây | Transcript preview + nút thử lại |

---

## 7. API Design

### 7.1. `POST /api/chat`

**Request:**
```json
{
  "speaker": "host",
  "text": "Đặt ghe đi Chợ nổi Cái Răng lúc 5 giờ sáng mai cho 4 khách",
  "conversationContext": [
    { "role": "host", "text": "Sáng mai mình đi chợ nổi nha", "timestamp": "..." }
  ]
}
```

**Response — translation:**
```json
{
  "type": "message",
  "speaker": "assistant",
  "text": "Tomorrow morning we visit Cai Rang floating market at 5 AM.",
  "language": "en"
}
```

**Response — pending action:**
```json
{
  "type": "pending_action",
  "action": {
    "toolName": "book_boat_tour",
    "arguments": { "tour_name": "Chợ nổi Cái Răng", "date": "ngày mai", "time": "05:00", "num_guests": 4 },
    "confirmationText": "Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:00 ngày mai cho 4 khách. Xác nhận?"
  }
}
```

**Response — clarification:**
```json
{
  "type": "clarification",
  "text": "Mình đi tour lúc mấy giờ?"
}
```

### 7.2. `POST /api/actions/confirm`

**Request:** `{ "toolName": "book_boat_tour", "arguments": { ... } }`  
**Response:** `{ "success": true, "savedItem": { ... }, "message": "Đã đặt tour..." }`

### 7.3. `POST /api/summarize`

**Request:** Gửi `bookedTours`, `guestNotes`, `reminders`, `pricingConfig` (không gửi raw conversation)  
**Response:** `{ "summary": "## Báo cáo cuối ngày\n\n### 1. Ghi chú khách hàng\n..." }`

---

## 8. Cấu trúc dự án

```
mekong-homestay/
├── frontend/
│   ├── src/
│   │   ├── hooks/
│   │   │   └── useSpeech.js          # Web Speech API wrapper
│   │   ├── components/
│   │   │   ├── Header.jsx            # Logo + nút "Sổ Nhật Ký"
│   │   │   ├── ChatWindow.jsx        # Danh sách message, auto-scroll
│   │   │   ├── ChatBubble.jsx        # 3 variants: host/guest/system
│   │   │   ├── RecordingArea.jsx     # 2 nút "Chủ nói" + "Guest speaks"
│   │   │   ├── RecordingWave.jsx     # Animation sóng âm
│   │   │   ├── ConfirmationDialog.jsx # Modal xác nhận action
│   │   │   ├── DiaryPanel.jsx        # Slide-out: tours/notes/reminders
│   │   │   ├── SummaryModal.jsx      # Modal báo cáo + nút copy + privacy note
│   │   │   └── ErrorBanner.jsx       # Lỗi mạng/STT/LLM, tự ẩn
│   │   ├── services/
│   │   │   └── apiClient.js          # Gọi backend API
│   │   ├── App.jsx                   # Root state & layout
│   │   └── index.css                 # Tailwind + custom
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
├── backend/
│   ├── routes/
│   │   ├── chat.js                   # POST /api/chat
│   │   ├── actions.js                # POST /api/actions/confirm
│   │   └── summarize.js              # POST /api/summarize
│   ├── tools/
│   │   └── definitions.js            # 4 tool schemas
│   ├── handlers/
│   │   └── toolExecutor.js           # Thực thi tool → ghi JSON file
│   ├── prompts/
│   │   ├── mainAgent.js              # System prompt Main Agent
│   │   └── managerAgent.js           # System prompt Manager Agent
│   ├── store/
│   │   └── jsonStore.js              # Đọc/ghi JSON + backup + queue
│   ├── data/
│   │   ├── config/
│   │   │   └── pricing.json          # Bảng giá
│   │   ├── tours.json
│   │   ├── notes.json
│   │   ├── reminders.json
│   │   └── chat-history.json
│   ├── server.js                     # Express app
│   └── .env.example
└── README.md
```

---

## 9. UI/UX Spec

### 9.1. Màn hình chính

| Vùng | Mô tả |
|------|-------|
| Header | Logo nhỏ trái, tên app giữa, nút "Sổ Nhật Ký" phải |
| Chat Window (~60% màn hình) | Auto-scroll, 3 loại bubble |
| Host Bubble | Phải, nền xanh lá, text tiếng Việt |
| Guest Bubble | Trái, nền xám, text tiếng Anh |
| System Bubble | Giữa, nền vàng nhạt, in nghiêng |
| Recording Area | 2 nút ≥ 64px: "🎤 Chủ nói" (xanh) + "🎤 Guest speaks" (xám) |
| Recording Wave | Animation sóng âm khi đang nghe |
| Summary Button | Nút "📋 Tổng kết hôm nay" nổi bật phía dưới chat |

### 9.2. Transcript preview flow

1. Người dùng nói → STT chạy → transcript hiển thị trong ô preview tạm
2. Người dùng thấy text đã nhận diện
3. Nếu đúng → bấm "Gửi" (hoặc tự động gửi sau 1.5s nếu không bấm gì)
4. Nếu sai → bấm "🔄 Thử lại" → xóa transcript → thu âm lại

### 9.3. Confirmation dialog

Tiêu đề: "Xác nhận hành động"  
Nội dung: confirmationText bằng tiếng Việt tự nhiên  
Nút: "✅ Đồng ý" (xanh) + "❌ Hủy" (đỏ)

### 9.4. Summary Modal privacy note

Hiển thị dòng note trước khi generate:  
> ℹ️ Báo cáo chỉ dùng dữ liệu tour đã đặt, ghi chú khách và lời nhắc đã xác nhận. Không gửi toàn bộ hội thoại.

---

## 10. Xử lý lỗi

| Tình huống | Frontend | Backend |
|-----------|----------|---------|
| Trình duyệt không hỗ trợ STT | Banner đỏ, disable nút thu âm | N/A |
| Không nghe được giọng nói | Banner vàng + nút thử lại | N/A |
| LLM API timeout | Banner đỏ, giữ message | Retry 1 lần, trả lỗi nếu fail |
| Mất mạng | Banner đỏ + tự retry 2s | N/A |
| JSON file corrupted | N/A | Load .bak → fallback [] |
| LLM thiếu tham số tool | Hiển thị clarification question | Trả clarification response |
| Ghi file conflict | N/A | Queue tuần tự, ghi lần lượt |
| Context quá dài | N/A | Chỉ gửi 10 message gần nhất |

---

## 11. Evaluation Plan

| Tiêu chí | Phương pháp | Ngưỡng |
|----------|------------|--------|
| Độ chính xác dịch | Human eval 20 câu | ≥ 85% tự nhiên, đúng nghĩa |
| Intent detection | 30 câu (15 lệnh + 15 hội thoại) | ≥ 90% phân loại đúng |
| Function arguments | 20 câu lệnh | ≥ 85% arguments đúng |
| STT accuracy | 20 câu nói thực tế | ≥ 80% transcript đúng |
| Daily Summary quality | Review 5 báo cáo | ≥ 4/5 đủ 3 mục chính |
| End-to-end latency | Đo từ dừng nói đến TTS | < 3 giây |

---

## 12. Quyết định thiết kế đã chốt

| Quyết định | Lựa chọn | Lý do |
|-----------|----------|-------|
| Lưu trữ | JSON file | Persistent, dễ inspect, không cần DB |
| Sửa transcript | Xem + thử lại | Đơn giản, ít UI, phù hợp elderly |
| Data cho Summary | Chỉ structured data | Privacy, anti-hallucination |
| Mục Tài chính | Bảng giá cố định | Có con số cụ thể, không phức tạp |
| STT preview | Tự động gửi sau 1.5s nếu không bấm gì | Giảm thao tác, vẫn có escape hatch |
| Công cụ build | Vite | Nhanh hơn CRA, cấu hình đơn giản |

---

## 13. Thứ tự triển khai

1. Setup môi trường: React + Vite + Tailwind, Node.js/Express + OpenAI SDK
2. `useSpeech` hook (SpeechRecognition + SpeechSynthesis)
3. API `/api/chat` với Main Agent + Function Calling
4. ChatWindow + 3 loại ChatBubble
5. API `/api/actions/confirm` + toolExecutor + JSON store
6. API `/api/summarize` với Manager Agent + pricing
7. SummaryModal, DiaryPanel, ConfirmationDialog
8. ErrorBanner, RecordingWave animation, loading states
9. Testing theo bộ evaluation criteria
