"""
Mekong Homestay Voice Assistant — AI Thinking Revised Deck
14 slides, clean, focused on AI decisions, with speaker notes.
"""
from pptx import Presentation
from pptx.util import Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn
import os

# ── Constants ──────────────────────────────────────────────
SLIDE_W = 18288000
SLIDE_H = 10287000

DARK_BLUE   = RGBColor(0x02, 0x18, 0x28)
MED_BLUE    = RGBColor(0x0E, 0x2F, 0x5F)
ACCENT_BLUE = RGBColor(0x14, 0x5D, 0xA0)
LIGHTER_BLUE= RGBColor(0x0F, 0x59, 0x95)
DARK_GRAY   = RGBColor(0x31, 0x31, 0x31)
WHITE       = RGBColor(0xFF, 0xFF, 0xFF)
BLACK       = RGBColor(0x00, 0x00, 0x00)
LIGHT_GRAY  = RGBColor(0xED, 0xED, 0xED)
GREEN       = RGBColor(0x16, 0xA3, 0x4A)
AMBER       = RGBColor(0xD9, 0x77, 0x06)
YELLOW_BG   = RGBColor(0xFE, 0xFB, 0xEB)
RED         = RGBColor(0xDC, 0x26, 0x26)
PURPLE      = RGBColor(0x5E, 0x17, 0xEB)
LIGHT_BLUE  = RGBColor(0xF0, 0xF8, 0xFF)
ORANGE      = RGBColor(0xE8, 0x6B, 0x0A)

TITLE_FONT = 'Aptos Bold'
BODY_FONT  = 'Aptos'
NUM_FONT   = 'Montserrat'

# ── Helpers ────────────────────────────────────────────────

def tb(slide, l, t, w, h, text, font=BODY_FONT, size=Pt(18), bold=False, color=BLACK,
       align=PP_ALIGN.LEFT, ls=1.15):
    """Add a single-line text box."""
    box = slide.shapes.add_textbox(Emu(l), Emu(t), Emu(w), Emu(h))
    tf = box.text_frame; tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text; p.font.name = font; p.font.size = size
    p.font.bold = bold; p.font.color.rgb = color; p.alignment = align
    p.space_after = Pt(ls * 4)
    return tf

def mtb(slide, l, t, w, h, lines, ls=1.15):
    """Add a multi-line text box. Each line is str or dict."""
    box = slide.shapes.add_textbox(Emu(l), Emu(t), Emu(w), Emu(h))
    tf = box.text_frame; tf.word_wrap = True
    for i, ld in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        if isinstance(ld, str):
            p.text = ld; p.font.name = BODY_FONT; p.font.size = Pt(18); p.font.color.rgb = BLACK
        else:
            p.text = ld.get('text','')
            p.font.name = ld.get('font', BODY_FONT)
            p.font.size = ld.get('size', Pt(18))
            p.font.bold = ld.get('bold', False)
            p.font.color.rgb = ld.get('color', BLACK)
        p.alignment = ld.get('align', PP_ALIGN.LEFT) if isinstance(ld, dict) else PP_ALIGN.LEFT
        p.space_after = Pt(ls * 4)
    return tf

def notes(slide, text):
    """Add speaker notes to a slide."""
    notes_slide = slide.notes_slide
    tf = notes_slide.notes_text_frame; tf.clear()
    tf.paragraphs[0].text = text

def circle(slide, l, t, s, c):
    sh = slide.shapes.add_shape(MSO_SHAPE.OVAL, Emu(l), Emu(t), Emu(s), Emu(s))
    sh.fill.solid(); sh.fill.fore_color.rgb = c; sh.line.fill.background()

def rect(slide, l, t, w, h, c):
    sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(l), Emu(t), Emu(w), Emu(h))
    sh.fill.solid(); sh.fill.fore_color.rgb = c; sh.line.fill.background()

def rrect(slide, l, t, w, h, c):
    sh = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(l), Emu(t), Emu(w), Emu(h))
    sh.fill.solid(); sh.fill.fore_color.rgb = c; sh.line.fill.background()

def add_table(slide, left, top, col_widths, headers, rows, header_bg=MED_BLUE,
              header_font_size=Pt(14), body_font_size=Pt(13)):
    """Add a styled table. col_widths: list of EMU widths."""
    n_rows = len(rows) + 1
    n_cols = len(headers)
    total_w = sum(col_widths)
    row_h = Emu(500000)
    tbl_shape = slide.shapes.add_table(n_rows, n_cols, Emu(left), Emu(top),
                                        Emu(total_w), Emu(row_h * n_rows))
    tbl = tbl_shape.table
    for ci, cw in enumerate(col_widths):
        tbl.columns[ci].width = Emu(cw)
    # Header
    for ci, hdr in enumerate(headers):
        cell = tbl.cell(0, ci)
        cell.text = hdr
        for p in cell.text_frame.paragraphs:
            p.font.size = header_font_size
            p.font.name = TITLE_FONT
            p.font.bold = True
            p.font.color.rgb = WHITE
        cell.fill.solid()
        cell.fill.fore_color.rgb = header_bg
    # Data rows
    for ri, row in enumerate(rows):
        for ci, val in enumerate(row):
            cell = tbl.cell(ri + 1, ci)
            cell.text = str(val)
            for p in cell.text_frame.paragraphs:
                p.font.size = body_font_size
                p.font.name = BODY_FONT
                p.font.color.rgb = BLACK
            cell.fill.solid()
            cell.fill.fore_color.rgb = LIGHT_BLUE if ri % 2 == 0 else WHITE
    return tbl_shape

