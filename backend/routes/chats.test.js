import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { chatsRouter } from './chats.js';

let server;
let baseUrl;
const DATA_DIR = path.join(process.cwd(), 'data');

beforeEach(() => {
  // Clean test data
  const chatsDir = path.join(DATA_DIR, 'chats');
  if (fs.existsSync(chatsDir)) {
    fs.rmSync(chatsDir, { recursive: true, force: true });
  }
});

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/chats', chatsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('GET /api/chats', () => {
  it('returns empty array when no chats exist', async () => {
    const res = await fetch(`${baseUrl}/api/chats`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it('returns chat list sorted by lastMessageAt desc', async () => {
    // Create two chats first
    const c1 = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    await c1.json();

    await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await fetch(`${baseUrl}/api/chats`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.length).toBe(2);
    // Most recent first
    expect(new Date(body[0].lastMessageAt).getTime())
      .toBeGreaterThanOrEqual(new Date(body[1].lastMessageAt).getTime());
  });
});

describe('POST /api/chats', () => {
  it('creates a new chat with expected shape', async () => {
    const res = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBeDefined();
    expect(typeof body.id).toBe('string');
    expect(body.name).toBe('New Chat');
    expect(body.createdAt).toBeDefined();
    expect(body.lastMessageAt).toBeDefined();
  });

  it('creates the chat messages file on disk', async () => {
    const res = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await res.json();
    const msgPath = path.join(DATA_DIR, 'chats', `chat-${chat.id}.json`);
    expect(fs.existsSync(msgPath)).toBe(true);
    const messages = JSON.parse(fs.readFileSync(msgPath, 'utf-8'));
    expect(messages).toEqual([]);
  });
});

describe('GET /api/chats/:id', () => {
  it('returns 404 for non-existent chat', async () => {
    const res = await fetch(`${baseUrl}/api/chats/nonexistent-id`);
    expect(res.status).toBe(404);
  });

  it('returns messages for an existing chat', async () => {
    // Create a chat first
    const cRes = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await cRes.json();

    const res = await fetch(`${baseUrl}/api/chats/${chat.id}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it('returns 404 when chat file is missing but index entry exists', async () => {
    // Manually create an index entry pointing to a missing file
    const chatsDir = path.join(DATA_DIR, 'chats');
    fs.mkdirSync(chatsDir, { recursive: true });
    const fakeId = 'deadbeef-0000-0000-0000-000000000000';
    fs.writeFileSync(
      path.join(chatsDir, 'index.json'),
      JSON.stringify([{
        id: fakeId,
        name: 'Ghost',
        createdAt: new Date().toISOString(),
        lastMessageAt: new Date().toISOString(),
      }])
    );

    const res = await fetch(`${baseUrl}/api/chats/${fakeId}`);
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/chats/:id', () => {
  it('returns 204 for non-existent chat (idempotent)', async () => {
    const res = await fetch(`${baseUrl}/api/chats/nonexistent-id`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(204);
  });

  it('deletes an existing chat and its messages', async () => {
    // Create a chat first
    const cRes = await fetch(`${baseUrl}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const chat = await cRes.json();

    // Create a .bak file to verify it is also cleaned up (I3)
    const msgPath = path.join(DATA_DIR, 'chats', `chat-${chat.id}.json`);
    const bakPath = msgPath + '.bak';
    fs.writeFileSync(bakPath, '[]');

    const res = await fetch(`${baseUrl}/api/chats/${chat.id}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(204);

    // Verify removed from index
    const listRes = await fetch(`${baseUrl}/api/chats`);
    const list = await listRes.json();
    expect(list.find((c) => c.id === chat.id)).toBeUndefined();

    // Verify files deleted (main file and .bak)
    expect(fs.existsSync(msgPath)).toBe(false);
    expect(fs.existsSync(bakPath)).toBe(false);
  });
});
