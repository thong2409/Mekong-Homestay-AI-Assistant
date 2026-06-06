import { pgTable, uuid, text, date, timestamp } from 'drizzle-orm/pg-core';
import { customers } from './customers.js';

export const conversations = pgTable('conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  guestName: text('guest_name'),
  checkinDate: date('checkin_date'),
  checkoutDate: date('checkout_date'),
  name: text('name').notNull().default('New Chat'),
  type: text('type').notNull().default('translation'),
  language: text('language'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
});
