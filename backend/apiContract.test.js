import { describe, expect, it } from 'vitest';
import { fromApiPayload, serializeActionResult, toApiPayload } from './apiContract.js';

describe('apiContract', () => {
  it('serializes persisted resource fields to snake_case at the HTTP boundary', () => {
    expect(toApiPayload({
      id: 'room-1',
      guestName: 'John',
      roomType: 'phong doi',
      checkIn: '2026-06-04',
      checkOut: '2026-06-07',
      customerId: 'customer-1',
      createdAt: '2026-06-01T00:00:00.000Z',
    })).toEqual({
      id: 'room-1',
      guest_name: 'John',
      room_type: 'phong doi',
      check_in: '2026-06-04',
      check_out: '2026-06-07',
      customer_id: 'customer-1',
      created_at: '2026-06-01T00:00:00.000Z',
    });
  });

  it('deserializes request fields back to the store shape', () => {
    expect(fromApiPayload({
      market_name: 'Cho noi Cai Rang',
      num_guests: 3,
      created_at: '2026-06-01T00:00:00.000Z',
    })).toEqual({
      marketName: 'Cho noi Cai Rang',
      numGuests: 3,
      createdAt: '2026-06-01T00:00:00.000Z',
    });
  });

  it('serializes action result payloads without changing envelope fields', () => {
    expect(serializeActionResult({
      success: true,
      savedItem: {
        id: 'room-1',
        guestName: 'John',
        roomType: 'phong doi',
      },
      message: 'done',
    })).toEqual({
      success: true,
      savedItem: {
        id: 'room-1',
        guest_name: 'John',
        room_type: 'phong doi',
      },
      message: 'done',
    });
  });
});
