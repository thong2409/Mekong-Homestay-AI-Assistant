# PostgreSQL + pgvector Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate all JSON file storage to PostgreSQL with pgvector extension, add missing metadata fields, and prepare for future RAG.

**Architecture:** Replace `backend/store/jsonStore.js` with Drizzle ORM over PostgreSQL. Add `docker-compose.yml` with `pgvector/pgvector:pg17` image at project root. Drizzle schema files in `backend/db/schema/` define all tables. All route files refactored to use Drizzle queries. Frontend gets new ChatConfigPanel fields + embed button.

**Tech Stack:** PostgreSQL 17 + pgvector, Drizzle ORM, Postgres.js driver, Docker Compose

---

## File Map

**Create:**
- `docker-compose.yml` — PostgreSQL + pgvector container
- `backend/drizzle.config.js` — Drizzle Kit config
- `backend/db/schema/guests.js` — guests table
- `backend/db/schema/conversations.js` — conversations table
- `backend/db/schema/messages.js` — messages table (with vector column)
- `backend/db/schema/tours.js` — tours table
- `backend/db/schema/notes.js` — notes table
- `backend/db/schema/reminders.js` — reminders table
- `backend/db/schema/rooms.js` — rooms table
- `backend/db/schema/market_tours.js` — market_tours table
- `backend/db/schema/lunch_orders.js` — lunch_orders table
- `backend/db/schema/tour_sessions.js` — tour sessions table
- `backend/db/schema/tour_notes.js` — tour notes table
- `backend/db/schema/tour_templates.js` — tour templates table
- `backend/db/index.js` — connection pool + Drizzle instance
- `backend/store/dbStore.js` — replacement for jsonStore.js (DB CRUD helpers)
- `backend/scripts/migrate-json-to-pg.js` — one-time JSON → PostgreSQL script

**Modify:**
- `.env` — add `DATABASE_URL`, `DB_PASSWORD`
- `backend/package.json` — add dependencies
- `backend/server.js` — replace jsonStore reads with dbStore queries
- `backend/routes/chats.js` — Drizzle queries
- `backend/routes/chat.js` — Drizzle queries
- `backend/routes/assistant.js` — Drizzle queries
- `backend/routes/actions.js` — Drizzle queries
- `backend/routes/operations.js` — Drizzle queries
- `frontend/src/App.jsx` — add `embedChats` import and prop wiring
- `backend/routes/tour.js` — Drizzle queries
- `backend/routes/admin.js` — Drizzle seed + embed endpoint
- `backend/handlers/toolExecutor.js` — readJSON/writeJSON → dbStore
- `backend/handlers/tourExecutor.js` — readJSON/writeJSON → dbStore
- `frontend/src/services/apiClient.js` — add `embedChats`
- `frontend/src/components/Header.jsx` — add embed button
- `frontend/src/components/ChatConfigPanel.jsx` — add status, language, dates

**Delete (after migration confirmed):**
- `backend/store/jsonStore.js`

---

## Phase 1: Infrastructure & Dependencies (Tasks 1-3)

### Task 1: Create docker-compose.yml

**Files:**
- Create: `docker-compose.yml`

- [ ] **Step 1: Write docker-compose.yml**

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

- [ ] **Step 2: Add DB env vars to .env**

Read `.env` first, then add:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mekong_homestay
DB_USER=mekong
DB_PASSWORD=mekong_dev_password
DATABASE_URL=postgresql://mekong:mekong_dev_password@localhost:5432/mekong_homestay
```

- [ ] **Step 3: Start PostgreSQL container**

```bash
docker compose up -d
```

Expected: Container starts, `docker compose ps` shows `running`.

- [ ] **Step 4: Verify pgvector extension**

```bash
docker compose exec db psql -U mekong -d mekong_homestay -c "CREATE EXTENSION IF NOT EXISTS vector; SELECT extversion FROM pg_extension WHERE extname='vector';"
```

Expected: prints vector extension version.

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml .env
git commit -m "feat: add docker-compose with pgvector/pgvector:pg17

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Install backend dependencies

**Files:**
- Modify: `backend/package.json`

- [ ] **Step 1: Install Drizzle ORM and Postgres.js**

```bash
cd backend && npm install drizzle-orm postgres
```

- [ ] **Step 2: Install Drizzle Kit as dev dependency**

```bash
cd backend && npm install --save-dev drizzle-kit
```

- [ ] **Step 3: Add migration scripts to package.json**

Edit `backend/package.json`, add to `"scripts"`:

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "node db/migrate.js",
"db:push": "drizzle-kit push"
```

- [ ] **Step 4: Commit**

```bash
cd backend && git add package.json package-lock.json
git commit -m "chore: add drizzle-orm, drizzle-kit, postgres dependencies

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Create drizzle.config.js

**Files:**
- Create: `backend/drizzle.config.js`

- [ ] **Step 1: Write drizzle.config.js**

```js
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './db/schema/*.js',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});
```

- [ ] **Step 2: Verify config loads**

```bash
cd backend && npx drizzle-kit check
```

Expected: prints "No schema files found" (schemas not created yet) but config is valid.

- [ ] **Step 3: Commit**

```bash
cd backend && git add drizzle.config.js
git commit -m "feat: add drizzle.config.js

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 2: Database Schema (Tasks 4-7)

### Task 4: Create core schema files (guests, conversations, messages)

**Files:**
- Create: `backend/db/schema/guests.js`
- Create: `backend/db/schema/conversations.js`
- Create: `backend/db/schema/messages.js`

- [ ] **Step 1: Write db/schema/guests.js**

```js
import { pgTable, text, date, timestamp, primaryKey } from 'drizzle-orm/pg-core';

export const guests = pgTable('guests', {
  guestName: text('guest_name').notNull(),
  checkinDate: date('checkin_date').notNull(),
  checkoutDate: date('checkout_date').notNull(),
  from: text('from'),
  trait: text('trait'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.guestName, table.checkinDate, table.checkoutDate] }),
}));
```

- [ ] **Step 2: Write db/schema/conversations.js**

```js
import { pgTable, uuid, text, date, timestamp } from 'drizzle-orm/pg-core';
import { guests } from './guests.js';

export const conversations = pgTable('conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  guestName: text('guest_name'),
  checkinDate: date('checkin_date'),
  checkoutDate: date('checkout_date'),
  name: text('name').notNull().default('New Chat'),
  type: text('type').notNull().default('translation'),
  language: text('language'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 3: Write db/schema/messages.js**

```js
import { pgTable, text, uuid, integer, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core';
import { conversations } from './conversations.js';

const vector = customType({
  dataType: (config) => `vector(${config?.dimensions || 1536})`,
});

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  sequenceIndex: integer('sequence_index').notNull(),
  speaker: text('speaker').notNull(),
  displayText: text('display_text').notNull(),
  language: text('language'),
  timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
  speech: jsonb('speech'),
  toolName: text('tool_name'),
  arguments: jsonb('arguments'),
  status: text('status'),
  result: jsonb('result'),
  parentMessageId: text('parent_message_id'),
  metadata: jsonb('metadata').default({}),
  embedding: vector('embedding', { dimensions: 1536 }),
});
```

- [ ] **Step 4: Commit**

```bash
cd backend && git add db/schema/guests.js db/schema/conversations.js db/schema/messages.js
git commit -m "feat: add core DB schema (guests, conversations, messages with pgvector)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Create operations schema files

