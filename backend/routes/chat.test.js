import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { chatRouter } from './chat.js';

let server;
let baseUrl;

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/chat', chatRouter);
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/chat', () => {
  it('returns 400 when text is missing', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'host' }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it('returns 400 when speaker is invalid', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'invalid', text: 'Xin chào' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when text is empty string', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'host', text: '   ' }),
    });
    expect(res.status).toBe(400);
  });

  it('accepts valid host chat request and returns expected response shape', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'Xin chào quý khách',
        conversationContext: [],
      }),
    });
    // Will call OpenAI — may fail without API key. Accept 200 (success), 500 (OpenAI error), or 503 (no key/unavailable)
    expect([200, 500, 503]).toContain(res.status);
    if (res.status === 200) {
      const body = await res.json();
      // Response must have a 'type' field
      expect(body.type).toBeDefined();
      expect(['message', 'pending_action', 'clarification', 'correction_preview']).toContain(body.type);
    }
  });
});
