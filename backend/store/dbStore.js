import { eq, and, or, desc, gte, lte } from 'drizzle-orm';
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
  customers,
  memoryRecords,
  ragAuditLogs,
} from '../db/schema/index.js';

// Helper: ensure value is a Date object (Drizzle timestamp columns require Date, not string)
function toDate(value) {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  return new Date(value);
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
  }));

  await db.insert(messages).values(rows);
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
  if (filters.status && filters.status.length > 0) {
    conditions.push(
      or(...filters.status.map((s) => eq(memoryRecords.status, s)))
    );
  }
  if (filters.date_from) {
    conditions.push(
      gte(memoryRecords.startTime || memoryRecords.createdAt, toDate(filters.date_from))
    );
  }
  if (filters.date_to) {
    conditions.push(
      lte(memoryRecords.startTime || memoryRecords.createdAt, toDate(filters.date_to))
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

// ---- Bulk seed / reset (for admin) ----

export async function seedAll({ tours: tData, notes: nData, reminders: rData, rooms: rmData, marketTours: mtData, lunchOrders: loData, customers: cData }) {
  await db.delete(messages);
  await db.delete(conversations);
  await db.delete(tours);
  await db.delete(notes);
  await db.delete(reminders);
  await db.delete(rooms);
  await db.delete(marketTours);
  await db.delete(lunchOrders);
  await db.delete(customers);

  for (const t of (tData || [])) await createTour(t);
  for (const n of (nData || [])) await createNote(n);
  for (const r of (rData || [])) await createReminder(r);
  for (const r of (rmData || [])) await createRoom(r);
  for (const m of (mtData || [])) await createMarketTour(m);
  for (const l of (loData || [])) await createLunchOrder(l);
  for (const c of (cData || [])) await createCustomer(c);

  return {
    tours: tData?.length || 0,
    notes: nData?.length || 0,
    reminders: rData?.length || 0,
    rooms: rmData?.length || 0,
    marketTours: mtData?.length || 0,
    lunchOrders: loData?.length || 0,
    customers: cData?.length || 0,
  };
}