**Files:**
- Create: `backend/db/schema/tours.js`
- Create: `backend/db/schema/notes.js`
- Create: `backend/db/schema/reminders.js`
- Create: `backend/db/schema/rooms.js`
- Create: `backend/db/schema/market_tours.js`
- Create: `backend/db/schema/lunch_orders.js`

- [ ] **Step 1: Write db/schema/tours.js**

```js
import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const tours = pgTable('tours', {
  id: uuid('id').primaryKey(),
  tourName: text('tour_name').notNull(),
  date: text('date'),
  time: text('time'),
  numGuests: integer('num_guests'),
  status: text('status').default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 2: Write db/schema/notes.js**

```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const notes = pgTable('notes', {
  id: uuid('id').primaryKey(),
  guestId: text('guest_id'),
  category: text('category'),
  content: text('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 3: Write db/schema/reminders.js**

```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const reminders = pgTable('reminders', {
  id: uuid('id').primaryKey(),
  task: text('task').notNull(),
  time: text('time'),
  channel: text('channel').default('popup'),
  status: text('status').default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 4: Write db/schema/rooms.js**

```js
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  roomType: text('room_type').notNull(),
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 5: Write db/schema/market_tours.js**

```js
import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const marketTours = pgTable('market_tours', {
  id: uuid('id').primaryKey(),
  marketName: text('market_name').notNull(),
  date: text('date'),
  time: text('time'),
  numGuests: integer('num_guests'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 6: Write db/schema/lunch_orders.js**

```js
import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const lunchOrders = pgTable('lunch_orders', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  date: text('date'),
  dish: text('dish').notNull(),
  numPeople: integer('num_people'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 7: Commit**

```bash
cd backend && git add db/schema/tours.js db/schema/notes.js db/schema/reminders.js db/schema/rooms.js db/schema/market_tours.js db/schema/lunch_orders.js
git commit -m "feat: add operations DB schema (tours, notes, reminders, rooms, market_tours, lunch_orders)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Create tour schema files

**Files:**
- Create: `backend/db/schema/tour_sessions.js`
- Create: `backend/db/schema/tour_notes.js`
- Create: `backend/db/schema/tour_templates.js`

- [ ] **Step 1: Write db/schema/tour_sessions.js**

```js
import { pgTable, text, timestamp, integer, jsonb } from 'drizzle-orm/pg-core';

export const tourSessions = pgTable('tour_sessions', {
  id: text('id').primaryKey(),
  tourTemplateId: text('tour_template_id'),
  tourName: text('tour_name').notNull(),
  currentStop: text('current_stop').default('welcome'),
  numGuests: integer('num_guests'),
  language: text('language').default('en'),
  status: text('status').default('active'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  messages: jsonb('messages').default([]),
  notes: jsonb('notes').default([]),
});
```

- [ ] **Step 2: Write db/schema/tour_notes.js**

```js
import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const tourNotes = pgTable('tour_notes', {
  id: text('id').primaryKey(),
  tourSessionId: text('tour_session_id'),
  type: text('type'),
  content: text('content').notNull(),
  guestId: text('guest_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
```

- [ ] **Step 3: Write db/schema/tour_templates.js**

```js
import { pgTable, text, jsonb } from 'drizzle-orm/pg-core';

export const tourTemplates = pgTable('tour_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  stops: jsonb('stops').default([]),
});
```

- [ ] **Step 4: Commit**

```bash
cd backend && git add db/schema/tour_sessions.js db/schema/tour_notes.js db/schema/tour_templates.js
git commit -m "feat: add tour schema (sessions, notes, templates)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Create schema barrel export

**Files:**
- Create: `backend/db/schema/index.js`

- [ ] **Step 1: Write db/schema/index.js**

```js
export { guests } from './guests.js';
export { conversations } from './conversations.js';
export { messages } from './messages.js';
export { tours } from './tours.js';
export { notes } from './notes.js';
export { reminders } from './reminders.js';
export { rooms } from './rooms.js';
export { marketTours } from './market_tours.js';
export { lunchOrders } from './lunch_orders.js';
export { tourSessions } from './tour_sessions.js';
export { tourNotes } from './tour_notes.js';
export { tourTemplates } from './tour_templates.js';
```

- [ ] **Step 2: Commit**

```bash
cd backend && git add db/schema/index.js
git commit -m "feat: add schema barrel export

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 3: DB Connection & Initial Migration (Tasks 8-9)

### Task 8: Create DB connection module

**Files:**
- Create: `backend/db/index.js`
- Create: `backend/db/migrate.js`

- [ ] **Step 1: Write db/index.js**

```js
import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.js';

const client = postgres(process.env.DATABASE_URL, {
  max: 10,
  idle_timeout: 30,
});

export const db = drizzle(client, { schema });
```

- [ ] **Step 2: Write db/migrate.js (manual migration runner)**

```js
import 'dotenv/config';
import postgres from 'postgres';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';

const client = postgres(process.env.DATABASE_URL, { max: 1 });
const db = drizzle(client);

async function runMigrations() {
  await migrate(db, { migrationsFolder: './migrations' });
  console.log('Migrations complete');
  await client.end();
  process.exit(0);
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
```

- [ ] **Step 3: Generate initial migration SQL**

```bash
cd backend && npx drizzle-kit generate
```

Expected: creates SQL file in `backend/migrations/0000_*.sql`.

- [ ] **Step 4: Run the migration**

```bash
cd backend && node db/migrate.js
```

Expected: "Migrations complete" — tables created in PostgreSQL.

- [ ] **Step 5: Verify tables exist**

```bash
docker compose exec db psql -U mekong -d mekong_homestay -c "\dt"
```

Expected: lists all 12 tables (guests, conversations, messages, tours, notes, reminders, rooms, market_tours, lunch_orders, tour_sessions, tour_notes, tour_templates).

- [ ] **Step 6: Commit**

```bash
cd backend && git add db/index.js db/migrate.js migrations/
git commit -m "feat: add DB connection pool and run initial migration

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 4: Store Layer (Tasks 9-10)

### Task 9: Create dbStore.js — replacement for jsonStore.js

**Files:**
- Create: `backend/store/dbStore.js`

- [ ] **Step 1: Write dbStore.js with all CRUD helpers**

```js
import { eq, and, desc } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import {
  guests,
  conversations,
  messages,
  tours,
  notes,
  reminders,
  rooms,
  marketTours,
  lunchOrders,
  tourSessions,
  tourNotes,
  tourTemplates,
} from '../db/schema/index.js';

// ---- Guests ----

export async function upsertGuest(guestName, checkinDate, checkoutDate, extra = {}) {
  if (!guestName || !checkinDate || !checkoutDate) return null;
  const existing = await db.select()
    .from(guests)
    .where(and(
      eq(guests.guestName, guestName),
      eq(guests.checkinDate, checkinDate),
      eq(guests.checkoutDate, checkoutDate),
    ));
  if (existing.length > 0) {
    await db.update(guests)
      .set({ ...extra, updatedAt: new Date() })
      .where(and(
        eq(guests.guestName, guestName),
        eq(guests.checkinDate, checkinDate),
        eq(guests.checkoutDate, checkoutDate),
      ));
    return existing[0];
  }
  const inserted = await db.insert(guests).values({
    guestName,
    checkinDate,
    checkoutDate,
    from: extra.from || null,
    trait: extra.trait || null,
  }).returning();
  return inserted[0];
}

// ---- Conversations ----

export async function listConversations(type = null) {
  let query = db.select().from(conversations).orderBy(desc(conversations.lastMessageAt));
  if (type) {
    query = query.where(eq(conversations.type, type));
  }
  return query;
}

export async function getConversation(id) {
  const rows = await db.select().from(conversations).where(eq(conversations.id, id));
  return rows[0] || null;
}

export async function createConversation(overrides = {}) {
  const now = new Date().toISOString();
  const id = overrides.id || uuidv4();
  const chat = {
    id,
    name: overrides.name || 'New Chat',
    type: overrides.type || 'translation',
    language: overrides.language || null,
    status: overrides.status || 'active',
    guestName: overrides.guestName || null,
    checkinDate: overrides.checkinDate || null,
    checkoutDate: overrides.checkoutDate || null,
    createdAt: overrides.createdAt || now,
    lastMessageAt: overrides.lastMessageAt || now,
    updatedAt: now,
  };
  await db.insert(conversations).values(chat);
  return chat;
}

export async function updateConversation(id, data) {
  const now = new Date().toISOString();
  const updateData = { ...data, updatedAt: now };
  // camelCase keys from API -> snake_case DB columns
  const dbData = {};
  if (updateData.name !== undefined) dbData.name = updateData.name;
  if (updateData.type !== undefined) dbData.type = updateData.type;
  if (updateData.language !== undefined) dbData.language = updateData.language;
  if (updateData.status !== undefined) dbData.status = updateData.status;
  if (updateData.guestName !== undefined) dbData.guestName = updateData.guestName;
  if (updateData.checkinDate !== undefined) dbData.checkinDate = updateData.checkinDate;
  if (updateData.checkoutDate !== undefined) dbData.checkoutDate = updateData.checkoutDate;
  if (updateData.lastMessageAt !== undefined) dbData.lastMessageAt = updateData.lastMessageAt;
  dbData.updatedAt = now;

  const rows = await db.update(conversations)
    .set(dbData)
    .where(eq(conversations.id, id))
    .returning();
  return rows[0] || null;
}

export async function deleteConversation(id) {
  // messages cascade-delete via FK
  await db.delete(conversations).where(eq(conversations.id, id));
}

export async function touchConversation(id) {
  const now = new Date().toISOString();
  await db.update(conversations)
    .set({ lastMessageAt: now, updatedAt: now })
    .where(eq(conversations.id, id));
}

// ---- Messages ----

export async function listMessages(conversationId) {
  return db.select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(messages.sequenceIndex);
}

export async function appendMessages(conversationId, newMessages) {
  if (!Array.isArray(newMessages) || newMessages.length === 0) return;

  // Get current max sequence_index
  const existing = await db.select({ idx: messages.sequenceIndex })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.sequenceIndex))
    .limit(1);
  let nextSeq = existing.length > 0 ? existing[0].idx + 1 : 0;

  const rows = newMessages.map((m) => ({
    id: m.id || `chat-${Date.now()}-${nextSeq}`,
    conversationId,
    sequenceIndex: nextSeq++,
    speaker: m.speaker,
    displayText: m.displayText,
    language: m.language || null,
    timestamp: m.timestamp || new Date().toISOString(),
    speech: m.speech || null,
    toolName: m.toolName || null,
    arguments: m.arguments || null,
    status: m.status || null,
    result: m.result || null,
    parentMessageId: m.parentMessageId || null,
    metadata: m.metadata || {},
  }));

  await db.insert(messages).values(rows);
  
  // FIFO cap at 200: delete oldest if needed
  const total = await db.select({ count: messages.id })
    .from(messages)
    .where(eq(messages.conversationId, conversationId));
  const count = total.length;
  if (count > 200) {
    const toDelete = await db.select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.sequenceIndex)
      .limit(count - 200);
    const ids = toDelete.map((r) => r.id);
    if (ids.length > 0) {
      await db.delete(messages).where(and(
        eq(messages.conversationId, conversationId),
        // Delete oldest by id
      ));
      // Delete oldest by sequence_index
      const oldest = await db.select({ id: messages.id })
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.sequenceIndex)
        .limit(count - 200);
      for (const row of oldest) {
        await db.delete(messages).where(eq(messages.id, row.id));
      }
    }
  }

  return rows;
}

export async function getMessagesWithoutEmbedding() {
  return db.select()
    .from(messages)
    .where(eq(messages.embedding, null));
}

export async function countMessagesWithoutEmbedding() {
  const result = await getMessagesWithoutEmbedding();
  return result.length;
}

// ---- Tours ----

export async function listTours() {
  return db.select().from(tours).orderBy(desc(tours.createdAt));
}

export async function createTour(data) {
  const tour = {
    id: data.id || uuidv4(),
    tourName: data.tourName || data.tour_name,
    date: data.date || null,
    time: data.time || null,
    numGuests: data.numGuests || data.num_guests || null,
    status: data.status || 'pending',
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(tours).values(tour);
  return tour;
}

// ---- Notes ----

export async function listNotes() {
  return db.select().from(notes).orderBy(desc(notes.createdAt));
}

export async function createNote(data) {
  const note = {
    id: data.id || uuidv4(),
    guestId: data.guestId || data.guest_id || null,
    category: data.category || null,
    content: data.content,
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(notes).values(note);
  return note;
}

// ---- Reminders ----

export async function listReminders() {
  return db.select().from(reminders).orderBy(desc(reminders.createdAt));
}

export async function createReminder(data) {
  const reminder = {
    id: data.id || uuidv4(),
    task: data.task,
    time: data.time || null,
    channel: data.channel || 'popup',
    status: data.status || 'active',
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(reminders).values(reminder);
  return reminder;
}

// ---- Rooms ----

export async function listRooms() {
  return db.select().from(rooms).orderBy(desc(rooms.createdAt));
}

export async function createRoom(data) {
  const room = {
    id: data.id || uuidv4(),
    guestName: data.guestName || data.guest_name,
    roomType: data.roomType || data.room_type,
    checkIn: data.checkIn || data.check_in || null,
    checkOut: data.checkOut || data.check_out || null,
    status: data.status || 'confirmed',
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(rooms).values(room);
  return room;
}

export async function updateRoom(id, data) {
  const dbData = {};
  if (data.guestName !== undefined) dbData.guestName = data.guestName;
  if (data.roomType !== undefined) dbData.roomType = data.roomType;
  if (data.checkIn !== undefined) dbData.checkIn = data.checkIn;
  if (data.checkOut !== undefined) dbData.checkOut = data.checkOut;
  if (data.status !== undefined) dbData.status = data.status;
  const rows = await db.update(rooms).set(dbData).where(eq(rooms.id, id)).returning();
  return rows[0] || null;
}

export async function deleteRoom(id) {
  await db.delete(rooms).where(eq(rooms.id, id));
}

// ---- Market Tours ----

export async function listMarketTours() {
  return db.select().from(marketTours).orderBy(desc(marketTours.createdAt));
}

export async function createMarketTour(data) {
  const mt = {
    id: data.id || uuidv4(),
    marketName: data.marketName || data.market_name,
    date: data.date || null,
    time: data.time || null,
    numGuests: data.numGuests || data.num_guests || null,
    status: data.status || 'confirmed',
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(marketTours).values(mt);
  return mt;
}

export async function updateMarketTour(id, data) {
  const dbData = {};
  if (data.marketName !== undefined) dbData.marketName = data.marketName;
  if (data.date !== undefined) dbData.date = data.date;
  if (data.time !== undefined) dbData.time = data.time;
  if (data.numGuests !== undefined) dbData.numGuests = data.numGuests;
  if (data.status !== undefined) dbData.status = data.status;
  const rows = await db.update(marketTours).set(dbData).where(eq(marketTours.id, id)).returning();
  return rows[0] || null;
}

export async function deleteMarketTour(id) {
  await db.delete(marketTours).where(eq(marketTours.id, id));
}

// ---- Lunch Orders ----

export async function listLunchOrders() {
  return db.select().from(lunchOrders).orderBy(desc(lunchOrders.createdAt));
}

export async function createLunchOrder(data) {
  const lo = {
    id: data.id || uuidv4(),
    guestName: data.guestName || data.guest_name,
    date: data.date || null,
    dish: data.dish,
    numPeople: data.numPeople || data.num_people || null,
    status: data.status || 'confirmed',
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(lunchOrders).values(lo);
  return lo;
}

export async function updateLunchOrder(id, data) {
  const dbData = {};
  if (data.guestName !== undefined) dbData.guestName = data.guestName;
  if (data.date !== undefined) dbData.date = data.date;
  if (data.dish !== undefined) dbData.dish = data.dish;
  if (data.numPeople !== undefined) dbData.numPeople = data.numPeople;
  if (data.status !== undefined) dbData.status = data.status;
  const rows = await db.update(lunchOrders).set(dbData).where(eq(lunchOrders.id, id)).returning();
  return rows[0] || null;
}

export async function deleteLunchOrder(id) {
  await db.delete(lunchOrders).where(eq(lunchOrders.id, id));
}

// ---- Tour Sessions ----

export async function listTourSessions() {
  return db.select().from(tourSessions).orderBy(desc(tourSessions.startedAt));
}

export async function getTourSession(id) {
  const rows = await db.select().from(tourSessions).where(eq(tourSessions.id, id));
  return rows[0] || null;
}

export async function createTourSession(data) {
  await db.insert(tourSessions).values({
    id: data.id,
    tourTemplateId: data.tourTemplateId || data.tour_template_id || '',
    tourName: data.tourName || data.tour_name,
    currentStop: data.currentStop || data.current_stop || 'welcome',
    numGuests: data.numGuests || data.num_guests || null,
    language: data.language || 'en',
    status: data.status || 'active',
    startedAt: data.startedAt || data.started_at,
    endedAt: data.endedAt || data.ended_at || null,
    messages: data.messages || [],
    notes: data.notes || [],
  });
  return data;
}

export async function updateTourSession(id, data) {
  const dbData = {};
  if (data.currentStop !== undefined) dbData.currentStop = data.currentStop;
  if (data.current_stop !== undefined) dbData.currentStop = data.current_stop;
  if (data.status !== undefined) dbData.status = data.status;
  if (data.endedAt !== undefined) dbData.endedAt = data.endedAt;
  if (data.ended_at !== undefined) dbData.endedAt = data.ended_at;
  if (data.messages !== undefined) dbData.messages = data.messages;
  if (data.notes !== undefined) dbData.notes = data.notes;
  if (data.numGuests !== undefined) dbData.numGuests = data.numGuests;
  if (data.num_guests !== undefined) dbData.numGuests = data.num_guests;
  await db.update(tourSessions).set(dbData).where(eq(tourSessions.id, id));
}

// ---- Tour Notes ----

export async function listTourNotes() {
  return db.select().from(tourNotes).orderBy(desc(tourNotes.createdAt));
}

export async function createTourNote(data) {
  const note = {
    id: data.id || uuidv4(),
    tourSessionId: data.tourSessionId || data.tour_session_id || null,
    type: data.type || data.note_type || null,
    content: data.content,
    guestId: data.guestId || data.guest_id || null,
    createdAt: data.createdAt || new Date().toISOString(),
  };
  await db.insert(tourNotes).values(note);
  return note;
}

// ---- Tour Templates ----

export async function listTourTemplates() {
  return db.select().from(tourTemplates);
}

// ---- Bulk seed / reset (for admin) ----

export async function seedAll({ tours: tData, notes: nData, reminders: rData, rooms: rmData, marketTours: mtData, lunchOrders: loData }) {
  // Clear all data
  await db.delete(messages);
  await db.delete(conversations);
  await db.delete(tours);
  await db.delete(notes);
  await db.delete(reminders);
  await db.delete(rooms);
  await db.delete(marketTours);
  await db.delete(lunchOrders);

  // Seed
  for (const t of (tData || [])) await createTour(t);
  for (const n of (nData || [])) await createNote(n);
  for (const r of (rData || [])) await createReminder(r);
  for (const r of (rmData || [])) await createRoom(r);
  for (const m of (mtData || [])) await createMarketTour(m);
  for (const l of (loData || [])) await createLunchOrder(l);

  return {
    tours: tData?.length || 0,
    notes: nData?.length || 0,
    reminders: rData?.length || 0,
    rooms: rmData?.length || 0,
    marketTours: mtData?.length || 0,
    lunchOrders: loData?.length || 0,
  };
}
```

- [ ] **Step 2: Commit**

```bash
cd backend && git add store/dbStore.js
git commit -m "feat: add dbStore.js — Drizzle-based CRUD replacement for jsonStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 5: Route Refactoring (Tasks 10-17)

### Task 10: Refactor server.js — replace jsonStore routes

**Files:**
- Modify: `backend/server.js`

- [ ] **Step 1: Update GET endpoints to use dbStore**

Replace lines 33-44 (the GET /api/tours, /api/notes, /api/reminders) with:

```js
import { listTours, listNotes, listReminders } from './store/dbStore.js';

app.get('/api/tours', async (_req, res) => {
  try {
    res.json(await listTours());
  } catch (err) {
    console.error('Error reading tours:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu tours.' });
  }
});

app.get('/api/notes', async (_req, res) => {
  try {
    res.json(await listNotes());
  } catch (err) {
    console.error('Error reading notes:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu notes.' });
  }
});

app.get('/api/reminders', async (_req, res) => {
  try {
    res.json(await listReminders());
  } catch (err) {
    console.error('Error reading reminders:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu reminders.' });
  }
});
```

- [ ] **Step 2: Remove old jsonStore import at top of server.js**

Remove line: `import { readJSON } from './store/jsonStore.js';`

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor: replace jsonStore reads with dbStore in server.js

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: Refactor chats.js

**Files:**
- Modify: `backend/routes/chats.js`

- [ ] **Step 1: Rewrite chats.js with dbStore**

```js
import { Router } from 'express';
import { listConversations, getConversation, createConversation, deleteConversation, updateConversation, listMessages, upsertGuest } from '../store/dbStore.js';

const router = Router();

// GET /api/chats — list all chats (metadata only), optional ?type= filter
router.get('/', async (req, res) => {
  try {
    let chats = await listConversations(req.query.type || null);
    // Sort by lastMessageAt descending (already sorted by query)
    res.json(chats);
  } catch (err) {
    console.error('Error listing chats:', err);
    res.status(500).json({ error: 'Không thể đọc danh sách chat.' });
  }
});

// POST /api/chats — create new empty chat
router.post('/', async (req, res) => {
  try {
    const chat = await createConversation({
      type: req.body?.type || 'translation',
    });
    res.status(201).json(chat);
  } catch (err) {
    console.error('Error creating chat:', err);
    res.status(500).json({ error: 'Không thể tạo chat mới.' });
  }
});

// GET /api/chats/:id — get messages for a specific chat
router.get('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }
    const msgs = await listMessages(req.params.id);
    res.json(msgs);
  } catch (err) {
    console.error('Error reading chat:', err);
    res.status(500).json({ error: 'Không thể đọc chat.' });
  }
});

// DELETE /api/chats/:id — delete a chat and its messages (cascade)
router.delete('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(204).end();
    }
    await deleteConversation(req.params.id);
    res.status(204).end();
  } catch (err) {
    console.error('Error deleting chat:', err);
    res.status(500).json({ error: 'Không thể xóa chat.' });
  }
});

// PUT /api/chats/:id — update chat metadata
router.put('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const { name, guest, language, status, checkin_date, checkout_date } = req.body || {};
    const updateData = {};

    if (name !== undefined) updateData.name = name;
    if (language !== undefined) updateData.language = language;
    if (status !== undefined) updateData.status = status;

    // Handle guest info
    if (guest !== undefined) {
      const gName = guest.name || chat.guestName || '';
      const gFrom = guest.from || '';
      const gTrait = guest.trait || '';
      const checkin = checkin_date || chat.checkinDate || null;
      const checkout = checkout_date || chat.checkoutDate || null;

      if (gName) {
        updateData.guestName = gName;
        updateData.checkinDate = checkin;
        updateData.checkoutDate = checkout;
      }
      if (gName && checkin && checkout) {
        await upsertGuest(gName, checkin, checkout, { from: gFrom, trait: gTrait });
      }
    }

    if (checkin_date !== undefined) updateData.checkinDate = checkin_date;
    if (checkout_date !== undefined) updateData.checkoutDate = checkout_date;

    const updated = await updateConversation(req.params.id, updateData);
    res.json(updated);
  } catch (err) {
    console.error('Error updating chat:', err);
    res.status(500).json({ error: 'Không thể cập nhật chat.' });
  }
});

