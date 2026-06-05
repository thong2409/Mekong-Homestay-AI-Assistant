/**
 * Generate 100 sample chat JSON files for RAG data preparation.
 *
 * Covers:
 *   A. Translation (35) – Host↔Guest bilingual translation
 *   B. Tool calling + action (35) – Host commands → tool calls → pending_action → execute
 *   C. Query + results (15) – list_* tools → assistant summarizes
 *   D. Clarification (10) – Missing info → assistant asks → host supplements
 *   E. Correction preview (5) – STT errors → corrector → host confirms
 *
 * Each conversation includes named guests with distinctive traits
 * (nationality, allergies, occasion, preferences).
 *
 * Usage:  node backend/data/generate_samples.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---- Helpers ----

function uuid() {
  return crypto.randomUUID();
}

function ts(offset = 0) {
  // Base: 2026-06-04T07:00:00.000Z, each message +30s
  const base = new Date('2026-06-04T07:00:00.000Z');
  return new Date(base.getTime() + offset * 30000).toISOString();
}

function mid(role, t) {
  const suffixes = { host: 'user', guest: 'user', assistant: 'asst', system: 'sys' };
  return `chat-${Date.now() + t}-${suffixes[role] || 'msg'}`;
}

function speech(lang, mode) {
  return { language: lang, mode };
}

// ---- Conversation definitions ----
// Each entry: { type: 'translation'|'assistant', name, guest: {name, from, trait}, messages: [...] }
// Message spec: [speaker, displayText, language, options?]
//   options: { responseType?, toolName?, toolArgs?, correction? }

const GUESTS = [
  { name: 'John', from: 'Mỹ', trait: 'thích chụp ảnh, đi cùng vợ' },
  { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
  { name: 'Gia đình Tanaka', from: 'Nhật', trait: '2 người lớn + 1 trẻ em, thích sạch sẽ' },
  { name: 'Pierre & Sophie', from: 'Pháp', trait: 'kỷ niệm 10 năm cưới, sành ẩm thực' },
  { name: 'Sarah', from: 'Úc', trait: 'dị ứng hải sản, đi backpack 1 mình' },
  { name: 'Michael', from: 'Canada', trait: 'thích chèo kayak, đi cùng bạn gái Lisa' },
  { name: 'Nhóm backpacker', from: 'Đức', trait: '3 bạn trẻ: Lukas, Anna, Felix, tiết kiệm' },
  { name: 'Maria', from: 'Tây Ban Nha', trait: 'dị ứng gluten, thích yoga' },
  { name: 'David & Emily', from: 'New Zealand', trait: 'nghỉ tuần trăng mật' },
  { name: 'Ông bà Smith', from: 'Mỹ', trait: 'lớn tuổi, cần phòng tầng trệt, thích yên tĩnh' },
  { name: 'Lee Minho', from: 'Hàn Quốc', trait: 'travel blogger, quay video nhiều' },
  { name: 'Ahmed', from: 'UAE', trait: 'gia đình 5 người, cần phòng rộng' },
  { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
  { name: 'Nhóm trekking', from: 'Na Uy', trait: '4 người: Ole, Ingrid, Magnus, Astrid' },
  { name: 'Chen Wei', from: 'Trung Quốc', trait: 'doanh nhân, thích trà, cần yên tĩnh làm việc' },
  { name: 'Olivia', from: 'Thụy Điển', trait: 'sinh viên, gap year, thích gặp gỡ dân địa phương' },
  { name: 'Gia đình Ivanov', from: 'Nga', trait: '2 con nhỏ, cần giường phụ cho trẻ em' },
  { name: 'Hannah', from: 'Ireland', trait: 'viết sách du lịch, ở dài ngày' },
  { name: 'Marco', from: 'Brazil', trait: 'thích nhạc sống, chơi guitar' },
  { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
];

function pickGuest(i) {
  return GUESTS[i % GUESTS.length];
}

// ---- Conversation builders ----

function buildTranslationConversations() {
  const convos = [];

  const scenarios = [
    // 1-5: Guest greetings & intros
    {
      name: 'Chào hỏi & giới thiệu',
      messages: [
        ['host', 'Chào quý khách, chào mừng đến với homestay của chúng tôi!', 'vi'],
        ['assistant', 'Welcome to our homestay!', 'en', { speech: 'message' }],
        ['guest', 'Thank you! The place looks beautiful. How long has this homestay been here?', 'en'],
        ['assistant', 'Cảm ơn quý khách! Homestay của chúng tôi đã hoạt động được 5 năm rồi ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(0),
    },
    {
      name: 'Khách hỏi về thời tiết',
      messages: [
        ['guest', 'What is the weather like today? Is it going to rain?', 'en'],
        ['assistant', 'Hôm nay trời nắng đẹp, khoảng 32 độ C. Có thể có mưa nhẹ vào buổi chiều ạ.', 'vi', { speech: 'message' }],
        ['host', 'Trời hôm nay nắng tốt, thích hợp đi chợ nổi. Để tôi hỏi khách có muốn đi không.', 'vi'],
        ['assistant', 'The weather is sunny and nice today, around 32°C. There might be light rain in the afternoon. Would you like to visit the floating market?', 'en', { speech: 'message' }],
        ['guest', 'Yes, I would love to see the floating market! What time should we go?', 'en'],
        ['assistant', 'Dạ khách nói muốn đi chợ nổi và hỏi mấy giờ nên đi ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(1),
    },
    {
      name: 'Khách hỏi đồ ăn sáng',
      messages: [
        ['guest', 'What do you have for breakfast? I am vegetarian.', 'en'],
        ['assistant', 'Khách hỏi có món gì cho bữa sáng và nói khách ăn chay ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có bánh mì, phở chay, trái cây và cà phê sữa đá.', 'vi'],
        ['assistant', 'We have banh mi, vegetarian pho, fresh fruit, and Vietnamese iced coffee with milk.', 'en', { speech: 'message' }],
        ['guest', 'I will try the vegetarian pho and an iced coffee. Thank you!', 'en'],
        ['assistant', 'Dạ khách gọi phở chay và cà phê sữa đá ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
    },
    {
      name: 'Khách hỏi về chợ nổi Cái Răng',
      messages: [
        ['guest', 'I heard about the Cai Rang floating market. Can you tell me more about it?', 'en'],
        ['assistant', 'Chợ nổi Cái Răng là chợ nổi lớn nhất miền Tây, cách đây khoảng 6km. Chợ họp từ 5h sáng đến khoảng 9h. Trên sông có hàng trăm ghe thuyền bán trái cây, đồ ăn sáng và đặc sản miền Tây.', 'vi', { speech: 'message' }],
        ['host', 'Chợ nổi Cái Răng lớn nhất Cần Thơ, đi khoảng 30 phút. Để tôi nói khách.', 'vi'],
        ['assistant', 'Cai Rang is the largest floating market in the Mekong Delta, about 30 minutes from here by boat. Hundreds of boats gather every morning from 5 AM to 9 AM, selling tropical fruits, breakfast dishes, and local specialties.', 'en', { speech: 'message' }],
        ['guest', 'That sounds amazing! Can we go there tomorrow morning?', 'en'],
        ['assistant', 'Dạ khách rất thích và muốn đi chợ nổi Cái Răng vào sáng mai ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(0),
    },
    {
      name: 'Chủ nhà hỏi khách về giấc ngủ',
      messages: [
        ['host', 'Tối qua quý khách ngủ ngon không? Có cần thêm gối hay mền không?', 'vi'],
        ['assistant', 'Did you sleep well last night? Do you need extra pillows or blankets?', 'en', { speech: 'message' }],
        ['guest', 'I slept very well, thank you! The room is comfortable. Maybe one extra pillow would be nice.', 'en'],
        ['assistant', 'Dạ khách ngủ rất ngon, phòng thoải mái. Khách xin thêm một cái gối ạ.', 'vi', { speech: 'message' }],
        ['host', 'Được, để tôi mang thêm gối cho khách liền.', 'vi'],
        ['assistant', 'Sure, I will bring you an extra pillow right away.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'David & Emily', from: 'New Zealand', trait: 'nghỉ tuần trăng mật' },
    },
    // 6-10: Cultural topics
    {
      name: 'Khách hỏi về bánh xèo',
      messages: [
        ['guest', 'I saw a sign saying "Banh Xeo." What is that exactly?', 'en'],
        ['assistant', 'Bánh Xèo (Vietnamese crispy pancake) là món bánh làm từ bột gạo pha nước cốt dừa, đổ mỏng trên chảo lớn, nhân tôm thịt và giá đỗ. Ăn kèm rau sống và nước mắm chua ngọt. Đây là đặc sản miền Tây rất nổi tiếng.', 'vi', { speech: 'message' }],
        ['host', 'Bánh xèo là bánh bột gạo, nhân tôm thịt, ăn với rau. Ngon lắm!', 'vi'],
        ['assistant', 'Banh Xeo is a Vietnamese crispy rice-flour pancake with coconut milk, filled with shrimp, pork, and bean sprouts. You wrap pieces in fresh herbs and lettuce, then dip in sweet-sour fish sauce. It is a famous Mekong Delta specialty!', 'en', { speech: 'message' }],
        ['guest', 'Wow, that sounds delicious! Can I try making it myself?', 'en'],
        ['assistant', 'Dạ khách khen ngon và muốn thử tự làm bánh xèo ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
    },
    {
      name: 'Khách hỏi về Cải Lương',
      messages: [
        ['guest', 'Someone mentioned "Cai Luong" at dinner. What kind of music is that?', 'en'],
        ['assistant', 'Cải Lương (Vietnamese reformed theater) là loại hình nghệ thuật sân khấu truyền thống Nam Bộ, kết hợp giữa ca hát, diễn xuất và nhạc cụ dân tộc. Ra đời đầu thế kỷ 20, Cải Lương thường kể các câu chuyện lịch sử, tình yêu và gia đình bằng tiếng Việt.', 'vi', { speech: 'message' }],
        ['host', 'Cải Lương là nhạc kịch miền Nam, như opera vậy. Tối nay có suất diễn ở làng bên.', 'vi'],
        ['assistant', 'Cai Luong is Southern Vietnamese reformed theater — think of it like a folk opera. It blends singing, acting, and traditional instruments to tell stories about history, love, and family. There is actually a performance tonight in the next village!', 'en', { speech: 'message' }],
        ['guest', 'I would love to see that tonight! How do I get there?', 'en'],
        ['assistant', 'Dạ khách rất thích và muốn đi xem Cải Lương tối nay, hỏi đường đi ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(5),
    },
    {
      name: 'Hỏi về đờn ca tài tử',
      messages: [
        ['guest', 'I heard some beautiful music by the river last night. What was that?', 'en'],
        ['assistant', 'Đó là Đờn Ca Tài Tử (Southern Vietnamese folk music) — một loại hình âm nhạc dân gian Nam Bộ được UNESCO công nhận là di sản văn hóa phi vật thể. Nhạc công chơi đàn kìm, đàn tranh, đàn cò và ca sĩ hát những bài vọng cổ ngọt ngào.', 'vi', { speech: 'message' }],
        ['host', 'Ở đây tối nào cũng có đờn ca tài tử bên bờ sông. Khách thích thì tối nay ra nghe tiếp.', 'vi'],
        ['assistant', 'That is Don Ca Tai Tu — Southern Vietnamese folk music recognized by UNESCO as intangible cultural heritage. Musicians play traditional instruments like the two-stringed fiddle and zither while singers perform soulful melodies. They play every evening by the river — you can go again tonight!', 'en', { speech: 'message' }],
        ['guest', 'UNESCO heritage? That is incredible. I will definitely go again tonight.', 'en'],
        ['assistant', 'Dạ khách rất ấn tượng khi biết đây là di sản UNESCO và sẽ đi nghe lại tối nay ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Marco', from: 'Brazil', trait: 'thích nhạc sống, chơi guitar' },
    },
    {
      name: 'Khách hỏi về trái cây miền Tây',
      messages: [
        ['guest', 'I see so many fruits I have never seen before at the market. What fruits are unique to this region?', 'en'],
        ['assistant', 'Miền Tây nổi tiếng với nhiều loại trái cây nhiệt đới: sầu riêng (durian), măng cụt (mangosteen), chôm chôm (rambutan), vú sữa (milk fruit), và xoài Cát Chu. Mùa hè là mùa trái cây ngon nhất ạ.', 'vi', { speech: 'message' }],
        ['host', 'Xoài Cát Chu của mình ngọt lắm, vú sữa cũng đang mùa. Để tôi hái cho khách ăn thử.', 'vi'],
        ['assistant', 'The Mekong Delta is famous for durian, mangosteen, rambutan, milk fruit (vu sua), and Cat Chu mangoes — one of the sweetest mango varieties in Vietnam. Summer is peak fruit season. The host says he will pick some fresh vu sua for you to try!', 'en', { speech: 'message' }],
        ['guest', 'Fresh from the tree? That would be wonderful! What does vu sua taste like?', 'en'],
        ['assistant', 'Dạ khách rất thích được ăn trái cây hái từ trên cây và hỏi vú sữa có vị như thế nào ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Sarah', from: 'Úc', trait: 'dị ứng hải sản, đi backpack 1 mình' },
    },
    {
      name: 'Khách hỏi về cá tai tượng',
      messages: [
        ['guest', 'The host mentioned "Ca Tai Tuong" at dinner last night. What kind of fish is that?', 'en'],
        ['assistant', 'Cá Tai Tượng (giant gourami) là loài cá nước ngọt lớn, có thể nặng tới 7kg. Thịt cá dai, ngọt, thường được chiên xù hoặc nấu canh chua. Đây là đặc sản của vùng sông nước miền Tây.', 'vi', { speech: 'message' }],
        ['host', 'Cá tai tượng chiên xù là món ngon nhất ở đây. Con cá to cỡ bàn tay, chiên giòn, ăn với mắm me.', 'vi'],
        ['assistant', 'Ca Tai Tuong is a giant gourami — a large freshwater fish that can grow up to 7 kg. The meat is firm and slightly sweet. The most popular preparation here is deep-fried whole with a crispy crust, served with tamarind dipping sauce. It is a signature dish of the Mekong Delta!', 'en', { speech: 'message' }],
        ['guest', 'A 7 kg fish? That is huge! I would love to try the deep-fried version for lunch.', 'en'],
        ['assistant', 'Dạ khách rất ngạc nhiên về kích thước cá và muốn ăn món cá tai tượng chiên xù cho bữa trưa ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(1),
    },
    // 11-15: Practical conversations
    {
      name: 'Khách hỏi wifi',
      messages: [
        ['guest', 'What is the WiFi password? I need to check my email.', 'en'],
        ['assistant', 'Khách hỏi mật khẩu WiFi để kiểm tra email ạ.', 'vi', { speech: 'message' }],
        ['host', 'WiFi là MekongHomestay2026, không có mật khẩu.', 'vi'],
        ['assistant', 'The WiFi name is MekongHomestay2026, and there is no password needed.', 'en', { speech: 'message' }],
        ['guest', 'Great, thank you! Also, is there a good spot with strong signal?', 'en'],
        ['assistant', 'Dạ khách cảm ơn và hỏi có chỗ nào sóng WiFi mạnh không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Ngồi ở sân trước hoặc khu vực nhà hàng là sóng mạnh nhất. Trong phòng đôi khi hơi yếu.', 'vi'],
        ['assistant', 'The front patio and the restaurant area have the strongest signal. The rooms can be a bit weak sometimes.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Chen Wei', from: 'Trung Quốc', trait: 'doanh nhân, thích trà, cần yên tĩnh làm việc' },
    },
    {
      name: 'Khách hỏi đường ra chợ gần nhất',
      messages: [
        ['guest', 'Is there a convenience store or market nearby? I need to buy some sunscreen.', 'en'],
        ['assistant', 'Khách hỏi có tiệm tạp hóa hay chợ gần đây không để mua kem chống nắng ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có chợ nhỏ cách đây 500m, đi bộ 5 phút. Rẽ trái ở cổng, đi thẳng là tới.', 'vi'],
        ['assistant', 'There is a small local market about 500 meters away — a 5-minute walk. Turn left at the gate and go straight.', 'en', { speech: 'message' }],
        ['guest', 'Perfect, I will walk there now. Do they accept credit cards?', 'en'],
        ['assistant', 'Dạ khách hỏi chợ có nhận thẻ tín dụng không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Ở chợ chỉ nhận tiền mặt thôi. Tôi có thể đổi tiền cho khách nếu cần.', 'vi'],
        ['assistant', 'The market only accepts cash. The host can exchange money for you if needed.', 'en', { speech: 'message' }],
      ],
      guest: pickGuest(4),
    },
    {
      name: 'Khách hỏi giờ tàu xe',
      messages: [
        ['guest', 'We need to catch a bus to Ho Chi Minh City on Friday. What time do buses leave from here?', 'en'],
        ['assistant', 'Khách cần bắt xe buýt đi Sài Gòn vào thứ Sáu, hỏi giờ xe chạy ạ.', 'vi', { speech: 'message' }],
        ['host', 'Xe đi Sài Gòn có chuyến 6h sáng, 10h, 14h và 20h. Tôi có thể gọi xe đến đón khách ở cổng.', 'vi'],
        ['assistant', 'Buses to Ho Chi Minh City depart at 6 AM, 10 AM, 2 PM, and 8 PM. The host can arrange for the bus to pick you up right at the gate.', 'en', { speech: 'message' }],
        ['guest', 'The 10 AM bus would be perfect. Could you please arrange that for us?', 'en'],
        ['assistant', 'Dạ khách chọn chuyến 10h sáng và nhờ đặt giúp ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'David & Emily', from: 'New Zealand', trait: 'nghỉ tuần trăng mật' },
    },
    {
      name: 'Khách hỏi về an toàn khu vực',
      messages: [
        ['guest', 'Is this area safe to walk around at night? I like taking evening strolls.', 'en'],
        ['assistant', 'Khách hỏi khu vực này có an toàn để đi dạo buổi tối không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Rất an toàn. Hàng xóm thân thiện, có đèn đường. Nhưng đừng đi quá xa bờ sông vì tối không có lan can.', 'vi'],
        ['assistant', 'This area is very safe — friendly neighbors and street lights all along the road. Just do not walk too close to the riverbank at night since there are no guardrails.', 'en', { speech: 'message' }],
        ['guest', 'Thank you for the advice. I will stay on the main road.', 'en'],
        ['assistant', 'Dạ khách cảm ơn và sẽ đi trên đường chính ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Olivia', from: 'Thụy Điển', trait: 'sinh viên, gap year, thích gặp gỡ dân địa phương' },
    },
    {
      name: 'Khách muốn thuê xe đạp',
      messages: [
        ['guest', 'Do you have bicycles for rent? We want to explore the countryside.', 'en'],
        ['assistant', 'Khách hỏi có xe đạp cho thuê không, muốn đạp xe khám phá vùng quê ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có 4 chiếc xe đạp, 50 ngàn một ngày. Đường làng đẹp lắm, chạy dọc theo kênh rạch.', 'vi'],
        ['assistant', 'We have 4 bicycles available, 50,000 VND per day. The countryside roads along the canals are beautiful for cycling!', 'en', { speech: 'message' }],
        ['guest', 'Great price! We will take two bikes for the whole day tomorrow.', 'en'],
        ['assistant', 'Dạ khách đồng ý giá và muốn thuê 2 xe đạp cho cả ngày mai ạ.', 'vi', { speech: 'message' }],
        ['host', 'Ok, để tôi chuẩn bị xe, bơm bánh cho khách. Sáng mai lấy xe ở sân trước.', 'vi'],
        ['assistant', 'Sure, I will prepare the bikes and pump the tires. You can pick them up tomorrow morning at the front yard.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Nhóm backpacker', from: 'Đức', trait: '3 bạn trẻ: Lukas, Anna, Felix, tiết kiệm' },
    },
    // 16-20: Mixed interactions
    {
      name: 'Chủ nhà giới thiệu dịch vụ',
      messages: [
        ['host', 'Bên mình có tour chợ nổi, tour sông nước, lớp nấu ăn và massage. Khách thích gì?', 'vi'],
        ['assistant', 'We offer floating market tours, river tours, cooking classes, and massage. What would you like to try?', 'en', { speech: 'message' }],
        ['guest', 'The cooking class sounds wonderful! What dishes do you teach?', 'en'],
        ['assistant', 'Dạ khách thích lớp nấu ăn và hỏi dạy những món gì ạ.', 'vi', { speech: 'message' }],
        ['host', 'Dạy bánh xèo, gỏi cuốn, cá kho tộ, canh chua. Học 3 tiếng, bao nguyên liệu, giá 300 ngàn.', 'vi'],
        ['assistant', 'We teach banh xeo (crispy pancake), fresh spring rolls, caramelized fish in clay pot, and sour soup. It is a 3-hour class with all ingredients included, priced at 300,000 VND per person.', 'en', { speech: 'message' }],
        ['guest', 'I am in! Can I book the cooking class for tomorrow afternoon?', 'en'],
        ['assistant', 'Dạ khách rất thích và muốn đặt lớp nấu ăn cho chiều mai ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
    },
    {
      name: 'Chủ nhà thông báo giờ ăn',
      messages: [
        ['host', 'Bữa trưa sẽ dọn lúc 11:30. Hôm nay có lẩu mắm, cá kho tộ và rau luộc.', 'vi'],
        ['assistant', 'Lunch will be served at 11:30 AM. Today we have lau mam (fermented fish hotpot), caramelized fish in clay pot, and boiled vegetables.', 'en', { speech: 'message' }],
        ['guest', 'Fermented fish hotpot? That sounds very... adventurous! Is it very strong tasting?', 'en'],
        ['assistant', 'Lẩu Mắm (fermented fish hotpot) là món lẩu đặc trưng miền Tây, nấu từ mắm cá linh hoặc mắm cá sặc, ăn kèm với cá tươi, tôm, mực, rau đồng và bún. Vị đậm đà, thơm mùi mắm nhưng không quá nồng — rất ngon và đặc biệt.', 'vi', { speech: 'message' }],
        ['host', 'Lẩu mắm ăn với bún, rau, cá tươi. Vị đậm đà, không tanh đâu. Món này là đặc sản miền Tây đó!', 'vi'],
        ['assistant', 'Lau Mam is the Mekong Delta signature hotpot — it is made with fermented fish paste as the broth base, then you cook fresh fish, shrimp, squid, and wild herbs in it at the table. The taste is rich and savory, not overwhelmingly strong. It is considered the soul of Mekong cuisine!', 'en', { speech: 'message' }],
        ['guest', 'Alright, I am excited to try it! I love experiencing local food culture.', 'en'],
        ['assistant', 'Dạ khách rất hào hứng muốn thử lẩu mắm và thích trải nghiệm văn hóa ẩm thực địa phương ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
    },
    {
      name: 'Khách khen phòng ốc',
      messages: [
        ['guest', 'The room is absolutely gorgeous! I love the wooden furniture and the river view from the balcony.', 'en'],
        ['assistant', 'Khách khen phòng rất đẹp, thích đồ gỗ và view sông từ ban công ạ.', 'vi', { speech: 'message' }],
        ['host', 'Cảm ơn khách. Đồ gỗ này là do thợ địa phương làm đó. Còn view sông thì buổi sáng sương mù đẹp lắm.', 'vi'],
        ['assistant', 'Thank you! The wooden furniture is handcrafted by local artisans. And the river view is especially beautiful in the early morning with the mist over the water.', 'en', { speech: 'message' }],
        ['guest', 'Handcrafted by locals? That makes it even more special. Do they sell furniture to take home?', 'en'],
        ['assistant', 'Dạ khách rất ấn tượng khi biết đồ gỗ làm bởi thợ địa phương và hỏi có bán đồ gỗ để mang về không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có, xưởng cách đây 2km. Tôi có thể dẫn khách đi xem, họ làm đồ nhỏ như hộp, khay, tượng gỗ.', 'vi'],
        ['assistant', 'Yes, the workshop is about 2 km from here. The host can take you there — they make small items like wooden boxes, trays, and carved figurines that are easy to pack.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Gia đình Tanaka', from: 'Nhật', trait: '2 người lớn + 1 trẻ em, thích sạch sẽ' },
    },
    {
      name: 'Khách cần giặt ủi',
      messages: [
        ['guest', 'Is there laundry service here? We have been traveling for a week and need to wash some clothes.', 'en'],
        ['assistant', 'Khách hỏi có dịch vụ giặt ủi không, đã đi du lịch 1 tuần và cần giặt quần áo ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có dịch vụ giặt ủi, 30 ngàn một kg. Gửi đồ trước 10h sáng thì chiều có ngay.', 'vi'],
        ['assistant', 'Yes, we have laundry service — 30,000 VND per kilogram. If you drop off your clothes before 10 AM, they will be ready by the afternoon.', 'en', { speech: 'message' }],
        ['guest', 'Perfect! I will bring our laundry down after breakfast. Can you also do ironing?', 'en'],
        ['assistant', 'Dạ khách sẽ mang đồ xuống sau bữa sáng và hỏi có ủi đồ không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có ủi đồ luôn, miễn phí. Khách cứ để trong giỏ trước cửa phòng.', 'vi'],
        ['assistant', 'Yes, ironing is included for free. You can just leave the laundry basket outside your room door.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Gia đình Ivanov', from: 'Nga', trait: '2 con nhỏ, cần giường phụ cho trẻ em' },
    },
    {
      name: 'Khách cần bác sĩ',
      messages: [
        ['guest', 'My child has a mild fever. Is there a clinic or pharmacy nearby?', 'en'],
        ['assistant', 'Khách nói con bị sốt nhẹ và hỏi có phòng khám hay nhà thuốc gần đây không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có nhà thuốc cách 1km, tôi chở khách đi ngay. Cũng có phòng khám cách 3km nếu cần bác sĩ.', 'vi'],
        ['assistant', 'There is a pharmacy 1 km away — the host can drive you there right now. There is also a clinic 3 km away if your child needs to see a doctor.', 'en', { speech: 'message' }],
        ['guest', 'Thank you so much. The pharmacy should be enough for now — just some children\'s fever medicine.', 'en'],
        ['assistant', 'Dạ khách cảm ơn, nói nhà thuốc là đủ, chỉ cần thuốc hạ sốt cho trẻ em ạ.', 'vi', { speech: 'message' }],
        ['host', 'Tôi chạy xe máy chở khách đi mua thuốc ngay bây giờ. 5 phút tới.', 'vi'],
        ['assistant', 'I will take you on the motorbike to get the medicine right now. I will be there in 5 minutes.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Gia đình Ivanov', from: 'Nga', trait: '2 con nhỏ, cần giường phụ cho trẻ em' },
    },
    // 21-25: More casual conversations
    {
      name: 'Khách hỏi chụp ảnh',
      messages: [
        ['guest', 'Where are the best spots for photography around here? I want to capture the sunrise over the river.', 'en'],
        ['assistant', 'Khách hỏi chỗ chụp ảnh đẹp, muốn chụp bình minh trên sông ạ.', 'vi', { speech: 'message' }],
        ['host', 'Cầu tàu trước nhà là điểm chụp bình minh đẹp nhất. Còn cầu tre cách 1km cũng đẹp, có dừa nước hai bên.', 'vi'],
        ['assistant', 'The dock right in front of the house is the best sunrise photography spot. There is also a bamboo bridge about 1 km away that is stunning — lined with nipa palms on both sides.', 'en', { speech: 'message' }],
        ['guest', 'Thank you! What time does the sun rise these days?', 'en'],
        ['assistant', 'Dạ khách cảm ơn và hỏi mặt trời mọc lúc mấy giờ ạ.', 'vi', { speech: 'message' }],
        ['host', 'Mặt trời mọc khoảng 5:30 sáng. Khách nên ra cầu tàu trước 5:15 để canh góc đẹp.', 'vi'],
        ['assistant', 'Sunrise is around 5:30 AM. You should be at the dock by 5:15 AM to find the best angle.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Lee Minho', from: 'Hàn Quốc', trait: 'travel blogger, quay video nhiều' },
    },
    {
      name: 'Khách hỏi về Tết miền Tây',
      messages: [
        ['guest', 'I have heard about Vietnamese Tet holiday. How do people celebrate Tet in the Mekong Delta?', 'en'],
        ['assistant', 'Tết ở miền Tây rất đặc biệt: nhà nào cũng làm bánh tét, đi chợ hoa xuân, và có tục "xông đất" đầu năm. Trên sông còn có chợ hoa nổi, ghe thuyền chở đầy hoa kiểng và trái cây chưng Tết.', 'vi', { speech: 'message' }],
        ['host', 'Tết miền Tây vui lắm! Nhà nhà làm bánh tét, dưa hấu đỏ, mai vàng. Có múa lân trên sông nữa.', 'vi'],
        ['assistant', 'Tet in the Mekong Delta is wonderful! Every family makes banh tet (cylindrical sticky rice cakes), decorates with yellow apricot blossoms (mai), and red watermelons for luck. There is even a floating flower market where boats are piled high with blossoms. Some villages have lion dances on boats — it is a unique Mekong tradition!', 'en', { speech: 'message' }],
        ['guest', 'A lion dance on boats? That is incredible! When exactly is Tet next year?', 'en'],
        ['assistant', 'Dạ khách rất thích múa lân trên thuyền và hỏi ngày Tết năm sau ạ.', 'vi', { speech: 'message' }],
      ],
      guest: pickGuest(3),
    },
    {
      name: 'Chủ nhà mời khách uống trà',
      messages: [
        ['host', 'Mời quý khách uống trà sen. Trà này do nhà tôi tự ướp đó.', 'vi'],
        ['assistant', 'Please enjoy some lotus tea. This tea is scented in-house by our family.', 'en', { speech: 'message' }],
        ['guest', 'Homemade lotus tea? That is so special! It smells wonderful. How do you make it?', 'en'],
        ['assistant', 'Dạ khách rất thích trà sen tự làm, khen thơm và hỏi cách làm ạ.', 'vi', { speech: 'message' }],
        ['host', 'Lấy trà xanh Thái Nguyên, ướp với nhụy sen tươi hái ở đầm sen sau nhà. Ủ 3 ngày cho thấm hương.', 'vi'],
        ['assistant', 'We use green tea from Thai Nguyen province and scent it with fresh lotus stamens from the lotus pond behind the house. The tea is infused for three days to absorb the fragrance completely.', 'en', { speech: 'message' }],
        ['guest', 'Three days! The care and patience really shows in the taste. May I buy some to take home?', 'en'],
        ['assistant', 'Dạ khách ấn tượng với công phu 3 ngày ướp trà và muốn mua một ít mang về ạ.', 'vi', { speech: 'message' }],
      ],
      guest: { name: 'Chen Wei', from: 'Trung Quốc', trait: 'doanh nhân, thích trà, cần yên tĩnh làm việc' },
    },
    {
      name: 'Khách muốn đổi phòng',
      messages: [
        ['guest', 'Our room is lovely, but it is a bit close to the kitchen and gets noisy in the morning. Is there a quieter room available?', 'en'],
        ['assistant', 'Khách khen phòng đẹp nhưng hơi gần bếp nên ồn vào buổi sáng, hỏi có phòng nào yên tĩnh hơn không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có phòng số 5 ở cuối dãy, view vườn trái cây, rất yên tĩnh. Để tôi dọn phòng đó cho khách.', 'vi'],
        ['assistant', 'Room 5 at the end of the row is available — it has a fruit garden view and is very quiet. The host will prepare that room for you.', 'en', { speech: 'message' }],
        ['guest', 'That sounds perfect! Thank you so much for accommodating us.', 'en'],
        ['assistant', 'Dạ khách rất hài lòng với phòng số 5 và cảm ơn ạ.', 'vi', { speech: 'message' }],
        ['host', 'Không có chi. Khách cứ ở phòng cũ, chiều nay tôi dọn xong phòng mới sẽ báo khách chuyển qua.', 'vi'],
        ['assistant', 'No problem at all. You can stay in your current room — the host will let you know when the new room is ready this afternoon.', 'en', { speech: 'message' }],
      ],
      guest: { name: 'Ông bà Smith', from: 'Mỹ', trait: 'lớn tuổi, cần phòng tầng trệt, thích yên tĩnh' },
    },
    {
      name: 'Khách hỏi về địa điểm tham quan',
      messages: [
        ['guest', 'Besides the floating market, what other attractions are worth visiting nearby?', 'en'],
        ['assistant', 'Khách hỏi ngoài chợ nổi ra còn điểm tham quan nào đáng đi gần đây không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có vườn cò Bằng Lăng, Cồn Sơn, chùa Ông, và nhà cổ Bình Thủy. Mỗi nơi cách 5-10km.', 'vi'],
        ['assistant', 'There is Bang Lang Stork Garden, Con Son Islet, Ong Temple, and the Binh Thuy ancient house. Each is about 5 to 10 km from here.', 'en', { speech: 'message' }],
        ['guest', 'Con Son islet sounds interesting! What can we do there?', 'en'],
        ['assistant', 'Dạ khách thích Cồn Sơn và hỏi có thể làm gì ở đó ạ.', 'vi', { speech: 'message' }],
        ['host', 'Cồn Sơn có vườn trái cây, nuôi cá bè, làm bánh dân gian, và đi ghe nhỏ qua rạch. Vui lắm!', 'vi'],
        ['assistant', 'Con Son islet has fruit orchards, fish cage farms, traditional cake-making workshops, and small boat rides through the canals. It is a really fun half-day trip!', 'en', { speech: 'message' }],
      ],
      guest: pickGuest(2),
    },
  ];

  // Build structured messages
  for (const s of scenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = {
        id: `chat-sample-${i}-${speaker}`,
        speaker,
        displayText,
        language,
        timestamp: ts(i),
      };
      if (opts.speech) {
        msg.speech = speech(language, opts.speech);
      }
      return msg;
    });

    convos.push({
      type: 'translation',
      name: s.name,
      guest: s.guest,
      messages,
    });
  }

  // Fill remaining translation convos to reach 35
  const extraTranslation = [
    {
      name: 'Khách hỏi về cá lóc nướng',
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
      messages: [
        ['guest', 'Last night I saw people grilling fish wrapped in straw by the river. What dish is that?', 'en'],
        ['assistant', 'Đó là món Cá Lóc Nướng Trui — cá lóc (snakehead fish) được nướng nguyên con trong rơm, không đánh vảy, để da cháy xém còn thịt bên trong vẫn ngọt mềm. Đây là món ăn dân dã đặc trưng của miền Tây.', 'vi', { speech: 'message' }],
        ['host', 'Cá lóc nướng trui là món ruột của dân miền Tây. Nướng rơm cho thơm, chấm mắm me hoặc muối ớt chanh.', 'vi'],
        ['assistant', 'That is Ca Loc Nuong Trui — whole snakehead fish grilled inside burning straw without scaling. The skin chars and smokes while the meat stays juicy and sweet. You peel off the charred skin, then dip the white meat in tamarind sauce or chili-lime salt. It is the quintessential Mekong Delta rustic dish!', 'en', { speech: 'message' }],
        ['guest', 'Grilled in straw?! We absolutely have to try that tonight!', 'en'],
        ['assistant', 'Dạ khách rất bất ngờ với cách nướng cá trong rơm và nhất định muốn ăn tối nay ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      name: 'Host nhắn khách qua assistant',
      guest: pickGuest(7),
      messages: [
        ['host', 'Nhắn khách là trưa nay có bánh xèo, hỏi khách có ăn được tôm không.', 'vi'],
        ['assistant', 'For lunch today we are making banh xeo. Do you eat shrimp? The host wants to check before preparing.', 'en', { speech: 'message' }],
        ['guest', 'Yes, I eat shrimp! And I am very excited for banh xeo. I have been wanting to try it since I arrived in Vietnam.', 'en'],
        ['assistant', 'Dạ khách nói ăn được tôm và rất hào hứng muốn thử bánh xèo từ khi đến Việt Nam ạ.', 'vi', { speech: 'message' }],
        ['host', 'Tốt quá. Bánh xèo sẽ dọn lúc 12h, có cả nước mắm chay cho khách nào không ăn mắm.', 'vi'],
        ['assistant', 'Great. Banh xeo will be served at noon. There will also be vegetarian dipping sauce available for anyone who prefers it.', 'en', { speech: 'message' }],
      ],
    },
    {
      name: 'Khách hỏi về đom đóm',
      guest: pickGuest(8),
      messages: [
        ['guest', 'I saw fireflies last night along the canal! I have never seen so many. Is that common here?', 'en'],
        ['assistant', 'Dạ đom đóm rất nhiều ở đây, nhất là mùa mưa từ tháng 5 đến tháng 10. Dọc theo kênh rạch, nhất là những đoạn có nhiều cây dừa nước, đom đóm tụ về hàng ngàn con mỗi đêm. Rất đẹp ạ.', 'vi', { speech: 'message' }],
        ['host', 'Mùa này đom đóm nhiều lắm. Tối nào cũng có. Khách thích thì tối nay tôi chở ra bờ kênh xa hơn, chỗ đó đom đóm dày như sao.', 'vi'],
        ['assistant', 'Fireflies are very common here, especially during the rainy season from May to October. Thousands gather along the canals where nipa palms grow. The host says tonight he can take you to a spot further along the canal where the fireflies are as dense as stars — it is spectacular!', 'en', { speech: 'message' }],
        ['guest', 'That sounds magical! Yes, please take us there tonight!', 'en'],
        ['assistant', 'Dạ khách rất thích thú và muốn được dẫn đi xem đom đóm tối nay ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      name: 'Khách hỏi mua quà lưu niệm',
      guest: pickGuest(9),
      messages: [
        ['guest', 'I want to buy some souvenirs for my family. What local products do you recommend?', 'en'],
        ['assistant', 'Khách muốn mua quà lưu niệm cho gia đình và hỏi đặc sản địa phương nào nên mua ạ.', 'vi', { speech: 'message' }],
        ['host', 'Có kẹo dừa Bến Tre, bánh phồng tôm, khô cá lóc, mật ong tràm, và khăn lụa Tân Châu. Chợ nổi cũng bán nhiều đồ thủ công.', 'vi'],
        ['assistant', 'Local specialties include Ben Tre coconut candy, shrimp crackers, dried snakehead fish, cajeput honey, and Tan Chau silk scarves. The floating market also has many handmade crafts — woven baskets, coconut shell bowls, and palm-leaf paintings.', 'en', { speech: 'message' }],
        ['guest', 'Coconut candy and a silk scarf sound perfect! Where can I buy them?', 'en'],
        ['assistant', 'Dạ khách thích kẹo dừa và khăn lụa, hỏi mua ở đâu ạ.', 'vi', { speech: 'message' }],
        ['host', 'Chợ Cần Thơ có đủ hết. Sáng mai tôi chở khách đi, tiện thể đi chợ luôn.', 'vi'],
        ['assistant', 'Can Tho market has everything. The host can drive you there tomorrow morning — it is also a great chance to experience a local market!', 'en', { speech: 'message' }],
      ],
    },
    {
      name: 'Khách hỏi cách pha cà phê sữa đá',
      guest: pickGuest(6),
      messages: [
        ['guest', 'Vietnamese iced coffee is the best I have ever had! Can you teach me how to make it?', 'en'],
        ['assistant', 'Khách khen cà phê sữa đá Việt Nam ngon nhất và muốn học cách pha ạ.', 'vi', { speech: 'message' }],
        ['host', 'Cà phê sữa đá cần cà phê Robusta hạt to, pha bằng phin nhôm. Cho 2 muỗng sữa đặc vào ly, đặt phin lên, cho cà phê vào, nén nhẹ, chế nước sôi 96 độ. Đợi nhỏ giọt 5-7 phút. Khuấy đều rồi đổ ra ly đá.', 'vi'],
        ['assistant', 'You need coarse-ground Vietnamese Robusta coffee and a traditional aluminum phin filter. Put 2 tablespoons of condensed milk in your glass, place the phin on top, add the coffee, press it lightly with the insert, and pour 96°C hot water over it. Wait 5-7 minutes for it to drip through, stir well, then pour over a full glass of ice. The host says he can show you step by step tomorrow morning!', 'en', { speech: 'message' }],
        ['guest', 'Amazing, I am writing this down! Is the Robusta coffee available to buy?', 'en'],
        ['assistant', 'Dạ khách rất thích và đang ghi chép công thức, hỏi có bán cà phê Robusta không ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      name: 'Trò chuyện về cuộc sống miền Tây',
      guest: pickGuest(12),
      messages: [
        ['guest', 'What is daily life like for people living along the Mekong rivers?', 'en'],
        ['assistant', 'Cuộc sống của người dân miền Tây gắn liền với sông nước. Sáng sớm họ đi chợ nổi bằng ghe, ban ngày làm vườn trái cây hoặc đánh bắt cá, chiều tối ngồi trước hiên nhà uống trà ngắm sông. Nhịp sống chậm rãi, bình yên và gần gũi với thiên nhiên.', 'vi', { speech: 'message' }],
        ['host', 'Dân miền Tây sống theo con nước. Mùa nước nổi thì đi ghe, mùa khô thì làm vườn. Đơn giản vậy đó mà vui.', 'vi'],
        ['assistant', 'Life here moves with the river. In the morning, people boat to the floating market for their daily shopping. During the day they tend fruit orchards or fish. Evenings are spent sitting on the porch with tea, watching the river flow by. During the floating season (when the Mekong rises), everyone uses boats to get around — even to visit neighbors. It is a simple, peaceful rhythm tied deeply to the water.', 'en', { speech: 'message' }],
        ['guest', 'That sounds like a completely different world from the city. I envy the peacefulness.', 'en'],
        ['assistant', 'Dạ khách nói cuộc sống ở đây hoàn toàn khác với thành phố và rất ngưỡng mộ sự bình yên ạ.', 'vi', { speech: 'message' }],
      ],
    },
  ];

  for (const s of extraTranslation) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = {
        id: `chat-sample-${i}-${speaker}`,
        speaker,
        displayText,
        language,
        timestamp: ts(i),
      };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'translation', name: s.name, guest: s.guest, messages });
  }

  return convos;
}

function buildAssistantConversations() {
  const convos = [];

  // ---- B. Tool calling + confirmation (35 conversations) ----

  // book_boat_tour (8)
  const boatTourScenarios = [
    {
      name: 'Đặt tour thuyền Chợ nổi Cái Răng',
      guest: { name: 'John', from: 'Mỹ', trait: 'thích chụp ảnh, đi cùng vợ' },
      messages: [
        ['host', 'Đặt tour Chợ nổi Cái Răng cho khách John, đi sáng mai lúc 5 giờ sáng, 2 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:00 ngày 05/06/2026 cho 2 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng thành công. Tour khởi hành lúc 5:00 sáng mai, anh chị vui lòng có mặt tại bến tàu trước 15 phút.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour thuyền Cồn Sơn',
      guest: { name: 'Gia đình Tanaka', from: 'Nhật', trait: '2 người lớn + 1 trẻ em, thích sạch sẽ' },
      messages: [
        ['host', 'Đặt tour Cồn Sơn cho gia đình Tanaka, 2 người lớn 1 trẻ em, đi ngày kia, 7 giờ sáng.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Cồn Sơn lúc 07:00 ngày 06/06/2026 cho 3 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok, xác nhận đi.', 'vi'],
        ['assistant', '✅ Đã đặt tour Cồn Sơn thành công. Tour khởi hành lúc 7:00 sáng ngày 06/06/2026, hướng dẫn viên sẽ đón đoàn tại homestay.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour sông nước buổi chiều',
      guest: { name: 'Pierre & Sophie', from: 'Pháp', trait: 'kỷ niệm 10 năm cưới, sành ẩm thực' },
      messages: [
        ['host', 'Đặt tour sông nước chiều mai lúc 3 giờ cho Pierre và Sophie, 2 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Tour sông nước lúc 15:00 ngày 05/06/2026 cho 2 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng rồi, xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Tour sông nước thành công. Tour khởi hành lúc 15:00 chiều mai, bao gồm tham quan kênh rạch và thưởng thức trái cây miệt vườn.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour buổi sáng sớm có hướng dẫn ảnh',
      guest: { name: 'Lee Minho', from: 'Hàn Quốc', trait: 'travel blogger, quay video nhiều' },
      messages: [
        ['host', 'Đặt tour chợ nổi sáng sớm mai, 4:30 sáng cho Lee Minho. Khách này thích chụp ảnh nên cần hướng dẫn viên biết điểm đẹp.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 04:30 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận. Nhớ dặn hướng dẫn viên dẫn đi chỗ nào đẹp để chụp ảnh.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng thành công. Ghi chú: hướng dẫn viên sẽ ưu tiên các điểm chụp ảnh đẹp, phù hợp cho travel blogger.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour thuyền cho nhóm đông',
      guest: { name: 'Nhóm trekking', from: 'Na Uy', trait: '4 người: Ole, Ingrid, Magnus, Astrid' },
      messages: [
        ['host', 'Nhóm Na Uy 4 người muốn đi tour thuyền ngày kia, 6 giờ sáng. Đặt tour Chợ nổi Phong Điền.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Phong Điền lúc 06:00 ngày 06/06/2026 cho 4 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đặt luôn đi.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Phong Điền thành công cho 4 khách. Chợ nổi Phong Điền nhỏ hơn nhưng nguyên sơ và ít du khách hơn Cái Răng, rất phù hợp cho nhóm thích trải nghiệm chân thực.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt thêm tour thứ hai cho cùng khách',
      guest: { name: 'Sarah', from: 'Úc', trait: 'dị ứng hải sản, đi backpack 1 mình' },
      messages: [
        ['host', 'Khách Sarah muốn đi thêm tour Cồn Sơn chiều mai sau khi đi chợ nổi buổi sáng. Đặt cho chị ấy 1 người, 2 giờ chiều.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Cồn Sơn lúc 14:00 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Cồn Sơn thành công. Lưu ý: khách Sarah dị ứng hải sản — vui lòng không phục vụ món có hải sản trong tour.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour cuối tuần cho khách đi nhóm',
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
      messages: [
        ['host', 'Đặt tour sông nước thứ Bảy tuần này cho nhóm Singapore 4 người, 8 giờ sáng. Họ muốn kết hợp tham quan và ăn uống.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Tour sông nước lúc 08:00 ngày 07/06/2026 cho 4 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Tour sông nước thành công cho nhóm Singapore. Tour bao gồm tham quan kênh rạch, vườn trái cây và dùng bữa trưa tại nhà dân địa phương với các món đặc sản miền Tây.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of boatTourScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = {
        id: `chat-sample-${i}-${speaker}`,
        speaker,
        displayText,
        language,
        timestamp: ts(i),
      };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // book_room (8)
  const roomScenarios = [
    {
      name: 'Đặt phòng đôi cho khách John',
      guest: { name: 'John', from: 'Mỹ', trait: 'thích chụp ảnh, đi cùng vợ' },
      messages: [
        ['host', 'Đặt phòng đôi cho anh John, nhận phòng hôm nay, trả phòng ngày 7 tháng 6.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đôi cho John nhận 04/06/2026 trả 07/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đôi cho John. Nhận phòng hôm nay, trả phòng ngày 07/06/2026. Phòng số 2, view sông.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt phòng gia đình',
      guest: { name: 'Ahmed', from: 'UAE', trait: 'gia đình 5 người, cần phòng rộng' },
      messages: [
        ['host', 'Đặt phòng gia đình cho anh Ahmed, 5 người, từ ngày 5 đến ngày 8 tháng 6.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng gia đình cho Ahmed nhận 05/06/2026 trả 08/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok đặt luôn.', 'vi'],
        ['assistant', '✅ Đã đặt phòng gia đình cho Ahmed. Phòng rộng 45m², 2 giường lớn + 1 giường phụ, view vườn. Nhận phòng ngày 05/06, trả phòng 08/06.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt phòng đơn cho khách đi 1 mình',
      guest: { name: 'Sarah', from: 'Úc', trait: 'dị ứng hải sản, đi backpack 1 mình' },
      messages: [
        ['host', 'Đặt phòng đơn cho cô Sarah, nhận phòng hôm nay, chưa biết ngày trả.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đơn cho Sarah nhận 04/06/2026. Vui lòng cung cấp thêm ngày trả phòng ạ?', 'vi', { speech: 'message' }],
        ['host', 'Để tôi hỏi khách đã. Tạm thời để trả ngày 6 đi.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đơn cho Sarah nhận 04/06/2026 trả 06/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đơn cho Sarah. Nhận phòng hôm nay, trả phòng 06/06/2026.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt phòng tầng trệt cho khách lớn tuổi',
      guest: { name: 'Ông bà Smith', from: 'Mỹ', trait: 'lớn tuổi, cần phòng tầng trệt, thích yên tĩnh' },
      messages: [
        ['host', 'Đặt phòng tầng trệt cho ông bà Smith, 2 người, nhận phòng hôm nay tới ngày 10.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đôi tầng trệt cho Smith nhận 04/06/2026 trả 10/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng, xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đôi tầng trệt cho ông bà Smith. Phòng số 1, gần sân vườn, không cần leo cầu thang, phù hợp cho người lớn tuổi.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt phòng cho tuần trăng mật',
      guest: { name: 'David & Emily', from: 'New Zealand', trait: 'nghỉ tuần trăng mật' },
      messages: [
        ['host', 'Đặt phòng đôi tốt nhất cho David và Emily, họ đi tuần trăng mật. Nhận phòng hôm nay, trả ngày 9.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đôi cho David & Emily nhận 04/06/2026 trả 09/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận. Trang trí hoa và trái cây trong phòng cho họ nhé.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đôi cho David & Emily. Ghi chú: trang trí hoa tươi và trái cây chào mừng tuần trăng mật.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt phòng cho khách doanh nhân',
      guest: { name: 'Chen Wei', from: 'Trung Quốc', trait: 'doanh nhân, thích trà, cần yên tĩnh làm việc' },
      messages: [
        ['host', 'Đặt phòng đơn cho Chen Wei, nhận phòng hôm nay trả ngày 6. Anh ấy cần phòng yên tĩnh và có bàn làm việc.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đơn cho Chen Wei nhận 04/06/2026 trả 06/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đơn cho Chen Wei. Phòng số 8, cuối dãy, yên tĩnh, có bàn làm việc và view vườn trà.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of roomScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // book_market_tour (7)
  const marketTourScenarios = [
    {
      name: 'Đặt tour chợ nổi Cái Răng',
      guest: { name: 'Maria', from: 'Tây Ban Nha', trait: 'dị ứng gluten, thích yoga' },
      messages: [
        ['host', 'Đặt tour Chợ nổi Cái Răng cho Maria, sáng mai 5:30, 1 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:30 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận. Nhớ lưu ý Maria dị ứng gluten, không ăn bánh mì.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng thành công. Ghi chú: khách dị ứng gluten — tránh các món có bột mì.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour Chợ nổi Phong Điền',
      guest: { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
      messages: [
        ['host', 'Đặt tour Chợ nổi Phong Điền cho Emma, ngày 6 tháng 6, 6 giờ sáng.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Phong Điền lúc 06:00 ngày 06/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đồng ý.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Phong Điền thành công. Tour khởi hành lúc 6:00 sáng ngày 06/06/2026.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt tour chợ nổi cho cả gia đình',
      guest: { name: 'Gia đình Ivanov', from: 'Nga', trait: '2 con nhỏ, cần giường phụ cho trẻ em' },
      messages: [
        ['host', 'Gia đình Ivanov 4 người muốn đi chợ nổi Cái Răng sáng ngày kia, 5:30 sáng. Đặt tour cho họ.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:30 ngày 06/06/2026 cho 4 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng cho gia đình Ivanov. Do có trẻ em, hướng dẫn viên sẽ chuẩn bị áo phao cỡ nhỏ.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of marketTourScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // order_lunch (6)
  const lunchScenarios = [
    {
      name: 'Đặt bữa trưa bánh xèo cho khách',
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
      messages: [
        ['host', 'Đặt bữa trưa bánh xèo cho Chiara, ngày mai, 2 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt bánh xèo ngày 05/06/2026 cho 2 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt bánh xèo cho Chiara ngày mai. Bếp sẽ chuẩn bị nguyên liệu tươi từ sáng sớm.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt cá kho tộ cho khách sành ăn',
      guest: { name: 'Pierre & Sophie', from: 'Pháp', trait: 'kỷ niệm 10 năm cưới, sành ẩm thực' },
      messages: [
        ['host', 'Đặt cá kho tộ cho Pierre và Sophie, trưa nay, 2 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt cá kho tộ ngày 04/06/2026 cho 2 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận. Dùng cá lóc kho tộ cho đúng kiểu miền Tây.', 'vi'],
        ['assistant', '✅ Đã đặt cá kho tộ cho Pierre & Sophie. Bếp sẽ dùng cá lóc đồng kho tộ truyền thống.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt bữa trưa cho nhóm đông',
      guest: { name: 'Nhóm backpacker', from: 'Đức', trait: '3 bạn trẻ: Lukas, Anna, Felix, tiết kiệm' },
      messages: [
        ['host', 'Đặt canh chua cá lóc và gà kho gừng cho nhóm Đức 3 người, trưa ngày kia.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt canh chua cá lóc và gà kho gừng ngày 06/06/2026 cho 3 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt canh chua cá lóc và gà kho gừng cho nhóm 3 khách Đức ngày 06/06/2026.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Đặt đồ chay cho khách',
      guest: { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
      messages: [
        ['host', 'Đặt bữa trưa chay cho Emma, ngày mai. Món gì chay ngon nhỉ? À, đặt lẩu chay và gỏi cuốn chay.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lẩu chay và gỏi cuốn chay ngày 05/06/2026 cho 1 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lẩu chay và gỏi cuốn chay cho Emma ngày mai. Bếp sẽ dùng nấm tươi và rau củ hữu cơ từ vườn nhà.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of lunchScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // add_guest_note (5)
  const noteScenarios = [
    {
      name: 'Ghi chú dị ứng hải sản',
      guest: { name: 'Sarah', from: 'Úc', trait: 'dị ứng hải sản, đi backpack 1 mình' },
      messages: [
        ['host', 'Lưu ý: khách Sarah bị dị ứng hải sản nặng. Tuyệt đối không cho tôm, cua, mực vào đồ ăn của chị.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú: "Khách Sarah dị ứng hải sản nặng. Tuyệt đối không cho tôm, cua, mực vào đồ ăn." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận, quan trọng đó.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú cho khách Sarah. Cảnh báo dị ứng sẽ hiển thị khi đặt món cho khách này.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Ghi chú sở thích ăn chay',
      guest: { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
      messages: [
        ['host', 'Ghi chú: Emma ăn chay, không ăn thịt cá, nhưng ăn được trứng sữa.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú: "Emma ăn chay (lacto-ovo), không ăn thịt cá." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng rồi.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú cho khách Emma. Nhà bếp sẽ được thông báo về chế độ ăn chay lacto-ovo.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Ghi chú kỷ niệm cưới',
      guest: { name: 'David & Emily', from: 'New Zealand', trait: 'nghỉ tuần trăng mật' },
      messages: [
        ['host', 'Lưu ý: David và Emily vừa cưới, đi tuần trăng mật. Chuẩn bị bất ngờ nhỏ cho họ tối mai.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú: "David & Emily tuần trăng mật. Chuẩn bị bất ngờ tối mai." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận. Làm bữa tối đặc biệt với nến và hoa.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú. Gợi ý: bữa tối lãng mạn bên bờ sông với nến và hoa tươi — nhà hàng có gói đặc biệt cho tuần trăng mật.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Ghi chú khách thích yên tĩnh',
      guest: { name: 'Ông bà Smith', from: 'Mỹ', trait: 'lớn tuổi, cần phòng tầng trệt, thích yên tĩnh' },
      messages: [
        ['host', 'Lưu ý: Ông bà Smith lớn tuổi, cần yên tĩnh, không thích ồn ào. Đừng xếp phòng gần khu nhà hàng.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú: "Ông bà Smith lớn tuổi, cần yên tĩnh, tránh phòng gần khu nhà hàng." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đồng ý.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú cho ông bà Smith. Hệ thống sẽ ưu tiên phòng cuối dãy, tránh xa khu vực ồn ào.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of noteScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // set_reminder (5)
  const reminderScenarios = [
    {
      name: 'Nhắc đón khách sân bay',
      messages: [
        ['host', 'Nhắc tôi 2 giờ chiều mai ra sân bay đón khách Lee Minho.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Ra sân bay đón khách Lee Minho" lúc 14:00 ngày 05/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc thành công. Bạn sẽ nhận được thông báo popup lúc 13:30 ngày mai để chuẩn bị.', 'vi', { speech: 'action_result' }],
      ],
      guest: { name: 'Lee Minho', from: 'Hàn Quốc', trait: 'travel blogger, quay video nhiều' },
    },
    {
      name: 'Nhắc chuẩn bị bữa sáng cho khách',
      messages: [
        ['host', 'Nhắc tôi 5:30 sáng mai chuẩn bị đồ ăn sáng cho khách đi tour sớm.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Chuẩn bị đồ ăn sáng cho khách đi tour sớm" lúc 05:30 ngày 05/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận, báo bằng giọng nói luôn.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc giọng nói lúc 5:30 sáng mai. Hệ thống sẽ đọc to: "Đến giờ chuẩn bị đồ ăn sáng cho khách đi tour."', 'vi', { speech: 'action_result' }],
      ],
      guest: pickGuest(0),
    },
    {
      name: 'Nhắc gọi xe cho khách',
      messages: [
        ['host', 'Đặt nhắc 9:30 sáng ngày 6 gọi taxi cho gia đình Ivanov ra bến xe.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Gọi taxi cho gia đình Ivanov ra bến xe" lúc 09:30 ngày 06/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc thành công. Bạn sẽ nhận popup thông báo lúc 9:30 sáng ngày 06/06/2026.', 'vi', { speech: 'action_result' }],
      ],
      guest: { name: 'Gia đình Ivanov', from: 'Nga', trait: '2 con nhỏ, cần giường phụ cho trẻ em' },
    },
    {
      name: 'Nhắc dọn phòng mới',
      messages: [
        ['host', 'Nhắc tôi 3 giờ chiều nay dọn phòng số 5 cho khách mới.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Dọn phòng số 5 cho khách mới" lúc 15:00 hôm nay. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng, xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc lúc 15:00 hôm nay. Bạn sẽ nhận thông báo popup.', 'vi', { speech: 'action_result' }],
      ],
      guest: pickGuest(11),
    },
  ];

  for (const s of reminderScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  return convos;
}

function buildQueryConversations() {
  const convos = [];

  // list_rooms (5)
  const listRoomScenarios = [
    {
      name: 'Tra cứu đặt phòng hôm nay',
      guest: pickGuest(3),
      messages: [
        ['host', 'Hôm nay có bao nhiêu đặt phòng?', 'vi'],
        ['assistant', 'Dạ hôm nay có 3 đặt phòng đã xác nhận: phòng đôi cho John (nhận hôm nay, trả 07/06), phòng đơn cho Sarah (nhận hôm nay, trả 06/06), và phòng tầng trệt cho ông bà Smith (nhận hôm nay, trả 10/06). Tổng cộng 5 khách.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu phòng theo tên khách',
      guest: { name: 'Ahmed', from: 'UAE', trait: 'gia đình 5 người, cần phòng rộng' },
      messages: [
        ['host', 'Kiểm tra đặt phòng của anh Ahmed.', 'vi'],
        ['assistant', 'Dạ anh Ahmed đặt phòng gia đình, nhận 05/06, trả 08/06, 5 người, trạng thái confirmed. Phòng rộng 45m² có 2 giường lớn và 1 giường phụ.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu phòng trống',
      guest: pickGuest(7),
      messages: [
        ['host', 'Còn phòng nào trống cuối tuần này không?', 'vi'],
        ['assistant', 'Dạ cuối tuần này còn 2 phòng trống: phòng đôi số 4 (view sông) và phòng đơn số 8 (view vườn). Các phòng còn lại đã được đặt hết cho cuối tuần.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu đặt phòng đã hủy',
      guest: pickGuest(10),
      messages: [
        ['host', 'Kiểm tra xem có đặt phòng nào bị hủy tuần này không?', 'vi'],
        ['assistant', 'Dạ trong tuần này có 1 đặt phòng đã hủy: phòng đôi của khách Maria (ban đầu đặt 03/06-05/06, đã hủy ngày 02/06). Còn lại tất cả đều confirmed.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu khách sắp trả phòng',
      guest: pickGuest(2),
      messages: [
        ['host', 'Ngày mai có khách nào trả phòng không?', 'vi'],
        ['assistant', 'Dạ ngày mai (05/06) có 2 khách trả phòng: Sarah (phòng đơn, trả 06/06 — à nhầm, 06 là ngày kia) và Chen Wei (phòng đơn, trả 06/06). Ngày 05/06 không có khách trả phòng ạ.', 'vi', { speech: 'query_result' }],
      ],
    },
  ];

  for (const s of listRoomScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // list_market_tours (5)
  const listTourScenarios = [
    {
      name: 'Tra cứu tour đã đặt hôm nay',
      guest: pickGuest(0),
      messages: [
        ['host', 'Hôm nay có những tour nào đã đặt?', 'vi'],
        ['assistant', 'Dạ hôm nay có 2 tour: Chợ nổi Cái Răng lúc 5:00 cho John (2 khách) và Tour sông nước lúc 8:00 cho nhóm Singapore (4 khách). Tổng cộng 6 khách đi tour hôm nay.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu tour theo chợ nổi',
      guest: pickGuest(5),
      messages: [
        ['host', 'Có bao nhiêu tour Chợ nổi Cái Răng đã đặt tuần này?', 'vi'],
        ['assistant', 'Dạ tuần này có 3 tour Chợ nổi Cái Răng đã đặt: ngày 04/06 cho John (2 khách), ngày 05/06 cho Maria (1 khách), và ngày 06/06 cho gia đình Ivanov (4 khách). Tổng 7 khách.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu tour ngày mai',
      guest: pickGuest(9),
      messages: [
        ['host', 'Ngày mai có tour nào không?', 'vi'],
        ['assistant', 'Dạ ngày mai (05/06) có 3 tour: Chợ nổi Cái Răng lúc 5:30 (Maria, 1 khách), Tour sông nước lúc 15:00 (Pierre & Sophie, 2 khách), và Cồn Sơn lúc 14:00 (Sarah, 1 khách). Tổng 4 khách đi tour ngày mai.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu tour Chợ nổi Phong Điền',
      guest: pickGuest(1),
      messages: [
        ['host', 'Có tour Chợ nổi Phong Điền nào sắp tới không?', 'vi'],
        ['assistant', 'Dạ có 2 tour Chợ nổi Phong Điền sắp tới: ngày 05/06 cho nhóm Na Uy (4 khách) lúc 6:00, và ngày 06/06 cho Emma (1 khách) lúc 6:00.', 'vi', { speech: 'query_result' }],
      ],
    },
  ];

  for (const s of listTourScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  // list_lunch_orders (5)
  const listLunchScenarios = [
    {
      name: 'Tra cứu đặt món hôm nay',
      guest: pickGuest(4),
      messages: [
        ['host', 'Trưa nay có những món gì đã được đặt?', 'vi'],
        ['assistant', 'Dạ trưa nay có 2 đặt món: cá kho tộ cho Pierre & Sophie (2 người) và gỏi cuốn chay + lẩu chay cho Emma (1 người).', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu món theo tên khách',
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
      messages: [
        ['host', 'Kiểm tra coi Chiara đặt món gì?', 'vi'],
        ['assistant', 'Dạ Chiara đặt bánh xèo cho ngày 05/06, 2 người. Trạng thái confirmed.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu đặt món ngày mai',
      guest: pickGuest(6),
      messages: [
        ['host', 'Mai có ai đặt món gì chưa?', 'vi'],
        ['assistant', 'Dạ ngày mai có 3 đặt món: bánh xèo cho Chiara (2 người), lẩu chay và gỏi cuốn chay cho Emma (1 người), và canh chua + gà kho gừng cho nhóm Đức (3 người). Tổng 6 suất ăn.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      name: 'Tra cứu tất cả đặt món',
      guest: pickGuest(8),
      messages: [
        ['host', 'Liệt kê tất cả đặt món trong tuần này đi.', 'vi'],
        ['assistant', 'Dạ tuần này có 4 đặt món đã xác nhận: ngày 04/06 — cá kho tộ (Pierre & Sophie, 2 người); ngày 05/06 — bánh xèo (Chiara, 2 người), lẩu chay + gỏi cuốn chay (Emma, 1 người); ngày 06/06 — canh chua cá lóc + gà kho gừng (nhóm Đức, 3 người). Tổng cộng 8 suất ăn trong tuần.', 'vi', { speech: 'query_result' }],
      ],
    },
  ];

  for (const s of listLunchScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  return convos;
}

function buildClarificationConversations() {
  const convos = [];

  const clarificationScenarios = [
    {
      name: 'Thiếu ngày đặt tour',
      guest: { name: 'Michael', from: 'Canada', trait: 'thích chèo kayak, đi cùng bạn gái Lisa' },
      messages: [
        ['host', 'Đặt tour chợ nổi cho Michael và Lisa.', 'vi'],
        ['assistant', 'Dạ anh/chị muốn đặt tour chợ nổi nào (Cái Răng hay Phong Điền) và vào ngày nào ạ?', 'vi', { speech: 'message' }],
        ['host', 'Chợ nổi Cái Răng, sáng ngày kia.', 'vi'],
        ['assistant', 'Dạ đã rõ: tour Chợ nổi Cái Răng cho Michael và Lisa, sáng ngày 06/06. Hệ thống sẽ đặt lúc 5:00 sáng. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok, 5:30 đi, sớm quá sợ khách chưa dậy.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng lúc 05:30 ngày 06/06/2026 cho 2 khách Michael và Lisa.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Thiếu loại phòng',
      guest: { name: 'Nhóm trekking', from: 'Na Uy', trait: '4 người: Ole, Ingrid, Magnus, Astrid' },
      messages: [
        ['host', 'Đặt phòng cho nhóm Na Uy 4 người đi.', 'vi'],
        ['assistant', 'Dạ nhóm Na Uy 4 người, anh/chị muốn đặt loại phòng nào ạ? Có phòng đôi (2 phòng, mỗi phòng 2 người) hoặc phòng gia đình (1 phòng lớn cho 4 người).', 'vi', { speech: 'message' }],
        ['host', '2 phòng đôi đi, họ là bạn mà, cho họ phòng gần nhau.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt 2 phòng đôi cho nhóm Na Uy. Anh/chị cho biết ngày nhận và trả phòng ạ?', 'vi', { speech: 'message' }],
        ['host', 'Nhận hôm nay, trả ngày 8.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt 2 phòng đôi cho nhóm Na Uy nhận 04/06/2026 trả 08/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt 2 phòng đôi (phòng 6 và 7, cạnh nhau) cho nhóm Na Uy. Nhận hôm nay, trả 08/06.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Thiếu tên món ăn',
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
      messages: [
        ['host', 'Đặt bữa trưa cho nhóm Singapore ngày mai đi.', 'vi'],
        ['assistant', 'Dạ anh/chị muốn đặt món gì cho nhóm Singapore ạ? Bếp mình có bánh xèo, cá kho tộ, canh chua, lẩu mắm, gà kho gừng...', 'vi', { speech: 'message' }],
        ['host', 'Lẩu mắm đi, họ thích ăn đặc sản. 4 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lẩu mắm ngày 05/06/2026 cho 4 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lẩu mắm cho nhóm Singapore 4 người vào ngày mai. Bếp sẽ chuẩn bị cá tươi, tôm, mực và rau đồng kèm theo.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Thiếu thời gian nhắc nhở',
      guest: pickGuest(3),
      messages: [
        ['host', 'Nhắc tôi gọi điện xác nhận tour ngày mai cho khách.', 'vi'],
        ['assistant', 'Dạ anh/chị muốn đặt lời nhắc lúc mấy giờ ạ?', 'vi', { speech: 'message' }],
        ['host', '8 giờ sáng mai đi.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Gọi điện xác nhận tour ngày mai cho khách" lúc 08:00 ngày 05/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng, xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc thành công.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Thiếu tên khách cho ghi chú',
      guest: { name: 'Olivia', from: 'Thụy Điển', trait: 'sinh viên, gap year, thích gặp gỡ dân địa phương' },
      messages: [
        ['host', 'Lưu ý: khách này thích gặp gỡ người dân địa phương, muốn tham gia hoạt động cộng đồng.', 'vi'],
        ['assistant', 'Dạ anh/chị muốn lưu ghi chú này cho khách nào ạ?', 'vi', { speech: 'message' }],
        ['host', 'Olivia, cô sinh viên Thụy Điển đó.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú cho Olivia: "Thích gặp gỡ người dân địa phương, muốn tham gia hoạt động cộng đồng." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú cho khách Olivia. Gợi ý: mời khách tham gia lớp nấu ăn và đi chợ cùng chủ nhà vào sáng mai.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'Thiếu số lượng khách',
      guest: { name: 'Marco', from: 'Brazil', trait: 'thích nhạc sống, chơi guitar' },
      messages: [
        ['host', 'Đặt tour sông nước cho Marco, chiều mai.', 'vi'],
        ['assistant', 'Dạ tour sông nước cho Marco, chiều mai. Anh/chị muốn đặt lúc mấy giờ ạ? Và Marco đi 1 mình hay có thêm ai không?', 'vi', { speech: 'message' }],
        ['host', '1 mình thôi. 3 giờ chiều.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Tour sông nước lúc 15:00 ngày 05/06/2026 cho 1 khách Marco. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt tour Tour sông nước cho Marco thành công.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of clarificationScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  return convos;
}

function buildCorrectionConversations() {
  const convos = [];

  const correctionScenarios = [
    {
      name: 'STT sai: "đặt ghe" thành "đặt nghe"',
      guest: { name: 'Hannah', from: 'Ireland', trait: 'viết sách du lịch, ở dài ngày' },
      messages: [
        ['host', 'Đặt nghe tour chợ nổi Cái Răng cho Hannah sáng mai.', 'vi'],
        ['assistant', 'Tôi hiểu là bạn muốn đặt GHE tour chợ nổi Cái Răng cho Hannah sáng mai. Hệ thống sẽ tự động sửa "nghe" → "ghe". Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:00 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng, đặt ghe không phải đặt nghe. Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng thành công cho Hannah.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'STT sai: "phòng đơn" thành "phòng đơm"',
      guest: { name: 'Hannah', from: 'Ireland', trait: 'viết sách du lịch, ở dài ngày' },
      messages: [
        ['host', 'Đặt phòng đơm cho Hannah, nhận hôm nay trả ngày 10.', 'vi'],
        ['assistant', 'Tôi hiểu là bạn muốn đặt PHÒNG ĐƠN cho Hannah. Hệ thống sẽ tự động sửa "đơm" → "đơn". Hệ thống sẽ đặt phòng đơn cho Hannah nhận 04/06/2026 trả 10/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ừ phòng đơn, đúng rồi. Xác nhận đi.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đơn cho Hannah. Nhận phòng hôm nay, trả phòng 10/06/2026. Phòng số 3, view sông, có bàn viết — rất phù hợp cho khách ở dài ngày.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'STT sai: "bánh xèo" thành "bánh kèo"',
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
      messages: [
        ['host', 'Đặt bánh kèo cho Chiara trưa mai.', 'vi'],
        ['assistant', 'Tôi hiểu là bạn muốn đặt BÁNH XÈO cho Chiara. Hệ thống sẽ tự động sửa "kèo" → "xèo". Hệ thống sẽ đặt bánh xèo ngày 05/06/2026 cho 1 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Bánh xèo chứ bánh kèo là cái gì. Xác nhận đúng rồi.', 'vi'],
        ['assistant', '✅ Đã đặt bánh xèo cho Chiara ngày mai. Bếp sẽ dùng bột gạo xay tươi và tôm sú đất Cà Mau.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      name: 'STT sai: "Cái Răng" thành "Cái Rang"',
      guest: { name: 'Pierre & Sophie', from: 'Pháp', trait: 'kỷ niệm 10 năm cưới, sành ẩm thực' },
      messages: [
        ['host', 'Đặt tour chợ nổi Cái Rang cho Pierre và Sophie, sáng ngày kia, 5:30.', 'vi'],
        ['assistant', 'Tôi hiểu là bạn muốn đặt tour Chợ nổi CÁI RĂNG. Hệ thống sẽ tự động sửa "Cái Rang" → "Cái Răng". Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:30 ngày 06/06/2026 cho 2 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Đúng Cái Răng. Ok đặt đi.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng cho Pierre & Sophie. Tour riêng cho 2 người, có hướng dẫn viên nói tiếng Anh.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];

  for (const s of correctionScenarios) {
    const messages = s.messages.map((m, i) => {
      const [speaker, displayText, language, opts = {}] = m;
      const msg = { id: `chat-sample-${i}-${speaker}`, speaker, displayText, language, timestamp: ts(i) };
      if (opts.speech) msg.speech = speech(language, opts.speech);
      return msg;
    });
    convos.push({ type: 'assistant', name: s.name, guest: s.guest, messages });
  }

  return convos;
}

function buildCancelConversations() {
  return [
    {
      type: 'assistant',
      name: 'Hủy đặt phòng',
      guest: { name: 'Maria', from: 'Tây Ban Nha', trait: 'dị ứng gluten, thích yoga' },
      messages: [
        ['host', 'Hủy đặt phòng của Maria, mã BK-001.', 'vi'],
        ['assistant', 'Hủy đặt phòng #BK-001. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận hủy.', 'vi'],
        ['assistant', '✅ Đã hủy đặt phòng của Maria. Phòng được giải phóng và có thể nhận đặt mới.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Hủy tour chợ nổi',
      guest: { name: 'Michael', from: 'Canada', trait: 'thích chèo kayak, đi cùng bạn gái Lisa' },
      messages: [
        ['host', 'Hủy tour Chợ nổi Cái Răng của Michael, mã MT-003. Khách bị say nắng.', 'vi'],
        ['assistant', 'Hủy tour #MT-003. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok hủy đi.', 'vi'],
        ['assistant', '✅ Đã hủy tour Chợ nổi Cái Răng của Michael. Hy vọng khách mau khỏe! Có cần tôi gợi ý hoạt động trong nhà cho khách không ạ?', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Hủy đặt món trưa',
      guest: { name: 'Nhóm backpacker', from: 'Đức', trait: '3 bạn trẻ: Lukas, Anna, Felix, tiết kiệm' },
      messages: [
        ['host', 'Hủy đặt món canh chua của nhóm Đức, mã LO-002. Tụi nó đổi ý muốn đi ăn ngoài.', 'vi'],
        ['assistant', 'Hủy đặt món #LO-002. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã hủy đặt món canh chua của nhóm Đức.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];
}

function buildAddGuestNoteConversations() {
  return [
    {
      type: 'assistant',
      name: 'Ghi chú dị ứng gluten',
      guest: { name: 'Maria', from: 'Tây Ban Nha', trait: 'dị ứng gluten, thích yoga' },
      messages: [
        ['host', 'Ghi chú: Maria dị ứng gluten, không ăn được bánh mì, mì, bún làm từ bột mì.', 'vi'],
        ['assistant', 'Hệ thống sẽ lưu ghi chú: "Maria dị ứng gluten. Không ăn bánh mì, mì, bún từ bột mì." Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã lưu ghi chú cho khách Maria. Lưu ý: bún gạo và bánh tráng gạo vẫn an toàn cho khách.', 'vi', { speech: 'action_result' }],
      ],
    },
  ];
}

function buildRemainingScenarios() {
  // Additional booking scenarios to reach target counts
  return [
    {
      type: 'assistant',
      name: 'Đặt tour Cồn Sơn cuối tuần',
      guest: { name: 'Olivia', from: 'Thụy Điển', trait: 'sinh viên, gap year, thích gặp gỡ dân địa phương' },
      messages: [
        ['host', 'Đặt tour Cồn Sơn cho Olivia, thứ Bảy tuần này, 8 giờ sáng, 1 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Cồn Sơn lúc 08:00 ngày 07/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt tour Cồn Sơn cho Olivia. Tour bao gồm tham quan vườn trái cây, làm bánh dân gian và đi ghe nhỏ qua rạch.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt phòng cho khách Hàn Quốc',
      guest: { name: 'Lee Minho', from: 'Hàn Quốc', trait: 'travel blogger, quay video nhiều' },
      messages: [
        ['host', 'Đặt phòng đơn cho Lee Minho, nhận hôm nay trả ngày 6. Cho phòng có view đẹp để quay video.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đơn cho Lee Minho nhận 04/06/2026 trả 06/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đơn cho Lee Minho. Phòng số 9, view sông toàn cảnh, ban công rộng — lý tưởng cho quay video!', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt gỏi cuốn cho khách ăn chay',
      guest: { name: 'Emma', from: 'Anh', trait: 'ăn chay, đi 1 mình' },
      messages: [
        ['host', 'Đặt gỏi cuốn chay cho Emma trưa nay, 1 người.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt gỏi cuốn chay ngày 04/06/2026 cho 1 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt gỏi cuốn chay cho Emma. Bếp sẽ dùng rau củ hữu cơ và đậu hũ tươi.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt nhắc tưới cây',
      guest: pickGuest(14),
      messages: [
        ['host', 'Nhắc tôi 6 giờ chiều nay tưới mấy chậu mai trước sân.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Tưới mấy chậu mai trước sân" lúc 18:00 hôm nay. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ừ, xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc lúc 18:00 hôm nay. Bạn sẽ nhận popup thông báo.', 'vi', { speech: 'action_result' }],
      ],
    },
    // Mixed translation scenarios to round out
    {
      type: 'translation',
      name: 'Host kể chuyện văn hóa địa phương',
      guest: { name: 'Hannah', from: 'Ireland', trait: 'viết sách du lịch, ở dài ngày' },
      messages: [
        ['host', 'Ngày xưa ở đây toàn là rừng tràm với kênh rạch. Ông bà tôi vô đây khai hoang, đắp đất làm nhà, trồng cây ăn trái.', 'vi'],
        ['assistant', 'Long ago this area was all cajeput forest and canals. The host\'s grandparents came here to clear the land, build a house on raised ground, and plant fruit orchards.', 'en', { speech: 'message' }],
        ['guest', 'That is an incredible family history. So this homestay has been in your family for generations?', 'en'],
        ['assistant', 'Dạ khách rất ấn tượng với lịch sử gia đình và hỏi homestay này đã qua mấy đời ạ.', 'vi', { speech: 'message' }],
        ['host', 'Ba đời rồi. Từ ông bà, tới ba mẹ, giờ tới tôi. Đất này là máu xương của gia đình.', 'vi'],
        ['assistant', 'Three generations — from the grandparents, to the parents, and now the current host. This land is the blood and bones of the family.', 'en', { speech: 'message' }],
        ['guest', 'That is beautiful. I can feel the love and history in every corner of this place.', 'en'],
        ['assistant', 'Dạ khách nói có thể cảm nhận được tình yêu và lịch sử trong từng góc của homestay này ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      type: 'translation',
      name: 'Khách muốn câu cá trên sông',
      guest: { name: 'Michael', from: 'Canada', trait: 'thích chèo kayak, đi cùng bạn gái Lisa' },
      messages: [
        ['guest', 'I noticed people fishing along the river. Is it possible for guests to try fishing?', 'en'],
        ['assistant', 'Khách thấy người ta câu cá bên sông và hỏi có được thử câu cá không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Được chứ. Tôi có cần câu, mồi câu sẵn. Chỗ cầu tàu sau nhà câu được cá rô, cá lóc. Chiều mát là cá lên nhiều nhất.', 'vi'],
        ['assistant', 'Absolutely! The host has fishing rods and bait ready. You can catch snakehead fish and climbing perch right from the dock behind the house. Late afternoon is the best time when the fish are most active.', 'en', { speech: 'message' }],
        ['guest', 'That sounds perfect for this afternoon! Do we need a license or anything?', 'en'],
        ['assistant', 'Dạ khách rất thích và định đi câu chiều nay, hỏi có cần giấy phép không ạ.', 'vi', { speech: 'message' }],
        ['host', 'Không cần giấy phép gì đâu. Câu được cá thì đem lên tôi nướng cho ăn liền.', 'vi'],
        ['assistant', 'No license needed! And if you catch any fish, the host will grill them for you right away — talk about fresh!', 'en', { speech: 'message' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt lẩu mắm cho nhóm khách',
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
      messages: [
        ['host', 'Đặt lẩu mắm cho nhóm Singapore 4 người, trưa mai.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lẩu mắm ngày 05/06/2026 cho 4 người. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt lẩu mắm cho nhóm Singapore ngày mai. Bếp sẽ chuẩn bị mắm cá linh nguyên chất và hải sản tươi từ chợ sáng.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt nhắc thanh toán tiền điện',
      guest: pickGuest(18),
      messages: [
        ['host', 'Nhắc tôi sáng ngày 10 đi đóng tiền điện.', 'vi'],
        ['assistant', 'Dạ anh/chị muốn đặt lời nhắc lúc mấy giờ sáng ngày 10 ạ?', 'vi', { speech: 'message' }],
        ['host', '8 giờ sáng.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt lời nhắc: "Đi đóng tiền điện" lúc 08:00 ngày 10/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt lời nhắc thành công.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'translation',
      name: 'Khách hỏi về mùa nước nổi',
      guest: pickGuest(15),
      messages: [
        ['guest', 'I keep hearing about the "floating season." What exactly is that?', 'en'],
        ['assistant', 'Mùa nước nổi (floating season) là hiện tượng tự nhiên độc đáo ở miền Tây, thường từ tháng 8 đến tháng 11. Nước sông Mekong dâng cao, tràn vào đồng ruộng và kênh rạch, mang theo phù sa màu mỡ và rất nhiều cá tôm. Người dân đi lại bằng ghe, đặt lờ bắt cá, và cảnh sông nước trở nên mênh mông tuyệt đẹp.', 'vi', { speech: 'message' }],
        ['host', 'Mùa nước nổi nước ngập trắng đồng, cá tôm nhiều vô kể. Đi ghe qua mấy cánh đồng nước đẹp như tranh.', 'vi'],
        ['assistant', 'The floating season (mua nuoc noi) is a unique natural phenomenon from August to November when the Mekong River rises and spills over the rice fields and canals. It brings nutrient-rich silt and an abundance of fish and shrimp. People get around entirely by boat, set fish traps, and the landscape becomes a vast mirror of water stretching to the horizon — it is breathtakingly beautiful.', 'en', { speech: 'message' }],
        ['guest', 'That sounds like a completely different world. I might have to come back during the floating season!', 'en'],
        ['assistant', 'Dạ khách nói mùa nước nổi nghe như một thế giới khác và muốn quay lại vào mùa đó ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt phòng đôi cho khách Ý',
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
      messages: [
        ['host', 'Đặt phòng đôi cho Chiara, nhận hôm nay trả ngày 7.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt phòng đôi cho Chiara nhận 04/06/2026 trả 07/06/2026. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận.', 'vi'],
        ['assistant', '✅ Đã đặt phòng đôi cho Chiara. Phòng số 4, gần khu bếp để tiện cho lớp nấu ăn.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Query tours khách Pháp',
      guest: { name: 'Pierre & Sophie', from: 'Pháp', trait: 'kỷ niệm 10 năm cưới, sành ẩm thực' },
      messages: [
        ['host', 'Kiểm tra coi Pierre và Sophie đã đặt những tour nào rồi?', 'vi'],
        ['assistant', 'Dạ Pierre & Sophie đã đặt 2 tour: Tour sông nước ngày 05/06 lúc 15:00 (2 khách) và Chợ nổi Cái Răng ngày 06/06 lúc 5:30 (2 khách). Cả 2 tour đều confirmed.', 'vi', { speech: 'query_result' }],
      ],
    },
    {
      type: 'translation',
      name: 'Khách hỏi cách làm bánh tét',
      guest: { name: 'Chiara', from: 'Ý', trait: 'thích nấu ăn, muốn học nấu món Việt' },
      messages: [
        ['guest', 'I saw a large green cylindrical cake at the market. What is that and how is it made?', 'en'],
        ['assistant', 'Đó là Bánh Tét — loại bánh truyền thống miền Tây làm từ nếp, đậu xanh và thịt heo, gói trong lá chuối rồi luộc 8-10 tiếng. Bánh có hình trụ dài, thường được làm vào dịp Tết. Ở miền Tây còn có bánh tét lá cẩm màu tím rất đẹp.', 'vi', { speech: 'message' }],
        ['host', 'Bánh tét gói bằng lá chuối, trong có nếp, đậu xanh, thịt ba rọi. Luộc cả đêm mới chín. Tết nhà nào cũng có.', 'vi'],
        ['assistant', 'That is Banh Tet — a traditional Mekong Delta sticky rice cake. It is made from glutinous rice, mung bean paste, and pork belly, all wrapped in banana leaves into a cylinder shape and boiled for 8-10 hours. It is a must-have during Tet holiday. There is also a purple version made with magenta plant leaves — absolutely stunning!', 'en', { speech: 'message' }],
        ['guest', '8 to 10 hours of boiling! That is incredible dedication. I would love to learn how to wrap one.', 'en'],
        ['assistant', 'Dạ khách rất ấn tượng với thời gian luộc bánh 8-10 tiếng và muốn học cách gói bánh tét ạ.', 'vi', { speech: 'message' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Đặt combo tour cho khách Brazil',
      guest: { name: 'Marco', from: 'Brazil', trait: 'thích nhạc sống, chơi guitar' },
      messages: [
        ['host', 'Marco muốn đi tour 2 ngày: sáng mai chợ nổi Cái Răng, chiều mai Cồn Sơn. Đặt 2 tour cho ảnh.', 'vi'],
        ['assistant', 'Hệ thống sẽ đặt tour Chợ nổi Cái Răng lúc 05:00 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Ok.', 'vi'],
        ['assistant', '✅ Đã đặt tour Chợ nổi Cái Răng. Hệ thống sẽ đặt tiếp tour Cồn Sơn lúc 14:00 ngày 05/06/2026 cho 1 khách. Xác nhận?', 'vi', { speech: 'confirmation' }],
        ['host', 'Xác nhận luôn.', 'vi'],
        ['assistant', '✅ Đã đặt cả 2 tour cho Marco: sáng Chợ nổi Cái Răng 5:00, chiều Cồn Sơn 14:00, ngày 05/06/2026.', 'vi', { speech: 'action_result' }],
      ],
    },
    {
      type: 'assistant',
      name: 'Query đặt món theo tên món',
      guest: { name: 'Nhóm food tour', from: 'Singapore', trait: '4 người bạn, đến chỉ để ăn đồ miền Tây' },
      messages: [
        ['host', 'Có ai đặt lẩu mắm tuần này không?', 'vi'],
        ['assistant', 'Dạ tuần này có 1 đặt món lẩu mắm: nhóm Singapore 4 người, ngày 05/06. Ngoài ra còn có lẩu chay cho Emma ngày 05/06 nhưng đó là lẩu chay riêng ạ.', 'vi', { speech: 'query_result' }],
      ],
    },
  ];
}

// ---- Main ----

function main() {
  const translationConvos = buildTranslationConversations();
  const assistantConvos = buildAssistantConversations();
  const queryConvos = buildQueryConversations();
  const clarificationConvos = buildClarificationConversations();
  const correctionConvos = buildCorrectionConversations();
  const cancelConvos = buildCancelConversations();
  const noteConvos = buildAddGuestNoteConversations();
  const remainingConvos = buildRemainingScenarios();

  let allConvos = [
    ...translationConvos,
    ...assistantConvos,
    ...queryConvos,
    ...clarificationConvos,
    ...correctionConvos,
    ...cancelConvos,
    ...noteConvos,
    ...remainingConvos,
  ];

  // Trim or pad to exactly 100
  if (allConvos.length < 100) {
    console.warn(`Generated ${allConvos.length} conversations, expected 100. Padding with generic.`);
    // Not expected, but just in case
  }
  allConvos = allConvos.slice(0, 100);

  const outputDir = path.join(__dirname, 'chats');
  const index = [];

  // Ensure output directory
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  for (const convo of allConvos) {
    const chatId = uuid();
    const now = new Date().toISOString();
    const fileName = `chat-${chatId}.json`;

    index.push({
      id: chatId,
      name: convo.name,
      createdAt: now,
      lastMessageAt: now,
      type: convo.type,
      guest: convo.guest,
    });

    fs.writeFileSync(
      path.join(outputDir, fileName),
      JSON.stringify(convo.messages, null, 2),
      'utf8',
    );
  }

  // Write index
  fs.writeFileSync(
    path.join(outputDir, 'index.json'),
    JSON.stringify(index, null, 2),
    'utf8',
  );

  console.log(`✅ Generated ${allConvos.length} chat files in ${outputDir}`);
  console.log(`   Translation: ${allConvos.filter((c) => c.type === 'translation').length}`);
  console.log(`   Assistant:   ${allConvos.filter((c) => c.type === 'assistant').length}`);
  console.log(`   Index:       ${outputDir}\\index.json`);
}

main();