def new_slide(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])

# ── Build ─────────────────────────────────────────────────
prs = Presentation()
prs.slide_width = SLIDE_W
prs.slide_height = SLIDE_H

# ═══════════════════════════════════════════════════════
# SLIDE 1 — Title
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
circle(s, 13731511, 1434222, 350000, ACCENT_BLUE)
circle(s, 1028700, -2522313, 4114800, ACCENT_BLUE)
circle(s, 12513289, 1028700, 1025128, ACCENT_BLUE)
circle(s, 16373242, 325866, 1410558, LIGHTER_BLUE)
circle(s, 9467120, 8602356, 3369289, ACCENT_BLUE)
rect(s, 935498, 9555457, 1483489, 458533, GREEN)

tb(s, 1677243, 2201163, 10477729, 2732934,
   'Mekong Homestay\nVoice Assistant',
   font=TITLE_FONT, size=Pt(42), bold=True, color=DARK_BLUE)
tb(s, 433317, 371109, 13201647, 1097929,
   'AI THINKING',
   font=TITLE_FONT, size=Pt(54), bold=True, color=PURPLE)
tb(s, 2802136, 5749461, 5752079, 727537,
   'Trợ lý giọng nói hỗ trợ homestay miền Tây đón khách quốc tế',
   font=BODY_FONT, size=Pt(24), bold=False, color=BLACK)
tb(s, 3323428, 6584186, 7185357, 2312865,
   'Đồ án môn: Tư duy Trí tuệ Nhân tạo\nGiảng viên: ...\nSinh viên: ...',
   font=BODY_FONT, size=Pt(22), bold=False, color=BLACK)
notes(s, "Giới thiệu bản thân và đề tài. Nhấn mạnh đây là đồ án môn AI Thinking, tập trung vào việc áp dụng AI để giải quyết bài toán thực tế tại homestay miền Tây.")

# ═══════════════════════════════════════════════════════
# SLIDE 2 — Problem & User Context
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), MED_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 1500000, 300000, 15000000, 1200000,
   'BỐI CẢNH & BÀI TOÁN',
   font=TITLE_FONT, size=Pt(38), bold=True, color=WHITE)

problems = [
    ('01', 'Rào cản ngôn ngữ',
     'Chủ homestay lớn tuổi, không thành thạo tiếng Anh → không giao tiếp được với khách quốc tế.'),
    ('02', 'Quản lý thủ công, dễ sai sót',
     'Đặt tour, ghi chú khách, đặt bữa trưa — tất cả qua ghi chép tay hoặc trí nhớ.'),
    ('03', 'Thiếu công cụ tổng kết cuối ngày',
     'Không nắm được hôm nay có bao nhiêu tour, khách có yêu cầu gì đặc biệt, doanh thu ước tính.'),
]
for i, (num, title, desc) in enumerate(problems):
    y = 2200000 + i * 2600000
    rrect(s, 600000, y, 17000000, 2300000, YELLOW_BG if i%2==0 else LIGHT_BLUE)
    tb(s, 1000000, y+200000, 15500000, 600000,
       f'{num}. {title}', font=TITLE_FONT, size=Pt(24), bold=True, color=MED_BLUE)
    tb(s, 1000000, y+900000, 15500000, 1200000,
       desc, font=BODY_FONT, size=Pt(19), color=BLACK)

notes(s, "Dẫn dắt: homestay miền Tây ngày càng đón nhiều khách nước ngoài. Chủ nhà thường là người lớn tuổi, không giỏi ngoại ngữ. Ba vấn đề chính: rào cản ngôn ngữ, quản lý thủ công, thiếu tổng kết. Giải pháp cần đơn giản, ưu tiên giọng nói.")

# ═══════════════════════════════════════════════════════
# SLIDE 3 — Why AI?
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), MED_BLUE)
circle(s, -2000000, 7000000, 5000000, ACCENT_BLUE)

tb(s, 1500000, 300000, 15000000, 1200000,
   'TẠI SAO CẦN AI?',
   font=TITLE_FONT, size=Pt(38), bold=True, color=WHITE)

