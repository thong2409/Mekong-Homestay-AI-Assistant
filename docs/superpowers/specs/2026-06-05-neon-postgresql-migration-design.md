# Neon PostgreSQL Migration Design

**Date**: 2026-06-05
**Status**: Approved

## Summary

Switch the application's database connection from a local Docker PostgreSQL instance to a Neon serverless PostgreSQL database.

## Current State

- PostgreSQL 17 running locally via Docker (`pgvector/pgvector:pg17`)
- Drizzle ORM with `postgres` (Postgres.js) driver
- Connection string in root `.env`: `DATABASE_URL=postgresql://mekong:mekong_dev_password@localhost:5432/mekong_homestay`
- 2 drizzle-kit migrations ready to apply

## Target State

- Neon PostgreSQL in `ap-southeast-1` region
- Connection via Neon pooler endpoint (PgBouncer)
- All existing data and schema work identically

## Changes

### 1. `backend/db/index.js` — Add `prepare: false`

Neon's pooler (PgBouncer in transaction mode) does not support prepared statements. Add `prepare: false` to the Postgres.js client config.

### 2. `backend/db/migrate.js` — Add `prepare: false`

Same change for the migration runner.

### 3. Root `.env` — Update `DATABASE_URL`

Replace localhost URL with Neon connection string. Strip `channel_binding=require` (unsupported by Postgres.js).

### 4. `docker-compose.yml` — Remove

Delete entirely since the local DB is no longer needed.

### 5. Migration execution

Run `npm run db:migrate` to apply existing migrations to Neon. Run `migrate-json-to-pg.js` if JSON seed data is needed.

## Risk: pgvector extension

The `messages.embedding` column uses `vector(1536)`. Neon supports pgvector but the extension must be enabled:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

If `drizzle-kit migrate` fails on the vector column, run this first against the Neon database.

## Files Not Changed

- All Drizzle ORM schemas (`backend/db/schema/*.js`)
- All store functions (`backend/store/dbStore.js`)
- All route handlers
- `backend/drizzle.config.js`
- Frontend code
