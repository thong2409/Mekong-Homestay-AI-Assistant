import { pgTable, uuid, text, real, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core';
import { conversations } from './conversations.js';
import { customers } from './customers.js';

const vector = customType({
  dataType: (config) => `vector(${config?.dimensions || 384})`,
});

export const memoryRecords = pgTable('memory_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  relatedEntityType: text('related_entity_type'),
  relatedEntityId: text('related_entity_id'),
  type: text('type').notNull(),
  topic: text('topic'),
  content: text('content').notNull(),
  embedding: vector('embedding', { dimensions: 384 }),
  sourceMessageIds: jsonb('source_message_ids').default([]),
  startTime: timestamp('start_time', { withTimezone: true }),
  endTime: timestamp('end_time', { withTimezone: true }),
  importanceScore: real('importance_score'),
  confidence: real('confidence'),
  status: text('status').default('unknown'),
  dueAt: timestamp('due_at', { withTimezone: true }),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolvedBy: text('resolved_by'),
  embeddingModel: text('embedding_model'),
  contentHash: text('content_hash'),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