reasons = [
    ('Ngôn ngữ tự nhiên mơ hồ',
     '"Đặt ghe đi chợ nổi sáng mai" vs "Anh có thích đi chợ nổi không?" — hai câu na ná nhau nhưng ý định hoàn toàn khác. Regex/keyword không phân biệt được. LLM hiểu ngữ cảnh.',
     'LLM Routing'),
    ('Dịch thuật có yếu tố văn hóa',
     '"Cá tai tượng" không thể dịch word-by-word thành "elephant ear fish". Cần giải thích: đây là món cá chiên giòn đặc sản miền Tây, ăn kèm rau sống và nước mắm.',
     'Prompt Engineering'),
    ('Tổng hợp thông tin đa nguồn',
     'Cuối ngày cần gom tour đã đặt + ghi chú khách + bảng giá → tạo báo cáo 3 mục. Template-based không linh hoạt bằng LLM với structured output prompt.',
     'Manager LLM Module'),
]
for i, (title, desc, ai_tag) in enumerate(reasons):
    y = 2100000 + i * 2700000
    rrect(s, 600000, y, 17000000, 2450000, YELLOW_BG if i%2==0 else LIGHT_BLUE)
    tb(s, 1000000, y+150000, 10500000, 600000,
       title, font=TITLE_FONT, size=Pt(24), bold=True, color=MED_BLUE)
    tb(s, 12000000, y+150000, 5000000, 500000,
       ai_tag, font=BODY_FONT, size=Pt(14), bold=True, color=PURPLE)
    tb(s, 1000000, y+800000, 16000000, 1400000,
       desc, font=BODY_FONT, size=Pt(17), color=BLACK)

notes(s, "Đây là slide quan trọng nhất về AI Thinking. Mỗi vấn đề map với một năng lực AI cụ thể. Không dùng AI vì trend — dùng vì bài toán thực sự cần. Nhấn mạnh: keyword matching không đủ cho ngôn ngữ tự nhiên; dịch word-by-word phá hỏng nghĩa văn hóa; template không tổng hợp được đa nguồn.")

# ═══════════════════════════════════════════════════════
# SLIDE 4 — MVP Scope
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, Emu(10000000), SLIDE_H, MED_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 600000, 500000, 8500000, 800000,
   'PHẠM VI MVP', font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

tb(s, 600000, 1600000, 8500000, 600000,
   'IN SCOPE:', font=TITLE_FONT, size=Pt(22), bold=True, color=GREEN)

in_scope = [
    '✓ Voice input (host tiếng Việt, guest tiếng Anh)',
    '✓ Dịch Việt ↔ Anh có ngữ cảnh văn hóa',
    '✓ LLM phân loại intent + function calling',
    '✓ 7 công cụ: đặt tour, ghi chú, nhắc việc, dịch món, đặt phòng, đặt chợ nổi, đặt bữa trưa',
    '✓ Confirmation dialog trước khi lưu action',
    '✓ Lưu trữ structured data (JSON)',
    '✓ Daily Summary 3 mục từ dữ liệu đã xác nhận',
]
mtb(s, 600000, 2400000, 8500000, 6000000,
    [{'text':ln, 'size':Pt(17), 'color':LIGHT_GRAY} for ln in in_scope], ls=1.3)

tb(s, 11000000, 500000, 7000000, 800000,
   'OUT OF SCOPE:', font=TITLE_FONT, size=Pt(22), bold=True, color=RED)

out_scope = [
    '✗ Hệ thống quản lý khách sạn đầy đủ',
    '✗ Thanh toán online / CRM',
    '✗ Mobile app native',
    '✗ Hỗ trợ tiếng Hàn, Nhật',
    '✗ Multi-tenant SaaS',
    '✗ Production booking engine',
]
mtb(s, 11000000, 1600000, 7000000, 5000000,
    [{'text':ln, 'size':Pt(17), 'color':LIGHT_GRAY} for ln in out_scope], ls=1.3)

notes(s, "Quan trọng: xác định rõ ranh giới MVP. Đây không phải hệ thống quản lý khách sạn. Đây là trợ lý giọng nói cho chủ homestay. Focus vào AI: dịch, routing, function calling, tổng kết. Các tính năng CRUD/UI là supporting.")

# ═══════════════════════════════════════════════════════
# SLIDE 5 — System Flow
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1600000), MED_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'LUỒNG HOẠT ĐỘNG CỦA HỆ THỐNG',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

