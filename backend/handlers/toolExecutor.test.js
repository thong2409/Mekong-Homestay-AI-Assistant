import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { executeAction, generateConfirmationText } from './toolExecutor.js';
import { writeJSON } from '../store/jsonStore.js';

const DATA_DIR = path.join(process.cwd(), 'data');

beforeEach(() => {
  // Ensure clean test data files
  const files = ['tours.json', 'notes.json', 'reminders.json', 'rooms.json', 'market_tours.json', 'lunch_orders.json'];
  files.forEach((f) => {
    const fp = path.join(DATA_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    if (fs.existsSync(fp + '.bak')) fs.unlinkSync(fp + '.bak');
  });
});

describe('executeAction', () => {
  it('executes book_boat_tour and writes to tours.json with required fields', () => {
    const result = executeAction('book_boat_tour', {
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.tour_name).toBe('Chợ nổi Cái Răng');
    expect(result.savedItem.status).toBe('pending');
    expect(result.savedItem.id).toBeDefined();
    expect(result.savedItem.createdAt).toBeDefined();

    const tours = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'tours.json'), 'utf-8'));
    expect(tours.length).toBe(1);
    expect(tours[0].tour_name).toBe('Chợ nổi Cái Răng');
  });

  it('executes add_guest_note and writes to notes.json', () => {
    const result = executeAction('add_guest_note', {
      category: 'di_ung',
      content: 'Dị ứng đậu phộng',
      guest_id: 'John',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.category).toBe('di_ung');
    expect(result.savedItem.content).toBe('Dị ứng đậu phộng');
    expect(result.savedItem.guest_id).toBe('John');

    const notes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'notes.json'), 'utf-8'));
    expect(notes.length).toBe(1);
  });

  it('executes set_reminder and writes to reminders.json with default channel', () => {
    const result = executeAction('set_reminder', {
      task: 'Chuẩn bị bữa sáng cho khách',
      time: '06:00',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('active');
    expect(result.savedItem.channel).toBe('popup');

    const reminders = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'reminders.json'), 'utf-8'));
    expect(reminders.length).toBe(1);
  });

  it('returns error for unknown tool', () => {
    const result = executeAction('unknown_tool', {});
    expect(result.success).toBe(false);
    expect(result.error).toContain('Không nhận diện được hành động');
  });
});

describe('generateConfirmationText', () => {
  it('generates cancel_room confirmation text', () => {
    const result = generateConfirmationText('cancel_room', { booking_id: '6a0e081b-a2be-423b-938a-7715b234657c' });
    expect(result).toContain('Hủy đặt phòng');
    expect(result).toContain('6a0e081b');
    expect(result).toContain('Xác nhận?');
  });

  it('generates cancel_market_tour confirmation text', () => {
    const result = generateConfirmationText('cancel_market_tour', { booking_id: 'b496a231-9403-4682-add4-36e68e376820' });
    expect(result).toContain('Hủy tour');
    expect(result).toContain('b496a231');
    expect(result).toContain('Xác nhận?');
  });

  it('generates cancel_lunch_order confirmation text', () => {
    const result = generateConfirmationText('cancel_lunch_order', { order_id: '03b093a1-6c10-4393-9821-26f1c976be9d' });
    expect(result).toContain('Hủy đặt món');
    expect(result).toContain('03b093a1');
    expect(result).toContain('Xác nhận?');
  });
});

describe('executeAction — query tools', () => {
  // Seed some test data before each test
  beforeEach(() => {
    writeJSON('rooms.json', [
      {
        id: 'room-1',
        guest_name: 'Harry',
        room_type: 'phòng đơn',
        check_in: '2026-06-01',
        check_out: '2026-06-02',
        status: 'confirmed',
        createdAt: '2026-06-01T21:01:06.017Z',
      },
      {
        id: 'room-2',
        guest_name: 'Maria',
        room_type: 'phòng đôi',
        check_in: '2026-06-03',
        check_out: '2026-06-05',
        status: 'cancelled',
        createdAt: '2026-06-01T20:00:00.000Z',
      },
    ]);

    writeJSON('market_tours.json', [
      {
        id: 'tour-1',
        market_name: 'Chợ nổi Cái Răng',
        date: '2026-06-02',
        time: '05:00',
        num_guests: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T21:02:36.564Z',
      },
    ]);

    writeJSON('lunch_orders.json', [
      {
        id: 'lunch-1',
        guest_name: 'Lan',
        date: '2026-06-01',
        dish: 'Bánh xèo',
        num_people: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T20:34:54.935Z',
      },
    ]);
  });

  it('list_rooms returns all rooms when no filters', () => {
    const result = executeAction('list_rooms', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(2);
    expect(result.message).toContain('2');
  });

  it('list_rooms filters by guest_name (case-insensitive)', () => {
    const result = executeAction('list_rooms', { guest_name: 'harry' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].guest_name).toBe('Harry');
  });

  it('list_rooms filters by date (matches check_in or check_out)', () => {
    const result = executeAction('list_rooms', { date: '2026-06-01' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-1');
  });

  it('list_rooms filters by status', () => {
    const result = executeAction('list_rooms', { status: 'cancelled' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-2');
  });

  it('list_rooms returns empty array when no matches', () => {
    const result = executeAction('list_rooms', { guest_name: 'Nobody' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(0);
    expect(result.message).toContain('0');
  });

  it('list_market_tours returns all tours', () => {
    const result = executeAction('list_market_tours', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_market_tours filters by market_name', () => {
    const result = executeAction('list_market_tours', { market_name: 'Cái Răng' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].market_name).toContain('Cái Răng');
  });

  it('list_lunch_orders returns all orders', () => {
    const result = executeAction('list_lunch_orders', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_lunch_orders filters by dish (case-insensitive)', () => {
    const result = executeAction('list_lunch_orders', { dish: 'bánh xèo' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].dish).toBe('Bánh xèo');
  });
});

describe('executeAction — cancel tools', () => {
  beforeEach(() => {
    writeJSON('rooms.json', [
      {
        id: 'room-1',
        guest_name: 'Harry',
        room_type: 'phòng đơn',
        check_in: '2026-06-01',
        check_out: '2026-06-02',
        status: 'confirmed',
        createdAt: '2026-06-01T21:01:06.017Z',
      },
    ]);

    writeJSON('market_tours.json', [
      {
        id: 'tour-1',
        market_name: 'Chợ nổi Cái Răng',
        date: '2026-06-02',
        time: '05:00',
        num_guests: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T21:02:36.564Z',
      },
    ]);

    writeJSON('lunch_orders.json', [
      {
        id: 'lunch-1',
        guest_name: 'Lan',
        date: '2026-06-01',
        dish: 'Bánh xèo',
        num_people: 2,
        status: 'confirmed',
        createdAt: '2026-06-01T20:34:54.935Z',
      },
    ]);
  });

  it('cancel_room sets status to cancelled', () => {
    const result = executeAction('cancel_room', { booking_id: 'room-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
    expect(result.message).toContain('Harry');
  });

  it('cancel_room returns error for unknown id', () => {
    const result = executeAction('cancel_room', { booking_id: 'nonexistent' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Không tìm thấy');
  });

  it('cancel_market_tour sets status to cancelled', () => {
    const result = executeAction('cancel_market_tour', { booking_id: 'tour-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });

  it('cancel_lunch_order sets status to cancelled', () => {
    const result = executeAction('cancel_lunch_order', { order_id: 'lunch-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });
});
