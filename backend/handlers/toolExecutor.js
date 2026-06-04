import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

export function generateConfirmationText(toolName, args) {
  switch (toolName) {
    case 'book_boat_tour':
      return `Hệ thống sẽ đặt tour ${args.tour_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
    case 'add_guest_note':
      return `Hệ thống sẽ lưu ghi chú: "${args.content}". Xác nhận?`;
    case 'set_reminder':
      return `Hệ thống sẽ đặt lời nhắc: "${args.task}"${args.time ? ` lúc ${args.time}` : ''}. Xác nhận?`;
    case 'book_room':
      return `Hệ thống sẽ đặt phòng ${args.room_type} cho ${args.guest_name}${args.check_in ? ` nhận ${args.check_in}` : ''}${args.check_out ? ` trả ${args.check_out}` : ''}. Xác nhận?`;
    case 'book_market_tour':
      return `Hệ thống sẽ đặt tour ${args.market_name}${args.time ? ` lúc ${args.time}` : ''}${args.date ? ` ngày ${args.date}` : ''}${args.num_guests ? ` cho ${args.num_guests} khách` : ''}. Xác nhận?`;
    case 'order_lunch':
      return `Hệ thống sẽ đặt ${args.dish}${args.date ? ` ngày ${args.date}` : ''}${args.num_people ? ` cho ${args.num_people} người` : ''}. Xác nhận?`;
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

export function executeAction(toolName, args) {
  const now = new Date().toISOString();
  const id = uuidv4();

  switch (toolName) {
    case 'book_boat_tour': {
      const tour = {
        id,
        tour_name: args.tour_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'pending',
        createdAt: now,
      };
      const tours = readJSON('tours.json');
      tours.push(tour);
      writeJSON('tours.json', tours);
      return { success: true, savedItem: tour, message: `Đã đặt tour ${args.tour_name}` };
    }

    case 'add_guest_note': {
      const note = {
        id,
        guest_id: args.guest_id || undefined,
        category: args.category,
        content: args.content,
        createdAt: now,
      };
      const notes = readJSON('notes.json');
      notes.push(note);
      writeJSON('notes.json', notes);
      return { success: true, savedItem: note, message: 'Đã lưu ghi chú cho khách' };
    }

    case 'set_reminder': {
      const reminder = {
        id,
        task: args.task,
        time: args.time || '',
        channel: args.channel || 'popup',
        status: 'active',
        createdAt: now,
      };
      const reminders = readJSON('reminders.json');
      reminders.push(reminder);
      writeJSON('reminders.json', reminders);
      return { success: true, savedItem: reminder, message: `Đã đặt lời nhắc: "${args.task}"` };
    }

    case 'book_room': {
      const room = {
        id,
        guest_name: args.guest_name,
        room_type: args.room_type,
        check_in: args.check_in,
        check_out: args.check_out,
        status: 'confirmed',
        createdAt: now,
      };
      const rooms = readJSON('rooms.json');
      rooms.push(room);
      writeJSON('rooms.json', rooms);
      return { success: true, savedItem: room, message: `Đã đặt phòng ${args.room_type} cho ${args.guest_name}` };
    }

    case 'book_market_tour': {
      const marketTour = {
        id,
        market_name: args.market_name,
        date: args.date,
        time: args.time || '',
        num_guests: args.num_guests || undefined,
        status: 'confirmed',
        createdAt: now,
      };
      const marketTours = readJSON('market_tours.json');
      marketTours.push(marketTour);
      writeJSON('market_tours.json', marketTours);
      return { success: true, savedItem: marketTour, message: `Đã đặt tour ${args.market_name}` };
    }

    case 'order_lunch': {
      const lunch = {
        id,
        guest_name: args.guest_name,
        date: args.date,
        dish: args.dish,
        num_people: args.num_people || undefined,
        status: 'confirmed',
        createdAt: now,
      };
      const lunchOrders = readJSON('lunch_orders.json');
      lunchOrders.push(lunch);
      writeJSON('lunch_orders.json', lunchOrders);
      return { success: true, savedItem: lunch, message: `Đã đặt ${args.dish} cho ${args.guest_name}` };
    }

    case 'list_rooms': {
      const rooms = readJSON('rooms.json');
      let filtered = rooms;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((r) =>
          r.guest_name && r.guest_name.toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((r) =>
          r.check_in === args.date || r.check_out === args.date
        );
      }
      if (args.status) {
        filtered = filtered.filter((r) => r.status === args.status);
      }
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} đặt phòng` };
    }

    case 'list_market_tours': {
      const marketTours = readJSON('market_tours.json');
      let filtered = marketTours;
      if (args.market_name) {
        const nameFilter = args.market_name.toLowerCase();
        filtered = filtered.filter((t) =>
          t.market_name && t.market_name.toLowerCase().includes(nameFilter)
        );
      }
      if (args.date) {
        filtered = filtered.filter((t) => t.date === args.date);
      }
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} tour` };
    }

    case 'list_lunch_orders': {
      const lunchOrders = readJSON('lunch_orders.json');
      let filtered = lunchOrders;
      if (args.guest_name) {
        const nameFilter = args.guest_name.toLowerCase();
        filtered = filtered.filter((o) =>
          o.guest_name && o.guest_name.toLowerCase().includes(nameFilter)
        );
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
      return { success: true, data: filtered, message: `Tìm thấy ${filtered.length} đặt món` };
    }

    case 'cancel_room': {
      const rooms = readJSON('rooms.json');
      const idx = rooms.findIndex((r) => r.id === args.booking_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy đặt phòng với mã ${args.booking_id}` };
      }
      rooms[idx].status = 'cancelled';
      writeJSON('rooms.json', rooms);
      return { success: true, savedItem: rooms[idx], message: `Đã hủy đặt phòng của ${rooms[idx].guest_name}` };
    }

    case 'cancel_market_tour': {
      const marketTours = readJSON('market_tours.json');
      const idx = marketTours.findIndex((t) => t.id === args.booking_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.booking_id}` };
      }
      marketTours[idx].status = 'cancelled';
      writeJSON('market_tours.json', marketTours);
      return { success: true, savedItem: marketTours[idx], message: `Đã hủy tour ${marketTours[idx].market_name}` };
    }

    case 'cancel_lunch_order': {
      const lunchOrders = readJSON('lunch_orders.json');
      const idx = lunchOrders.findIndex((o) => o.id === args.order_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy đặt món với mã ${args.order_id}` };
      }
      lunchOrders[idx].status = 'cancelled';
      writeJSON('lunch_orders.json', lunchOrders);
      return { success: true, savedItem: lunchOrders[idx], message: `Đã hủy đặt món ${lunchOrders[idx].dish} của ${lunchOrders[idx].guest_name}` };
    }

    default:
      return { success: false, error: `Không nhận diện được hành động: ${toolName}` };
  }
}
