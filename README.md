# Mekong Homestay AI Assistant

Ứng dụng trợ lý AI cho vận hành homestay miền Tây: dịch hội thoại chủ nhà - khách, nhận lệnh bằng giọng nói, quản lý đặt phòng/tour/bữa trưa, hỗ trợ tour tại chỗ và hỏi lại "ký ức" từ lịch sử hội thoại bằng RAG.

**Môi trường live:** [https://ky-thuat-ttnt.pages.dev/](https://ky-thuat-ttnt.pages.dev/)

## Tình trạng hiện tại

Project hiện là một monorepo gồm backend Express và frontend React/Vite.

- Frontend chạy bằng React 18, Vite 5 và Tailwind CSS.
- Backend chạy bằng Node.js, Express, Drizzle ORM và PostgreSQL.
- LLM dùng DeepSeek qua OpenAI-compatible SDK.
- RAG dùng embedding từ HuggingFace Transformers, tìm kiếm hybrid và kiến trúc 2 tầng: summary cha -> chi tiết con.
- Runtime data hiện lưu trong PostgreSQL. Các file JSON trong repo chủ yếu dùng cho dữ liệu mẫu, checkpoint reset và cấu hình giá.
- Web Speech API chạy ở trình duyệt, nên Chrome hoặc Edge là lựa chọn ổn nhất khi dùng thu âm/đọc giọng nói.

## Tính năng chính

- Chat dịch host/guest: chủ nhà nói tiếng Việt, khách nói tiếng Anh, app dịch và đọc lại bằng TTS.
- Cổng sửa lỗi transcript tiếng Việt trước khi gửi LLM, có bước xác nhận khi độ tin cậy thấp.
- Multi-chat: lưu lịch sử hội thoại, đổi tên/xóa chat, gắn chat với khách hàng.
- Assistant nổi: hỏi nhanh, tra cứu dữ liệu, chạy action có xác nhận và truy vấn RAG trực tiếp.
- Quản lý vận hành: khách hàng, đặt phòng, tour chợ nổi, đặt bữa trưa, tour ghe, ghi chú và nhắc việc.
- Lịch tổng hợp các booking và reminder.
- Tour mode: chọn template tour, hỗ trợ lời chào, hướng dẫn an toàn, giải thích điểm dừng, ghi chú tour và tổng kết tour.
- Settings: reset dữ liệu mẫu, cấu hình tham số RAG và chạy backfill RAG từ hội thoại.
- RAG memory: trích xuất ký ức từ hội thoại, mask thông tin nhạy cảm, lưu evidence và đánh giá câu trả lời.

## Yêu cầu

- Node.js 20 hoặc mới hơn.
- PostgreSQL có hỗ trợ `pgvector`.
- Một `DATABASE_URL` hợp lệ.
- Một `DEEPSEEK_API_KEY` nếu dùng các luồng AI.

## Cấu hình môi trường

Project dùng nhiều env file theo từng phần để tránh trộn database secret, backend secret và frontend config.

### 1. Database

Tạo `.env` ở root project từ `.env.example`:

```bash
cp .env.example .env
```

Sau đó đặt `DATABASE_URL` bằng connection string PostgreSQL/Neon thật:

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require
```

Nếu bạn đã set `DATABASE_URL` bằng biến môi trường của hệ điều hành hoặc deployment platform thì không cần ghi secret này vào file `.env`. Local migration và database layer sẽ đọc `DATABASE_URL` từ environment hiện tại.

### 2. Backend

Tạo `backend/.env` từ `backend/.env.example`:

```bash
cd backend
cp .env.example .env
```

Điền `DEEPSEEK_API_KEY` nếu muốn dùng chat AI, assistant, summary hoặc tour AI:

```env
DEEPSEEK_API_KEY=sk-your-deepseek-key-here

# Tùy chọn
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
PORT=3001
```

`PORT` mặc định là `3001`. Frontend dev server mặc định proxy `/api` sang `http://localhost:3001`.

### 3. Frontend

Local development thường không cần env frontend vì Vite proxy đã xử lý `/api`. Chỉ tạo `frontend/.env` từ `frontend/.env.example` khi muốn frontend gọi một backend khác:

```env
VITE_API_BASE_URL=http://localhost:3001/api
```

## Chạy local

Cài và chạy backend:

```bash
cd backend
npm install
npm run db:migrate
npm run dev
```

Cài và chạy frontend ở terminal khác:

```bash
cd frontend
npm install
npm run dev
```

Mở `http://localhost:5173`. Backend mặc định chạy ở `http://localhost:3001`.

## Dữ liệu mẫu và RAG

Sau khi migrate database, có thể nạp lại dữ liệu mẫu từ checkpoint:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/admin/reset-sample-data
```

Sau khi có hội thoại trong database, chạy backfill để tạo memory records cho RAG:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:3001/api/admin/rag/backfill `
  -ContentType "application/json" `
  -Body '{"force": true}'
```

Trong UI, hai thao tác này cũng nằm ở màn Settings.

## Scripts

Backend:

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy Express bằng `node --watch` |
| `npm start` | Chạy backend ở chế độ thường |
| `npm test` | Chạy test bằng Vitest |
| `npm run db:generate` | Sinh migration Drizzle |
| `npm run db:migrate` | Chạy migration SQL |
| `npm run db:push` | Push schema bằng Drizzle Kit |

Frontend:

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy Vite dev server |
| `npm run build` | Build production bundle |
| `npm run preview` | Preview production build |

## API chính

| Method | Path | Mục đích |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/chat` | Chat dịch host/guest |
| `POST` | `/api/assistant` | Assistant vận hành, tool calling và RAG gate |
| `POST` | `/api/actions/confirm` | Xác nhận action do assistant đề xuất |
| `GET/POST/PUT/DELETE` | `/api/chats` | Quản lý chat và tin nhắn |
| `GET` | `/api/tours`, `/api/notes`, `/api/reminders` | Dữ liệu vận hành cũ đang dùng trong UI |
| `GET/POST/PUT/DELETE` | `/api/rooms` | Quản lý đặt phòng |
| `GET/POST/PUT/DELETE` | `/api/market_tours` | Quản lý tour chợ nổi |
| `GET/POST/PUT/DELETE` | `/api/lunch_orders` | Quản lý đặt bữa trưa |
| `GET/POST/PUT/DELETE` | `/api/customers` | Quản lý khách hàng |
| `POST` | `/api/summarize` | Tổng kết cuối ngày |
| `POST` | `/api/tour/chat` | Hội thoại trong tour mode |
| `POST` | `/api/tour/quick-action` | Action nhanh cho tour mode |
| `GET` | `/api/tour/templates` | Danh sách tour template |
| `GET` | `/api/tour/sessions/:id` | Chi tiết tour session |
| `POST` | `/api/tour/end` | Kết thúc tour và sinh summary |
| `POST` | `/api/rag/query` | Truy vấn RAG trực tiếp |
| `POST` | `/api/admin/reset-sample-data` | Reset dữ liệu mẫu |
| `POST` | `/api/admin/rag/backfill` | Backfill memory records cho RAG |

## Cấu trúc repo

```text
backend/
  server.js              Express entrypoint
  routes/                API routes
  handlers/              Tool execution, correction, tour execution
  tools/                 Function definitions cho assistant và tour mode
  prompts/               System prompts theo từng agent
  db/                    Drizzle connection và schema
  migrations/            SQL migrations
  rag/                   Embedding, retrieval, rerank, prompt, evaluation, pipelines
  store/                 Lớp truy cập dữ liệu PostgreSQL
  data/                  Sample checkpoint và cấu hình tĩnh

frontend/
  src/
    App.jsx              UI shell và state chính
    components/          Chat, operations, calendar, settings, tour mode
    hooks/               Web Speech API hook
    services/            API client
```

## Kiểm tra nhanh

```bash
cd backend
npm test

cd ../frontend
npm run build
```

## Tài liệu liên quan

- `ARCHITECTURE.md` mô tả kiến trúc RAG phân cấp hiện tại.
- `docs/superpowers/plans` và `docs/superpowers/specs` lưu các plan/spec theo từng đợt phát triển.

## Lưu ý khi vận hành

- Nếu backend báo lỗi kết nối database, kiểm tra `DATABASE_URL`, extension `pgvector` và migration.
- Nếu các luồng AI báo tạm thời không khả dụng, kiểm tra `DEEPSEEK_API_KEY`, base URL và model.
- Nếu thu âm không hoạt động, dùng Chrome/Edge và thử nhập text bằng debug input.
- RAG không tự tạo memory cho mọi hội thoại ngay lập tức; cần chạy backfill sau khi có dữ liệu mới hoặc dùng nút trong Settings.
- Project hiện phù hợp cho local/internal demo. Chưa có lớp auth, phân quyền hoặc cấu hình production hardening.
