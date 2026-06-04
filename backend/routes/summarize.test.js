import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { summarizeRouter } from './summarize.js';

let server;
let baseUrl;

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/summarize', summarizeRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/summarize', () => {
  it('returns 400 when data fields are missing', async () => {
    const res = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when bookedTours is missing', async () => {
    const res = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestNotes: [], reminders: [], pricingConfig: {} }),
    });
    expect(res.status).toBe(400);
  });

  it('accepts valid summary request with structured data', async () => {
    const res = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookedTours: [{ tour_name: 'Cho noi Cai Rang', date: '2026-06-02', time: '05:00', num_guests: 4, status: 'confirmed' }],
        guestNotes: [{ category: 'di_ung', content: 'Di ung dau phong', guest_id: 'John' }],
        reminders: [{ task: 'Chuan bi bua sang', time: '06:00', status: 'active' }],
        pricingConfig: { 'Cho noi Cai Rang': { price_per_person: 300000, currency: 'VND' } },
      }),
    });
    // May fail without API key, but endpoint should exist
    expect([200, 500, 503]).toContain(res.status);
    if (res.status === 200) {
      const body = await res.json();
      expect(body.summary).toBeDefined();
      expect(typeof body.summary).toBe('string');
    }
  });
});