export { router as chatsRouter };
```

- [ ] **Step 2: Commit**

```bash
git commit -m "refactor: migrate chats.js to dbStore (conversation CRUD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: Refactor chat.js (translator chat)

**Files:**
- Modify: `backend/routes/chat.js`

- [ ] **Step 1: Replace jsonStore imports with dbStore**

Replace:
```js
import { readJSON, writeJSON, appendToChatHistory } from '../store/jsonStore.js';
```

With:
```js
import { getConversation, createConversation, updateConversation, touchConversation, appendMessages } from '../store/dbStore.js';
```

- [ ] **Step 2: Rewrite ensureChat to use dbStore**

Replace the `ensureChat` function (lines 241-275) with:

```js
async function ensureChat(chatId, text) {
  const now = new Date().toISOString();

  if (chatId) {
    const existing = await getConversation(chatId);
    if (existing) {
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        if (!hasEncodingIssues(clean)) {
          await updateConversation(chatId, { name: clean });
          existing.name = clean;
        }
      }
      return existing;
    }
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  return createConversation({
    name: text && text.trim() && !hasEncodingIssues(text.trim().slice(0, 40))
      ? text.trim().slice(0, 40)
      : 'New Chat',
    type: 'translation',
  });
}
```

- [ ] **Step 3: Replace touchChat**

