import { config } from 'dotenv';
config({ path: '../.env' });
import fs from 'fs';
import path from 'path';
import { db } from '../db/index.js';
import {
  guests,
  conversations,
  messages,
  tours,
  notes,
  reminders,
  rooms,
  marketTours,
  lunchOrders,
  tourSessions,
  tourNotes,
  tourTemplates,
} from '../db/schema/index.js';

const DATA_DIR = path.join(process.cwd(), '..', 'data');

function readJsonFile(relativePath) {
  const filePath = path.join(DATA_DIR, relativePath);
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf-8');
    return raw.trim() ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn(`Could not read ${filePath}: ${err.message}`);
    return [];
  }
}

async function migrate() {
  console.log('Starting JSON → PostgreSQL migration...\n');

  // 1. Migrate operations data
  const tables = [
    { name: 'tours', file: 'tours.json' },
    { name: 'notes', file: 'notes.json' },
    { name: 'reminders', file: 'reminders.json' },
    { name: 'rooms', file: 'rooms.json' },
    { name: 'market_tours', file: 'market_tours.json' },
    { name: 'lunch_orders', file: 'lunch_orders.json' },
    { name: 'tour_sessions', file: 'tour_sessions.json' },
    { name: 'tour_notes', file: 'tour_notes.json' },
    { name: 'tour_templates', file: 'tour_templates.json' },
  ];

  const schemaMap = {
    tours, notes, reminders, rooms,
    market_tours: marketTours,
    lunch_orders: lunchOrders,
    tour_sessions: tourSessions,
    tour_notes: tourNotes,
    tour_templates: tourTemplates,
  };

  for (const { name, file } of tables) {
    const data = readJsonFile(file);
    if (data.length === 0) {
      console.log(`  ${name}: 0 records (empty or missing)`);
      continue;
    }

    // Map JSON keys (snake_case or camelCase) to camelCase Drizzle JS property names
    // and convert ISO date strings to Date objects for timestamp columns
    const mapped = data.map((item) => {
      const row = {};
      for (const [key, value] of Object.entries(item)) {
        const dbKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        row[dbKey] = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
          ? new Date(value)
          : value;
      }
      return row;
    });

    for (const row of mapped) {
      try {
        await db.insert(schemaMap[name]).values(row).onConflictDoNothing();
      } catch (err) {
        console.warn(`  Error inserting into ${name}: ${err.message}`);
      }
    }
    console.log(`  ${name}: ${mapped.length} records migrated`);
  }

  // 2. Migrate conversations from chats/index.json
  const chatIndex = readJsonFile('chats/index.json');
  if (chatIndex.length > 0) {
    for (const chat of chatIndex) {
      const convData = {
        id: chat.id,
        name: chat.name || 'New Chat',
        type: chat.type || 'translation',
        status: 'active',
        createdAt: new Date(chat.createdAt),
        lastMessageAt: new Date(chat.lastMessageAt),
        updatedAt: new Date(chat.lastModifiedAt || chat.lastMessageAt),
      };

      if (chat.guest?.name) {
        convData.guestName = chat.guest.name;
        try {
          await db.insert(guests).values({
            guestName: chat.guest.name,
            checkinDate: '2000-01-01',
            checkoutDate: '2000-01-01',
            from: chat.guest.from || null,
            trait: chat.guest.trait || null,
          }).onConflictDoNothing();
        } catch (e) { /* ignore duplicate */ }
      }

      try {
        await db.insert(conversations).values(convData).onConflictDoNothing();
      } catch (err) {
        console.warn(`  Error inserting conversation ${chat.id}: ${err.message}`);
        continue;
      }

      // 3. Migrate messages for this conversation
      const chatFile = `chats/chat-${chat.id}.json`;
      const msgs = readJsonFile(chatFile);
      if (msgs.length > 0) {
        let seq = 0;
        for (const msg of msgs) {
          try {
            await db.insert(messages).values({
              id: msg.id,
              conversationId: chat.id,
              sequenceIndex: seq++,
              speaker: msg.speaker,
              displayText: msg.displayText,
              language: msg.language || null,
              timestamp: new Date(msg.timestamp),
              speech: msg.speech || null,
              toolName: msg.toolName || null,
              arguments: msg.arguments || null,
              status: msg.status || null,
              result: msg.result || null,
              metadata: {},
            });
          } catch (err) {
            console.warn(`  Error inserting message ${msg.id}: ${err.message}`);
          }
        }
      }
      console.log(`  conversation ${chat.id}: ${msgs.length} messages migrated`);
    }
    console.log(`  conversations: ${chatIndex.length} records migrated`);
  }

  console.log('\nMigration complete!');
}

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
