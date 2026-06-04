"""
Generate Mekong Homestay Voice Assistant presentation slides — UPDATED
Reflects current project state: 7 tools, multi-chat, operations CRUD, sidebar
Style matches the G15 sample template.
"""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE
import os

# ── Constants ──────────────────────────────────────────────
SLIDE_W = 18288000
SLIDE_H = 10287000

# Colors
DARK_BLUE = RGBColor(0x02, 0x18, 0x28)
MED_BLUE = RGBColor(0x0E, 0x2F, 0x5F)
ACCENT_BLUE = RGBColor(0x14, 0x5D, 0xA0)
LIGHTER_BLUE = RGBColor(0x0F, 0x59, 0x95)
DARK_GRAY = RGBColor(0x31, 0x31, 0x31)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BLACK = RGBColor(0x00, 0x00, 0x00)
LIGHT_GRAY = RGBColor(0xED, 0xED, 0xED)
GREEN = RGBColor(0x16, 0xA3, 0x4A)
YELLOW_BG = RGBColor(0xFE, 0xFB, 0xEB)
RED = RGBColor(0xDC, 0x26, 0x26)
PURPLE = RGBColor(0x5E, 0x17, 0xEB)
LIGHT_BLUE_BG = RGBColor(0xF0, 0xF8, 0xFF)

TITLE_FONT = 'Aptos Bold'
BODY_FONT = 'Aptos'
NUM_FONT = 'Montserrat'

# ── Helpers ────────────────────────────────────────────────