Replace the `touchChat` function (lines 277-284) with a thin wrapper:

```js
async function touchChat(chatId) {
  await touchConversation(chatId);
}
```

- [ ] **Step 4: Replace all appendToChatHistory + touchChat calls**

Search for `appendToChatHistory(` and `touchChat(` and replace:

- `appendToChatHistory(\`chats/chat-${chatId}.json\`, [userChatMsg, assistantChatMsg])` → `await appendMessages(chatId, [userChatMsg, assistantChatMsg])`
- `appendToChatHistory(\`chats/chat-${chatId}.json\`, [userChatMsg, sysChatMsg])` → `await appendMessages(chatId, [userChatMsg, sysChatMsg])`
- `appendToChatHistory(\`chats/chat-${chatId}.json\`, [userChatMsg])` → `await appendMessages(chatId, [userChatMsg])`
- `touchChat(chatId)` → `await touchChat(chatId)`

There are 4 call sites in the file. Ensure all become `await`.

- [ ] **Step 5: Commit**

```bash
git commit -m "refactor: migrate chat.js to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 13: Refactor assistant.js

**Files:**
- Modify: `backend/routes/assistant.js`

- [ ] **Step 1: Replace jsonStore import with dbStore**

Replace:
```js
import { readJSON, writeJSON, appendToChatHistory } from '../store/jsonStore.js';
```

With:
```js
import { getConversation, createConversation, updateConversation, touchConversation, appendMessages } from '../store/dbStore.js';
```

- [ ] **Step 2: Rewrite ensureChat (same pattern as chat.js but type='assistant')**

Replace the `ensureChat` function (lines 76-115) with:

```js
async function ensureChat(chatId, text) {
  const now = new Date().toISOString();

  if (chatId) {
    const existing = await getConversation(chatId);
    if (existing) {
      const updates = {};
      if (existing.name === 'New Chat' && text && text.trim()) {
        const clean = text.trim().slice(0, 40);
        updates.name = clean;
      }
      if (!existing.type || existing.type !== 'assistant') {
        updates.type = 'assistant';
      }
      if (Object.keys(updates).length > 0) {
        const updated = await updateConversation(chatId, updates);
        return updated;
      }
      return existing;
    }
    console.warn(`Chat ${chatId} not found, creating new chat`);
  }

  return createConversation({
    name: text && text.trim() ? text.trim().slice(0, 40) : 'New Chat',
    type: 'assistant',
  });
}
```

- [ ] **Step 3: Replace touchChat**

```js
async function touchChat(chatId) {
  await touchConversation(chatId);
}
```

- [ ] **Step 4: Replace all appendToChatHistory + touchChat calls**

Same pattern as chat.js — make all `appendToChatHistory()` and `touchChat()` calls use `await`.

- [ ] **Step 5: Commit**

```bash
git commit -m "refactor: migrate assistant.js to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 14: Refactor operations.js

