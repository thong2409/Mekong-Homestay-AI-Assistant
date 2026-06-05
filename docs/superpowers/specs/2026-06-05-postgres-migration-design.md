# PostgreSQL + pgvector Migration Design

**Date:** 2026-06-05
**Status:** Approved
**Approach:** Big Bang — migrate all JSON data to PostgreSQL in one pass

## Motivation

Current JSON file storage (`backend/store/jsonStore.js`) is not suitable for RAG. We need:
- PostgreSQL for structured queries and data integrity
- pgvector extension for message embedding vectors (future RAG)
- Standardized metadata fields on conversations and messages

## Key Decisions

| Decision | Choice |
|----------|--------|
| Migration approach | Big Bang — all data to PostgreSQL at once |
| Guest identity | `guests` table with composite PK `(guest_name, checkin_date, checkout_date)` |
| RAG scope | Chat history search only (not operations data) |
| Embedding trigger | Admin button in UI, manual trigger |
| Embedding model | Local model in Docker (future), dummy data for now |
| DB field naming | Keep existing field names, add missing fields |
| DB client | Drizzle ORM |
| Docker | `docker-compose.yml` at project root, `pgvector/pgvector:pg17` image |
| Frontend fields | Keep API camelCase (Drizzle maps snake_case → camelCase) |

## 1. Database Schema

### 1.1 `guests`

| Column | Type | Constraint | Notes |
|--------|------|------------|-------|
| `guest_name` | `text` | PK (composite) | Guest name |
| `checkin_date` | `date` | PK (composite) | Check-in date |
| `checkout_date` | `date` | PK (composite) | Check-out date |
| `from` | `text` | nullable | Nationality / origin |
| `trait` | `text` | nullable | Characteristics (e.g. "family of 4") |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT now() | |
| `updated_at` | `timestamptz` | NOT NULL, DEFAULT now() | |

Composite PK means a guest can return multiple times — each stay is a separate record.

### 1.2 `conversations`

| Column | Type | Constraint | Notes |
|--------|------|------------|-------|
| `id` | `uuid` | PK | Kept as-is |
| `guest_name` | `text` | FK → guests, nullable | Links to guest |
| `checkin_date` | `date` | FK → guests, nullable | |
| `checkout_date` | `date` | FK → guests, nullable | |
| `name` | `text` | NOT NULL, DEFAULT 'New Chat' | Kept as-is |
| `type` | `text` | NOT NULL, DEFAULT 'translation' | 'translation' or 'assistant' |
| `language` | `text` | nullable | **NEW**: 'vi' or 'en' |
| `status` | `text` | NOT NULL, DEFAULT 'active' | **NEW**: 'active', 'archived', 'deleted' |
| `created_at` | `timestamptz` | NOT NULL, DEFAULT now() | Maps from `createdAt` (snake_case convention) |
| `last_message_at` | `timestamptz` | NOT NULL, DEFAULT now() | Maps from `lastMessageAt` |
| `updated_at` | `timestamptz` | NOT NULL, DEFAULT now() | **NEW**: always updated on change |

### 1.3 `messages`

| Column | Type | Constraint | Notes |
|--------|------|------------|-------|
| `id` | `text` | PK | Kept format `chat-{ts}-{suffix}` |
| `conversation_id` | `uuid` | FK → conversations, NOT NULL | **NEW** |
| `sequence_index` | `integer` | NOT NULL | **NEW**: order within conversation |
| `speaker` | `text` | NOT NULL | 'host', 'guest', 'assistant', 'system', 'action' |
| `display_text` | `text` | NOT NULL | Kept as-is |
| `language` | `text` | nullable | 'vi' or 'en' |
| `timestamp` | `timestamptz` | NOT NULL | Kept as-is |
| `speech` | `jsonb` | nullable | `{lang, voiceProfile}` |
| `tool_name` | `text` | nullable | Action messages only |
| `arguments` | `jsonb` | nullable | Action arguments |
| `status` | `text` | nullable | 'pending', 'loading', 'resolved' |
| `result` | `jsonb` | nullable | Action result |
| `parent_message_id` | `text` | nullable, FK self | **NEW**: for future threads |
| `metadata` | `jsonb` | nullable, DEFAULT '{}' | **NEW**: `{model, tokens, source, ...}` |
| `embedding` | `vector(1536)` | nullable | **NEW**: pgvector, dummy for now |

### 1.4 Operations Tables

Tables `tours`, `notes`, `reminders`, `rooms`, `market_tours`, `lunch_orders` are migrated from JSON files with their existing field structure preserved. Exact schemas will be derived from current JSON data during implementation. These tables do NOT use vector columns.

### 1.5 Entity Relationships

```
guests ──1:N── conversations ──1:N── messages
                                      │
                                      └── messages.embedding (vector)
```

## 2. Docker / Infrastructure

### 2.1 `docker-compose.yml` (project root)

```yaml
services:
  db:
    image: pgvector/pgvector:pg17
    environment:
      POSTGRES_DB: mekong_homestay
      POSTGRES_USER: mekong
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

### 2.2 Environment Variables (additions to `.env`)

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mekong_homestay
DB_USER=mekong
DB_PASSWORD=<password>
DATABASE_URL=postgresql://mekong:<password>@localhost:5432/mekong_homestay
```

### 2.3 Drizzle Config (`backend/drizzle.config.ts`)