flow_steps = [
    ('🎤 Voice Input', 'Host nói tiếng Việt\nhoặc Guest nói tiếng Anh'),
    ('📝 STT', 'Web Speech API\nchuyển giọng nói → text'),
    ('🤖 Main LLM', 'GPT-4o-mini + Tools\nPhân loại: Translation\n/ Tool Call / Clarification'),
    ('✅ Confirm', 'Nếu là action:\nhiển thị dialog xác nhận\ntrước khi lưu'),
    ('💾 Store', 'Lưu JSON\ncó .bak fallback'),
    ('🔊 TTS', 'Đọc kết quả\ncho người dùng'),
]
for i, (icon_title, desc) in enumerate(flow_steps):
    x = 400000 + i * 3000000
    rrect(s, x, 2200000, 2700000, 5500000, LIGHT_BLUE)
    tb(s, x+150000, 2400000, 2400000, 800000,
       icon_title, font=TITLE_FONT, size=Pt(20), bold=True, color=MED_BLUE, align=PP_ALIGN.CENTER)
    tb(s, x+150000, 3400000, 2400000, 2500000,
       desc, font=BODY_FONT, size=Pt(14), color=BLACK, align=PP_ALIGN.CENTER)

    if i < len(flow_steps) - 1:
        tb(s, x+2750000, 4200000, 250000, 600000,
           '→', font=TITLE_FONT, size=Pt(28), bold=True, color=ACCENT_BLUE)

# Bottom note
tb(s, 1000000, 8200000, 16300000, 800000,
   '💡 Mỗi bước là một module riêng biệt → dễ test, dễ debug, dễ thay thế từng phần.',
   font=BODY_FONT, size=Pt(18), bold=False, color=DARK_GRAY, align=PP_ALIGN.CENTER)

# Daily summary flow
tb(s, 1000000, 9000000, 16300000, 600000,
   '📋 Cuối ngày: Bấm "Tổng kết" → Manager LLM đọc structured data → Báo cáo 3 mục (Ghi chú khách / Tour đã đặt / Doanh thu)',
   font=BODY_FONT, size=Pt(17), bold=False, color=ACCENT_BLUE, align=PP_ALIGN.CENTER)

notes(s, "Dành 1-2 phút walk-through luồng chính. Mục tiêu: khán giả hiểu được hệ thống hoạt động trong 30 giây. Nhấn mạnh: mỗi bước là module riêng, confirmation là gate an toàn, TTS hoàn thành vòng phản hồi.")

# ═══════════════════════════════════════════════════════
# SLIDE 6 — AI Decision 1: LLM Routing
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), LIGHTER_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'QUYẾT ĐỊNH AI 1: LLM ROUTING',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

tb(s, 800000, 2100000, 16500000, 600000,
   'Hệ thống không dùng regex/keyword rules. LLM được giao toàn bộ việc phân loại intent từ ngữ cảnh.',
   font=BODY_FONT, size=Pt(19), bold=True, color=MED_BLUE)

examples = [
    ('Input', 'LLM quyết định', 'Output'),
    ('"Hello, what is Cá tai tượng?"',
     'Câu hỏi văn hóa → translate_menu',
     'Giải thích món ăn bằng tiếng Anh'),
    ('"Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách"',
     'Câu lệnh hành động → book_boat_tour',
     'Tool call + Confirmation dialog'),
    ('"Ghi lại khách phòng 2 dị ứng tôm"',
     'Câu lệnh hành động → add_guest_note',
     'Tool call + Confirmation dialog'),
    ('"Chào quý khách, mời anh chị dùng bữa"',
     'Hội thoại thường → Translation',
     'Bản dịch tiếng Anh'),
]
add_table(s, 400000, 2900000,
          [2800000, 7400000, 6200000],
          examples[0], examples[1:],
          header_bg=MED_BLUE, header_font_size=Pt(16), body_font_size=Pt(15))

tb(s, 800000, 7800000, 16500000, 1200000,
   '🔒 Safety: Backend kiểm soát execution qua confirmation dialog. LLM quyết định intent, backend quyết định có thực thi không.\n⚠ Khi không rõ intent → ưu tiên dịch (an toàn), không tự ý tạo action.',
   font=BODY_FONT, size=Pt(16), bold=False, color=DARK_GRAY)

notes(s, "Đây là quyết định AI quan trọng thứ nhất. Tại sao không dùng keyword matching? Vì ngôn ngữ tự nhiên quá mơ hồ. LLM hiểu context. Nhưng LLM có thể sai → confirmation là safety net. Khi không chắc chắn → dịch thay vì hành động.")

# ═══════════════════════════════════════════════════════
# SLIDE 7 — AI Decision 2: Function Calling
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), LIGHTER_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'QUYẾT ĐỊNH AI 2: FUNCTION CALLING',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

tb(s, 800000, 2000000, 16500000, 600000,
   '7 công cụ AI chuyển câu nói tự nhiên → structured action:',
   font=BODY_FONT, size=Pt(19), bold=True, color=MED_BLUE)