**Files:**
- Modify: `backend/routes/operations.js`

- [ ] **Step 1: Replace jsonStore import with dbStore**

Replace:
```js
import { readJSON, writeJSON } from '../store/jsonStore.js';
```

With:
```js
import {
  listRooms, createRoom, updateRoom, deleteRoom,
  listMarketTours, createMarketTour, updateMarketTour, deleteMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder, deleteLunchOrder,
} from '../store/dbStore.js';
```

- [ ] **Step 2: Update all route handlers**

Make every handler `async` and replace `readJSON`/`writeJSON` with dbStore calls:

- `GET /rooms` → `res.json(await listRooms())`  
- `POST /rooms` → `const item = await createRoom(req.body); res.status(201).json(item);`
- `PUT /rooms/:id` → `const updated = await updateRoom(req.params.id, req.body); if (!updated) return res.status(404)...`
- `DELETE /rooms/:id` → `await deleteRoom(req.params.id);` (use try/catch, 204 on success, 404 if not found)

Same pattern for market_tours and lunch_orders.

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor: migrate operations.js to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 15: Refactor actions.js

**Files:**
- Modify: `backend/routes/actions.js`

- [ ] **Step 1: Replace import**

Replace:
```js
import { appendToChatHistory } from "../store/jsonStore.js";
```

