import { eq, and, or, desc, gte, lte, ilike, isNull, sql } from 'drizzle-orm';
import { v4 as uuidv4, v5 as uuidv5 } from 'uuid';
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
  customers,
  memoryRecords,
  ragAuditLogs,
  ragEvaluations,
} from '../db/schema/index.js';

// Helper: ensure value is a Date object (Drizzle timestamp columns require Date, not string)
function toDate(value) {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  return new Date(value);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SEED_UUID_NAMESPACE = '4a03cb6c-c03f-4311-a524-68e0779d3ed5';

function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function seedUuid(value, idMap = null) {
  if (!value) return uuidv4();
  const key = String(value);
  if (idMap?.has(key)) return idMap.get(key);
  const id = isUuid(key) ? key : uuidv5(key, SEED_UUID_NAMESPACE);
  idMap?.set(key, id);
  return id;
}

function mappedUuid(value, idMap = null) {
  if (!value) return null;
  const key = String(value);
  if (idMap?.has(key)) return idMap.get(key);
  return isUuid(key) ? key : null;
}

function pick(data, keys) {
  for (const key of keys) {
    if (data?.[key] !== undefined && data[key] !== null && data[key] !== '') {
      return data[key];
    }
  }
  return null;
}

function normalizedName(value) {
  return String(value || '').trim().toLowerCase();
}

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

export async function listConversations(type = null, options = {}) {
  const conditions = [];

  if (type) {
    conditions.push(eq(conversations.type, type));
  }
  if (options.hasMessages) {
    conditions.push(sql`EXISTS (
      SELECT 1 FROM ${messages}
      WHERE ${messages.conversationId} = ${conversations.id}
    )`);
  }

  let query = db.select().from(conversations);
  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  return query.orderBy(desc(conversations.lastMessageAt));
}

export async function getConversation(id) {
  const rows = await db.select().from(conversations).where(eq(conversations.id, id));
  return rows[0] || null;
}

export async function createConversation(overrides = {}) {
  const now = new Date();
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
    createdAt: toDate(overrides.createdAt || now),
    lastMessageAt: toDate(overrides.lastMessageAt || now),
    updatedAt: now,
    customerId: overrides.customerId || overrides.customer_id || null,
  };
  await db.insert(conversations).values(chat);
  return chat;
}

export async function updateConversation(id, data) {
  const now = new Date();
  const dbData = { updatedAt: now };
  if (data.name !== undefined) dbData.name = data.name;
  if (data.type !== undefined) dbData.type = data.type;
  if (data.language !== undefined) dbData.language = data.language;
  if (data.status !== undefined) dbData.status = data.status;
  if (data.guestName !== undefined) dbData.guestName = data.guestName;
  if (data.checkinDate !== undefined) dbData.checkinDate = data.checkinDate;
  if (data.checkoutDate !== undefined) dbData.checkoutDate = data.checkoutDate;
  if (data.lastMessageAt !== undefined) dbData.lastMessageAt = data.lastMessageAt;
  if (data.customerId !== undefined) dbData.customerId = data.customerId;
  if (data.customer_id !== undefined) dbData.customerId = data.customer_id;

  const rows = await db.update(conversations)
    .set(dbData)
    .where(eq(conversations.id, id))
    .returning();
  return rows[0] || null;
}

export async function deleteConversation(id) {
  await db.delete(conversations).where(eq(conversations.id, id));
}

export async function touchConversation(id) {
  const now = new Date();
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
  if (!Array.isArray(newMessages) || newMessages.length === 0) return [];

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
    timestamp: toDate(m.timestamp),
    speech: m.speech || null,
    toolName: m.toolName || null,
    arguments: m.arguments || null,
    status: m.status || null,
    result: m.result || null,
    parentMessageId: m.parentMessageId || null,
    metadata: m.metadata || {},
    contentMasked: m.contentMasked || m.content_masked || null,
    contentHash: m.contentHash || m.content_hash || null,
  }));

  await db.insert(messages).values(rows);
  return rows;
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
    createdAt: toDate(data.createdAt),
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
    createdAt: toDate(data.createdAt),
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
    createdAt: toDate(data.createdAt),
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
    customerId: data.customerId || data.customer_id || null,
    createdAt: toDate(data.createdAt),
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
  if (data.customerId !== undefined) dbData.customerId = data.customerId;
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
    createdAt: toDate(data.createdAt),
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
    customerId: data.customerId || data.customer_id || null,
    date: data.date || null,
    dish: data.dish,
    numPeople: data.numPeople || data.num_people || null,
    status: data.status || 'confirmed',
    createdAt: toDate(data.createdAt),
  };
  await db.insert(lunchOrders).values(lo);
  return lo;
}

