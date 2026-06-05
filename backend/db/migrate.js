import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env') });

import postgres from 'postgres';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';

// Neon pooler (PgBouncer) doesn't support prepared statements
const dbUrl = (process.env.DATABASE_URL || '').replace(/&channel_binding=require/, '');

const client = postgres(dbUrl, { max: 1, prepare: false });
const db = drizzle(client);

async function runMigrations() {
  await migrate(db, { migrationsFolder: './migrations' });
  console.log('Migrations complete');
  await client.end();
  process.exit(0);
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