With:
```js
import { appendMessages } from "../store/dbStore.js";
```

- [ ] **Step 2: Update the append call**

Replace line 35:
```js
appendToChatHistory(`chats/chat-${chatId}.json`, [assistantMsg]);
```

With:
```js
await appendMessages(chatId, [assistantMsg]);
```

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor: migrate actions.js to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 16: Refactor toolExecutor.js

**Files:**
- Modify: `backend/handlers/toolExecutor.js`

- [ ] **Step 1: Replace imports**

Replace:
```js
import { readJSON, writeJSON } from '../store/jsonStore.js';
```

With:
```js
import {
  listTours, createTour,
  listNotes, createNote,
  listReminders, createReminder,
  listRooms, createRoom, updateRoom,
  listMarketTours, createMarketTour, updateMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder,
} from '../store/dbStore.js';
```

- [ ] **Step 2: Refactor executeAction — make it async, use dbStore**

Every case in the switch needs to be `async`. Key changes:

- `book_boat_tour`: `createTour({ tour_name, date, time, num_guests, status: 'pending', createdAt: now })`
- `add_guest_note`: `createNote({ guest_id, category, content, createdAt: now })`
- `set_reminder`: `createReminder({ task, time, channel, status: 'active', createdAt: now })`
- `book_room`: `createRoom({ guest_name, room_type, check_in, check_out, status: 'confirmed', createdAt: now })`
- `book_market_tour`: `createMarketTour({ market_name, date, time, num_guests, status: 'confirmed', createdAt: now })`
- `order_lunch`: `createLunchOrder({ guest_name, date, dish, num_people, status: 'confirmed', createdAt: now })`
- `list_rooms`: use `listRooms()` and filter in JS (same logic)
- `list_market_tours`: use `listMarketTours()` and filter
- `list_lunch_orders`: use `listLunchOrders()` and filter
- `cancel_room`: use `listRooms()`, find by id, then `updateRoom(id, { status: 'cancelled' })`
- `cancel_market_tour`: same pattern
- `cancel_lunch_order`: same pattern

- [ ] **Step 3: Add await to executeAction call in actions.js route**

In `actions.js`, the `executeAction()` call must become `await executeAction()` if it returns promises now.

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor: migrate toolExecutor.js to dbStore

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 17: Refactor tour.js, tourExecutor.js, and admin.js

**Files:**
- Modify: `backend/routes/tour.js`
- Modify: `backend/handlers/tourExecutor.js`
- Modify: `backend/routes/admin.js`

- [ ] **Step 1: Refactor tour.js**

Replace `readJSON`/`writeJSON` from jsonStore with dbStore equivalents:
- `ensureTourSession` → `getTourSession`
- `createTourSession` → `createTourSession` (from dbStore)
- `addMessageToSession` → `updateTourSession` with appended messages
- `updateSessionStop` → `updateTourSession`
- `GET /templates` → `listTourTemplates()`
- `GET /sessions/:id` → `getTourSession()`
- `POST /end` → update session + list tour notes via `listTourNotes()`
- `POST /notes` → `createTourNote()`

- [ ] **Step 1b: Refactor tourExecutor.js**

Replace:
```js
import { readJSON, writeJSON } from '../store/jsonStore.js';
```

With:
```js
import { createTourSession, updateTourSession, createTourNote, listTourNotes } from '../store/dbStore.js';
```

Make `executeTourAction` async. Replace each case:

- `start_tour_session`: Replace `readJSON`/`writeJSON` with `await createTourSession({...})`
- `log_tour_note`: Replace with `await createTourNote(...)` + `await updateTourSession(sessionId, { notes: ... })`
- `end_tour_session`: Replace with `await updateTourSession(args.tour_id, { status: 'completed', endedAt: now })`

Update callers: in `tour.js` POST `/notes`, the `executeTourAction` call must become `await executeTourAction(...)`.

- [ ] **Step 2: Refactor admin.js**

Replace fs-based reset with `seedAll()` from dbStore.
Read checkpoint JSON files, pass to `seedAll()`.
Add `POST /api/admin/embed` endpoint:

```js
router.post('/embed', async (_req, res) => {
  try {
    const count = await countMessagesWithoutEmbedding();
    res.json({
      embedded: 0,
      total: count,
      message: 'Embedding model chưa được cấu hình. Dummy data.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor: migrate tour.js and admin.js to dbStore, add embed endpoint

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 6: Data Migration (Task 18)

### Task 18: Create JSON → PostgreSQL migration script

**Files:**
- Create: `backend/scripts/migrate-json-to-pg.js`

- [ ] **Step 1: Write migration script**

```js
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { db } from '../db/index.js';
import {
  guests,
  conversations,
  messages,
  tours,
  notes,
  reminders,
  rooms,
  marketTours,
  lunchOrders,
  tourSessions,
  tourNotes,
  tourTemplates,
} from '../db/schema/index.js';