def add_text_box(slide, left, top, width, height, text, font_name=BODY_FONT,
                 font_size=Pt(18), bold=False, color=BLACK, alignment=PP_ALIGN.LEFT,
                 line_spacing=1.15):
    txBox = slide.shapes.add_textbox(Emu(left), Emu(top), Emu(width), Emu(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.name = font_name
    p.font.size = font_size
    p.font.bold = bold
    p.font.color.rgb = color
    p.alignment = alignment
    p.space_after = Pt(line_spacing * 4)
    return tf

def add_multiline_text(slide, left, top, width, height, lines, font_name=BODY_FONT,
                       font_size=Pt(18), color=BLACK, alignment=PP_ALIGN.LEFT,
                       line_spacing=1.2):
    txBox = slide.shapes.add_textbox(Emu(left), Emu(top), Emu(width), Emu(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, line_data in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        if isinstance(line_data, str):
            p.text = line_data
            p.font.name = font_name
            p.font.size = font_size
            p.font.color.rgb = color
        elif isinstance(line_data, dict):
            p.text = line_data.get('text', '')
            p.font.name = line_data.get('font', font_name)
            p.font.size = line_data.get('size', font_size)
            p.font.bold = line_data.get('bold', False)
            p.font.color.rgb = line_data.get('color', color)
        p.alignment = alignment
        p.space_after = Pt(line_spacing * 4)
    return tf

def add_circle(slide, left, top, size, color):
    shape = slide.shapes.add_shape(MSO_SHAPE.OVAL, Emu(left), Emu(top), Emu(size), Emu(size))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()

def add_rect(slide, left, top, width, height, color):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(left), Emu(top), Emu(width), Emu(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()

def add_rounded_rect(slide, left, top, width, height, color):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(left), Emu(top), Emu(width), Emu(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()

def add_section_number(slide, left, top, number, color=WHITE, size=Pt(40)):
    add_text_box(slide, left, top, Emu(1200000), Emu(700000),
                 str(number).zfill(2), font_name=NUM_FONT, font_size=size, bold=False, color=color)

def new_slide(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])

# ── Create Presentation ────────────────────────────────────

prs = Presentation()
prs.slide_width = SLIDE_W
prs.slide_height = SLIDE_H

# ═══════════════════════════════════════════════════════════
# SLIDE 1: Title Slide
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_circle(slide, 13731511, 1434222, 350000, ACCENT_BLUE)
add_circle(slide, 1028700, -2522313, 4114800, ACCENT_BLUE)
add_circle(slide, 12513289, 1028700, 1025128, ACCENT_BLUE)
add_circle(slide, 16373242, 325866, 1410558, LIGHTER_BLUE)
add_circle(slide, 9467120, 8602356, 3369289, ACCENT_BLUE)
add_rect(slide, 935498, 9555457, 1483489, 458533, GREEN)

add_text_box(slide, 1677243, 2201163, 10477729, 2732934,
             'Mekong Homestay\nVoice Assistant',
             font_name=TITLE_FONT, font_size=Pt(42), bold=True, color=DARK_BLUE)
add_text_box(slide, 433317, 371109, 13201647, 1097929,
             'AI THINKING',
             font_name=TITLE_FONT, font_size=Pt(54), bold=True, color=PURPLE)
add_text_box(slide, 2802136, 5749461, 5752079, 727537,
             'Đồ án môn học: Tư duy Trí tuệ Nhân tạo',
             font_name=BODY_FONT, font_size=Pt(28), bold=False, color=BLACK)
add_text_box(slide, 3323428, 6584186, 7185357, 2312865,
             'Giảng viên hướng dẫn: ...\nSinh viên thực hiện: ...\nMSSV: ...',
             font_name=BODY_FONT, font_size=Pt(22), bold=False, color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 2: Outline
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_circle(slide, 14734028, 6733028, 5050544, ACCENT_BLUE)
add_rect(slide, 379799, 816392, 6947945, 6947945, ACCENT_BLUE)
add_circle(slide, 7217047, 8124508, 2763919, MED_BLUE)
add_rect(slide, 10609639, 7535071, 1483489, 458533, GREEN)

add_text_box(slide, 7217047, 1904638, 7829884, 956310,
             'NỘI DUNG TRÌNH BÀY',
             font_name=TITLE_FONT, font_size=Pt(44), bold=True, color=MED_BLUE)

outline_items = [
    '1. Đặt vấn đề và bối cảnh bài toán',
    '2. Phân tích phương pháp AI (Multi-Agent, Prompt Engineering)',
    '3. Function Calling — 7 Tool Definitions',
    '4. Kiến trúc hệ thống & Trade-off analysis',
    '5. Hệ thống Sidebar, Multi-Chat & Operations CRUD',
    '6. Đặc tả UI/UX Elderly-First',
    '7. Kế hoạch đánh giá và giới hạn hệ thống',
    '8. Kết luận & Hướng phát triển',
]
add_multiline_text(slide, 7573013, 3274485, 9900026, 6000000,
                   [{'text': item, 'size': Pt(21)} for item in outline_items],
                   font_name=BODY_FONT, color=DARK_BLUE, line_spacing=1.5)

# ═══════════════════════════════════════════════════════════
# SLIDE 3: Đặt vấn đề - 3 vấn đề chính
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_circle(slide, -1098469, -796619, 8229600, ACCENT_BLUE)
add_circle(slide, 8618101, 1767991, 1424256, ACCENT_BLUE)
add_rect(slide, 9144000, 3541391, 1424256, 1424256, MED_BLUE)

add_text_box(slide, 228690, 2230173, 6900094, 962074,
             'Đặt vấn đề',
             font_name=TITLE_FONT, font_size=Pt(42), bold=True, color=WHITE)

problems = [
    ('01', 'Rào cản ngôn ngữ với khách nước ngoài',
     'Chủ homestay lớn tuổi không thành thạo ngoại ngữ → mất cơ hội giao tiếp, khách không hài lòng.'),
    ('02', 'Quản lý tour/dịch vụ thủ công, dễ nhầm lẫn',
     'Đặt phòng, đặt tour chợ nổi, đặt bữa trưa — tất cả qua ghi chép tay → sai sót, bỏ lỡ doanh thu.'),
    ('03', 'Không có công cụ tổng kết cuối ngày',
     'Chủ nhà không nắm được tình hình: bao nhiêu tour đã đặt, ghi chú khách, ước tính doanh thu.'),
]
for i, (num, title, desc) in enumerate(problems):
    y_base = 2800000 + i * 2200000
    add_section_number(slide, 8763159, y_base + 200000, num)
    add_text_box(slide, 10280481, y_base, 6074663, 896569,
                 title, font_name=BODY_FONT, font_size=Pt(22), bold=True, color=ACCENT_BLUE)
    add_text_box(slide, 10858985, y_base + 700000, 5768345, 896433,
                 desc, font_name=BODY_FONT, font_size=Pt(17), bold=False, color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 4: Tại sao AI?
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1800000), MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 300000, 15000000, 1200000,
             'TẠI SAO AI LÀ LỰA CHỌN PHÙ HỢP?',
             font_name=TITLE_FONT, font_size=Pt(40), bold=True, color=WHITE)

reasons = [
    ('Tính mơ hồ ngôn ngữ',
     'Câu nói "đặt ghe đi chợ nổi sáng mai" cần phân biệt với "anh có thích đi chợ nổi không?". Đây là bài toán cần hiểu ngữ cảnh và ý định → phù hợp với năng lực của LLM.'),
    ('Tính văn hóa đặc thù',
     '"Cá tai tượng" không nên dịch máy móc thành "elephant ear fish", mà cần giải thích đây là món đặc sản miền Tây. Prompt engineering với negative examples giải quyết được vấn đề này.'),
    ('Tính tổng hợp đa nguồn',
     'Daily Summary đòi hỏi khả năng tổng hợp từ nhiều nguồn: tour đã đặt, ghi chú khách, bảng giá. LLM với structured output prompt phù hợp hơn rule-based template.'),
]
for i, (title, desc) in enumerate(reasons):
    y = 2200000 + i * 2600000
    add_rounded_rect(slide, 800000, y, 16500000, 2300000, YELLOW_BG if i % 2 == 0 else LIGHT_BLUE_BG)
    add_text_box(slide, 1200000, y + 200000, 15500000, 600000,
                 title, font_name=TITLE_FONT, font_size=Pt(24), bold=True, color=MED_BLUE)
    add_text_box(slide, 1200000, y + 800000, 15500000, 1300000,
                 desc, font_name=BODY_FONT, font_size=Pt(17), color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 5: Kiến trúc Multi-Agent
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_circle(slide, -1098469, -796619, 8229600, ACCENT_BLUE)

add_text_box(slide, 2984861, 753034, 12318277, 811529,
             'KIẾN TRÚC MULTI-AGENT',
             font_name=TITLE_FONT, font_size=Pt(40), bold=True, color=BLACK)
add_text_box(slide, 2984861, 1871683, 12318277, 495301,
             'Hệ thống không dùng một AI agent duy nhất mà áp dụng kiến trúc multi-agent chuyên biệt hóa',
             font_name=BODY_FONT, font_size=Pt(20), color=BLACK)

agents = [
    ('Main Agent', 'GPT-4o-mini + 7 Tools', 'Nhận text, phân loại intent,\ndịch thuật hoặc function calling', 'Mỗi lượt nói'),
    ('Manager Agent', 'GPT-4o-mini', 'Đọc structured data,\nsinh báo cáo cuối ngày 3 mục', 'Bấm "Tổng kết"'),
    ('STT/TTS Agent', 'Web Speech API', 'Chuyển âm thanh ↔ văn bản\ntiếng Việt & tiếng Anh', 'Thu âm / phản hồi'),
]
for i, (name, tech, role, trigger) in enumerate(agents):
    x = 500000 + i * 5800000
    add_rounded_rect(slide, x, 2700000, 5400000, 6800000, LIGHT_BLUE_BG)
    add_text_box(slide, x + 200000, 2900000, 5000000, 600000,
                 name, font_name=TITLE_FONT, font_size=Pt(26), bold=True, color=MED_BLUE)
    add_text_box(slide, x + 200000, 3500000, 5000000, 600000,
                 tech, font_name=BODY_FONT, font_size=Pt(18), bold=True, color=ACCENT_BLUE)
    add_text_box(slide, x + 200000, 4300000, 5000000, 2000000,
                 role, font_name=BODY_FONT, font_size=Pt(16), color=BLACK)
    add_text_box(slide, x + 200000, 6600000, 5000000, 600000,
                 f'Trigger: {trigger}', font_name=BODY_FONT, font_size=Pt(14), bold=True, color=DARK_GRAY)

add_text_box(slide, 500000, 9600000, 17000000, 600000,
             'Lý do tách agent: Giảm xung đột vai trò, giảm hallucination, dễ test từng module, giảm token cost.',
             font_name=BODY_FONT, font_size=Pt(16), bold=False, color=DARK_GRAY, alignment=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════════════════
# SLIDE 6: LLM Routing & Decision Making
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'CƠ CHẾ LLM ROUTING & DECISION MAKING',
             font_name=TITLE_FONT, font_size=Pt(36), bold=True, color=WHITE)

add_multiline_text(slide, 800000, 2000000, 16500000, 2000000,
                   [
                       {'text': 'Điểm cốt lõi: LLM tự quyết định cần làm gì — không dùng rule-based.', 'bold': True, 'size': Pt(22), 'color': MED_BLUE},
                       {'text': 'Input: "Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách" → LLM trả về tool call với extracted arguments', 'size': Pt(18)},
                       {'text': 'Input: "Cá tai tượng là món gì vậy?" → LLM trả về cultural explanation', 'size': Pt(18)},
                   ], line_spacing=1.3)

add_text_box(slide, 800000, 4300000, 16500000, 600000,
             'Decision Matrix (7 intent types → 7 tools):', font_name=TITLE_FONT, font_size=Pt(22), bold=True, color=MED_BLUE)

matrix_data = [
    ('Hội thoại thường (Host/Guest)', '→ Translation (EN/VI)'),
    ('Câu lệnh đặt tour ghe/sông nước', '→ book_boat_tour'),
    ('Câu lệnh ghi chú khách', '→ add_guest_note'),
    ('Câu lệnh nhắc việc', '→ set_reminder'),
    ('Câu hỏi văn hóa / món ăn', '→ translate_menu'),
    ('Câu lệnh đặt phòng', '→ book_room'),
    ('Câu lệnh đặt tour chợ nổi', '→ book_market_tour'),
    ('Câu lệnh đặt bữa trưa', '→ order_lunch'),
    ('Thiếu thông tin', '→ Clarification question'),
    ('Không rõ intent', '→ Translation (an toàn, không tự ý action)'),
]
for i, (input_type, output) in enumerate(matrix_data):
    y = 5000000 + i * 500000
    add_rect(slide, 800000, y, 7400000, 450000, LIGHT_BLUE_BG if i % 2 == 0 else WHITE)
    add_text_box(slide, 1000000, y + 50000, 7000000, 350000,
                 input_type, font_name=BODY_FONT, font_size=Pt(14), color=BLACK)
    add_text_box(slide, 8800000, y + 50000, 9000000, 350000,
                 output, font_name=BODY_FONT, font_size=Pt(14), bold=True, color=ACCENT_BLUE)

# ═══════════════════════════════════════════════════════════
# SLIDE 7: Prompt Engineering - Main Agent
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), LIGHTER_BLUE)
add_circle(slide, -2000000, 7000000, 5000000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'PROMPT ENGINEERING: MAIN AGENT',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

prompt_lines = [
    {'text': 'System Prompt — Main Agent:', 'bold': True, 'size': Pt(22), 'color': MED_BLUE},
    {'text': '', 'size': Pt(6)},
    {'text': '"You are a bilingual Vietnamese-English tourism assistant for a homestay in the Mekong Delta."', 'size': Pt(16), 'color': DARK_GRAY},
    {'text': '', 'size': Pt(6)},
    {'text': 'Các điểm thiết kế quan trọng:', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
    {'text': '✓ Role assignment cụ thể: "tourism assistant for a homestay in the Mekong Delta" → LLM hiểu bối cảnh văn hóa địa phương', 'size': Pt(17)},
    {'text': '✓ Negative constraint: "Do not translate cultural terms literally" kèm ví dụ cụ thể (Cá tai tượng, Chợ nổi, Cồn Sơn...)', 'size': Pt(17)},
    {'text': '✓ Output format: "respond only with the translated text. No preamble, no explanation" → quan trọng vì output được đọc qua TTS', 'size': Pt(17)},
    {'text': '✓ Routing logic rõ ràng: "When the host gives a command → call function instead of translating. When in doubt, translate rather than act."', 'size': Pt(17)},
    {'text': '✓ Safety: "NEVER invent dates, times, guest counts, prices, allergies. If info missing, ask clarification."', 'size': Pt(17)},
]
add_multiline_text(slide, 800000, 2000000, 16500000, 7800000, prompt_lines, line_spacing=1.2)

# ═══════════════════════════════════════════════════════════
# SLIDE 8: Prompt Engineering - Manager Agent
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), LIGHTER_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'PROMPT ENGINEERING: MANAGER AGENT',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

manager_lines = [
    {'text': 'System Prompt — Manager Agent:', 'bold': True, 'size': Pt(22), 'color': MED_BLUE},
    {'text': '', 'size': Pt(6)},
    {'text': '"Bạn là quản gia AI của một homestay miền Tây Nam Bộ. Đọc dữ liệu đã cấu trúc gồm danh sách tour đã đặt, ghi chú khách hàng, lời nhắc và bảng giá để tạo báo cáo cuối ngày bằng tiếng Việt."', 'size': Pt(15), 'color': DARK_GRAY},
    {'text': '', 'size': Pt(6)},
    {'text': 'Các điểm thiết kế quan trọng:', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
    {'text': '✓ Structured output: Buộc LLM phân loại theo 3 mục cố định:', 'size': Pt(17)},
    {'text': '    1. Ghi chú khách hàng (Sở thích, Dị ứng, Yêu cầu đặc biệt)', 'size': Pt(16)},
    {'text': '    2. Lịch trình và tour đã đặt (tour ghe, chợ nổi, phòng)', 'size': Pt(16)},
    {'text': '    3. Tài chính / dịch vụ (ước tính doanh thu = số khách × đơn giá)', 'size': Pt(16)},
    {'text': '✓ Anti-hallucination: "Nếu không có thông tin cho mục nào, ghi Không có. Không tự bịa thông tin."', 'size': Pt(17)},
    {'text': '✓ Privacy-aware: Chỉ nhận structured data (tour, notes, reminders, pricing) — KHÔNG nhận raw conversation', 'size': Pt(17)},
    {'text': '✓ Output: "Trình bày dạng bullet points. Ngắn gọn, thực tế."', 'size': Pt(17)},
]
add_multiline_text(slide, 800000, 2000000, 16500000, 7800000, manager_lines, line_spacing=1.1)

# ═══════════════════════════════════════════════════════════
# SLIDES 9-15: 7 Function Calling Tools
# ═══════════════════════════════════════════════════════════
tools_data = [
    ('book_boat_tour', 'Đặt tour ghe, tour sông nước',
     ['tour_name: Tên điểm đến (Chợ nổi Cái Răng, Cồn Sơn...)',
      'time: Giờ khởi hành', 'date: Ngày đi', 'num_guests: Số khách (optional)'],
     '"Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách."'),
    ('add_guest_note', 'Ghi chú thông tin khách (dị ứng, sở thích...)',
     ['category: di_ung | so_thich | yeu_cau_dac_biet | khac',
      'content: Nội dung ghi chú', 'guest_id: Mã/tên khách (optional)'],
     '"Ghi lại là khách phòng 2 bị dị ứng tôm."'),
    ('set_reminder', 'Đặt lời nhắc cho chủ homestay',
     ['task: Nội dung việc cần nhắc', 'time: Thời gian nhắc',
      'channel: voice | popup (default: popup)'],
     '"Nhắc tôi 4h sáng mai chuẩn bị bữa sáng cho khách."'),
    ('translate_menu', 'Dịch & giải thích món ăn địa phương',
     ['dish_name: Tên món (vd: Cá tai tượng, Bánh xèo...)',
      'detail_level: short | detailed (default: short)'],
     '"Cá tai tượng là gì?" → giải thích món cá chiên giòn đặc trưng miền Tây.'),
    ('book_room', 'Đặt phòng lưu trú cho khách [NEW]',
     ['guest_name: Tên khách', 'room_type: Loại phòng (đơn/đôi/gia đình)',
      'check_in: Ngày nhận', 'check_out: Ngày trả'],
     '"Đặt phòng đôi cho chị Thư, nhận 15/6 trả 17/6."'),
    ('book_market_tour', 'Đặt tour chợ nổi cho khách [NEW]',
     ['market_name: Tên chợ (Cái Răng, Phong Điền...)',
      'date: Ngày đi', 'time: Giờ đi', 'num_guests: Số khách (optional)'],
     '"Đặt tour Chợ nổi Phong Điền 6h sáng mai cho 2 khách."'),
    ('order_lunch', 'Đặt trước bữa trưa cho khách [NEW]',
     ['guest_name: Tên khách', 'date: Ngày đặt',
      'dish: Tên món (bánh xèo, cá kho tộ...)', 'num_people: Số người (optional)'],
     '"Đặt bánh xèo cho chị Lan trưa mai, 2 người ăn."'),
]

for idx, (tool_name, purpose, params, example) in enumerate(tools_data):
    slide = new_slide(prs)
    add_rect(slide, 0, 0, Emu(7000000), SLIDE_H, MED_BLUE)
    add_circle(slide, 14500000, 7000000, 3500000, ACCENT_BLUE)

    label = f'Tool {idx+1}/7'
    if idx >= 4:
        label += ' [NEW]'
    add_text_box(slide, 500000, 500000, 6000000, 800000,
                 label, font_name=NUM_FONT, font_size=Pt(22), bold=False, color=LIGHT_GRAY)
    add_text_box(slide, 500000, 1500000, 6000000, 1200000,
                 tool_name, font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=WHITE)
    add_text_box(slide, 500000, 3200000, 6000000, 2000000,
                 purpose, font_name=BODY_FONT, font_size=Pt(20), color=LIGHT_GRAY)

    add_text_box(slide, 7800000, 800000, 9500000, 600000,
                 'Parameters:', font_name=TITLE_FONT, font_size=Pt(24), bold=True, color=MED_BLUE)
    add_multiline_text(slide, 7800000, 1600000, 9500000, 5000000,
                       [{'text': p, 'size': Pt(16)} for p in params], line_spacing=1.6)

    add_text_box(slide, 7800000, 7000000, 9500000, 600000,
                 'Ví dụ trigger:', font_name=TITLE_FONT, font_size=Pt(20), bold=True, color=GREEN)
    add_text_box(slide, 7800000, 7800000, 9500000, 2000000,
                 example, font_name=BODY_FONT, font_size=Pt(16), bold=False, color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 16: Kiến trúc API & Hệ thống
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'KIẾN TRÚC API & HỆ THỐNG',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

# Two columns: API endpoints + system diagram
add_text_box(slide, 500000, 2000000, 8500000, 600000,
             'API Endpoints (6 route groups):', font_name=TITLE_FONT, font_size=Pt(22), bold=True, color=MED_BLUE)

api_endpoints = [
    'POST /api/chat — Main Agent: dịch thuật + intent detection + function calling',
    'POST /api/actions/confirm — Xác nhận & thực thi tool call → ghi JSON',
    'POST /api/summarize — Manager Agent: sinh báo cáo cuối ngày 3 mục',
    'CRUD /api/chats — Quản lý nhiều chat session (multi-chat)',
    'CRUD /api/rooms, /api/market_tours, /api/lunch_orders — Operations',
    'GET /api/tours, /api/notes, /api/reminders — Lấy dữ liệu đã lưu',
]
for i, ep in enumerate(api_endpoints):
    y = 2700000 + i * 750000
    add_rect(slide, 500000, y, 8500000, 650000, LIGHT_BLUE_BG if i % 2 == 0 else WHITE)
    add_text_box(slide, 700000, y + 100000, 8100000, 450000,
                 ep, font_name='Consolas', font_size=Pt(12), color=BLACK)

# Right side: system architecture
add_text_box(slide, 9500000, 2000000, 8300000, 600000,
             'Data Flow:', font_name=TITLE_FONT, font_size=Pt(22), bold=True, color=MED_BLUE)

architecture_text = [
    {'text': '🎤 Voice Input', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
    {'text': '↓ Web Speech API (STT)', 'size': Pt(16)},
    {'text': '📝 Text + Context', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
    {'text': '↓ POST /api/chat', 'size': Pt(16)},
    {'text': '🤖 GPT-4o-mini (Main Agent)', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
    {'text': '↓ Translation | Tool Call | Clarification', 'size': Pt(16)},
    {'text': '✅ Confirmation → POST /api/actions/confirm', 'bold': True, 'size': Pt(18), 'color': GREEN},
    {'text': '↓ Tool Executor → JSON Store', 'size': Pt(16)},
    {'text': '📋 Daily Summary → POST /api/summarize', 'bold': True, 'size': Pt(18), 'color': GREEN},
    {'text': '↓ Manager Agent + Pricing Config', 'size': Pt(16)},
    {'text': '🔊 TTS Output', 'bold': True, 'size': Pt(20), 'color': MED_BLUE},
]
add_multiline_text(slide, 9500000, 2700000, 8300000, 7200000, architecture_text, line_spacing=0.9)

# ═══════════════════════════════════════════════════════════
# SLIDE 17: Lựa chọn công nghệ & Trade-off
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'LỰA CHỌN CÔNG NGHỆ & TRADE-OFF',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

tech_data = [
    ('STT/TTS', 'Web Speech API', 'Miễn phí, không cần server xử lý audio', 'Whisper API chính xác hơn với giọng địa phương'),
    ('LLM', 'GPT-4o-mini', 'Cân bằng chi phí/chất lượng, function calling ổn định', 'GPT-4o chính xác hơn; LLaMA local rẻ nhưng FC kém'),
    ('Frontend', 'React 18 + Tailwind + Vite', 'Quản lý state phức tạp (recording, chat, CRUD)', 'Vue.js tương đương; Vanilla JS khó scale'),
    ('Backend', 'Node.js / Express 4', 'Cùng hệ sinh thái JS, non-blocking I/O', 'Python/FastAPI nếu mở rộng ML pipeline'),
    ('Data Store', 'JSON files + .bak fallback', 'Persistent, dễ inspect, không cần DB setup', 'SQLite/PostgreSQL nếu multi-tenant'),
    ('Testing', 'Vitest', 'Nhanh, tích hợp ESM, cùng hệ sinh thái Vite', 'Jest phổ biến hơn nhưng cần cấu hình ESM'),
]
for i, (comp, choice, reason, alternative) in enumerate(tech_data):
    y = 1900000 + i * 1400000
    bg_color = YELLOW_BG if i % 2 == 0 else WHITE
    add_rect(slide, 300000, y, 17500000, 1250000, bg_color)
    add_text_box(slide, 500000, y + 80000, 2200000, 500000,
                 comp, font_name=TITLE_FONT, font_size=Pt(18), bold=True, color=MED_BLUE)
    add_text_box(slide, 2900000, y + 80000, 3200000, 500000,
                 choice, font_name=BODY_FONT, font_size=Pt(16), bold=True, color=GREEN)
    add_text_box(slide, 6400000, y + 80000, 6000000, 500000,
                 f'✓ {reason}', font_name=BODY_FONT, font_size=Pt(13), color=BLACK)
    add_text_box(slide, 6400000, y + 650000, 6000000, 500000,
                 f'⚠ {alternative}', font_name=BODY_FONT, font_size=Pt(12), color=DARK_GRAY)

# ═══════════════════════════════════════════════════════════
# SLIDE 18: Sidebar & Multi-Chat System
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, Emu(9000000), SLIDE_H, MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 500000, 500000, 8000000, 800000,
             'HỆ THỐNG SIDEBAR & MULTI-CHAT',
             font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=WHITE)

sidebar_features = [
    ('Sidebar', 'Thanh điều hướng bên trái, 2 tab: Chat & Vận hành'),
    ('SidebarTabs', 'Chuyển đổi giữa chat và operations'),
    ('ChatsPanel', 'Danh sách chat, nút tạo chat mới'),
    ('ChatListItem', 'Mỗi item hiển thị tiêu đề, thời gian, nút xóa'),
    ('Multi-chat state', 'Mỗi chat có messages, pendingAction riêng biệt'),
    ('API /api/chats', 'CRUD: GET, POST, DELETE — lưu trong chats.json'),
    ('Điều hướng', 'Click vào chat item → hiển thị lịch sử hội thoại của chat đó'),
]
for i, (name, desc) in enumerate(sidebar_features):
    y = 1600000 + i * 1150000
    add_text_box(slide, 500000, y, 2500000, 500000,
                 name, font_name=TITLE_FONT, font_size=Pt(18), bold=True, color=GREEN)
    add_text_box(slide, 3200000, y, 5300000, 900000,
                 desc, font_name=BODY_FONT, font_size=Pt(16), color=LIGHT_GRAY)

# Right side: ChatsPanel visual description
add_text_box(slide, 9500000, 500000, 8000000, 800000,
             'Luồng hoạt động:', font_name=TITLE_FONT, font_size=Pt(28), bold=True, color=MED_BLUE)

flow_items = [
    '1. Mở app → fetchChats() để lấy danh sách chat',
    '2. Chọn chat → fetchChatMessages(id) lấy lịch sử',
    '3. Gửi tin nhắn → POST /api/chat (kèm chatId)',
    '4. Chat mới tự động tạo khi gửi tin nhắn đầu tiên',
    '5. Xóa chat → DELETE /api/chats/:id + cleanup',
    '6. Tab "Vận hành" → OperationsView (3 sub-tab CRUD)',
]
for i, item in enumerate(flow_items):
    y = 1600000 + i * 1300000
    add_rounded_rect(slide, 9500000, y, 8300000, 1100000,
                     LIGHT_BLUE_BG if i % 2 == 0 else WHITE)
    add_text_box(slide, 9800000, y + 250000, 7700000, 600000,
                 item, font_name=BODY_FONT, font_size=Pt(16), color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 19: Operations Management (CRUD Tables)
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_circle(slide, -2000000, 7000000, 5000000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'OPERATIONS MANAGEMENT — 3 TAB CRUD',
             font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=WHITE)

# 3 tabs description
tabs_info = [
    ('🏠 Phòng (Rooms)', 'guest_name, room_type, check_in, check_out → rooms.json', 'book_room tool + CRUD API'),
    ('🚤 Chợ nổi (Market Tours)', 'market_name, date, time, num_guests → market_tours.json', 'book_market_tour tool + CRUD API'),
    ('🍜 Bữa trưa (Lunch Orders)', 'guest_name, dish, date, num_people → lunch_orders.json', 'order_lunch tool + CRUD API'),
]
for i, (label, fields, integration) in enumerate(tabs_info):
    y = 2000000 + i * 2600000
    add_rounded_rect(slide, 500000, y, 17300000, 2300000, YELLOW_BG if i % 2 == 0 else LIGHT_BLUE_BG)
    add_text_box(slide, 800000, y + 200000, 6000000, 600000,
                 label, font_name=TITLE_FONT, font_size=Pt(26), bold=True, color=MED_BLUE)
    add_text_box(slide, 800000, y + 900000, 10000000, 600000,
                 f'Fields: {fields}', font_name='Consolas', font_size=Pt(14), color=DARK_GRAY)
    add_text_box(slide, 800000, y + 1500000, 10000000, 600000,
                 f'Integration: {integration}', font_name=BODY_FONT, font_size=Pt(15), color=ACCENT_BLUE)

# Components
add_text_box(slide, 500000, 9800000, 17300000, 500000,
             'Components: OperationsView → OperationsTable (StatusBadge) + OperationFormModal (Create/Edit)',
             font_name=BODY_FONT, font_size=Pt(16), bold=True, color=DARK_GRAY, alignment=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════════════════
# SLIDE 20: Nguyên tắc UI/UX Elderly-First
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_circle(slide, -1098469, -796619, 8229600, ACCENT_BLUE)

add_text_box(slide, 228690, 2230173, 6900094, 962074,
             'Nguyên tắc thiết kế\nUI/UX',
             font_name=TITLE_FONT, font_size=Pt(42), bold=True, color=WHITE)

ux_principles = [
    ('Font chữ ≥ 18px', 'Nút bấm ≥ 64x64px', 'Không menu đa cấp'),
    ('Màu tương phản cao', 'Phản hồi âm thanh (TTS)', 'Thao tác chính = giọng nói'),
    ('Tính năng hiển thị trực tiếp', 'Không phụ thuộc tooltip ẩn', 'Elderly-First Design'),
]
for i, row in enumerate(ux_principles):
    y = 4000000 + i * 2000000
    for j, text in enumerate(row):
        x = 800000 + j * 5800000
        add_rounded_rect(slide, x, y, 5200000, 1700000, YELLOW_BG)
        add_text_box(slide, x + 200000, y + 500000, 4800000, 800000,
                     text, font_name=TITLE_FONT, font_size=Pt(20), bold=True, color=MED_BLUE, alignment=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════════════════
# SLIDE 21: Màn hình chính
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'MÀN HÌNH CHÍNH & COMPONENTS',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

components = [
    ('Header', 'Logo + tên app + nút "📒 Sổ Nhật Ký" (góc phải)'),
    ('Sidebar (trái)', 'SidebarTabs → Chat tab (ChatsPanel + ChatListItem) | Vận hành tab (OperationsView)'),
    ('Chat Window (~60%)', '3 loại bubble: Host (phải/xanh lá), Guest (trái/xám), System (giữa/vàng)'),
    ('Recording Area (dưới)', '2 nút ≥ 64px: "🎤 Chủ nói" (xanh) + "🎤 Guest speaks" (xám), animation sóng âm'),
    ('Transcript Preview', 'Hiển thị text đã nhận diện, nút "Gửi" hoặc "🔄 Thử lại" nếu STT sai'),
    ('ConfirmationDialog', 'Modal: confirmationText + "✅ Đồng ý" / "❌ Hủy" — chống hallucination'),
    ('DiaryPanel (slide-out)', 'Danh sách tours, notes, reminders + nút "📋 Tổng kết hôm nay"'),
    ('SummaryModal', 'Báo cáo 3 mục, privacy note, nút copy, loading state'),
    ('OperationsTable', 'Bảng dữ liệu với StatusBadge, nút Edit/Delete cho Rooms, Market Tours, Lunch'),
    ('OperationFormModal', 'Form tạo/sửa với validation, dùng chung cho 3 loại dữ liệu'),
]

for i, (name, desc) in enumerate(components):
    y = 1850000 + i * 830000
    bg = YELLOW_BG if i % 2 == 0 else WHITE
    add_rect(slide, 200000, y, 17800000, 780000, bg)
    add_text_box(slide, 400000, y + 120000, 3700000, 550000,
                 name, font_name=TITLE_FONT, font_size=Pt(17), bold=True, color=MED_BLUE)
    add_text_box(slide, 4300000, y + 120000, 13500000, 550000,
                 desc, font_name=BODY_FONT, font_size=Pt(15), color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 22: Framework đánh giá
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'FRAMEWORK ĐÁNH GIÁ',
             font_name=TITLE_FONT, font_size=Pt(38), bold=True, color=WHITE)

eval_data = [
    ('Độ chính xác dịch', 'Human eval 20 câu', '≥ 85% tự nhiên, đúng nghĩa'),
    ('Intent detection', '30 câu (15 lệnh + 15 hội thoại)', '≥ 90% phân loại đúng'),
    ('Function arguments', '20 câu lệnh (7 tools)', '≥ 85% arguments đúng'),
    ('STT accuracy', '20 câu nói thực tế', '≥ 80% transcript đúng'),
    ('Daily Summary quality', 'Review 5 báo cáo', '≥ 4/5 đủ 3 mục chính'),
    ('End-to-end latency', 'Đo từ dừng nói → TTS', '< 3 giây'),
    ('CRUD operations', 'Test CRUD 3 data types', 'Create/Read/Update/Delete đúng'),
]

add_rect(slide, 300000, 1900000, 17500000, 700000, MED_BLUE)
add_text_box(slide, 500000, 1950000, 5000000, 600000,
             'Tiêu chí', font_name=TITLE_FONT, font_size=Pt(18), bold=True, color=WHITE)
add_text_box(slide, 5500000, 1950000, 7000000, 600000,
             'Phương pháp đo', font_name=TITLE_FONT, font_size=Pt(18), bold=True, color=WHITE)
add_text_box(slide, 12500000, 1950000, 5000000, 600000,
             'Ngưỡng', font_name=TITLE_FONT, font_size=Pt(18), bold=True, color=WHITE)

for i, (criteria, method, threshold) in enumerate(eval_data):
    y = 2700000 + i * 1000000
    bg = LIGHT_BLUE_BG if i % 2 == 0 else WHITE
    add_rect(slide, 300000, y, 17500000, 900000, bg)
    add_text_box(slide, 500000, y + 150000, 5000000, 600000,
                 criteria, font_name=BODY_FONT, font_size=Pt(16), bold=True, color=BLACK)
    add_text_box(slide, 5500000, y + 150000, 7000000, 600000,
                 method, font_name=BODY_FONT, font_size=Pt(15), color=BLACK)
    add_text_box(slide, 12500000, y + 150000, 5000000, 600000,
                 threshold, font_name=BODY_FONT, font_size=Pt(16), bold=True, color=GREEN)

# ═══════════════════════════════════════════════════════════
# SLIDE 23: Giới hạn đã biết & hướng xử lý
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 1500000, 200000, 15000000, 1200000,
             'GIỚI HẠN ĐÃ BIẾT & HƯỚNG XỬ LÝ',
             font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=WHITE)

limitations = [
    ('Web Speech API &\nGiọng địa phương',
     'Huấn luyện trên giọng phổ thông, giọng miền Tây Nam Bộ có thể giảm độ chính xác STT.',
     'MVP: Transcript preview + nút thử lại.\nProduction: Whisper API hoặc fine-tune STT.'),
    ('Hallucination trong\nFunction Calling',
     'LLM có thể gọi tool sai tham số. VD: "sáng mai 5h" → "17:00".',
     'Confirmation dialog bắt buộc trước mọi action.\nHiển thị confirmationText rõ ràng.'),
    ('Phụ thuộc\nkết nối mạng',
     'LLM call cần internet. Khu vực nông thôn kết nối không ổn định.',
     'MVP: Hiển thị trạng thái + thông báo lỗi thân thiện.\nProduction: Cache + Ollama/LLaMA offline.'),
    ('Bảo mật\ndữ liệu hội thoại',
     'Gửi raw conversation lên API có rủi ro quyền riêng tư.',
     'Daily Summary chỉ gửi structured data.\nPrivacy note hiển thị rõ ràng trước khi generate.'),
]
for i, (name, problem, solution) in enumerate(limitations):
    x = 200000 + i * 4500000
    add_rounded_rect(slide, x, 2000000, 4200000, 7800000, YELLOW_BG)
    add_text_box(slide, x + 150000, 2200000, 3900000, 1000000,
                 name, font_name=TITLE_FONT, font_size=Pt(20), bold=True, color=MED_BLUE)
    add_text_box(slide, x + 150000, 3500000, 3900000, 2500000,
                 f'⚠ {problem}', font_name=BODY_FONT, font_size=Pt(14), color=RED)
    add_text_box(slide, x + 150000, 6200000, 3900000, 3200000,
                 f'✅ {solution}', font_name=BODY_FONT, font_size=Pt(14), color=GREEN)

# ═══════════════════════════════════════════════════════════
# SLIDE 24: Cấu trúc dự án & Thứ tự triển khai
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, Emu(9500000), SLIDE_H, MED_BLUE)
add_circle(slide, 15500000, 7500000, 3500000, ACCENT_BLUE)

add_text_box(slide, 500000, 300000, 8500000, 800000,
             'CẤU TRÚC DỰ ÁN (HIỆN TẠI)', font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=WHITE)

structure = [
    'mekong-homestay/',
    '├── frontend/src/',
    '│   ├── hooks/useSpeech.js',
    '│   ├── components/',
    '│   │   ├── Sidebar.jsx, SidebarTabs.jsx',
    '│   │   ├── ChatsPanel.jsx, ChatListItem.jsx',
    '│   │   ├── ChatWindow.jsx, ChatBubble.jsx',
    '│   │   ├── RecordingArea.jsx, RecordingWave.jsx',
    '│   │   ├── ConfirmationDialog.jsx',
    '│   │   ├── DiaryPanel.jsx, SummaryModal.jsx',
    '│   │   ├── OperationsView.jsx',
    '│   │   ├── OperationsTable.jsx',
    '│   │   ├── OperationFormModal.jsx',
    '│   │   ├── Header.jsx, ErrorBanner.jsx',
    '│   ├── services/apiClient.js',
    '│   └── App.jsx, main.jsx, index.css',
    '├── backend/',
    '│   ├── routes/ (chat, actions, summarize, chats, operations)',
    '│   ├── tools/definitions.js (7 tools)',
    '│   ├── handlers/toolExecutor.js',
    '│   ├── prompts/ (mainAgent, managerAgent)',
    '│   ├── store/jsonStore.js',
    '│   └── server.js',
    '└── README.md',
]
add_multiline_text(slide, 500000, 1400000, 8500000, 8500000,
                   [{'text': line, 'size': Pt(11.5), 'color': LIGHT_GRAY} for line in structure],
                   font_name='Consolas', line_spacing=0.9)

add_text_box(slide, 10000000, 300000, 8000000, 800000,
             'THỨ TỰ TRIỂN KHAI', font_name=TITLE_FONT, font_size=Pt(34), bold=True, color=MED_BLUE)

steps = [
    '1. Setup: React+Vite+Tailwind, Node/Express+OpenAI SDK',
    '2. useSpeech hook (SpeechRecognition + SpeechSynthesis)',
    '3. API /api/chat + Main Agent + Function Calling (7 tools)',
    '4. ChatWindow, ChatBubble, RecordingArea, ConfirmationDialog',
    '5. API /api/summarize + Manager Agent + pricing',
    '6. SummaryModal, DiaryPanel, ErrorBanner',
    '7. Sidebar + Multi-chat: ChatsPanel, ChatListItem, /api/chats',
    '8. Operations: OperationsView, OperationsTable, OperationFormModal',
    '9. CRUD APIs: /api/rooms, /api/market_tours, /api/lunch_orders',
    '10. Testing & evaluation theo bộ tiêu chí',
]
for i, step in enumerate(steps):
    y = 1400000 + i * 900000
    add_rounded_rect(slide, 10000000, y, 8000000, 800000,
                     LIGHT_BLUE_BG if i % 2 == 0 else WHITE)
    add_text_box(slide, 10300000, y + 150000, 7400000, 500000,
                 step, font_name=BODY_FONT, font_size=Pt(14), color=BLACK)

# ═══════════════════════════════════════════════════════════
# SLIDE 25: Kết luận
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, SLIDE_H, MED_BLUE)
add_circle(slide, 15500000, 7500000, 4000000, ACCENT_BLUE)
add_circle(slide, -2000000, -2000000, 5000000, ACCENT_BLUE)
add_circle(slide, 12000000, -1500000, 3500000, LIGHTER_BLUE)

add_text_box(slide, 1500000, 500000, 15000000, 1500000,
             'KẾT LUẬN',
             font_name=TITLE_FONT, font_size=Pt(48), bold=True, color=WHITE, alignment=PP_ALIGN.CENTER)

conclusions = [
    {'text': 'Dự án Mekong Homestay Voice Assistant là ví dụ thực tế về AI Thinking:', 'bold': True, 'size': Pt(22), 'color': WHITE},
    {'text': '', 'size': Pt(8)},
    {'text': '✓ Bắt đầu từ bài toán cụ thể của người dùng thật — không dùng AI chỉ vì muốn dùng AI', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Phân loại intent: LLM + 7 Function Calling tools thay vì rule-based', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Dịch thuật văn hóa: Prompt engineering + negative examples thay vì dictionary', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Tổng hợp: Manager Agent + structured output prompt thay vì chatbot chung chung', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Quản lý: Sidebar + Multi-chat + Operations CRUD (3 tabs: Phòng, Chợ nổi, Bữa trưa)', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Trải nghiệm: Voice-first + Elderly-first design (nút ≥ 64px, font ≥ 18px)', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '', 'size': Pt(12)},
    {'text': 'Điểm quan trọng nhất: Hệ thống nhận diện giới hạn của mình và có kế hoạch cải thiện rõ ràng.', 'bold': True, 'size': Pt(20), 'color': GREEN},
]
add_multiline_text(slide, 2000000, 2500000, 14500000, 7000000, conclusions, line_spacing=1.1)

# ═══════════════════════════════════════════════════════════
# SLIDE 26: Thank You / Q&A
# ═══════════════════════════════════════════════════════════
slide = new_slide(prs)
add_rect(slide, 0, 0, SLIDE_W, SLIDE_H, DARK_BLUE)
add_circle(slide, 8000000, 2000000, 8000000, ACCENT_BLUE)
add_circle(slide, -3000000, 7000000, 6000000, MED_BLUE)

add_text_box(slide, 2000000, 2500000, 14500000, 2000000,
             'CẢM ƠN THẦY/CÔ\nVÀ CÁC BẠN ĐÃ LẮNG NGHE',
             font_name=TITLE_FONT, font_size=Pt(44), bold=True, color=WHITE, alignment=PP_ALIGN.CENTER)
add_text_box(slide, 2000000, 5000000, 14500000, 1500000,
             'Q & A',
             font_name=TITLE_FONT, font_size=Pt(36), bold=False, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)
add_text_box(slide, 2000000, 7000000, 14500000, 1000000,
             'Mekong Homestay Voice Assistant\nĐồ án môn Tư duy Trí tuệ Nhân tạo',
             font_name=BODY_FONT, font_size=Pt(20), bold=False, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

# ── Save ──────────────────────────────────────────────────
output_path = r'D:\pets\ai_thinking_2\REPORTS\Mekong_Homestay_Voice_Assistant_G15.pptx'
os.makedirs(os.path.dirname(output_path), exist_ok=True)
prs.save(output_path)
print(f'Presentation saved to: {output_path}')
print(f'Total slides: {len(prs.slides)}')