tool_rows = [
    ['Đặt tour ghe/sông nước', 'book_boat_tour', '"Đặt ghe đi Cồn Sơn 7h sáng mai"', 'tour_name, date, time, guests'],
    ['Ghi chú khách hàng', 'add_guest_note', '"Khách phòng 2 dị ứng tôm"', 'category, content, guest_id'],
    ['Đặt lời nhắc', 'set_reminder', '"Nhắc tôi 4h sáng chuẩn bị đồ ăn"', 'task, time, channel'],
    ['Dịch & giải thích món ăn', 'translate_menu', '"Cá tai tượng là món gì?"', 'dish_name, detail_level'],
    ['Đặt phòng [NEW]', 'book_room', '"Đặt phòng đôi cho chị Thư 15/6"', 'guest_name, room_type, dates'],
    ['Đặt tour chợ nổi [NEW]', 'book_market_tour', '"Tour chợ nổi Phong Điền 6h mai"', 'market_name, date, time'],
    ['Đặt bữa trưa [NEW]', 'order_lunch', '"Bánh xèo cho chị Lan trưa mai"', 'guest_name, dish, date'],
]
add_table(s, 300000, 2700000,
          [3100000, 2400000, 5200000, 4800000],
          ['User Intent', 'Tool', 'Ví dụ câu nói', 'Extracted Fields'],
          tool_rows,
          header_bg=MED_BLUE, header_font_size=Pt(14), body_font_size=Pt(13))

tb(s, 800000, 8300000, 16500000, 800000,
   '⚠ Actions are NOT saved immediately. The system asks for confirmation first → giảm rủi ro hallucination.',
   font=BODY_FONT, size=Pt(16), bold=True, color=RED)

tb(s, 800000, 9100000, 16500000, 600000,
   '💡 Dùng OpenAI Function Calling (tool_choice: auto) — không cần train model riêng, không cần intent classifier riêng.',
   font=BODY_FONT, size=Pt(16), bold=False, color=DARK_GRAY)

notes(s, "Đây là slide tổng hợp 7 tools. Giải thích: mỗi tool map 1:1 với nhu cầu thực của chủ homestay. Không tạo tool cho có. Function Calling cho phép LLM output JSON structured → backend dễ xử lý. Confirmation là cơ chế an toàn chống hallucination.")

# ═══════════════════════════════════════════════════════
# SLIDE 8 — AI Decision 3: Prompt Engineering
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, Emu(9200000), SLIDE_H, MED_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 600000, 400000, 8000000, 800000,
   'QUYẾT ĐỊNH AI 3:\nPROMPT ENGINEERING',
   font=TITLE_FONT, size=Pt(34), bold=True, color=WHITE)

tb(s, 600000, 1800000, 8000000, 600000,
   'Main LLM Module:', font=TITLE_FONT, size=Pt(22), bold=True, color=GREEN)

main_lines = [
    '• Bilingual tourism assistant — hiểu bối cảnh Mekong Delta',
    '• Dịch hội thoại thường, không dịch cultural terms literally',
    '• Chỉ gọi tool khi host ra lệnh rõ ràng',
    '• Hỏi clarification khi thiếu thông tin quan trọng',
    '• KHÔNG tự bịa: date, time, price, guest count, allergies',
]
mtb(s, 600000, 2500000, 8000000, 4000000,
    [{'text':ln, 'size':Pt(16), 'color':LIGHT_GRAY} for ln in main_lines], ls=1.3)

tb(s, 10000000, 400000, 8000000, 800000,
   'Manager LLM Module:', font=TITLE_FONT, size=Pt(22), bold=True, color=GREEN)

mgr_lines = [
    '• Chỉ nhận structured data → không raw conversation',
    '• Tạo báo cáo 3 mục bằng tiếng Việt:',
    '   1. Ghi chú khách (dị ứng, sở thích, yêu cầu)',
    '   2. Tour & dịch vụ đã đặt',
    '   3. Doanh thu ước tính (khách × đơn giá)',
    '• Ghi "Không có" khi thiếu dữ liệu → chống bịa',
    '• Bullet points, ngắn gọn, thực tế',
]
mtb(s, 10000000, 1100000, 8000000, 5500000,
    [{'text':ln, 'size':Pt(16), 'color':LIGHT_GRAY} for ln in mgr_lines], ls=1.2)

tb(s, 600000, 7000000, 17000000, 2500000,
   '💡 Prompt không chỉ để "viết hay hơn" — prompt ở đây làm: routing, safety control,\n   anti-hallucination, output structuring, privacy protection, và role definition.',
   font=BODY_FONT, size=Pt(17), bold=True, color=WHITE)

notes(s, "Prompt Engineering trong dự án này không phải để 'viết văn hay'. Nó là công cụ điều khiển: routing (khi nào dịch, khi nào gọi tool), safety (không bịa), anti-hallucination (ghi 'Không có'), privacy (chỉ nhận structured data), output control (chỉ trả lời bản dịch, không preamble).")

# ═══════════════════════════════════════════════════════
# SLIDE 9 — Architecture: Specialized AI Modules
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
circle(s, -1098469, -796619, 8229600, ACCENT_BLUE)

