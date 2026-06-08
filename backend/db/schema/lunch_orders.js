import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const lunchOrders = pgTable('lunch_orders', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  customerId: uuid('customer_id'),
  date: text('date'),
  dish: text('dish').notNull(),
  numPeople: integer('num_people'),
  status: text('status').default('confirmed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
