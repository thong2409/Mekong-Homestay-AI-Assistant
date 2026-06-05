import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const marketTours = pgTable('market_tours', {
  id: uuid('id').primaryKey(),
  marketName: text('market_name').notNull(),
  date: text('date'),
  time: text('time'),
  numGuests: integer('num_guests'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
