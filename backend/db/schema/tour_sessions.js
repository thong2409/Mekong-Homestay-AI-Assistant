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
