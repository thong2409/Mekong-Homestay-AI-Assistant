import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const tourNotes = pgTable('tour_notes', {
  id: text('id').primaryKey(),
  tourSessionId: text('tour_session_id'),
  type: text('type'),
  content: text('content').notNull(),
  guestId: text('guest_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
