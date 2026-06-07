import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { actionsRouter } from './actions.js';

let server;
let baseUrl;
const DATA_DIR = path.join(process.cwd(), 'data');

beforeEach(() => {
  ['tours.json', 'notes.json', 'reminders.json', 'rooms.json', 'market_tours.json', 'lunch_orders.json'].forEach((f) => {
    const fp = path.join(DATA_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    if (fs.existsSync(fp + '.bak')) fs.unlinkSync(fp + '.bak');
  });
});

beforeAll(() => {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/actions/confirm', actionsRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

describe('POST /api/actions/confirm', () => {
  it('returns 400 when toolName is missing', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arguments: {} }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when arguments is missing', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolName: 'book_boat_tour' }),
    });
    expect(res.status).toBe(400);
  });

  it('executes a valid book_boat_tour action', async () => {
    // First create a customer
    const custRes = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'find_or_create_customer',
        arguments: { name: 'Test Khach Tour', phone: '0900000001', id_number: '000000000001' },
      }),
    });
    const custBody = await custRes.json();
    const customerId = custBody.data.id;

    // Then book tour with customer_id
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_boat_tour',
        arguments: { customer_id: customerId, tour_name: 'Cồn Sơn', date: '2026-06-03', time: '07:00', num_guests: 2 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.tour_name).toBe('Cồn Sơn');
    expect(body.savedItem.status).toBe('pending');
    expect(body.savedItem.id).toBeDefined();
  });

  it('executes a valid add_guest_note action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'add_guest_note',
        arguments: { category: 'so_thich', content: 'Thích ăn cay' },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('executes a valid book_room action', async () => {
    // First create a customer
    const custRes = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'find_or_create_customer',
        arguments: { name: 'Test Khach Room', phone: '0900000002', id_number: '000000000002' },
      }),
    });
    const custBody = await custRes.json();
    const customerId = custBody.data.id;

    // Then book room with customer_id
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_room',
        arguments: { customer_id: customerId, room_type: 'phòng đơn', check_in: '2026-06-20', check_out: '2026-06-22' },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    // guest_name is now derived from customer name
    expect(body.savedItem.guest_name).toBe('Test Khach Room');
    expect(body.savedItem.room_type).toBe('phòng đơn');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });

  it('executes a valid book_market_tour action', async () => {
    // First create a customer
    const custRes = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'find_or_create_customer',
        arguments: { name: 'Test Khach Market', phone: '0900000003', id_number: '000000000003' },
      }),
    });
    const custBody = await custRes.json();
    const customerId = custBody.data.id;

    // Then book market tour with customer_id
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'book_market_tour',
        arguments: { customer_id: customerId, market_name: 'Chợ nổi Cái Răng', date: '2026-06-21', time: '05:00', num_guests: 3 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.market_name).toBe('Chợ nổi Cái Răng');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });

  it('executes a valid order_lunch action', async () => {
    const res = await fetch(`${baseUrl}/api/actions/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolName: 'order_lunch',
        arguments: { guest_name: 'Chị Lan', date: '2026-06-20', dish: 'bánh xèo', num_people: 2 },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.savedItem.dish).toBe('bánh xèo');
    expect(body.savedItem.status).toBe('confirmed');
    expect(body.savedItem.id).toBeDefined();
  });
});
