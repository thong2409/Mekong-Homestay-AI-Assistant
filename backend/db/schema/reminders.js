import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const reminders = pgTable('reminders', {
  id: uuid('id').primaryKey(),
  task: text('task').notNull(),
  time: text('time'),
  channel: text('channel').default('popup'),
  status: text('status').default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