export async function updateLunchOrder(id, data) {
  const dbData = {};
  if (data.guestName !== undefined) dbData.guestName = data.guestName;
  if (data.customerId !== undefined) dbData.customerId = data.customerId;
  if (data.customer_id !== undefined) dbData.customerId = data.customer_id;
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

// ---- Customers ----

export async function listCustomers() {
  return db.select().from(customers).orderBy(desc(customers.createdAt));
}

export async function createCustomer(data) {
  const c = {
    id: data.id || uuidv4(),
    name: data.name,
    birthYear: data.birthYear || data.birth_year || null,
    nationality: data.nationality || null,
    phone: data.phone || null,
    idNumber: data.idNumber || data.id_number || null,
    createdAt: toDate(data.createdAt),
  };
  await db.insert(customers).values(c);
  return c;
}

export async function updateCustomer(id, data) {
  const dbData = {};
  if (data.name !== undefined) dbData.name = data.name;
  if (data.birthYear !== undefined) dbData.birthYear = data.birthYear;
  if (data.nationality !== undefined) dbData.nationality = data.nationality;
  if (data.phone !== undefined) dbData.phone = data.phone;
  if (data.idNumber !== undefined) dbData.idNumber = data.idNumber;
  const rows = await db.update(customers).set(dbData).where(eq(customers.id, id)).returning();
  return rows[0] || null;
}

export async function deleteCustomer(id) {
  await db.delete(customers).where(eq(customers.id, id));
}

export async function getCustomer(id) {
  const rows = await db.select().from(customers).where(eq(customers.id, id));
  return rows[0] || null;
}

export async function findCustomer(phone, idNumber) {
  const conditions = [];
  if (phone) conditions.push(eq(customers.phone, phone));
  if (idNumber) conditions.push(eq(customers.idNumber, idNumber));
  if (conditions.length === 0) return [];

  const rows = await db.select().from(customers)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions));
  return rows;
}

export async function findCustomers(filters = {}) {
  const conditions = [];
  const name = String(filters.name || '').trim();
  const phone = String(filters.phone || '').trim();
  const idNumber = String(filters.idNumber || filters.id_number || '').trim();

  if (name) {
    conditions.push(ilike(customers.name, `%${name}%`));
  }
  if (phone) {
    conditions.push(eq(customers.phone, phone));
  }
  if (idNumber) {
    conditions.push(eq(customers.idNumber, idNumber));
  }
  if (conditions.length === 0) return [];

  return db.select()
    .from(customers)
    .where(conditions.length === 1 ? conditions[0] : and(...conditions))
    .orderBy(desc(customers.createdAt));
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
    startedAt: toDate(data.startedAt || data.started_at),
    endedAt: data.endedAt || data.ended_at ? toDate(data.endedAt || data.ended_at) : null,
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
  if (data.endedAt !== undefined) dbData.endedAt = toDate(data.endedAt);
  if (data.ended_at !== undefined) dbData.endedAt = toDate(data.ended_at);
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
    createdAt: toDate(data.createdAt),
  };
  await db.insert(tourNotes).values(note);
  return note;
}

// ---- Tour Templates ----

export async function listTourTemplates() {
  return db.select().from(tourTemplates);
}

// ---- Memory Records ----

