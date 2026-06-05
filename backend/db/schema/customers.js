import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  birthYear: text('birth_year'),
  nationality: text('nationality'),
  phone: text('phone'),
  idNumber: text('id_number'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
