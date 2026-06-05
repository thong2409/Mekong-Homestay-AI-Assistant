/**
 * Generate realistic data files (rooms, tours, market_tours, lunch_orders, notes, reminders)
 * based on the 100 sample chat conversations.
 *
 * Also creates a checkpoint directory for the "reset to sample data" feature.
 *
 * Usage:  node backend/data/generate_sample_data.cjs
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function uuid() { return crypto.randomUUID(); }
function now() { return new Date().toISOString(); }

// ---- Data extracted from sample chat conversations ----

const rooms = [
  {
    id: 'room-001',
    guest_name: 'John',
    room_type: 'phòng đôi',
    check_in: '2026-06-04',
    check_out: '2026-06-07',
    status: 'confirmed',
    notes: 'Phòng số 2, view sông. Khách thích chụp ảnh.',
    createdAt: '2026-06-04T07:02:00.000Z',
  },
  {
    id: 'room-002',
    guest_name: 'Ahmed',
    room_type: 'phòng gia đình',
    check_in: '2026-06-05',
    check_out: '2026-06-08',
    status: 'confirmed',
    notes: 'Phòng rộng 45m², 2 giường lớn + 1 giường phụ, view vườn. Gia đình 5 người từ UAE.',
    createdAt: '2026-06-04T07:05:00.000Z',
  },
  {
    id: 'room-003',
    guest_name: 'Sarah',
    room_type: 'phòng đơn',
    check_in: '2026-06-04',
    check_out: '2026-06-06',
    status: 'confirmed',
    notes: 'Khách đi backpack 1 mình, dị ứng hải sản nặng.',
    createdAt: '2026-06-04T07:08:00.000Z',
  },
  {
    id: 'room-004',
    guest_name: 'Ông bà Smith',
    room_type: 'phòng đôi tầng trệt',
    check_in: '2026-06-04',
    check_out: '2026-06-10',
    status: 'confirmed',
    notes: 'Phòng số 1, gần sân vườn, không cần leo cầu thang. Khách lớn tuổi, cần yên tĩnh.',
    createdAt: '2026-06-04T07:10:00.000Z',
  },
  {
    id: 'room-005',
    guest_name: 'David & Emily',
    room_type: 'phòng đôi',
    check_in: '2026-06-04',
    check_out: '2026-06-09',
    status: 'confirmed',
    notes: 'Trang trí hoa tươi và trái cây chào mừng tuần trăng mật. Phòng view sông đẹp nhất.',
    createdAt: '2026-06-04T07:12:00.000Z',
  },
  {
    id: 'room-006',
    guest_name: 'Chen Wei',
    room_type: 'phòng đơn',
    check_in: '2026-06-04',
    check_out: '2026-06-06',
    status: 'confirmed',
    notes: 'Phòng số 8, cuối dãy, yên tĩnh, có bàn làm việc và view vườn trà. Doanh nhân cần không gian làm việc.',
    createdAt: '2026-06-04T07:15:00.000Z',
  },
  {
    id: 'room-007',
    guest_name: 'Ole, Ingrid, Magnus, Astrid',
    room_type: 'phòng đôi',
    check_in: '2026-06-04',
    check_out: '2026-06-08',
    status: 'confirmed',
    notes: '2 phòng đôi cạnh nhau (phòng 6 và 7). Nhóm trekking Na Uy 4 người.',
    createdAt: '2026-06-04T07:18:00.000Z',
  },
  {
    id: 'room-008',
    guest_name: 'Lee Minho',
    room_type: 'phòng đơn',
    check_in: '2026-06-04',
    check_out: '2026-06-06',
    status: 'confirmed',
    notes: 'Phòng số 9, view sông toàn cảnh, ban công rộng — lý tưởng cho quay video. Travel blogger Hàn Quốc.',
    createdAt: '2026-06-04T07:20:00.000Z',
  },
  {
    id: 'room-009',
    guest_name: 'Chiara',
    room_type: 'phòng đôi',
    check_in: '2026-06-04',
    check_out: '2026-06-07',
    status: 'confirmed',
    notes: 'Phòng số 4, gần khu bếp để tiện cho lớp nấu ăn. Khách Ý thích nấu món Việt.',
    createdAt: '2026-06-04T07:22:00.000Z',
  },
  {
    id: 'room-010',
    guest_name: 'Hannah',
    room_type: 'phòng đơn',
    check_in: '2026-06-04',
    check_out: '2026-06-10',
    status: 'confirmed',
    notes: 'Phòng số 3, view sông, có bàn viết. Khách Ireland viết sách du lịch, ở dài ngày.',
    createdAt: '2026-06-04T07:25:00.000Z',
  },
];

const tours = [
  {
    id: 'tour-001',
    tour_name: 'Chợ nổi Cái Răng',
    date: '2026-06-05',
    time: '05:00',
    num_guests: 2,
    status: 'confirmed',
    notes: 'Khách John và vợ. Có mặt tại bến tàu trước 15 phút.',
    createdAt: '2026-06-04T07:30:00.000Z',
  },
  {
    id: 'tour-002',
    tour_name: 'Cồn Sơn',
    date: '2026-06-06',
    time: '07:00',
    num_guests: 3,
    status: 'confirmed',
    notes: 'Gia đình Tanaka (Nhật) 2 người lớn + 1 trẻ em. Hướng dẫn viên đón tại homestay.',
    createdAt: '2026-06-04T07:32:00.000Z',
  },
  {
    id: 'tour-003',
    tour_name: 'Tour sông nước',
    date: '2026-06-05',
    time: '15:00',
    num_guests: 2,
    status: 'confirmed',
    notes: 'Pierre & Sophie (Pháp) kỷ niệm 10 năm cưới. Tham quan kênh rạch + thưởng thức trái cây miệt vườn.',
    createdAt: '2026-06-04T07:35:00.000Z',
  },
  {
    id: 'tour-004',
    tour_name: 'Chợ nổi Cái Răng',
    date: '2026-06-05',
    time: '04:30',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Lee Minho (travel blogger Hàn Quốc). Hướng dẫn viên ưu tiên các điểm chụp ảnh đẹp.',
    createdAt: '2026-06-04T07:38:00.000Z',
  },
  {
    id: 'tour-005',
    tour_name: 'Chợ nổi Phong Điền',
    date: '2026-06-06',
    time: '06:00',
    num_guests: 4,
    status: 'confirmed',
    notes: 'Nhóm Na Uy: Ole, Ingrid, Magnus, Astrid. Chợ nguyên sơ, ít du khách hơn Cái Răng.',
    createdAt: '2026-06-04T07:40:00.000Z',
  },
  {
    id: 'tour-006',
    tour_name: 'Cồn Sơn',
    date: '2026-06-05',
    time: '14:00',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Sarah (Úc) — lưu ý: dị ứng hải sản, không phục vụ món có hải sản trong tour.',
    createdAt: '2026-06-04T07:42:00.000Z',
  },
  {
    id: 'tour-007',
    tour_name: 'Tour sông nước',
    date: '2026-06-07',
    time: '08:00',
    num_guests: 4,
    status: 'confirmed',
    notes: 'Nhóm food tour Singapore. Tour bao gồm tham quan kênh rạch, vườn trái cây và bữa trưa tại nhà dân địa phương.',
    createdAt: '2026-06-04T07:45:00.000Z',
  },
  {
    id: 'tour-008',
    tour_name: 'Cồn Sơn',
    date: '2026-06-07',
    time: '08:00',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Olivia (Thụy Điển) — tour bao gồm tham quan vườn trái cây, làm bánh dân gian và đi ghe nhỏ qua rạch.',
    createdAt: '2026-06-04T07:48:00.000Z',
  },
  {
    id: 'tour-009',
    tour_name: 'Tour sông nước',
    date: '2026-06-05',
    time: '15:00',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Marco (Brazil) — thích nhạc sống, chơi guitar.',
    createdAt: '2026-06-04T07:50:00.000Z',
  },
  {
    id: 'tour-010',
    tour_name: 'Chợ nổi Cái Răng',
    date: '2026-06-06',
    time: '05:30',
    num_guests: 2,
    status: 'confirmed',
    notes: 'Michael và bạn gái Lisa (Canada). Thích chèo kayak.',
    createdAt: '2026-06-04T07:52:00.000Z',
  },
];

const marketTours = [
  {
    id: 'mt-001',
    market_name: 'Chợ nổi Cái Răng',
    date: '2026-06-05',
    time: '05:30',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Maria (Tây Ban Nha) — dị ứng gluten, tránh món có bột mì.',
    createdAt: '2026-06-04T08:00:00.000Z',
  },
  {
    id: 'mt-002',
    market_name: 'Chợ nổi Phong Điền',
    date: '2026-06-06',
    time: '06:00',
    num_guests: 1,
    status: 'confirmed',
    notes: 'Emma (Anh) — ăn chay, đi 1 mình.',
    createdAt: '2026-06-04T08:02:00.000Z',
  },
  {
    id: 'mt-003',
    market_name: 'Chợ nổi Cái Răng',
    date: '2026-06-06',
    time: '05:30',
    num_guests: 4,
    status: 'confirmed',
    notes: 'Gia đình Ivanov (Nga) — có 2 con nhỏ, hướng dẫn viên chuẩn bị áo phao cỡ nhỏ.',
    createdAt: '2026-06-04T08:05:00.000Z',
  },
  {
    id: 'mt-004',
    market_name: 'Chợ nổi Cái Răng',
    date: '2026-06-06',
    time: '05:30',
    num_guests: 2,
    status: 'confirmed',
    notes: 'Pierre & Sophie (Pháp). Tour riêng, hướng dẫn viên nói tiếng Anh.',
    createdAt: '2026-06-04T08:08:00.000Z',
  },
  {
    id: 'mt-005',
    market_name: 'Chợ nổi Phong Điền',
    date: '2026-06-06',
    time: '06:00',
    num_guests: 4,
    status: 'confirmed',
    notes: 'Nhóm Na Uy. Chợ nguyên sơ, phù hợp nhóm thích trải nghiệm chân thực.',
    createdAt: '2026-06-04T08:10:00.000Z',
  },
];

const lunchOrders = [
  {
    id: 'lunch-001',
    guest_name: 'Pierre & Sophie',
    date: '2026-06-04',
    dish: 'cá kho tộ',
    num_people: 2,
    status: 'confirmed',
    notes: 'Dùng cá lóc đồng kho tộ truyền thống. Khách Pháp sành ẩm thực.',
    createdAt: '2026-06-04T08:15:00.000Z',
  },
  {
    id: 'lunch-002',
    guest_name: 'Emma',
    date: '2026-06-04',
    dish: 'gỏi cuốn chay',
    num_people: 1,
    status: 'confirmed',
    notes: 'Rau củ hữu cơ và đậu hũ tươi. Khách ăn chay Anh.',
    createdAt: '2026-06-04T08:18:00.000Z',
  },
  {
    id: 'lunch-003',
    guest_name: 'Chiara',
    date: '2026-06-05',
    dish: 'bánh xèo',
    num_people: 2,
    status: 'confirmed',
    notes: 'Bột gạo xay tươi, tôm sú đất Cà Mau. Khách Ý thích nấu ăn.',
    createdAt: '2026-06-04T08:20:00.000Z',
  },
  {
    id: 'lunch-004',
    guest_name: 'Emma',
    date: '2026-06-05',
    dish: 'lẩu chay, gỏi cuốn chay',
    num_people: 1,
    status: 'confirmed',
    notes: 'Nấm tươi và rau củ hữu cơ từ vườn nhà.',
    createdAt: '2026-06-04T08:22:00.000Z',
  },
  {
    id: 'lunch-005',
    guest_name: 'Nhóm Đức (Lukas, Anna, Felix)',
    date: '2026-06-06',
    dish: 'canh chua cá lóc, gà kho gừng',
    num_people: 3,
    status: 'confirmed',
    notes: 'Nhóm backpacker Đức 3 người, tiết kiệm.',
    createdAt: '2026-06-04T08:25:00.000Z',
  },
  {
    id: 'lunch-006',
    guest_name: 'Nhóm Singapore',
    date: '2026-06-05',
    dish: 'lẩu mắm',
    num_people: 4,
    status: 'confirmed',
    notes: 'Mắm cá linh nguyên chất, hải sản tươi từ chợ sáng. Đặc sản miền Tây.',
    createdAt: '2026-06-04T08:28:00.000Z',
  },
];

const notes = [
  {
    id: 'note-001',
    guest_id: 'Sarah',
    category: 'di_ung',
    content: 'Sarah dị ứng hải sản nặng. Tuyệt đối không cho tôm, cua, mực vào đồ ăn.',
    createdAt: '2026-06-04T08:30:00.000Z',
  },
  {
    id: 'note-002',
    guest_id: 'Emma',
    category: 'so_thich',
    content: 'Emma ăn chay (lacto-ovo), không ăn thịt cá, nhưng ăn được trứng sữa.',
    createdAt: '2026-06-04T08:32:00.000Z',
  },
  {
    id: 'note-003',
    guest_id: 'David & Emily',
    category: 'yeu_cau_dac_biet',
    content: 'Tuần trăng mật. Chuẩn bị bữa tối lãng mạn bên bờ sông với nến và hoa tươi tối 05/06.',
    createdAt: '2026-06-04T08:35:00.000Z',
  },
  {
    id: 'note-004',
    guest_id: 'Ông bà Smith',
    category: 'yeu_cau_dac_biet',
    content: 'Lớn tuổi, cần yên tĩnh, tránh phòng gần khu nhà hàng. Không thích ồn ào.',
    createdAt: '2026-06-04T08:38:00.000Z',
  },
  {
    id: 'note-005',
    guest_id: 'Maria',
    category: 'di_ung',
    content: 'Maria dị ứng gluten. Không ăn bánh mì, mì, bún từ bột mì. Bún gạo và bánh tráng gạo an toàn.',
    createdAt: '2026-06-04T08:40:00.000Z',
  },
  {
    id: 'note-006',
    guest_id: 'Olivia',
    category: 'so_thich',
    content: 'Thích gặp gỡ người dân địa phương, muốn tham gia hoạt động cộng đồng. Gợi ý: lớp nấu ăn và đi chợ cùng chủ nhà.',
    createdAt: '2026-06-04T08:42:00.000Z',
  },
  {
    id: 'note-007',
    guest_id: 'Lee Minho',
    category: 'khac',
    content: 'Travel blogger Hàn Quốc, quay video nhiều. Ưu tiên phòng view đẹp, hướng dẫn viên biết điểm chụp ảnh.',
    createdAt: '2026-06-04T08:45:00.000Z',
  },
];

const reminders = [
  {
    id: 'rem-001',
    task: 'Ra sân bay đón khách Lee Minho',
    time: '2026-06-05T14:00',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T08:50:00.000Z',
  },
  {
    id: 'rem-002',
    task: 'Chuẩn bị đồ ăn sáng cho khách đi tour sớm',
    time: '2026-06-05T05:30',
    channel: 'voice',
    status: 'active',
    createdAt: '2026-06-04T08:52:00.000Z',
  },
  {
    id: 'rem-003',
    task: 'Gọi taxi cho gia đình Ivanov ra bến xe',
    time: '2026-06-06T09:30',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T08:55:00.000Z',
  },
  {
    id: 'rem-004',
    task: 'Dọn phòng số 5 cho khách mới',
    time: '2026-06-04T15:00',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T08:58:00.000Z',
  },
  {
    id: 'rem-005',
    task: 'Tưới mấy chậu mai trước sân',
    time: '2026-06-04T18:00',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T09:00:00.000Z',
  },
  {
    id: 'rem-006',
    task: 'Gọi điện xác nhận tour ngày mai cho khách',
    time: '2026-06-05T08:00',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T09:02:00.000Z',
  },
  {
    id: 'rem-007',
    task: 'Đi đóng tiền điện',
    time: '2026-06-10T08:00',
    channel: 'popup',
    status: 'active',
    createdAt: '2026-06-04T09:05:00.000Z',
  },
];

// ---- Main ----

const DATA_DIR = path.join(__dirname);
const CHATS_DIR = path.join(DATA_DIR, 'chats');

function writeJSON(filename, data) {
  const filePath = path.join(DATA_DIR, filename);
  const json = JSON.stringify(data, null, 2);
  fs.writeFileSync(filePath, json, 'utf-8');
  console.log(`  ✓ ${filename} (${Array.isArray(data) ? data.length : 1} entries)`);
}

function main() {
  console.log('Generating sample data files...\n');

  // Write data files
  writeJSON('rooms.json', rooms);
  writeJSON('tours.json', tours);
  writeJSON('market_tours.json', marketTours);
  writeJSON('lunch_orders.json', lunchOrders);
  writeJSON('notes.json', notes);
  writeJSON('reminders.json', reminders);

  // Also copy to checkpoint directory for reset feature
  const checkpointDir = path.join(DATA_DIR, 'sample_checkpoint');
  if (!fs.existsSync(checkpointDir)) {
    fs.mkdirSync(checkpointDir, { recursive: true });
  }
  console.log('\nSaving checkpoint...');
  writeJSON('sample_checkpoint/rooms.json', rooms);
  writeJSON('sample_checkpoint/tours.json', tours);
  writeJSON('sample_checkpoint/market_tours.json', marketTours);
  writeJSON('sample_checkpoint/lunch_orders.json', lunchOrders);
  writeJSON('sample_checkpoint/notes.json', notes);
  writeJSON('sample_checkpoint/reminders.json', reminders);

  // Copy chats to checkpoint
  if (fs.existsSync(CHATS_DIR)) {
    const checkpointChatsDir = path.join(checkpointDir, 'chats');
    if (fs.existsSync(checkpointChatsDir)) {
      fs.rmSync(checkpointChatsDir, { recursive: true });
    }
    fs.mkdirSync(checkpointChatsDir, { recursive: true });

    const chatFiles = fs.readdirSync(CHATS_DIR).filter(f => f.endsWith('.json'));
    for (const file of chatFiles) {
      fs.copyFileSync(
        path.join(CHATS_DIR, file),
        path.join(checkpointChatsDir, file),
      );
    }
    console.log(`  ✓ sample_checkpoint/chats/ (${chatFiles.length} files)`);
  }

  console.log('\n✅ All data files generated and checkpoint saved!');
  console.log(`   Checkpoint: ${checkpointDir}`);
}

main();