tb(s, 2984861, 500000, 12318277, 811529,
   'KIẾN TRÚC: SPECIALIZED AI MODULES',
   font=TITLE_FONT, size=Pt(36), bold=True, color=BLACK)

tb(s, 2984861, 1600000, 12318277, 495301,
   'Hệ thống chia thành các module chuyên biệt — không phải "multi-agent" phức tạp.',
   font=BODY_FONT, size=Pt(19), color=BLACK)

modules = [
    ('🎤 Speech Module', 'Web Speech API\nSTT + TTS', 'Không phải LLM agent.\nXử lý âm thanh → text và ngược lại.\nBrowser-native, miễn phí.', 'Trigger: Thu âm / phản hồi'),
    ('🤖 Main LLM Module', 'GPT-4o-mini + 7 Tools', 'Dịch thuật, phát hiện intent,\nfunction calling.\nQuyết định AI chính của hệ thống.', 'Trigger: Mỗi lượt nói'),
    ('📋 Manager LLM Module', 'GPT-4o-mini', 'Đọc structured data,\ntạo báo cáo cuối ngày 3 mục.\nChỉ chạy khi được gọi.', 'Trigger: Bấm "Tổng kết"'),
]
for i, (name, tech, role, trigger) in enumerate(modules):
    x = 400000 + i * 5900000
    rrect(s, x, 2600000, 5400000, 6800000, LIGHT_BLUE)
    tb(s, x+200000, 2800000, 5000000, 600000,
       name, font=TITLE_FONT, size=Pt(24), bold=True, color=MED_BLUE)
    tb(s, x+200000, 3500000, 5000000, 600000,
       tech, font=BODY_FONT, size=Pt(18), bold=True, color=ACCENT_BLUE)
    tb(s, x+200000, 4300000, 5000000, 2500000,
       role, font=BODY_FONT, size=Pt(15), color=BLACK)
    tb(s, x+200000, 7200000, 5000000, 600000,
       trigger, font=BODY_FONT, size=Pt(14), bold=True, color=DARK_GRAY)

tb(s, 500000, 9600000, 17000000, 600000,
   'Lý do tách module: Context nhỏ hơn → LLM tập trung hơn → ít hallucination → dễ test → token cost thấp hơn (Manager chỉ chạy khi cần).',
   font=BODY_FONT, size=Pt(16), color=DARK_GRAY, align=PP_ALIGN.CENTER)

notes(s, "Nói rõ: đây là 'specialized modules', không phải 'multi-agent'. STT/TTS là Web Speech API, không phải AI agent. Main LLM làm việc chính. Manager LLM chỉ chạy 1 lần/ngày. Tách ra để giảm context, giảm hallucination, dễ test.")

# ═══════════════════════════════════════════════════════
# SLIDE 10 — Current Implementation Status
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), MED_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'TRẠNG THÁI TRIỂN KHAI HIỆN TẠI',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

status_rows = [
    ['Voice-first chat UI', '✅ Done', 'Host/Guest chat interface + Sidebar'],
    ['STT / TTS', '✅ Done', 'Web Speech API (cần Chrome/Edge)'],
    ['Main chat API (/api/chat)', '✅ Done', 'Nhận text, gọi GPT-4o-mini, trả translation/tool call'],
    ['7 tool definitions', '✅ Done', 'book_boat_tour, add_guest_note, set_reminder, translate_menu, book_room, book_market_tour, order_lunch'],
    ['Confirmation dialog', '✅ Done', 'Modal xác nhận trước mọi tool action'],
    ['JSON storage (.bak fallback)', '✅ Done', 'Lưu rooms, tours, notes, reminders, lunch_orders, chats'],
    ['Operations CRUD (Phòng/Chợ/Bữa trưa)', '✅ Done', 'Supporting feature, không phải AI core'],
    ['Sidebar / multi-chat', '✅ Done', 'Hữu ích cho demo, không phải đóng góp AI chính'],
    ['Daily Summary', '🔄 Partial', 'Cần tích hợp Manager LLM prompt + structured data input'],
    ['Evaluation test set', '❌ Not yet', 'Cần bộ test case cho STT, intent, arguments, summary'],
]
add_table(s, 300000, 2100000,
          [3700000, 1500000, 10500000],
          ['Area', 'Status', 'Notes'],
          status_rows,
          header_bg=MED_BLUE, header_font_size=Pt(15), body_font_size=Pt(14))

notes(s, "QUAN TRỌNG: Thành thật về trạng thái. Không nói mọi thứ đã xong. Phân biệt rõ: AI contribution (done), supporting features (done), còn thiếu (Daily Summary integration + test set). Đây là điểm cộng cho sự trung thực trong báo cáo khoa học.")

# ═══════════════════════════════════════════════════════
# SLIDE 11 — Demo Scenario
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, Emu(9500000), SLIDE_H, MED_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 600000, 500000, 8500000, 800000,
   'KỊCH BẢN DEMO', font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

