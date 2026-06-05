import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  roomType: text('room_type').notNull(),
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  status: text('status').default('confirmed'),
  customerId: uuid('customer_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