const DATA_DIR = path.join(process.cwd(), '..', 'data');

function readJsonFile(relativePath) {
  const filePath = path.join(DATA_DIR, relativePath);
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf-8');
    return raw.trim() ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn(`Could not read ${filePath}: ${err.message}`);
    return [];
  }
}

async function migrate() {
  console.log('Starting JSON → PostgreSQL migration...\n');

  // 1. Migrate operations data
  const tables = [
    { name: 'tours', file: 'tours.json' },
    { name: 'notes', file: 'notes.json' },
    { name: 'reminders', file: 'reminders.json' },
    { name: 'rooms', file: 'rooms.json' },
    { name: 'market_tours', file: 'market_tours.json' },
    { name: 'lunch_orders', file: 'lunch_orders.json' },
    { name: 'tour_sessions', file: 'tour_sessions.json' },
    { name: 'tour_notes', file: 'tour_notes.json' },
    { name: 'tour_templates', file: 'tour_templates.json' },
  ];

  const schemaMap = {
    tours, notes, reminders, rooms, market_tours, lunch_orders,
    tour_sessions, tour_notes, tour_templates,
  };

  for (const { name, file } of tables) {
    const data = readJsonFile(file);
    if (data.length === 0) {
      console.log(`  ${name}: 0 records (empty or missing)`);
      continue;
    }
    
    // Map camelCase JSON keys to snake_case DB columns
    const mapped = data.map((item) => {
      const row = {};
      for (const [key, value] of Object.entries(item)) {
        // Convert camelCase to snake_case for DB
        const dbKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
        row[dbKey] = value;
      }
      return row;
    });

    // Insert one by one (small data volumes)
    for (const row of mapped) {
      try {
        await db.insert(schemaMap[name]).values(row).onConflictDoNothing();
      } catch (err) {
        console.warn(`  Error inserting into ${name}: ${err.message}`);
      }
    }
    console.log(`  ${name}: ${mapped.length} records migrated`);
  }

  // 2. Migrate conversations from chats/index.json
  const chatIndex = readJsonFile('chats/index.json');
  if (chatIndex.length > 0) {
    for (const chat of chatIndex) {
      const convData = {
        id: chat.id,
        name: chat.name || 'New Chat',
        type: chat.type || 'translation',
        status: 'active',
        created_at: chat.createdAt,
        last_message_at: chat.lastMessageAt,
        updated_at: chat.lastModifiedAt || chat.lastMessageAt,
      };

      // Extract guest info if present
      if (chat.guest?.name) {
        convData.guest_name = chat.guest.name;
        // Attempt to upsert guest
        try {
          await db.insert(guests).values({
            guest_name: chat.guest.name,
            checkin_date: '2000-01-01', // placeholder — no date in legacy data
            checkout_date: '2000-01-01',
            from: chat.guest.from || null,
            trait: chat.guest.trait || null,
          }).onConflictDoNothing();
        } catch (e) { /* ignore duplicate */ }
      }

      try {
        await db.insert(conversations).values(convData).onConflictDoNothing();
      } catch (err) {
        console.warn(`  Error inserting conversation ${chat.id}: ${err.message}`);
        continue;
      }

      // 3. Migrate messages for this conversation
      const chatFile = `chats/chat-${chat.id}.json`;
      const msgs = readJsonFile(chatFile);
      if (msgs.length > 0) {
        let seq = 0;
        for (const msg of msgs) {
          try {
            await db.insert(messages).values({
              id: msg.id,
              conversation_id: chat.id,
              sequence_index: seq++,
              speaker: msg.speaker,
              display_text: msg.displayText,
              language: msg.language || null,
              timestamp: msg.timestamp,
              speech: msg.speech || null,
              tool_name: msg.toolName || null,
              arguments: msg.arguments || null,
              status: msg.status || null,
              result: msg.result || null,
              metadata: {},
            });
          } catch (err) {
            console.warn(`  Error inserting message ${msg.id}: ${err.message}`);
          }
        }
      }
      console.log(`  conversation ${chat.id}: ${msgs.length} messages migrated`);
    }
    console.log(`  conversations: ${chatIndex.length} records migrated`);
  }

  console.log('\nMigration complete!');
}

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
```

- [ ] **Step 2: Run migration script**

```bash
cd backend && node scripts/migrate-json-to-pg.js
```

- [ ] **Step 3: Verify row counts**

```bash
docker compose exec db psql -U mekong -d mekong_homestay -c "
  SELECT 'conversations' AS tbl, count(*) FROM conversations
  UNION ALL SELECT 'messages', count(*) FROM messages
  UNION ALL SELECT 'tours', count(*) FROM tours
  UNION ALL SELECT 'rooms', count(*) FROM rooms
  UNION ALL SELECT 'market_tours', count(*) FROM market_tours
  UNION ALL SELECT 'lunch_orders', count(*) FROM lunch_orders;
"
```

- [ ] **Step 4: Commit**

```bash
git add backend/scripts/migrate-json-to-pg.js
git commit -m "feat: add JSON to PostgreSQL migration script

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 7: Frontend Changes (Tasks 19-21)

### Task 19: Add embedChats to apiClient.js

**Files:**
- Modify: `frontend/src/services/apiClient.js`

- [ ] **Step 1: Add embedChats function**

Add after the `resetSampleData` export (around line 285):

```js
export function embedChats() {
  return request('/admin/embed', { method: 'POST' });
}
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat: add embedChats to apiClient

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 20: Add embed button to Header

**Files:**
- Modify: `frontend/src/components/Header.jsx`

- [ ] **Step 1: Add embed button and handler**

Add `onEmbedChats` to props destructuring (line 3):
```jsx
export default function Header({ onOpenDiary, onResetSampleData, onEmbedChats }) {
```

Add state and handler for embed:

```jsx
const [embedding, setEmbedding] = useState(false);
const [embedResult, setEmbedResult] = useState(null);

async function handleEmbed() {
  setEmbedding(true);
  setEmbedResult(null);
  try {
    const result = await onEmbedChats();
    setEmbedResult(result);
    setTimeout(() => setEmbedResult(null), 5000);
  } catch (err) {
    setEmbedResult({ error: err.message });
  } finally {
    setEmbedding(false);
  }
}
```

Add embed button between reset button and diary button:

```jsx
<button
  onClick={handleEmbed}
  disabled={embedding}
  className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] min-w-[48px] bg-purple-100 text-purple-700 hover:bg-purple-200"
  aria-label="Embed chats"
  title="Tạo vector embedding cho tất cả messages chưa được embed"
>
  {embedding ? '⏳' : '🧠 Embed'}
