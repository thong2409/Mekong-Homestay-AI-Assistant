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