export async function insertMemoryRecords(records) {
  if (!records || records.length === 0) return [];

  const rows = records.map((r) => ({
    id: r.id || uuidv4(),
    conversationId: r.conversation_id,
    customerId: r.customer_id || null,
    parentId: r.parent_id || null,
    relatedEntityType: r.related_entity_type || null,
    relatedEntityId: r.related_entity_id || null,
    type: r.type,
    topic: r.topic || null,
    content: r.content,
    embedding: r.embedding || null,
    sourceMessageIds: r.source_message_ids || [],
    startTime: r.start_time ? toDate(r.start_time) : null,
    endTime: r.end_time ? toDate(r.end_time) : null,
    importanceScore: r.importance_score,
    confidence: r.confidence,
    status: r.status || 'unknown',
    dueAt: r.due_at ? toDate(r.due_at) : null,
    resolvedAt: r.resolved_at ? toDate(r.resolved_at) : null,
    resolvedBy: r.resolved_by || null,
    embeddingModel: r.embedding_model || null,
    contentHash: r.content_hash || null,
    metadata: r.metadata || {},
  }));

  return db.insert(memoryRecords).values(rows).returning();
}

export async function queryMemoryRecords(filters = {}) {
  const conditions = [];

  if (filters.customer_id) {
    conditions.push(eq(memoryRecords.customerId, filters.customer_id));
  }
  if (filters.conversation_id) {
    conditions.push(eq(memoryRecords.conversationId, filters.conversation_id));
  }
  if (filters.related_entity_type) {
    conditions.push(eq(memoryRecords.relatedEntityType, filters.related_entity_type));
  }
  if (filters.related_entity_id) {
    conditions.push(eq(memoryRecords.relatedEntityId, filters.related_entity_id));
  }
  if (filters.type) {
    conditions.push(eq(memoryRecords.type, filters.type));
  }
  if (filters.types && Array.isArray(filters.types) && filters.types.length > 0) {
    conditions.push(
      or(...filters.types.map((t) => eq(memoryRecords.type, t)))
    );
  }
  if (filters.parentIdIsNull) {
    conditions.push(isNull(memoryRecords.parentId));
  }
  if (filters.status && filters.status.length > 0) {
    conditions.push(
      or(...filters.status.map((s) => eq(memoryRecords.status, s)))
    );
  }
  if (filters.searchTerms && Array.isArray(filters.searchTerms) && filters.searchTerms.length > 0) {
    conditions.push(
      or(...filters.searchTerms.flatMap((term) => [
        ilike(memoryRecords.content, `%${term}%`),
        ilike(memoryRecords.topic, `%${term}%`),
      ]))
    );
  }
  if (filters.date_from) {
    conditions.push(
      gte(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt})`, toDate(filters.date_from))
    );
  }
  if (filters.date_to) {
    conditions.push(
      lte(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt})`, toDate(filters.date_to))
    );
  }

  let query = db.select().from(memoryRecords);
  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }
  query = query.orderBy(desc(memoryRecords.createdAt));

  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  return query;
}

export async function getRootSessionSummary(conversationId) {
  const rows = await db.select()
    .from(memoryRecords)
    .where(and(
      eq(memoryRecords.conversationId, conversationId),
      eq(memoryRecords.type, 'session_summary'),
      isNull(memoryRecords.parentId),
    ))
    .orderBy(desc(memoryRecords.createdAt))
    .limit(1);
  return rows[0] || null;
}

export async function getExistingMemoryHash(conversationId, type, contentHash) {
  const rows = await db.select({ id: memoryRecords.id })
    .from(memoryRecords)
    .where(and(
      eq(memoryRecords.conversationId, conversationId),
      eq(memoryRecords.type, type),
      eq(memoryRecords.contentHash, contentHash),
    ))
    .limit(1);
  return rows.length > 0;
}

export async function deleteMemoryRecordsByConversation(conversationId) {
  return db.delete(memoryRecords)
    .where(eq(memoryRecords.conversationId, conversationId));
}

export async function deleteMemoryRecordsByConversationType(type) {
  if (!type) return 0;

  const deleted = await db.delete(memoryRecords)
    .where(sql`${memoryRecords.conversationId} IN (
      SELECT ${conversations.id}
      FROM ${conversations}
      WHERE ${conversations.type} = ${type}
    )`)
    .returning({ id: memoryRecords.id });

  return deleted.length;
}

export async function updateMessageMasked(messageId, contentMasked, contentHash) {
  const { messages } = await import('../db/schema/messages.js');
  return db.update(messages)
    .set({ contentMasked, contentHash })
    .where(eq(messages.id, messageId));
}

// ---- RAG Audit Logs ----