</button>
```

Add result toast below the buttons:

```jsx
{embedResult && (
  <span className={`text-xs ${embedResult.error ? 'text-red-500' : 'text-green-600'}`}>
    {embedResult.error || embedResult.message || `Total: ${embedResult.total}`}
  </span>
)}
```

- [ ] **Step 2: Wire onEmbedChats in App.jsx**

In `frontend/src/App.jsx`, at line 15, update the import to include `embedChats`:

```jsx
import { apiUrl, sendChatMessage, sendChatMessageWithSkipCorrection, sendAssistantMessage, sendAssistantMessageWithSkipCorrection, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, updateChat, fetchRooms, fetchMarketTours, fetchLunchOrders, resetSampleData, embedChats } from './services/apiClient';
```

Then find the `<Header` component (around line 1113) and add the new prop:

```jsx
<Header onOpenDiary={() => setDiaryOpen(true)} onResetSampleData={handleResetSampleData} onEmbedChats={embedChats} />
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: add embed button to Header

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 21: Add new fields to ChatConfigPanel

**Files:**
- Modify: `frontend/src/components/ChatConfigPanel.jsx`

- [ ] **Step 1: Add state for new fields**

Add after existing useState declarations (around line 7):

```jsx
const [language, setLanguage] = useState('');
const [chatStatus, setChatStatus] = useState('active');
const [checkinDate, setCheckinDate] = useState('');
const [checkoutDate, setCheckoutDate] = useState('');
```

- [ ] **Step 2: Sync new fields in useEffect**

Add to the `if (chat)` block in the sync useEffect (line 22-28):

```jsx
setLanguage(chat.language || '');
setChatStatus(chat.status || 'active');
setCheckinDate(chat.checkinDate || '');
setCheckoutDate(chat.checkoutDate || '');
```

And to the else block:
```jsx
setLanguage('');
setChatStatus('active');
setCheckinDate('');
setCheckoutDate('');
```

- [ ] **Step 3: Update handleSave to include new fields**

Add to the `data` object in handleSave (after line 46):

```jsx
language: language || null,
status: chatStatus,
checkin_date: checkinDate || null,
checkout_date: checkoutDate || null,
```

- [ ] **Step 4: Add UI fields in the form**

Add after the "Tên chat" input section and before "Guest info section":

```jsx
{/* Type & Status */}
<div className="grid grid-cols-2 gap-2">
  <div>
    <label className="block text-xs font-medium text-gray-600 mb-1">Loại</label>
    <div className="text-sm text-gray-500 px-2 py-1.5 bg-gray-100 rounded-md">
      {chat?.type === 'assistant' ? '🤖 Assistant' : '🌐 Translation'}
    </div>
  </div>
  <div>
    <label className="block text-xs font-medium text-gray-600 mb-1">Trạng thái</label>
    <select
      value={chatStatus}
      onChange={(e) => setChatStatus(e.target.value)}
      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                 focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
    >
      <option value="active">Active</option>
      <option value="archived">Archived</option>
      <option value="deleted">Deleted</option>
    </select>
  </div>
</div>

{/* Language */}
<div>
  <label className="block text-xs font-medium text-gray-600 mb-1">Ngôn ngữ</label>
  <select
    value={language}
    onChange={(e) => setLanguage(e.target.value)}
    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
               focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
  >
    <option value="">Auto</option>
    <option value="vi">Tiếng Việt</option>
    <option value="en">English</option>
  </select>
</div>

{/* Dates */}
<div className="grid grid-cols-2 gap-2">
  <div>
    <label className="block text-xs font-medium text-gray-600 mb-1">Check-in</label>
    <input
      type="date"
      value={checkinDate}
      onChange={(e) => setCheckinDate(e.target.value)}
      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                 focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
    />
  </div>
  <div>
    <label className="block text-xs font-medium text-gray-600 mb-1">Check-out</label>
    <input
      type="date"
      value={checkoutDate}
      onChange={(e) => setCheckoutDate(e.target.value)}
      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                 focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
    />
  </div>
</div>
```

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add status, language, checkin/checkout dates to ChatConfigPanel

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Phase 8: Cleanup & Final Verification (Tasks 22-24)

### Task 22: Delete jsonStore.js

**Files:**
- Delete: `backend/store/jsonStore.js`

- [ ] **Step 1: Verify no remaining imports**

```bash
cd backend && grep -r "jsonStore" --include="*.js" --exclude-dir=node_modules
```

Expected: no results.

- [ ] **Step 2: Delete the file**

```bash
rm backend/store/jsonStore.js
```

- [ ] **Step 3: Commit**

```bash
git add backend/store/jsonStore.js
git commit -m "refactor: remove jsonStore.js — completed migration to PostgreSQL

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 23: Update and run tests

- [ ] **Step 1: Create a test DB helper**

Create `backend/test/setup.js`:

```js
// Test setup — mock dbStore for unit tests
import { vi } from 'vitest';

// Mock the db module so route tests don't need a real database
vi.mock('../db/index.js', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../db/schema/index.js', () => ({
  guests: {},
  conversations: {},
  messages: {},
  tours: {},
  notes: {},
  reminders: {},
  rooms: {},
  marketTours: {},
  lunchOrders: {},
  tourSessions: {},
  tourNotes: {},
  tourTemplates: {},
}));
```

- [ ] **Step 2: Add vitest config for test setup**

Check if `backend/vitest.config.js` exists. If not, create:

```js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./test/setup.js'],
  },
});
```

- [ ] **Step 3: Update each test file**

For each test file that imports from `../store/jsonStore.js`, change to import from `../store/dbStore.js` and add appropriate mock return values using `vi.mock`.

Example for `chats.test.js`:
```js
import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { listConversations, getConversation, createConversation, deleteConversation, updateConversation, listMessages } from '../store/dbStore.js';

vi.mock('../store/dbStore.js');
```

Then in each test, set mock return values:
```js
listConversations.mockResolvedValue([]);
createConversation.mockResolvedValue({ id: 'test-id', name: 'New Chat', type: 'translation' });
```

- [ ] **Step 4: Run tests**

```bash
cd backend && npm test
```

Expected: all tests pass with mocked dbStore.

- [ ] **Step 5: Commit**

```bash
git add backend/test/ backend/vitest.config.js backend/routes/*.test.js
git commit -m "test: update tests to use dbStore mocks

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 24: Manual end-to-end verification

- [ ] **Step 1: Start full stack**

```bash
# Terminal 1
docker compose up -d
# Terminal 2
cd backend && npm run dev
# Terminal 3
cd frontend && npm run dev
```

- [ ] **Step 2: Test flows**
  - Create new translation chat → verify it appears in sidebar
  - Send a host message → verify response saves to DB
  - Create assistant chat → verify it creates with type='assistant'
  - Edit chat config (name, status, language, dates) → verify update persists
  - Delete chat → verify cascade delete works
  - Create rooms/market tours/lunch orders → verify CRUD
  - Click "Embed" button → verify dummy response

- [ ] **Step 3: Verify data in PostgreSQL**

```bash
docker compose exec db psql -U mekong -d mekong_homestay -c "SELECT id, name, type, status, language FROM conversations;"
docker compose exec db psql -U mekong -d mekong_homestay -c "SELECT id, conversation_id, sequence_index, speaker FROM messages ORDER BY conversation_id, sequence_index LIMIT 10;"
```

Expected: data matches what was created through the UI.