demos = [
    ('Demo 1:\nDịch thuật', 'Guest nói tiếng Anh:\n"What time is breakfast?"\n\n→ STT nhận diện\n→ Main LLM dịch sang Việt\n→ TTS đọc: "Bữa sáng lúc mấy giờ?"'),
    ('Demo 2:\nVoice → Action', 'Host nói:\n"Đặt ghe đi Chợ nổi Cái Răng\nlúc 5h sáng mai cho 4 khách"\n\n→ LLM extract arguments\n→ Confirmation dialog hiện\n→ Lưu JSON sau khi confirm'),
    ('Demo 3:\nDaily Summary', 'Bấm "📋 Tổng kết hôm nay"\n\n→ Manager LLM đọc\ntours + notes + reminders\n+ pricing\n→ Tạo báo cáo 3 mục\nbằng tiếng Việt'),
]
for i, (title, desc) in enumerate(demos):
    y = 1600000 + i * 2800000
    rrect(s, 600000, y, 3800000, 2500000, ACCENT_BLUE)
    tb(s, 800000, y+300000, 3400000, 2000000,
       title, font=TITLE_FONT, size=Pt(22), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    tb(s, 4800000, y+200000, 4500000, 2400000,
       desc, font=BODY_FONT, size=Pt(16), color=LIGHT_GRAY)

tb(s, 600000, 10000000, 17000000, 300000,
   '💡 3 demo thể hiện trọn vẹn AI pipeline: Nhận diện giọng nói → Hiểu ý định → Hành động có kiểm soát → Tổng kết.',
   font=BODY_FONT, size=Pt(16), bold=True, color=WHITE)

notes(s, "Khi thuyết trình, demo là phần quan trọng nhất để chứng minh hệ thống hoạt động. Demo 1: basic translation. Demo 2: core AI value — từ giọng nói đến structured action. Demo 3: AI tổng hợp. Nếu còn thời gian, demo thêm confirmation dialog.")

# ═══════════════════════════════════════════════════════
# SLIDE 12 — Evaluation Plan
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), MED_BLUE)
circle(s, 15500000, 7500000, 3500000, ACCENT_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'KẾ HOẠCH ĐÁNH GIÁ',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

eval_rows = [
    ['Chất lượng dịch', 'Human eval 20 câu', '≥ 85% tự nhiên, đúng nghĩa'],
    ['Intent detection', '30 câu (15 lệnh + 15 hội thoại)', '≥ 90% phân loại đúng'],
    ['Function arguments', '20 câu lệnh (7 tools)', '≥ 85% đúng trường dữ liệu'],
    ['Độ chính xác STT', '20 câu nói thực tế', '≥ 80% transcript đúng'],
    ['Daily Summary', '5 ngày mẫu', '≥ 4/5 báo cáo hữu ích'],
    ['Độ trễ end-to-end', 'Từ dừng nói → TTS bắt đầu', '< 3 giây'],
]
add_table(s, 300000, 2100000,
          [3700000, 7000000, 5500000],
          ['Tiêu chí', 'Phương pháp', 'Ngưỡng'],
          eval_rows,
          header_bg=MED_BLUE, header_font_size=Pt(16), body_font_size=Pt(15))

tb(s, 800000, 7600000, 16500000, 1000000,
   '📝 Kế hoạch đánh giá đã được thiết kế. Hiện tại đang cần xây dựng bộ test case chính thức.\n   Đánh giá thực tế sẽ thực hiện trong giai đoạn final testing.',
   font=BODY_FONT, size=Pt(17), bold=False, color=DARK_GRAY)

# Important note
rrect(s, 500000, 8800000, 17000000, 1300000, YELLOW_BG)
tb(s, 800000, 9000000, 16300000, 1000000,
   '⚠ Lưu ý: STT test cần thực hiện với giọng miền Tây thực tế. Intent detection cần chú trọng giảm false positive (gọi tool khi không nên).',
   font=BODY_FONT, size=Pt(16), bold=False, color=RED)

notes(s, "Đánh giá là phần bắt buộc của AI Thinking. Mỗi metric gắn với một module cụ thể. Nhấn mạnh: test set chưa có → đây là việc cần làm tiếp theo. Điều này thể hiện tư duy phản biện.")

# ═══════════════════════════════════════════════════════
# SLIDE 13 — Limitations & Mitigation
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, Emu(1700000), MED_BLUE)

tb(s, 1500000, 200000, 15000000, 1200000,
   'GIỚI HẠN & HƯỚNG KHẮC PHỤC',
   font=TITLE_FONT, size=Pt(36), bold=True, color=WHITE)