```ts
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './db/schema/*.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

## 3. Backend Changes

### 3.1 New Dependencies

- `drizzle-orm` — ORM with pgvector support via `drizzle-orm/pgvector`
- `drizzle-kit` — CLI migration generator (devDependency)
- `postgres` — Postgres.js driver

### 3.2 File Structure (new & changed)

```
backend/
├── db/
│   ├── index.ts              ← NEW: connection pool
│   └── schema/
│       ├── guests.ts         ← NEW
│       ├── conversations.ts  ← NEW
│       ├── messages.ts       ← NEW
│       ├── tours.ts          ← NEW
│       ├── notes.ts          ← NEW
│       ├── reminders.ts      ← NEW
│       ├── rooms.ts          ← NEW
│       ├── market_tours.ts   ← NEW
│       └── lunch_orders.ts   ← NEW
├── migrations/               ← Drizzle auto-generated
├── scripts/
│   └── migrate-json-to-pg.ts ← NEW: JSON → PostgreSQL migration
├── store/
│   └── jsonStore.js          ← DELETED after migration
├── drizzle.config.ts         ← NEW
├── [all routes]              ← MODIFIED: jsonStore → Drizzle queries
└── server.js                 ← MODIFIED: GET endpoints → Drizzle
```

### 3.3 Routes Modified

| Route file | Changes |
|------------|---------|
| `chats.js` | CRUD conversations + messages via Drizzle |
| `chat.js` | `ensureChat`, `touchChat`, message append → Drizzle |
| `assistant.js` | Same pattern as `chat.js` |
| `actions.js` | tours/notes/reminders reads/writes → Drizzle |
| `operations.js` | rooms, market_tours, lunch_orders CRUD → Drizzle |
| `server.js` | GET `/api/tours`, `/api/notes`, `/api/reminders` → Drizzle |
| `summarize.js` | Read data → Drizzle |
| `tour.js` | Read/write → Drizzle |
| `admin.js` | Reset sample data → Drizzle seed; **NEW**: `POST /api/admin/embed` |

### 3.4 Migration Script

`backend/scripts/migrate-json-to-pg.ts`:

1. Read all JSON files (`data/*.json`, `data/chats/*.json`)
2. Insert into PostgreSQL via Drizzle with transaction
3. `chats/index.json` → `conversations` table
4. Each `chats/chat-{id}.json` → `messages` table with `conversation_id` and auto-incremented `sequence_index`
5. Extract guest info from `conversations.guest` field → `guests` table
6. Log results

### 3.5 Embedding Endpoint

`POST /api/admin/embed`:

- Query messages where `embedding IS NULL`
- Return dummy response: `{ embedded: 0, total: N, message: "Embedding model not configured yet" }`
- Future: call local embedding model, insert vectors

### 3.6 API Field Names

Drizzle maps `snake_case` DB columns to `camelCase` JS objects (`created_at` → `createdAt`, `display_text` → `displayText`). API responses remain unchanged from current format. Frontend does NOT need to update existing field references.

## 4. Frontend Changes

### 4.1 Components Modified

| Component | Changes |
|-----------|---------|
| `ChatConfigPanel` | Add fields: `language`, `status`, `checkin_date`, `checkout_date` |
| `Header` | Add "Embed Chats" button |
| `apiClient.js` | Add `embedChats()` function |

### 4.2 ChatConfigPanel — Added Fields

Field additions to the existing chat config form:
- **Status**: dropdown (`active` / `archived` / `deleted`)
- **Language**: dropdown (`vi` / `en` / auto)
- **Check-in date**: date picker (guest check-in)
- **Check-out date**: date picker (guest check-out)

Existing fields (`name`, `guest.name`, `guest.from`, `guest.trait`) remain unchanged.

### 4.3 Embed Button

Location: Header, alongside "Reset Sample Data" button.
Behavior: `POST /api/admin/embed` → display result count.
Dummy state: shows "Embedding model chưa được cấu hình" message.

### 4.4 New API Client Function

```js
export function embedChats() {
  return request('/admin/embed', { method: 'POST' });
}
```

## 5. Error Handling

- Database connection failure at startup: log error, exit with code 1
- Migration failures: roll back transaction, log affected records
- API calls with invalid data: return 400 with error message (same as current)
- Database unavailable during request: return 500 with Vietnamese error message (matching current pattern)

## 6. Testing Strategy

- **Unit tests**: Route handlers with mocked Drizzle (vitest, same as current)
- **Migration tests**: Run `migrate-json-to-pg.ts` against test DB, verify row counts
- **Integration**: Existing route tests (`chats.test.js`, `chat.test.js`, etc.) updated to use test PostgreSQL (testcontainers or docker-compose test service)
- **Schema**: Drizzle Zen (auto-generated SQL) reviewed before applying

## 7. Rollback Plan

If migration fails:
1. Stop backend
2. JSON files in `data/` are NOT deleted during migration — they serve as backup
3. Revert code to previous commit (JSON store still intact)
4. Fix issue, re-run migration

## 8. Future: RAG Integration

After this migration is stable:
1. Deploy local embedding model Docker container (e.g. `BAAI/bge-small-vi` for Vietnamese)
2. Update `POST /api/admin/embed` to call embedding model and write vectors
3. Add search endpoint: `POST /api/chat/search` with semantic search query
4. Frontend: add search input in Sidebar to find relevant chat history
