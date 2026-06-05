import { pgTable, text, date, timestamp, primaryKey } from 'drizzle-orm/pg-core';

export const guests = pgTable('guests', {
  guestName: text('guest_name').notNull(),
  checkinDate: date('checkin_date').notNull(),
  checkoutDate: date('checkout_date').notNull(),
  from: text('from'),
  trait: text('trait'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.guestName, table.checkinDate, table.checkoutDate] }),
}));