lims = [
    ('Web Speech API &\ngiọng địa phương', 'API huấn luyện trên giọng phổ thông.\nGiọng miền Tây có thể giảm độ chính xác.',
     'MVP: Transcript preview + nút thử lại.\nFuture: Whisper API hoặc fine-tune STT.'),
    ('LLM trích xuất\nsai tham số', 'LLM có thể gọi tool sai.\nVD: "5h sáng mai" → "17:00".',
     'MVP: Confirmation dialog bắt buộc.\nFuture: Validate + human approval.'),
    ('Phụ thuộc\nkết nối mạng', 'LLM API cần internet.\nKhu vực nông thôn kết nối kém.',
     'MVP: Thông báo lỗi thân thiện.\nFuture: Cache + Ollama/LLaMA local.'),
    ('Bảo mật\ndữ liệu hội thoại', 'Gửi raw conversation lên API\ncó rủi ro quyền riêng tư.',
     'MVP: Summary chỉ dùng structured data.\nFuture: Anonymization + local storage.'),
]
for i, (name, problem, solution) in enumerate(lims):
    x = 200000 + i * 4500000
    rrect(s, x, 2100000, 4200000, 7800000, YELLOW_BG)
    tb(s, x+150000, 2300000, 3900000, 1000000,
       name, font=TITLE_FONT, size=Pt(20), bold=True, color=MED_BLUE)
    tb(s, x+150000, 3600000, 3900000, 2500000,
       f'⚠ {problem}', font=BODY_FONT, size=Pt(14), color=RED)
    tb(s, x+150000, 6200000, 3900000, 3400000,
       f'✅ {solution}', font=BODY_FONT, size=Pt(14), color=GREEN)

notes(s, "Mỗi giới hạn đều có MVP solution (đã implement) và future direction. Đây là tư duy AI Thinking: nhận diện giới hạn, có kế hoạch rõ ràng. Không giấu điểm yếu.")

# ═══════════════════════════════════════════════════════
# SLIDE 14 — Conclusion
# ═══════════════════════════════════════════════════════
s = new_slide(prs)
rect(s, 0, 0, SLIDE_W, SLIDE_H, MED_BLUE)
circle(s, 15500000, 7500000, 4000000, ACCENT_BLUE)
circle(s, -2000000, -2000000, 5000000, ACCENT_BLUE)
circle(s, 12000000, -1500000, 3500000, LIGHTER_BLUE)

tb(s, 1500000, 400000, 15000000, 1500000,
   'KẾT LUẬN', font=TITLE_FONT, size=Pt(48), bold=True, color=WHITE, align=PP_ALIGN.CENTER)

conclusions = [
    {'text': 'Dự án này áp dụng AI Thinking qua các quyết định cụ thể:', 'bold': True, 'size': Pt(21), 'color': WHITE},
    {'text': '', 'size': Pt(6)},
    {'text': '✓ Xác định đúng nơi cần AI — không dùng AI chỉ vì "cho có"', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ LLM Routing — xử lý ngôn ngữ tự nhiên mơ hồ mà rule-based không làm được', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Function Calling — chuyển câu nói → structured action, có confirmation kiểm soát', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Prompt Engineering — dùng để routing, safety, anti-hallucination, không chỉ để "viết hay"', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '✓ Specialized Modules — tách biệt để giảm hallucination, dễ test, tiết kiệm token', 'size': Pt(19), 'color': LIGHT_GRAY},
    {'text': '', 'size': Pt(10)},
    {'text': 'Mục tiêu không phải là xây hệ thống AI hoàn hảo,', 'bold': True, 'size': Pt(21), 'color': WHITE},
    {'text': 'mà là thiết kế một trợ lý AI hữu ích, thực tế, có kiểm soát,', 'bold': True, 'size': Pt(21), 'color': WHITE},
    {'text': 'phục vụ nhóm người dùng thực ở địa phương.', 'bold': True, 'size': Pt(21), 'color': WHITE},
]
mtb(s, 2000000, 2200000, 14500000, 7000000, conclusions, ls=1.0)

# Cảm ơn
tb(s, 2000000, 9000000, 14500000, 1000000,
   'CẢM ƠN THẦY/CÔ VÀ CÁC BẠN ĐÃ LẮNG NGHE  •  Q & A',
   font=BODY_FONT, size=Pt(22), color=LIGHT_GRAY, align=PP_ALIGN.CENTER)

notes(s, "Tổng kết: Nhấn mạnh đây là bài tập AI Thinking — quan trọng là quá trình suy nghĩ và quyết định, không chỉ là sản phẩm. Hệ thống có giới hạn và đó là điều bình thường. Có kế hoạch rõ ràng để cải thiện. Kết thúc bằng Q&A.")

# ── Save ─────────────────────────────────────────────────
out = r'D:\pets\ai_thinking_2\REPORTS\Mekong_Homestay_Voice_Assistant_AI_Thinking_Revised.pptx'
os.makedirs(os.path.dirname(out), exist_ok=True)
prs.save(out)
print(f'Saved: {out}')
print(f'Slides: {len(prs.slides)}')