export async function insertRagAuditLog(log) {
  const row = {
    id: log.id || uuidv4(),
    queryTextMasked: log.query_text_masked || null,
    queryHash: log.query_hash || null,
    filters: log.filters || {},
    returnedMemoryIds: log.returned_memory_ids || [],
    sourceMessageIds: log.source_message_ids || [],
    route: log.route || {},
    intent: log.intent || null,
    sensitiveFlag: log.sensitive_flag || false,
    latencyMs: log.latency_ms || null,
  };
  return db.insert(ragAuditLogs).values(row).returning();
}

// ---- RAG Evaluations ----

export async function insertRagEvaluation(evaluation) {
  const row = {
    id: evaluation.id || uuidv4(),
    queryHash: evaluation.query_hash,
    answer: evaluation.answer,
    faithfulness: evaluation.faithfulness,
    relevance: evaluation.relevance,
    completeness: evaluation.completeness,
    overallScore: evaluation.overall_score,
    hallucinationFlags: evaluation.hallucination_flags || [],
    retrievedParentIds: evaluation.retrieved_parent_ids || [],
    retrievedChildIds: evaluation.retrieved_child_ids || [],
    intent: evaluation.intent || null,
    latencyMs: evaluation.latency_ms || null,
  };
  return db.insert(ragEvaluations).values(row).returning();
}

// ---- Bulk seed / reset (for admin) ----

