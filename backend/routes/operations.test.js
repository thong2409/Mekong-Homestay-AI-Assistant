import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { operationsRouter } from './operations.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

let server;
let baseUrl;

beforeEach(() => {
  ['rooms.json', 'market_tours.json', 'lunch_orders.json'].forEach((f) => {
    const fp = path.join(DATA_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    if (fs.existsSync(fp + '.bak')) fs.unlinkSync(fp + '.bak');
  });
});

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api', operationsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

// --- Rooms ---

describe('Rooms CRUD', () => {
  it('POST /api/rooms creates a room', async () => {
    const res = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi', check_in: '2026-06-01', check_out: '2026-06-03' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.guest_name).toBe('Chị Thư');
    expect(body.room_type).toBe('phòng đôi');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/rooms returns 400 when guest_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_type: 'phòng đôi' }),
    });
    expect(res.status).toBe(400);
  });

  it('GET /api/rooms returns all rooms', async () => {
    await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const res = await fetch(`${baseUrl}/api/rooms`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.length).toBe(1);
  });

  it('PUT /api/rooms/:id updates a room', async () => {
    const create = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/rooms/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư (đã sửa)', room_type: 'phòng VIP' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.guest_name).toBe('Chị Thư (đã sửa)');
    expect(body.room_type).toBe('phòng VIP');
  });

  it('PUT /api/rooms/:id returns 404 for unknown id', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/nonexistent-id`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'X' }),
    });
    expect(res.status).toBe(404);
  });

  it('DELETE /api/rooms/:id deletes a room', async () => {
    const create = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Thư', room_type: 'phòng đôi' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/rooms/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);

    const getRes = await fetch(`${baseUrl}/api/rooms`);
    const list = await getRes.json();
    expect(list.length).toBe(0);
  });

  it('DELETE /api/rooms/:id returns 404 for unknown id', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/nonexistent-id`, { method: 'DELETE' });
    expect(res.status).toBe(404);
  });
});

// --- Market Tours ---

describe('Market Tours CRUD', () => {
  it('POST /api/market_tours creates a market tour', async () => {
    const res = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng', date: '2026-06-20', time: '05:00', num_guests: 3 }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.market_name).toBe('Chợ nổi Cái Răng');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/market_tours returns 400 when market_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-06-20' }),
    });
    expect(res.status).toBe(400);
  });

  it('PUT /api/market_tours/:id updates a market tour', async () => {
    const create = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/market_tours/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ num_guests: 5 }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.num_guests).toBe(5);
  });

  it('DELETE /api/market_tours/:id deletes a market tour', async () => {
    const create = await fetch(`${baseUrl}/api/market_tours`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ market_name: 'Chợ nổi Cái Răng' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/market_tours/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });
});

// --- Lunch Orders ---

describe('Lunch Orders CRUD', () => {
  it('POST /api/lunch_orders creates a lunch order', async () => {
    const res = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo', date: '2026-06-20', num_people: 2 }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.dish).toBe('bánh xèo');
    expect(body.status).toBe('confirmed');
    expect(body.id).toBeDefined();
  });

  it('POST /api/lunch_orders returns 400 when guest_name is missing', async () => {
    const res = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish: 'bánh xèo' }),
    });
    expect(res.status).toBe(400);
  });

  it('PUT /api/lunch_orders/:id updates a lunch order', async () => {
    const create = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/lunch_orders/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish: 'bún cá' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.dish).toBe('bún cá');
  });

  it('DELETE /api/lunch_orders/:id deletes a lunch order', async () => {
    const create = await fetch(`${baseUrl}/api/lunch_orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Chị Lan', dish: 'bánh xèo' }),
    });
    const created = await create.json();

    const res = await fetch(`${baseUrl}/api/lunch_orders/${created.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });
});
