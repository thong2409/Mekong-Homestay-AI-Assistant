import { describe, it, expect, beforeEach, vi } from 'vitest';
import { executeAction, generateConfirmationText } from './toolExecutor.js';

const mocks = vi.hoisted(() => ({
  createTour: vi.fn(),
  createNote: vi.fn(),
  createReminder: vi.fn(),
  listRooms: vi.fn(),
  updateRoom: vi.fn(),
  listMarketTours: vi.fn(),
  updateMarketTour: vi.fn(),
  listLunchOrders: vi.fn(),
  updateLunchOrder: vi.fn(),
  findCustomer: vi.fn(),
  createCustomer: vi.fn(),
  getCustomer: vi.fn(),
}));

vi.mock('../store/dbStore.js', () => ({
  listTours: vi.fn(),
  createTour: mocks.createTour,
  listNotes: vi.fn(),
  createNote: mocks.createNote,
  listReminders: vi.fn(),
  createReminder: mocks.createReminder,
  listRooms: mocks.listRooms,
  createRoom: vi.fn(),
  updateRoom: mocks.updateRoom,
  listMarketTours: mocks.listMarketTours,
  createMarketTour: vi.fn(),
  updateMarketTour: mocks.updateMarketTour,
  listLunchOrders: mocks.listLunchOrders,
  createLunchOrder: vi.fn(),
  updateLunchOrder: mocks.updateLunchOrder,
  findCustomer: mocks.findCustomer,
  createCustomer: mocks.createCustomer,
  getCustomer: mocks.getCustomer,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('executeAction', () => {
  it('executes book_boat_tour with customer_id', async () => {
    const mockCustomer = {
      id: 'customer-uuid-1',
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      idNumber: '079123456789',
    };
    const mockTour = {
      id: 'test-tour-id',
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    mocks.getCustomer.mockResolvedValue(mockCustomer);
    mocks.createTour.mockResolvedValue(mockTour);

    const result = await executeAction('book_boat_tour', {
      customer_id: 'customer-uuid-1',
      tour_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 4,
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.tour_name).toBe('Chợ nổi Cái Răng');
    expect(result.message).toContain('Nguyễn Văn A');
    expect(mocks.getCustomer).toHaveBeenCalledWith('customer-uuid-1');
    expect(mocks.createTour).toHaveBeenCalledTimes(1);
  });

  it('executes add_guest_note and creates a note', async () => {
    const mockNote = {
      id: 'test-note-id',
      category: 'di_ung',
      content: 'Dị ứng đậu phộng',
      guest_id: 'John',
      createdAt: new Date().toISOString(),
    };
    mocks.createNote.mockResolvedValue(mockNote);

    const result = await executeAction('add_guest_note', {
      category: 'di_ung',
      content: 'Dị ứng đậu phộng',
      guest_id: 'John',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.category).toBe('di_ung');
    expect(result.savedItem.content).toBe('Dị ứng đậu phộng');
    expect(result.savedItem.guest_id).toBe('John');
    expect(mocks.createNote).toHaveBeenCalledTimes(1);
  });

  it('executes set_reminder and creates a reminder with default channel', async () => {
    const mockReminder = {
      id: 'test-reminder-id',
      task: 'Chuẩn bị bữa sáng cho khách',
      time: '06:00',
      channel: 'popup',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    mocks.createReminder.mockResolvedValue(mockReminder);

    const result = await executeAction('set_reminder', {
      task: 'Chuẩn bị bữa sáng cho khách',
      time: '06:00',
    });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('active');
    expect(result.savedItem.channel).toBe('popup');
    expect(mocks.createReminder).toHaveBeenCalledTimes(1);
  });

  it('executes book_room with customer_id', async () => {
    mocks.getCustomer.mockResolvedValue({ id: 'cust-1', name: 'Nguyễn Văn A' });

    const result = await executeAction('book_room', {
      customer_id: 'cust-1',
      room_type: 'phòng đôi',
      check_in: '2026-06-07',
      check_out: '2026-06-09',
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain('Nguyễn Văn A');
    expect(mocks.getCustomer).toHaveBeenCalledWith('cust-1');
  });

  it('book_room returns error for unknown customer_id', async () => {
    mocks.getCustomer.mockResolvedValue(null);

    const result = await executeAction('book_room', {
      customer_id: 'nonexistent-cust',
      room_type: 'phòng đơn',
      check_in: '2026-06-07',
      check_out: '2026-06-08',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Không tìm thấy khách');
  });

  it('returns error for unknown tool', async () => {
    const result = await executeAction('unknown_tool', {});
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
  const testRooms = [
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
  ];

  const testMarketTours = [
    {
      id: 'tour-1',
      market_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 2,
      status: 'confirmed',
      createdAt: '2026-06-01T21:02:36.564Z',
    },
  ];

  const testLunchOrders = [
    {
      id: 'lunch-1',
      guest_name: 'Lan',
      date: '2026-06-01',
      dish: 'Bánh xèo',
      num_people: 2,
      status: 'confirmed',
      createdAt: '2026-06-01T20:34:54.935Z',
    },
  ];

  beforeEach(() => {
    mocks.listRooms.mockResolvedValue(testRooms);
    mocks.listMarketTours.mockResolvedValue(testMarketTours);
    mocks.listLunchOrders.mockResolvedValue(testLunchOrders);
  });

  it('list_rooms returns all rooms when no filters', async () => {
    const result = await executeAction('list_rooms', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(2);
    expect(result.message).toContain('2');
  });

  it('list_rooms filters by guest_name (case-insensitive)', async () => {
    const result = await executeAction('list_rooms', { guest_name: 'harry' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].guest_name).toBe('Harry');
  });

  it('list_rooms filters by date (matches check_in or check_out)', async () => {
    const result = await executeAction('list_rooms', { date: '2026-06-01' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-1');
  });

  it('list_rooms filters by status', async () => {
    const result = await executeAction('list_rooms', { status: 'cancelled' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('room-2');
  });

  it('list_rooms returns empty array when no matches', async () => {
    const result = await executeAction('list_rooms', { guest_name: 'Nobody' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(0);
    expect(result.message).toContain('0');
  });

  it('list_market_tours returns all tours', async () => {
    const result = await executeAction('list_market_tours', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_market_tours filters by market_name', async () => {
    const result = await executeAction('list_market_tours', { market_name: 'Cái Răng' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].market_name).toContain('Cái Răng');
  });

  it('list_lunch_orders returns all orders', async () => {
    const result = await executeAction('list_lunch_orders', {});
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('list_lunch_orders filters by dish (case-insensitive)', async () => {
    const result = await executeAction('list_lunch_orders', { dish: 'bánh xèo' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].dish).toBe('Bánh xèo');
  });
});

describe('executeAction — cancel tools', () => {
  const testRooms = [
    {
      id: 'room-1',
      guest_name: 'Harry',
      room_type: 'phòng đơn',
      check_in: '2026-06-01',
      check_out: '2026-06-02',
      status: 'confirmed',
      createdAt: '2026-06-01T21:01:06.017Z',
    },
  ];

  const testMarketTours = [
    {
      id: 'tour-1',
      market_name: 'Chợ nổi Cái Răng',
      date: '2026-06-02',
      time: '05:00',
      num_guests: 2,
      status: 'confirmed',
      createdAt: '2026-06-01T21:02:36.564Z',
    },
  ];

  const testLunchOrders = [
    {
      id: 'lunch-1',
      guest_name: 'Lan',
      date: '2026-06-01',
      dish: 'Bánh xèo',
      num_people: 2,
      status: 'confirmed',
      createdAt: '2026-06-01T20:34:54.935Z',
    },
  ];

  beforeEach(() => {
    mocks.listRooms.mockResolvedValue(testRooms);
    mocks.listMarketTours.mockResolvedValue(testMarketTours);
    mocks.listLunchOrders.mockResolvedValue(testLunchOrders);

    mocks.updateRoom.mockImplementation(async (id, data) => {
      const room = testRooms.find(r => r.id === id);
      if (!room) return null;
      return { ...room, ...data };
    });
    mocks.updateMarketTour.mockImplementation(async (id, data) => {
      const tour = testMarketTours.find(t => t.id === id);
      if (!tour) return null;
      return { ...tour, ...data };
    });
    mocks.updateLunchOrder.mockImplementation(async (id, data) => {
      const order = testLunchOrders.find(o => o.id === id);
      if (!order) return null;
      return { ...order, ...data };
    });
  });

  it('cancel_room sets status to cancelled', async () => {
    const result = await executeAction('cancel_room', { booking_id: 'room-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
    expect(result.message).toContain('Harry');
  });

  it('cancel_room returns error for unknown id', async () => {
    const result = await executeAction('cancel_room', { booking_id: 'nonexistent' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Không tìm thấy');
  });

  it('cancel_market_tour sets status to cancelled', async () => {
    const result = await executeAction('cancel_market_tour', { booking_id: 'tour-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });

  it('cancel_lunch_order sets status to cancelled', async () => {
    const result = await executeAction('cancel_lunch_order', { order_id: 'lunch-1' });
    expect(result.success).toBe(true);
    expect(result.savedItem.status).toBe('cancelled');
  });
});

describe('executeAction — find_or_create_customer', () => {
  beforeEach(() => {
    mocks.findCustomer.mockReset();
    mocks.createCustomer.mockReset();
  });

  it('returns existing customer when found by phone', async () => {
    const existingCustomer = {
      id: 'existing-cust-id',
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      idNumber: '079123456789',
      birthYear: '1990',
      nationality: 'Việt Nam',
      createdAt: new Date().toISOString(),
    };
    mocks.findCustomer.mockResolvedValue([existingCustomer]);

    const result = await executeAction('find_or_create_customer', {
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      id_number: '079123456789',
    });

    expect(result.success).toBe(true);
    expect(result.alreadyExisted).toBe(true);
    expect(result.data.name).toBe('Nguyễn Văn A');
    expect(result.message).toContain('Đã tìm thấy khách');
    expect(mocks.createCustomer).not.toHaveBeenCalled();
  });

  it('creates new customer when not found', async () => {
    mocks.findCustomer.mockResolvedValue([]);

    const newCustomer = {
      id: 'new-cust-id',
      name: 'Trần Thị B',
      phone: '0987654321',
      idNumber: '123456789012',
      birthYear: null,
      nationality: null,
      createdAt: new Date().toISOString(),
    };
    mocks.createCustomer.mockResolvedValue(newCustomer);

    const result = await executeAction('find_or_create_customer', {
      name: 'Trần Thị B',
      phone: '0987654321',
      id_number: '123456789012',
    });

    expect(result.success).toBe(true);
    expect(result.alreadyExisted).toBe(false);
    expect(result.data.name).toBe('Trần Thị B');
    expect(result.message).toContain('Đã tạo khách mới');
    expect(mocks.createCustomer).toHaveBeenCalledTimes(1);
  });
});
