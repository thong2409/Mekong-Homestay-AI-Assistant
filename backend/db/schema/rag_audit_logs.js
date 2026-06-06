import { pgTable, uuid, text, integer, boolean, timestamp, jsonb } from 'drizzle-orm/pg-core';

export const ragAuditLogs = pgTable('rag_audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  queryTextMasked: text('query_text_masked'),
  queryHash: text('query_hash'),
  filters: jsonb('filters').default({}),
  returnedMemoryIds: jsonb('returned_memory_ids').default([]),
  sourceMessageIds: jsonb('source_message_ids').default([]),
  route: jsonb('route').default({}),
  intent: text('intent'),
  sensitiveFlag: boolean('sensitive_flag').default(false),
  latencyMs: integer('latency_ms'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});
