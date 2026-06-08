export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'find_or_create_customer',
      description: 'Tìm khách hàng qua số điện thoại hoặc CMND/CCCD. Nếu đã tồn tại thì trả về thông tin khách cũ, nếu chưa có thì tạo mới. Dùng trước khi đặt phòng hoặc tour.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Họ tên khách hàng',
          },
          phone: {
            type: 'string',
            description: 'Số điện thoại',
          },
          id_number: {
            type: 'string',
            description: 'CMND/CCCD/Hộ chiếu',
          },
          birth_year: {
            type: 'string',
            description: 'Năm sinh (optional)',
          },
          nationality: {
            type: 'string',
            description: 'Quốc tịch (optional)',
          },
        },
        required: ['name', 'phone', 'id_number'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_customer',
      description: 'Tra cứu khách hàng đã có theo tên, số điện thoại hoặc CMND/CCCD/hộ chiếu. Dùng khi chủ nhà nhắc đến một khách đã có trong hệ thống trước khi đặt phòng, tour hoặc bữa trưa.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Tên khách hàng cần tìm, ví dụ: Alex Nguyen',
          },
          phone: {
            type: 'string',
            description: 'Số điện thoại để lọc (optional)',
          },
          id_number: {
            type: 'string',
            description: 'CMND/CCCD/hộ chiếu để lọc (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_boat_tour',
      description: 'Đặt tour thuyền/ghe cho khách. Dùng khi chủ nhà yêu cầu đặt tour.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          tour_name: {
            type: 'string',
            description: 'Tên tour, ví dụ: Chợ nổi Cái Răng, Chợ nổi Phong Điền, Cồn Sơn, Tour sông nước',
          },
          date: {
            type: 'string',
            description: 'Ngày tour (định dạng tự nhiên hoặc ISO date)',
          },
          time: {
            type: 'string',
            description: 'Giờ tour, ví dụ: 05:00, 7 giờ sáng',
          },
          num_guests: {
            type: 'number',
            description: 'Số lượng khách (optional)',
          },
        },
        required: ['customer_id', 'tour_name', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_guest_note',
      description: 'Ghi chú thông tin khách hàng: dị ứng, sở thích, yêu cầu đặc biệt.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['di_ung', 'so_thich', 'yeu_cau_dac_biet', 'khac'],
            description: 'Loại ghi chú: di_ung (dị ứng), so_thich (sở thích), yeu_cau_dac_biet (yêu cầu đặc biệt), khac (khác)',
          },
          content: {
            type: 'string',
            description: 'Nội dung ghi chú',
          },
          guest_id: {
            type: 'string',
            description: 'Tên hoặc mã khách (optional)',
          },
        },
        required: ['category', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_reminder',
      description: 'Đặt lời nhắc cho chủ nhà.',
      parameters: {
        type: 'object',
        properties: {
          task: {
            type: 'string',
            description: 'Nội dung việc cần nhắc',
          },
          time: {
            type: 'string',
            description: 'Thời gian nhắc, ví dụ: 14:00, 2 giờ chiều, ngày mai 8h',
          },
          channel: {
            type: 'string',
            enum: ['voice', 'popup'],
            description: 'Kênh nhắc: voice (đọc to) hoặc popup (thông báo). Mặc định popup.',
          },
        },
        required: ['task', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_room',
      description: 'Đặt phòng lưu trú cho khách tại homestay. Dùng khi chủ nhà yêu cầu đặt phòng.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          room_type: {
            type: 'string',
            description: 'Loại phòng, ví dụ: phòng đơn, phòng đôi, phòng gia đình',
          },
          check_in: {
            type: 'string',
            description: 'Ngày nhận phòng (định dạng tự nhiên hoặc ISO date)',
          },
          check_out: {
            type: 'string',
            description: 'Ngày trả phòng (định dạng tự nhiên hoặc ISO date)',
          },
        },
        required: ['customer_id', 'room_type', 'check_in', 'check_out'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_market_tour',
      description: 'Đặt tour chợ nổi cho khách. Dùng khi chủ nhà yêu cầu đặt tour chợ nổi.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng (UUID từ find_or_create_customer)',
          },
          market_name: {
            type: 'string',
            description: 'Tên chợ nổi, ví dụ: Chợ nổi Cái Răng, Chợ nổi Phong Điền',
          },
          date: {
            type: 'string',
            description: 'Ngày đi tour (định dạng tự nhiên hoặc ISO date)',
          },
          time: {
            type: 'string',
            description: 'Giờ đi tour, ví dụ: 05:00, 7 giờ sáng',
          },
          num_guests: {
            type: 'number',
            description: 'Số lượng khách (optional)',
          },
        },
        required: ['customer_id', 'market_name', 'date', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'order_lunch',
      description: 'Đặt trước bữa trưa cho khách. Dùng khi chủ nhà yêu cầu đặt món ăn trước.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách hàng đã có từ find_customer (optional nếu đã có guest_name)',
          },
          guest_name: {
            type: 'string',
            description: 'Tên khách hàng (dùng khi chưa có customer_id)',
          },
          date: {
            type: 'string',
            description: 'Ngày đặt bữa trưa (định dạng tự nhiên hoặc ISO date)',
          },
          dish: {
            type: 'string',
            description: 'Tên món ăn yêu cầu, ví dụ: bánh xèo, cá kho tộ, canh chua',
          },
          num_people: {
            type: 'number',
            description: 'Số người ăn (optional)',
          },
        },
        required: ['date', 'dish'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_rooms',
      description: 'Tra cứu danh sách đặt phòng. Dùng khi chủ nhà hỏi về các đặt phòng hiện có.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách để lọc (optional)',
          },
          guest_name: {
            type: 'string',
            description: 'Tên khách để lọc (optional)',
          },
          date: {
            type: 'string',
            description: 'Ngày để lọc (optional, match với check_in hoặc check_out)',
          },
          status: {
            type: 'string',
            enum: ['confirmed', 'cancelled'],
            description: 'Trạng thái đặt phòng (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_market_tours',
      description: 'Tra cứu danh sách tour chợ nổi đã đặt. Dùng khi chủ nhà hỏi về các tour hiện có.',
      parameters: {
        type: 'object',
        properties: {
          market_name: {
            type: 'string',
            description: 'Tên chợ nổi để lọc (optional), ví dụ: Chợ nổi Cái Răng',
          },
          date: {
            type: 'string',
            description: 'Ngày tour để lọc (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_lunch_orders',
      description: 'Tra cứu danh sách đặt bữa trưa. Dùng khi chủ nhà hỏi về các đặt món hiện có.',
      parameters: {
        type: 'object',
        properties: {
          customer_id: {
            type: 'string',
            description: 'Mã khách để lọc (optional)',
          },
          guest_name: {
            type: 'string',
            description: 'Tên khách để lọc (optional)',
          },
          date: {
            type: 'string',
            description: 'Ngày đặt để lọc (optional)',
          },
          dish: {
            type: 'string',
            description: 'Tên món để lọc (optional)',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_room',
      description: 'Hủy đặt phòng. Dùng khi chủ nhà yêu cầu hủy một đặt phòng hiện có.',
      parameters: {
        type: 'object',
        properties: {
          booking_id: {
            type: 'string',
            description: 'Mã đặt phòng (id) cần hủy',
          },
        },
        required: ['booking_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_market_tour',
      description: 'Hủy tour chợ nổi. Dùng khi chủ nhà yêu cầu hủy một tour đã đặt.',
      parameters: {
        type: 'object',
        properties: {
          booking_id: {
            type: 'string',
            description: 'Mã tour (id) cần hủy',
          },
        },
        required: ['booking_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_lunch_order',
      description: 'Hủy đặt bữa trưa. Dùng khi chủ nhà yêu cầu hủy một đặt món hiện có.',
      parameters: {
        type: 'object',
        properties: {
          order_id: {
            type: 'string',
            description: 'Mã đặt món (id) cần hủy',
          },
        },
        required: ['order_id'],
      },
    },
  },
];