export async function seedAll({
  tours: tData,
  notes: nData,
  reminders: rData,
  rooms: rmData,
  marketTours: mtData,
  lunchOrders: loData,
  customers: cData,
  conversations: convData,
  messages: msgData,
  memoryRecords: memData,
  ragAuditLogs: auditData,
  dryRun = false,
}) {
  const idMaps = {
    customers: new Map(),
    conversations: new Map(),
    tours: new Map(),
    notes: new Map(),
    reminders: new Map(),
    rooms: new Map(),
    marketTours: new Map(),
    lunchOrders: new Map(),
    memoryRecords: new Map(),
    ragAuditLogs: new Map(),
  };

  const customerRows = (cData || []).map((c) => ({
    id: seedUuid(c.id, idMaps.customers),
    name: c.name,
    birthYear: c.birthYear || c.birth_year || null,
    nationality: c.nationality || null,
    phone: c.phone || null,
    idNumber: c.idNumber || c.id_number || null,
    createdAt: toDate(c.createdAt || c.created_at),
  })).filter((c) => c.name);

  const customerNames = customerRows.map((c) => ({
    id: c.id,
    name: normalizedName(c.name),
  })).filter((c) => c.name);

  function resolveCustomerId(data, nameKeys = []) {
    const explicit = mappedUuid(
      pick(data, ['customerId', 'customer_id', 'customer']),
      idMaps.customers,
    );
    if (explicit && customerRows.some((c) => c.id === explicit)) return explicit;

    const rawName = pick(data, nameKeys);
    const name = normalizedName(rawName);
    if (!name || name.length < 3) return null;

    const matches = customerNames.filter((c) =>
      c.name === name ||
      c.name.startsWith(`${name} `) ||
      name.startsWith(`${c.name} `)
    );
    return matches.length === 1 ? matches[0].id : null;
  }

  const conversationRows = (convData || []).map((conv) => {
    const guest = conv.guest || {};
    const now = conv.createdAt || conv.created_at || new Date();
    return {
      id: seedUuid(conv.id, idMaps.conversations),
      name: conv.name || 'New Chat',
      type: conv.type || 'translation',
      language: conv.language || null,
      status: conv.status || 'active',
      guestName: conv.guestName || conv.guest_name || guest.name || null,
      checkinDate: conv.checkinDate || conv.checkin_date || null,
      checkoutDate: conv.checkoutDate || conv.checkout_date || null,
      createdAt: toDate(now),
      lastMessageAt: toDate(conv.lastMessageAt || conv.last_message_at || now),
      updatedAt: toDate(conv.updatedAt || conv.updated_at || conv.lastMessageAt || conv.last_message_at || now),
      customerId: resolveCustomerId({ ...conv, guestName: conv.guestName || conv.guest_name || guest.name }, ['customerName', 'customer_name', 'guestName', 'guest_name']),
    };
  });

  const conversationIds = new Set(conversationRows.map((c) => c.id));
  const rawMessageIdMaps = new Map();
  const messageRows = [];
  for (const [idx, msg] of (msgData || []).entries()) {
    const conversationId = mappedUuid(
      pick(msg, ['conversationId', 'conversation_id', 'chatId', 'chat_id']),
      idMaps.conversations,
    );
    if (!conversationId || !conversationIds.has(conversationId)) continue;

    const speaker = msg.speaker;
    const displayText = msg.displayText || msg.display_text;
    if (!speaker || !displayText) continue;

    const rawId = String(msg.id || `message-${idx}`);
    if (!rawMessageIdMaps.has(conversationId)) rawMessageIdMaps.set(conversationId, new Map());
    const messageId = `${conversationId}:${rawId}`;
    rawMessageIdMaps.get(conversationId).set(rawId, messageId);

    messageRows.push({
      id: messageId,
      conversationId,
      sequenceIndex: msg.sequenceIndex ?? msg.sequence_index ?? idx,
      speaker,
      displayText,
      language: msg.language || null,
      timestamp: toDate(msg.timestamp),
      speech: msg.speech || null,
      toolName: msg.toolName || msg.tool_name || null,
      arguments: msg.arguments || null,
      status: msg.status || null,
      result: msg.result || null,
      parentMessageId: msg.parentMessageId || msg.parent_message_id || null,
      metadata: msg.metadata || {},
      contentMasked: msg.contentMasked || msg.content_masked || null,
      contentHash: msg.contentHash || msg.content_hash || null,
    });
  }

  for (const msg of messageRows) {
    if (!msg.parentMessageId) continue;
    const rawMap = rawMessageIdMaps.get(msg.conversationId);
    msg.parentMessageId = rawMap?.get(String(msg.parentMessageId)) || msg.parentMessageId;
  }

  const tourRows = (tData || []).map((t) => ({
    id: seedUuid(t.id, idMaps.tours),
    tourName: t.tourName || t.tour_name,
    date: t.date || null,
    time: t.time || null,
    numGuests: t.numGuests || t.num_guests || null,
    status: t.status || 'pending',
    createdAt: toDate(t.createdAt || t.created_at),
  })).filter((t) => t.tourName);

  const noteRows = (nData || []).map((n) => ({
    id: seedUuid(n.id, idMaps.notes),
    guestId: n.guestId || n.guest_id || null,
    category: n.category || null,
    content: n.content,
    createdAt: toDate(n.createdAt || n.created_at),
  })).filter((n) => n.content);

  const reminderRows = (rData || []).map((r) => ({
    id: seedUuid(r.id, idMaps.reminders),
    task: r.task,
    time: r.time || null,
    channel: r.channel || 'popup',
    status: r.status || 'active',
    createdAt: toDate(r.createdAt || r.created_at),
  })).filter((r) => r.task);

  const roomRows = (rmData || []).map((r) => ({
    id: seedUuid(r.id, idMaps.rooms),
    guestName: r.guestName || r.guest_name,
    roomType: r.roomType || r.room_type,
    checkIn: r.checkIn || r.check_in || null,
    checkOut: r.checkOut || r.check_out || null,
    status: r.status || 'confirmed',
    customerId: resolveCustomerId(r, ['customerName', 'customer_name', 'guestName', 'guest_name']),
    createdAt: toDate(r.createdAt || r.created_at),
  })).filter((r) => r.guestName && r.roomType);

  const marketTourRows = (mtData || []).map((m) => ({
    id: seedUuid(m.id, idMaps.marketTours),
    marketName: m.marketName || m.market_name,
    date: m.date || null,
    time: m.time || null,
    numGuests: m.numGuests || m.num_guests || null,
    status: m.status || 'confirmed',
    createdAt: toDate(m.createdAt || m.created_at),
  })).filter((m) => m.marketName);

  const lunchOrderRows = (loData || []).map((l) => ({
    id: seedUuid(l.id, idMaps.lunchOrders),
    guestName: l.guestName || l.guest_name,
    customerId: resolveCustomerId(l, ['customerName', 'customer_name', 'guestName', 'guest_name']),
    date: l.date || null,
    dish: l.dish,
    numPeople: l.numPeople || l.num_people || null,
    status: l.status || 'confirmed',
    createdAt: toDate(l.createdAt || l.created_at),
  })).filter((l) => l.guestName && l.dish);

  const memoryRows = (memData || []).map((r) => {
    const conversationId = mappedUuid(r.conversationId || r.conversation_id, idMaps.conversations);
    return {
      id: seedUuid(r.id, idMaps.memoryRecords),
      conversationId,
      customerId: resolveCustomerId(r, ['customerName', 'customer_name', 'guestName', 'guest_name']),
      relatedEntityType: r.relatedEntityType || r.related_entity_type || null,
      relatedEntityId: r.relatedEntityId || r.related_entity_id || null,
      type: r.type,
      topic: r.topic || null,
      content: r.content,
      embedding: r.embedding || null,
      sourceMessageIds: (r.sourceMessageIds || r.source_message_ids || [])
        .map((id) => rawMessageIdMaps.get(conversationId)?.get(String(id)) || id),
      startTime: r.startTime || r.start_time ? toDate(r.startTime || r.start_time) : null,
      endTime: r.endTime || r.end_time ? toDate(r.endTime || r.end_time) : null,
      importanceScore: r.importanceScore ?? r.importance_score ?? null,
      confidence: r.confidence ?? null,
      status: r.status || 'unknown',
      dueAt: r.dueAt || r.due_at ? toDate(r.dueAt || r.due_at) : null,
      resolvedAt: r.resolvedAt || r.resolved_at ? toDate(r.resolvedAt || r.resolved_at) : null,
      resolvedBy: r.resolvedBy || r.resolved_by || null,
      embeddingModel: r.embeddingModel || r.embedding_model || null,
      contentHash: r.contentHash || r.content_hash || null,
      metadata: r.metadata || {},
    };
  }).filter((r) => r.conversationId && conversationIds.has(r.conversationId) && r.type && r.content);

  const auditRows = (auditData || []).map((log) => ({
    id: seedUuid(log.id, idMaps.ragAuditLogs),
    queryTextMasked: log.queryTextMasked || log.query_text_masked || null,
    queryHash: log.queryHash || log.query_hash || null,
    filters: log.filters || {},
    returnedMemoryIds: log.returnedMemoryIds || log.returned_memory_ids || [],
    sourceMessageIds: log.sourceMessageIds || log.source_message_ids || [],
    route: log.route || {},
    intent: log.intent || null,
    sensitiveFlag: log.sensitiveFlag ?? log.sensitive_flag ?? false,
    latencyMs: log.latencyMs ?? log.latency_ms ?? null,
  }));

  const result = {
    customers: customerRows.length,
    conversations: conversationRows.length,
    messages: messageRows.length,
    memoryRecords: memoryRows.length,
    tours: tourRows.length,
    notes: noteRows.length,
    reminders: reminderRows.length,
    rooms: roomRows.length,
    marketTours: marketTourRows.length,
    lunchOrders: lunchOrderRows.length,
    ragAuditLogs: auditRows.length,
  };

  if (dryRun) return result;

  await db.transaction(async (tx) => {
    await tx.delete(ragAuditLogs);
    await tx.delete(memoryRecords);
    await tx.delete(messages);
    await tx.delete(conversations);
    await tx.delete(rooms);
    await tx.delete(tours);
    await tx.delete(notes);
    await tx.delete(reminders);
    await tx.delete(marketTours);
    await tx.delete(lunchOrders);
    await tx.delete(customers);

    if (customerRows.length) await tx.insert(customers).values(customerRows);
    if (conversationRows.length) await tx.insert(conversations).values(conversationRows);
    if (messageRows.length) await tx.insert(messages).values(messageRows);
    if (memoryRows.length) await tx.insert(memoryRecords).values(memoryRows);
    if (tourRows.length) await tx.insert(tours).values(tourRows);
    if (noteRows.length) await tx.insert(notes).values(noteRows);
    if (reminderRows.length) await tx.insert(reminders).values(reminderRows);
    if (roomRows.length) await tx.insert(rooms).values(roomRows);
    if (marketTourRows.length) await tx.insert(marketTours).values(marketTourRows);
    if (lunchOrderRows.length) await tx.insert(lunchOrders).values(lunchOrderRows);
    if (auditRows.length) await tx.insert(ragAuditLogs).values(auditRows);
  });

  return result;
}
