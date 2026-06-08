import {
  listTours, createTour,
  listNotes, createNote,
  listReminders, createReminder,
  listRooms, createRoom, updateRoom,
  listMarketTours, createMarketTour, updateMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder,
  findCustomer, findCustomers, createCustomer, getCustomer,
} from '../store/dbStore.js';
import { toApiPayload } from '../apiContract.js';

function pickField(row, ...keys) {
  for (const key of keys) {
    if (row?.[key] !== undefined && row[key] !== null) return row[key];
  }
  return undefined;
}

export function generateConfirmationText(toolName, args) {
  switch (toolName) {
    case 'book_boat_tour': {
      const btCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt tour ${args.tour_name} cho ${btCustLabel}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? `, ${args.num_guests} khách` : ''}. Xác nhận?`;
    }
    case 'add_guest_note':
      return `Hệ thống sẽ lưu ghi chú: "${args.content}". Xác nhận?`;
    case 'set_reminder':
      return `Hệ thống sẽ đặt lời nhắc: "${args.task}"${args.time ? ` lúc ${args.time}` : ''}. Xác nhận?`;
    case 'book_room': {
      const roomCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt phòng ${args.room_type} cho ${roomCustLabel}${args.check_in ? ` nhận ${args.check_in}` : ''}${args.check_out ? ` trả ${args.check_out}` : ''}. Xác nhận?`;
    }
    case 'book_market_tour': {
      const mtCustLabel = args._customer_name || `khách #${(args.customer_id || '').slice(0, 8)}`;
      return `Hệ thống sẽ đặt tour ${args.market_name} cho ${mtCustLabel}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? `, ${args.num_guests} khách` : ''}. Xác nhận?`;
    }
    case 'order_lunch': {
      const lunchGuestLabel = args._customer_name || args.guest_name;
      return `Hệ thống sẽ đặt ${args.dish}${lunchGuestLabel ? ` cho ${lunchGuestLabel}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_people ? `, ${args.num_people} người` : ''}. Xác nhận?`;
    }
    case 'cancel_room':
      return `Hủy đặt phòng${args.booking_id ? ` #${args.booking_id.slice(0, 8)}` : ''}. Xác nhận?`;
    case 'cancel_market_tour':
      return `Hủy tour${args.booking_id ? ` #${args.booking_id.slice(0, 8)}` : ''}. Xác nhận?`;
    case 'cancel_lunch_order':
      return `Hủy đặt món${args.order_id ? ` #${args.order_id.slice(0, 8)}` : ''}. Xác nhận?`;
    default:
      return `Xác nhận thực hiện hành động ${toolName}?`;
  }
}

export async function executeAction(toolName, args) {
  const now = new Date();

  switch (toolName) {
    case 'find_or_create_customer': {
      const customers = await findCustomer(args.phone, args.id_number);
      if (customers.length > 0) {
        const c = customers[0];
        return {
          success: true,
          data: c,
          alreadyExisted: true,
          message: `Đã tìm thấy khách: ${c.name}`,
        };
      }
      const newCustomer = await createCustomer({
        name: args.name,
        phone: args.phone,
        idNumber: args.id_number,
        birthYear: args.birth_year || null,
        nationality: args.nationality || null,
        createdAt: new Date(),
      });
      return {
        success: true,
        data: newCustomer,
        alreadyExisted: false,
        message: `Đã tạo khách mới: ${newCustomer.name}`,
      };
    }

    case 'find_customer': {
      const matchedCustomers = await findCustomers({
        name: args.name,
        phone: args.phone,
        id_number: args.id_number,
      });
      return {
        success: true,
        data: toApiPayload(matchedCustomers),
        message: `Tìm thấy ${matchedCustomers.length} khách hàng`,
      };
    }

    case 'book_boat_tour': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const tour = await createTour({
        tourName: args.tour_name,
        date: args.date,
        time: args.time || '',
        numGuests: args.num_guests || undefined,
        status: 'pending',
        createdAt: now,
      });
      return { success: true, savedItem: tour, message: `Đã đặt tour ${args.tour_name} cho ${customer.name}` };
    }

    case 'add_guest_note': {
      const note = await createNote({
        guest_id: args.guest_id || undefined,
        category: args.category,
        content: args.content,
        createdAt: now,
      });
      return { success: true, savedItem: note, message: 'Đã lưu ghi chú cho khách' };
    }

    case 'set_reminder': {
      const reminder = await createReminder({
        task: args.task,
        time: args.time || '',
        channel: args.channel || 'popup',
        status: 'active',
        createdAt: now,
      });
      return { success: true, savedItem: reminder, message: `Đã đặt lời nhắc: "${args.task}"` };
    }

    case 'book_room': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const room = await createRoom({
        guest_name: customer.name,
        room_type: args.room_type,
        check_in: args.check_in,
        check_out: args.check_out,
        status: 'confirmed',
        customer_id: args.customer_id,
        createdAt: now,
      });
      return { success: true, savedItem: room, message: `Đã đặt phòng ${args.room_type} cho ${customer.name}` };
    }

    case 'book_market_tour': {
      const customer = await getCustomer(args.customer_id);
      if (!customer) {
        return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
      }
      const marketTour = await createMarketTour({
        market_name: args.market_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'confirmed',
        createdAt: now,
      });
      return { success: true, savedItem: marketTour, message: `Đã đặt tour ${args.market_name} cho ${customer.name}` };
    }

    case 'order_lunch': {
      let customer = null;
      if (args.customer_id) {
        customer = await getCustomer(args.customer_id);
        if (!customer) {
          return { success: false, error: `Không tìm thấy khách với mã ${args.customer_id}` };
        }
      }
      const guestName = customer?.name || args.guest_name;
      if (!guestName) {
        return { success: false, error: 'Thiếu tên khách hoặc mã khách hàng để đặt bữa trưa' };
      }
      const lunch = await createLunchOrder({
        guest_name: guestName,
        customer_id: args.customer_id || undefined,
        date: args.date,
        dish: args.dish,
        num_people: args.num_people || undefined,
        status: 'confirmed',
        createdAt: now,
      });
      return { success: true, savedItem: lunch, message: `Đã đặt ${args.dish} cho ${guestName}` };
    }

    case 'list_rooms': {
      const rooms = await listRooms();
      let filtered = rooms;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((r) =>
          String(pickField(r, 'guestName', 'guest_name') || '').toLowerCase().includes(nameFilter)
        );
      }
      if (args.customer_id) {
        filtered = filtered.filter((r) => pickField(r, 'customerId', 'customer_id') === args.customer_id);
      }
      if (args.date) {
        filtered = filtered.filter((r) =>
          pickField(r, 'checkIn', 'check_in') === args.date ||
          pickField(r, 'checkOut', 'check_out') === args.date
        );
      }
      if (args.status) {
        filtered = filtered.filter((r) => r.status === args.status);
      }
      return { success: true, data: toApiPayload(filtered), message: `Tìm thấy ${filtered.length} đặt phòng` };
    }

    case 'list_market_tours': {
      const marketTours = await listMarketTours();
      let filtered = marketTours;
      if (args.market_name) {
        const nameFilter = args.market_name.toLowerCase();
        filtered = filtered.filter((t) =>
          String(pickField(t, 'marketName', 'market_name') || '').toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((t) => t.date === args.date);
      }
      return { success: true, data: toApiPayload(filtered), message: `Tìm thấy ${filtered.length} tour` };
    }

    case 'list_lunch_orders': {
      const lunchOrders = await listLunchOrders();
      let filtered = lunchOrders;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((o) =>
          String(pickField(o, 'guestName', 'guest_name') || '').toLowerCase().includes(nameFilter)
        );
      }
      if (args.customer_id) {
        filtered = filtered.filter((o) => pickField(o, 'customerId', 'customer_id') === args.customer_id);
      }
      if (args.date) {
        filtered = filtered.filter((o) => o.date === args.date);
      }
      if (args.dish) {
        const dishFilter = args.dish.toLowerCase();
        filtered = filtered.filter((o) =>
          o.dish && o.dish.toLowerCase().includes(dishFilter)
        );
      }
      return { success: true, data: toApiPayload(filtered), message: `Tìm thấy ${filtered.length} đặt món` };
    }

    case 'cancel_room': {
      const rooms = await listRooms();
      const room = rooms.find((r) => r.id === args.booking_id);
      if (!room) {
        return { success: false, error: `Không tìm thấy đặt phòng với mã ${args.booking_id}` };
      }
      const updated = await updateRoom(room.id, { status: 'cancelled' });
      return { success: true, savedItem: updated, message: `Đã hủy đặt phòng của ${pickField(room, 'guestName', 'guest_name')}` };
    }

    case 'cancel_market_tour': {
      const marketTours = await listMarketTours();
      const tour = marketTours.find((t) => t.id === args.booking_id);
      if (!tour) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.booking_id}` };
      }
      const updated = await updateMarketTour(tour.id, { status: 'cancelled' });
      return { success: true, savedItem: updated, message: `Đã hủy tour ${pickField(tour, 'marketName', 'market_name')}` };
    }

    case 'cancel_lunch_order': {
      const lunchOrders = await listLunchOrders();
      const order = lunchOrders.find((o) => o.id === args.order_id);
      if (!order) {
        return { success: false, error: `Không tìm thấy đặt món với mã ${args.order_id}` };
      }
      const updated = await updateLunchOrder(order.id, { status: 'cancelled' });
      return { success: true, savedItem: updated, message: `Đã hủy đặt món ${order.dish} của ${pickField(order, 'guestName', 'guest_name')}` };
    }

    default:
      return { success: false, error: `Không nhận diện được hành động: ${toolName}` };
  }
}
