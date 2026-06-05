import { pgTable, text, jsonb } from 'drizzle-orm/pg-core';

export const tourTemplates = pgTable('tour_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  stops: jsonb('stops').default([]),
});
