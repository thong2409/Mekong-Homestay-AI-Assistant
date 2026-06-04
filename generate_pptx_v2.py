"""
Rebuilt Mekong Homestay Voice Assistant PPTX — v2
DeepSeek V4 Flash, AI Correction, Tour Sông Nước, no Daily Summary.
16 main slides + backup slides.
"""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu, Cm
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# ── Color palette ──
DARK_BLUE    = RGBColor(0, 51, 102)
ACCENT_TEAL  = RGBColor(0, 137, 123)
WHITE         = RGBColor(255, 255, 255)
DARK_GRAY     = RGBColor(51, 51, 51)
MED_GRAY      = RGBColor(100, 100, 100)
LIGHT_BG      = RGBColor(232, 240, 248)
WARM_BG       = RGBColor(255, 248, 240)
RED_BG        = RGBColor(255, 240, 240)
GREEN_BG      = RGBColor(240, 255, 245)
TABLE_HEADER  = RGBColor(0, 51, 102)
ROW_ALT       = RGBColor(240, 245, 250)
GREEN_OK      = RGBColor(39, 174, 96)
ORANGE_WARN   = RGBColor(243, 156, 18)
RED_ERR       = RGBColor(231, 76, 60)
PURPLE_ACC    = RGBColor(142, 68, 173)

prs = Presentation()
prs.slide_width  = Inches(13.333)
prs.slide_height = Inches(7.5)
W = prs.slide_width; H = prs.slide_height
blank = prs.slide_layouts[6]

# ── Helpers ──
def tb(slide, l, t, w, h, text, size=18, bold=False, color=DARK_GRAY, align=PP_ALIGN.LEFT, font='Calibri'):
    txBox = slide.shapes.add_textbox(Inches(l), Inches(t), Inches(w), Inches(h))
    tf = txBox.text_frame; tf.word_wrap = True
    p = tf.paragraphs[0]; p.text = text
    p.font.size = Pt(size); p.font.bold = bold; p.font.color.rgb = color; p.font.name = font
    p.alignment = align; return tf

def bullets(slide, l, t, w, h, items, size=14, color=DARK_GRAY, icon='•'):
    txBox = slide.shapes.add_textbox(Inches(l), Inches(t), Inches(w), Inches(h))
    tf = txBox.text_frame; tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = f'{icon}  {item}'; p.font.size = Pt(size); p.font.color.rgb = color
        p.font.name = 'Calibri'; p.space_after = Pt(4)
    return tf

def title_bar(slide, title, subtitle=None):
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(0.08))
    bar.fill.solid(); bar.fill.fore_color.rgb = DARK_BLUE; bar.line.fill.background()
    tb(slide, 0.8, 0.3, 11.7, 0.7, title, 28, True, DARK_BLUE)
    if subtitle: tb(slide, 0.8, 0.95, 11.7, 0.4, subtitle, 15, False, MED_GRAY)

def slide_num(slide, n):
    tb(slide, 12.2, 7.05, 0.8, 0.35, str(n), 11, False, MED_GRAY, PP_ALIGN.RIGHT)

def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text

def card(slide, l, t, w, h, title, lines, title_color=DARK_BLUE, bg=LIGHT_BG):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(l), Inches(t), Inches(w), Inches(h))
    shape.fill.solid(); shape.fill.fore_color.rgb = bg; shape.line.fill.background()
    tb(slide, l+0.2, t+0.15, w-0.4, 0.4, title, 16, True, title_color)
    body = '\n'.join(lines)
    tb(slide, l+0.2, t+0.55, w-0.4, h-0.7, body, 12, False, DARK_GRAY)

def add_table(slide, l, t, col_w, headers, rows, size=11):
    total_w = sum(col_w); n_rows = len(rows)+1; n_cols = len(headers)
    ts = slide.shapes.add_table(n_rows, n_cols, Inches(l), Inches(t), Inches(total_w), Inches(0.38*n_rows))
    tbl = ts.table
    for i, w in enumerate(col_w): tbl.columns[i].width = Inches(w)
    for i, h in enumerate(headers):
        c = tbl.cell(0, i); c.text = h; c.fill.solid(); c.fill.fore_color.rgb = TABLE_HEADER
        for p in c.text_frame.paragraphs: p.font.size=Pt(size); p.font.bold=True; p.font.color.rgb=WHITE; p.font.name='Calibri'; p.alignment=PP_ALIGN.CENTER
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = tbl.cell(r+1, c); cell.text = str(val)
            if r%2==0: cell.fill.solid(); cell.fill.fore_color.rgb = ROW_ALT
            for p in cell.text_frame.paragraphs: p.font.size=Pt(size-1); p.font.color.rgb=DARK_GRAY; p.font.name='Calibri'
    return ts

def status_badge(slide, l, t, status):
    colors = {'Done': GREEN_OK, 'Partial': ORANGE_WARN, 'Not yet': RED_ERR, 'Planned': PURPLE_ACC}
    c = colors.get(status, MED_GRAY)
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(l), Inches(t), Inches(0.9), Inches(0.28))
    shape.fill.solid(); shape.fill.fore_color.rgb = c; shape.line.fill.background()
    p = shape.text_frame.paragraphs[0]; p.text = status; p.font.size=Pt(9); p.font.bold=True; p.font.color.rgb=WHITE; p.font.name='Calibri'; p.alignment=PP_ALIGN.CENTER

def accent_box(slide, l, t, w, h, text, bg=LIGHT_BG, size=13, color=DARK_GRAY, bold=False):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(l), Inches(t), Inches(w), Inches(h))
    shape.fill.solid(); shape.fill.fore_color.rgb = bg; shape.line.fill.background()
    tb(slide, l+0.2, t+0.1, w-0.4, h-0.2, text, size, bold, color)

def flow_box(slide, l, t, w, h, icon, label, desc, highlight=False):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(l), Inches(t), Inches(w), Inches(h))
    shape.fill.solid(); shape.fill.fore_color.rgb = LIGHT_BG if highlight else WHITE
    shape.line.color.rgb = DARK_BLUE; shape.line.width = Pt(1.5)
    tb(slide, l+0.1, t+0.05, w-0.2, 0.5, icon, 14, True, DARK_BLUE, PP_ALIGN.CENTER)
    tb(slide, l+0.05, t+0.5, w-0.1, 0.3, label, 11, True, ACCENT_TEAL, PP_ALIGN.CENTER)
    tb(slide, l+0.05, t+0.8, w-0.1, h-0.9, desc, 10, False, MED_GRAY, PP_ALIGN.CENTER)

# ═══════════════════════════════════════
# SLIDE 1 — COVER
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(3.5))
bg.fill.solid(); bg.fill.fore_color.rgb = DARK_BLUE; bg.line.fill.background()
s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(3.5), W, Inches(0.06)).fill.solid(); s.shapes[-1].fill.fore_color.rgb = ACCENT_TEAL; s.shapes[-1].line.fill.background()

tb(s, 1.5, 0.8, 10.3, 1.1, 'Mekong Homestay\nVoice Assistant', 42, True, WHITE)
tb(s, 1.5, 2.1, 10.3, 0.5, 'Trợ lý giọng nói cho homestay miền Tây — phiên dịch, đặt tour, hỗ trợ tour sông nước bằng AI', 17, False, RGBColor(200,220,240))
tb(s, 1.5, 4.0, 10.3, 0.4, 'ReactJS · Node.js · Web Speech API · DeepSeek V4 Flash · Function Calling', 15, False, DARK_BLUE)
tb(s, 1.5, 4.6, 10.3, 0.4, 'Đồ án môn học: Tư duy Trí tuệ Nhân tạo (AI Thinking)', 16, True, DARK_BLUE)
tb(s, 1.5, 5.2, 10.3, 0.3, 'GVHD: [Tên GVHD]', 15, False, DARK_GRAY)
tb(s, 1.5, 5.6, 10.3, 0.3, 'Sinh viên: [Họ tên] — MSSV: [MSSV]', 15, False, DARK_GRAY)
notes(s, 'Đây là hệ thống trợ lý giọng nói hỗ trợ chủ homestay miền Tây giao tiếp với khách quốc tế, xử lý câu nói tự nhiên, nhận diện ý định và hỗ trợ các tác vụ thực tế như đặt tour, ghi chú khách và hướng dẫn trong tour sông nước.')

# ═══════════════════════════════════════
# SLIDE 2 — BÀI TOÁN THỰC TẾ
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Bài toán: Chủ homestay miền Tây gặp khó gì khi đón khách quốc tế?')
slide_num(s, 2)

cards2 = [
    ('🗣  Rào cản ngôn ngữ', RED_ERR, RED_BG, [
        'Chủ nhà không tự tin giao tiếp',
        'tiếng Anh với khách quốc tế',
        '',
        'Khách khó hỏi về:',
        '• Món ăn địa phương',
        '• Văn hóa miền Tây',
        '• Lịch trình tour',
    ]),
    ('📋  Quản lý thủ công', ORANGE_WARN, WARM_BG, [
        'Đặt ghe, đặt tour, đặt bữa trưa,',
        'ghi chú khách — tất cả qua sổ tay',
        '',
        'Hậu quả:',
        '• Dễ quên, sai giờ',
        '• Sai số khách',
        '• Mất doanh thu',
    ]),
    ('🚤  Đón khách trong tour', DARK_BLUE, LIGHT_BG, [
        'Chủ tour cần:',
        '• Chào khách, hướng dẫn an toàn',
        '• Giải thích văn hóa khi đi tour',
        '• Dịch nhanh trong ngữ cảnh',
        '  thực tế trên sông nước',
        '',
        '→ Cần AI hỗ trợ ngay khi đang',
        '   di chuyển, không phải sau tour',
    ]),
]
for i, (title, color, bg, lines) in enumerate(cards2):
    card(s, 0.6 + i*4.2, 1.6, 3.9, 4.5, title, lines, color, bg)
notes(s, 'Ba pain point chính: rào cản ngôn ngữ, quản lý tour thủ công, và đón khách trong tour sông nước. Điểm mới: Tour Sông Nước không chỉ là đặt tour — mà còn là hỗ trợ chủ nhà trong lúc đang đi tour với khách.')

# ═══════════════════════════════════════
# SLIDE 3 — VÌ SAO CẦN AI
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Vì sao bài toán này cần AI?', 'Rule-based dễ sai vì chỉ nhìn keyword — AI hiểu được ý định và ngữ cảnh')
slide_num(s, 3)

add_table(s, 0.8, 1.5, [6.5, 2.3, 3.7],
    ['Câu nói', 'Keyword', 'Ý định thật'],
    [
        ['"Đặt ghe đi chợ nổi sáng mai"', 'ghe, chợ nổi', '🔧  Lệnh đặt tour'],
        ['"Anh có thích đi ghe không?"', 'ghe', '💬  Hội thoại thường'],
        ['"Khách muốn đi chợ nổi"', 'chợ nổi', '❓  Chưa rõ: ghi chú hay đặt tour?'],
        ['"Đặt ghế đi chợ nổi"', 'ghế, chợ nổi', '⚠  STT nghe sai "ghe" → "ghế"'],
    ], 12)

accent_box(s, 0.8, 3.8, 11.7, 1.0,
    '💡  Vấn đề không nằm ở từ khóa, mà nằm ở ý định, ngữ cảnh và lỗi đầu vào.',
    LIGHT_BG, 15, DARK_BLUE, True)

tb(s, 0.8, 5.0, 5.5, 0.35, 'AI phù hợp vì có thể:', 16, True, DARK_BLUE)
bullets(s, 0.8, 5.4, 5.5, 1.8, [
    'Hiểu ngôn ngữ tự nhiên, không phụ thuộc keyword',
    'Phân biệt hội thoại và hành động',
    'Xử lý câu mơ hồ, hỏi lại khi thiếu thông tin',
    'Sửa lỗi transcript theo ngữ cảnh',
    'Chuyển câu nói → dữ liệu có cấu trúc',
], 13)

notes(s, 'Vấn đề không nằm ở keyword mà ở ý định và ngữ cảnh. Cùng từ "ghe" nhưng có thể là câu lệnh, câu hỏi, hoặc STT sai. AI phù hợp vì hiểu được intent từ ngữ cảnh, không chỉ matching keyword.')

# ═══════════════════════════════════════
# SLIDE 4 — MVP SCOPE & STATUS
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Phạm vi MVP và hiện trạng project')
slide_num(s, 4)

tb(s, 0.8, 1.5, 5.5, 0.35, '✅  TRONG MVP', 17, True, GREEN_OK)
bullets(s, 0.8, 1.9, 5.5, 2.5, [
    'Voice input cho chủ nhà (vi-VN) và khách (en-US)',
    'Dịch song ngữ Việt ↔ Anh, giữ ngữ cảnh văn hóa',
    'AI Correction / Dialect Normalization',
    'LLM Routing: DeepSeek V4 Flash',
    'Function Calling cho các action homestay',
    'Confirmation dialog trước khi lưu',
    'JSON Store cho dữ liệu demo',
    'Tour Sông Nước tab',
], 13)

tb(s, 7.2, 1.5, 5.5, 0.35, '❌  NGOÀI MVP', 17, True, RED_ERR)
bullets(s, 7.2, 1.9, 5.5, 2.5, [
    'Không phải hệ thống quản lý khách sạn đầy đủ',
    'Không có payment / booking engine production',
    'Không có GPS / map',
    'Không có CRM phức tạp',
    'Không tập trung vào AI tổng kết cuối ngày',
    '(Manager Agent / Daily Summary đã được remove)',
], 13)

div = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(6.55), Inches(1.65), Inches(0.02), Inches(3.0))
div.fill.solid(); div.fill.fore_color.rgb = RGBColor(200,200,200); div.line.fill.background()

# Status table
tb(s, 0.8, 4.7, 11.7, 0.35, '📊  HIỆN TRẠNG TRIỂN KHAI', 16, True, DARK_BLUE)
status_rows = [
    ['Voice-first chat UI', 'Done / Partial', 'Giao diện host/guest với 3 loại bubble'],
    ['STT / TTS', 'Done / Partial', 'Web Speech API, phụ thuộc Chrome/Edge'],
    ['Main chat API + LLM Routing', 'Done / Partial', 'Xử lý input, routing, response'],
    ['7 Tool definitions', 'Done', 'Định nghĩa đầy đủ trong tools/definitions.js'],
    ['Function Calling execution', 'Partial', 'Cần confirmation trước khi lưu'],
    ['AI Correction / Dialect Norm.', 'Planned / Partial', 'Chuẩn hóa STT và tiếng miền Tây'],
    ['Tour Sông Nước tab', 'Planned / Partial', 'Tab mới trong UI hiện hành'],
    ['Evaluation test set', 'Not yet', 'Cần bộ test chính thức'],
]
y = 5.1
for r, (item, st, note) in enumerate(status_rows):
    row_y = y + r * 0.3
    if r % 2 == 0:
        bg_shape = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(row_y), Inches(12.1), Inches(0.3))
        bg_shape.fill.solid(); bg_shape.fill.fore_color.rgb = ROW_ALT; bg_shape.line.fill.background()
    tb(s, 0.75, row_y+0.03, 3.8, 0.25, item, 10, False, DARK_GRAY)
    status_badge(s, 4.7, row_y+0.01, st)
    tb(s, 5.8, row_y+0.03, 6.5, 0.25, note, 9, False, MED_GRAY)

notes(s, 'MVP tập trung vào voice, dịch, AI correction, routing, function calling và Tour Sông Nước. Đã remove Daily Summary / Manager Agent vì không phải trọng tâm. Status: Done/Partial cho core features, Planned cho AI Correction và Tour Tab, Not yet cho evaluation.')

# ═══════════════════════════════════════
# SLIDE 5 — KIẾN TRÚC AI PIPELINE
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Kiến trúc hệ thống: Specialized AI Pipeline', 'Mỗi module xử lý một phần — dễ debug, dễ test, giảm lỗi lan truyền')
slide_num(s, 5)

flow_items = [
    ('🎤\nVoice\nInput', 'Host nói\nvi-VN\nGuest nói\nen-US'),
    ('📝\nSTT', 'Web Speech\nAPI\nSpeech\nRecognition'),
    ('🔧\nAI\nCorrection', 'Chuẩn hóa\nSTT sai &\ntiếng\nmiền Tây'),
    ('🤖\nMain LLM\nDeepSeek\nV4 Flash', 'Routing:\n• Dịch\n• Tool Call\n• Hỏi lại'),
    ('✅\nConfirm\nDialog', 'User xác\nnhận/hủy\ntrước khi\nlưu action'),
    ('💾\nJSON\nStore', 'Lưu tours,\nnotes, rooms\nreminders,\nlunch orders'),
    ('🔊\nTTS', 'Đọc kết\nquả cho\nngười dùng'),
]

for i, (icon, desc) in enumerate(flow_items):
    x = 0.2 + i * 1.85
    highlight = i in (2, 3)  # AI Correction and Main LLM highlighted
    flow_box(s, x, 1.8, 1.6, 2.2, icon, '', desc, highlight)
    if i < len(flow_items)-1:
        arrow = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(x+1.62), Inches(2.7), Inches(0.22), Inches(0.22))
        arrow.fill.solid(); arrow.fill.fore_color.rgb = ACCENT_TEAL; arrow.line.fill.background()

# Safety note
accent_box(s, 0.8, 4.3, 11.7, 0.55,
    '🔒  Mọi tool call đều qua Confirmation Dialog — LLM đề xuất, con người quyết định.',
    LIGHT_BG, 13, DARK_GRAY, True)

# Module labels
tb(s, 0.8, 5.1, 11.7, 0.3, 'Thuật ngữ:', 14, True, DARK_BLUE)
labels = 'Speech Module  →  AI Correction Module  →  Main LLM Module  →  Function Calling Layer  →  Confirmation Layer'
tb(s, 1.0, 5.5, 11.0, 0.3, labels, 13, False, MED_GRAY)

notes(s, 'Hệ thống không nhét tất cả vào một bước. Mỗi module xử lý một phần: speech → correction → intent routing → action extraction → confirmation → response. Cách này dễ debug và giảm lỗi. Không gọi STT/TTS là agent.')

# ═══════════════════════════════════════
# SLIDE 6 — AI CORRECTION
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'AI Correction: xử lý STT sai và tiếng miền Tây', 'AI không chỉ để trả lời — còn để làm sạch dữ liệu đầu vào')
slide_num(s, 6)

tb(s, 0.8, 1.5, 11.7, 0.6, '⚠  Vấn đề: STT có thể nghe sai do giọng miền Tây, tiếng ồn, từ gần âm, cách nói đời thường.',
   14, False, MED_GRAY)

add_table(s, 0.8, 2.2, [5.8, 5.8],
    ['Raw transcript (STT sai / tiếng miền Tây)', 'AI Normalized (đã chuẩn hóa)'],
    [
        ['"Đặt ghế đi chợ nổi sáng mai"', '"Đặt ghe đi chợ nổi sáng mai"'],
        ['"Khách phòng hai hổng ăn được tôm"', '"Khách phòng 2 không ăn được tôm"'],
        ['"Bữa mai đặt ghe giùm cô nghen"', '"Ngày mai đặt ghe giúp cô nhé"'],
        ['"Đừng đứng lên khi ghe đang chạy nghen"', '"Đừng đứng lên khi ghe đang chạy nhé"'],
    ], 12)

# Rules card
tb(s, 0.8, 4.6, 11.7, 0.35, '📏  Quy tắc của AI Correction Module:', 15, True, DARK_BLUE)
rules = [
    'Chỉ sửa transcript và chuẩn hóa tiếng miền Tây — không tự gọi tool, không tự lưu dữ liệu',
    'Đánh giá confidence score cho mỗi lần sửa',
    'Đánh dấu "cần hỏi lại" nếu transcript quá mơ hồ hoặc confidence thấp',
    'Giữ nguyên ý định người nói — chỉ sửa lỗi chính tả và dialect, không thay đổi nội dung',
]
bullets(s, 0.8, 5.0, 11.7, 1.8, rules, 13)

notes(s, 'AI Correction là module mới — giải quyết vấn đề STT sai với giọng miền Tây. Module này chỉ sửa transcript, không gọi tool, không lưu data. Điểm quan trọng: AI không chỉ để trả lời, mà còn để làm sạch dữ liệu đầu vào trước khi hệ thống ra quyết định.')

# ═══════════════════════════════════════
# SLIDE 7 — LLM ROUTING & FUNCTION CALLING
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'LLM Routing: từ câu nói tự nhiên → hành động có cấu trúc', 'DeepSeek V4 Flash nhận context + tool definitions → tự quyết định intent')
slide_num(s, 7)

# Flow
tb(s, 0.8, 1.5, 11.7, 0.4, 'Luồng xử lý:', 16, True, DARK_BLUE)
flow_text = ('Input text  →  DeepSeek V4 Flash (context + tool definitions)  →  Model quyết định:\n'
             '   1️⃣  Dịch hội thoại (Translation)\n'
             '   2️⃣  Gọi tool (Function Calling)\n'
             '   3️⃣  Hỏi lại (Clarification) nếu thiếu thông tin\n'
             '→  Backend kiểm soát execution — KHÔNG tự động lưu')
tb(s, 1.0, 2.0, 11.0, 1.5, flow_text, 14, False, DARK_GRAY)

# Example box
ex_shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(3.8), Inches(6.0), Inches(3.0))
ex_shape.fill.solid(); ex_shape.fill.fore_color.rgb = LIGHT_BG; ex_shape.line.fill.background()
tb(s, 1.0, 3.9, 5.5, 0.35, '🔧  Ví dụ:', 14, True, DARK_BLUE)
tb(s, 1.0, 4.3, 5.5, 0.3, 'INPUT:', 12, True, MED_GRAY)
tb(s, 1.0, 4.55, 5.5, 0.4, '"Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách"', 13, False, DARK_GRAY)
tb(s, 1.0, 5.0, 5.5, 0.3, 'LLM OUTPUT (tool call):', 12, True, MED_GRAY)
tb(s, 1.0, 5.25, 5.5, 1.3,
    '{\n'
    '  "tool": "book_boat_tour",\n'
    '  "arguments": {\n'
    '    "tour_name": "Chợ nổi Cái Răng",\n'
    '    "time": "05:00",\n'
    '    "date": "sáng mai",\n'
    '    "num_guests": 4\n'
    '  }\n'
    '}', 11, False, DARK_GRAY)

# Backend behavior
be_shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(7.2), Inches(3.8), Inches(5.5), Inches(3.0))
be_shape.fill.solid(); be_shape.fill.fore_color.rgb = WARM_BG; be_shape.line.fill.background()
tb(s, 7.4, 3.9, 5.0, 0.35, '⚙  Backend behavior:', 14, True, ORANGE_WARN)
tb(s, 7.4, 4.4, 5.0, 1.5,
    '1. Nhận tool call từ LLM\n'
    '2. KHÔNG lưu ngay\n'
    '3. Sinh confirmation text:\n'
    '   "Hệ thống sẽ đặt tour Chợ nổi\n'
    '    Cái Răng lúc 05:00 ngày mai\n'
    '    cho 4 khách. Xác nhận?"\n'
    '4. Hiển thị Confirmation Dialog\n'
    '5. CHỈ lưu sau khi user bấm Đồng ý', 12, False, DARK_GRAY)

notes(s, 'LLM Routing là quyết định AI cốt lõi. DeepSeek V4 Flash nhận toàn bộ context và danh sách tool definitions, tự quyết định intent mà không cần regex. Backend kiểm soát execution — KHÔNG tự động lưu. Confirmation dialog là mandatory.')

# ═══════════════════════════════════════
# SLIDE 8 — FUNCTION CALLING TOOLS
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Bộ công cụ Function Calling cho nghiệp vụ homestay', '8 tools — biến câu nói tự nhiên thành dữ liệu có cấu trúc')
slide_num(s, 8)

add_table(s, 0.4, 1.5, [2.2, 2.4, 2.4, 5.1],
    ['Intent', 'Tool', 'Ví dụ câu nói', 'Hành động'],
    [
        ['Đặt tour ghe / sông nước', 'book_boat_tour', '"Đặt ghe đi Cái Răng\n5h sáng mai"', 'Tạo booking trong tours.json\n→ hiển thị confirmation'],
        ['Ghi chú khách', 'add_guest_note', '"Khách phòng 2\ndị ứng tôm"', 'Lưu note với category\n(di_ung, so_thich...)'],
        ['Đặt lời nhắc', 'set_reminder', '"Nhắc tôi 4h sáng\nchuẩn bị bữa sáng"', 'Tạo reminder trong\nreminders.json'],
        ['Giải thích món ăn', 'translate_menu', '"Cá tai tượng\nlà món gì?"', 'Giải thích văn hóa\n(không cần confirm)'],
        ['Đặt phòng [NEW]', 'book_room', '"Đặt phòng đôi\ncho chị Lan 15-17/6"', 'Tạo booking trong\nrooms.json'],
        ['Đặt tour chợ nổi [NEW]', 'book_market_tour', '"Đặt tour Chợ nổi\nPhong Điền 6h mai"', 'Tạo booking trong\nmarket_tours.json'],
        ['Đặt bữa trưa [NEW]', 'order_lunch', '"Đặt bánh xèo cho\nkhách trưa mai"', 'Tạo order trong\nlunch_orders.json'],
        ['Ghi chú trong tour [NEW]', 'log_tour_note', '"Khách muốn ăn chay\nsau khi đi tour"', 'Lưu note phát sinh\ntrong quá trình đi tour'],
    ], 10)

accent_box(s, 0.8, 6.5, 11.7, 0.55,
    '🔒  translate_menu chạy trực tiếp (chỉ sinh text). 7 tool còn lại bắt buộc qua Confirmation Dialog.',
    LIGHT_BG, 13, DARK_GRAY, True)

notes(s, '8 tools — mỗi tool tương ứng với một nghiệp vụ homestay. Điểm mới: log_tour_note cho phép ghi chú phát sinh trong lúc đang đi tour. translate_menu là tool duy nhất không cần confirm vì chỉ sinh text giải thích.')

# ═══════════════════════════════════════
# SLIDE 9 — PROMPT ENGINEERING
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Prompt Engineering: kiểm soát hành vi AI', 'Prompt không chỉ để "viết hay hơn" — mà để routing, safety, anti-hallucination')
slide_num(s, 9)

add_table(s, 0.5, 1.5, [6.0, 6.3],
    ['Prompt rule', 'Vấn đề giải quyết'],
    [
        ['"Do not translate cultural terms literally"', 'Tránh dịch sai: Cá tai tượng, Chợ nổi, Cồn Sơn, Đờn ca tài tử'],
        ['"Normal conversation → translate only"', 'Không thêm giải thích thừa khi TTS đọc kết quả'],
        ['"Host command → use tools (function calling)"', 'Phân biệt câu lệnh và hội thoại — chuyển thành hành động'],
        ['"Do not invent date / time / price / guest count / allergies"', 'Giảm hallucination nghiêm trọng — không tự bịa thông tin'],
        ['"If missing critical info, ask a short clarification question"', 'Không tự ý đặt tour khi thiếu giờ, ngày, hoặc tên tour'],
        ['"Actions require confirmation before saving — human-in-the-loop"', 'Giữ con người kiểm soát quyết định cuối cùng'],
        ['"Do not respond unless correcting STT or dialect errors" (AI Correction)', 'AI Correction chỉ sửa transcript, không thêm bớt nội dung'],
        ['"Safety phrases only — never invent new safety instructions" (Tour Mode)', 'Tránh tạo hướng dẫn an toàn sai trong tour sông nước'],
    ], 11)

accent_box(s, 0.8, 6.2, 11.7, 0.7,
    '💡  Prompt Engineering ở đây không chỉ để "viết hay hơn" — mà là công cụ kiểm soát: routing (dịch vs tool call), '
    'output format (chỉ text, không preamble), anti-hallucination (không tự bịa), và safety (human-in-the-loop).',
    LIGHT_BG, 13, DARK_GRAY)

notes(s, '8 prompt rules — mỗi rule giải quyết một vấn đề cụ thể. Prompt không chỉ để câu trả lời hay hơn, mà là công cụ kiểm soát hành vi LLM: routing, output format, anti-hallucination, và safety.')

# ═══════════════════════════════════════
# SLIDE 10 — TOUR SÔNG NƯỚC TAB
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Tour Sông Nước: một tab riêng trong UI hiện hành', 'Mở rộng từ trợ lý tại homestay → trợ lý đồng hành trong tour sông nước')
slide_num(s, 10)

tb(s, 0.8, 1.5, 11.7, 0.6,
    'Tour Sông Nước không phải app mới, không cần backend riêng. Dùng lại pipeline hiện có, chỉ thêm tour context vào prompt.',
   14, False, MED_GRAY)

# Features
tb(s, 0.8, 2.2, 5.5, 0.3, '🚤  Tính năng:', 16, True, DARK_BLUE)
bullets(s, 0.8, 2.6, 5.5, 2.5, [
    'Chọn tour hiện tại: Chợ nổi Cái Răng, Phong Điền, Cồn Sơn',
    'Chọn điểm hiện tại: Đón khách, Hướng dẫn an toàn, Trên ghe,',
    '   Khu chợ nổi, Điểm ăn sáng, Kết thúc tour',
    'Tạo lời chào khách theo từng điểm',
    'Dịch hội thoại trong tour (real-time)',
    'Giải thích văn hóa địa phương theo ngữ cảnh',
    'Hướng dẫn an toàn (chỉ dùng safety phrases có sẵn)',
    'Ghi chú phát sinh trong tour (log_tour_note)',
], 13)

# Example
tb(s, 7.0, 2.2, 5.8, 0.3, '💬  Ví dụ:', 16, True, ACCENT_TEAL)
ex_box = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(7.0), Inches(2.7), Inches(5.8), Inches(2.3))
ex_box.fill.solid(); ex_box.fill.fore_color.rgb = LIGHT_BG; ex_box.line.fill.background()

tb(s, 7.2, 2.85, 5.3, 0.3, 'HOST nói (tiếng Việt):', 12, True, MED_GRAY)
tb(s, 7.2, 3.15, 5.3, 0.4, '"Nhắc khách mặc áo phao trước khi lên ghe"', 13, False, DARK_GRAY)
tb(s, 7.2, 3.6, 5.3, 0.3, 'AI DỊCH + TTS (tiếng Anh):', 12, True, MED_GRAY)
tb(s, 7.2, 3.9, 5.3, 0.5, '"Please wear your life jacket before\ngetting on the boat."', 13, False, DARK_BLUE)

# Key message
accent_box(s, 0.8, 5.4, 11.7, 0.55,
    '💡  Tour Mode mở rộng hệ thống từ trợ lý tại homestay → trợ lý đồng hành trong trải nghiệm tour sông nước. '
    'Cùng một pipeline AI, khác context prompt.',
    LIGHT_BG, 13, DARK_GRAY, True)

# Context injection
tb(s, 0.8, 6.2, 11.7, 0.6,
    'Context injection: Prompt tự động nhận biết tour hiện tại + điểm hiện tại → điều chỉnh tone và nội dung phản hồi phù hợp '
    '(đón khách: trang trọng; trên ghe: ngắn gọn, rõ ràng; khu chợ nổi: giải thích thêm văn hóa).',
    12, False, MED_GRAY)

notes(s, 'Tour Sông Nước là điểm mở rộng quan trọng. Không cần backend mới — cùng pipeline AI, khác context prompt. '
    'Context injection giúp AI tự động điều chỉnh tone và nội dung theo từng điểm trong tour: '
    'đón khách (trang trọng), trên ghe (an toàn, ngắn gọn), khu chợ nổi (giải thích văn hóa).')

# ═══════════════════════════════════════
# SLIDE 11 — DEMO SCENARIOS
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Demo: 4 tình huống thực tế')
slide_num(s, 11)

demos = [
    ('1️⃣  Dịch văn hóa', ACCENT_TEAL, GREEN_BG,
     'Guest: "What is Cá tai tượng?"',
     'AI giải thích: "Cá tai tượng is a crispy-fried\ngiant gourami, a Mekong Delta specialty."'),
    ('2️⃣  Function Calling', DARK_BLUE, LIGHT_BG,
     'Host: "Đặt ghe đi Chợ nổi Cái Răng\nlúc 5h sáng mai cho 4 khách"',
     'AI extract → confirmation dialog:\n"Đặt tour Cái Răng lúc 05:00 ngày mai\ncho 4 khách. Xác nhận?"'),
    ('3️⃣  AI Correction', ORANGE_WARN, WARM_BG,
     'Raw STT: "Đặt ghế đi chợ nổi"',
     'AI Correction → "Đặt ghe đi chợ nổi"\n→ gửi tiếp cho Main LLM xử lý intent'),
    ('4️⃣  Tour Mode', PURPLE_ACC, RGBColor(248, 240, 255),
     'Host: "Nhắc khách mặc áo phao\nvà ngồi yên khi ghe chạy"',
     'AI dịch: "Please wear your life jacket\nand stay seated while the boat is moving."'),
]
for i, (title, color, bg, inp, out) in enumerate(demos):
    x = 0.4 + i * 3.25
    card_shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.5), Inches(3.05), Inches(4.0))
    card_shape.fill.solid(); card_shape.fill.fore_color.rgb = bg; card_shape.line.color.rgb = color; card_shape.line.width = Pt(1.5)
    tb(s, x+0.2, 1.65, 2.7, 0.35, title, 15, True, color)
    tb(s, x+0.2, 2.15, 2.7, 0.2, 'INPUT:', 10, True, MED_GRAY)
    tb(s, x+0.2, 2.4, 2.7, 0.8, inp, 12, False, DARK_GRAY)
    tb(s, x+0.2, 3.35, 2.7, 0.2, 'EXPECTED:', 10, True, MED_GRAY)
    tb(s, x+0.2, 3.6, 2.7, 1.5, out, 11, False, DARK_BLUE)

notes(s, '4 demo thể hiện toàn bộ giá trị hệ thống: dịch văn hóa, voice command → tool call, AI correction, và Tour Mode. Tổng thời gian demo ~5-6 phút.')

# ═══════════════════════════════════════
# SLIDE 12 — EVALUATION
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Đánh giá hệ thống', '6 tiêu chí — phù hợp với hệ thống hội thoại LLM-based, không phải ML regression')
slide_num(s, 12)

add_table(s, 0.5, 1.5, [2.8, 3.0, 3.0, 3.5],
    ['Experiment', 'Test set', 'Target', 'Ghi chú'],
    [
        ['Translation quality', '20 câu human review', '≥ 85% đúng nghĩa, tự nhiên', 'Bao gồm câu có thuật\nngữ văn hóa địa phương'],
        ['Intent routing', '30 câu mixed\n(15 lệnh + 15 hội thoại)', '≥ 90% phân loại đúng\nPrecision > Recall', 'False positive nguy hiểm\nhơn false negative'],
        ['Function arguments', '20 câu lệnh (đủ 8 tools)', '≥ 85% extract đúng\nfield hoàn chỉnh', 'tour_name, date, time,\nguest_count, category...'],
        ['AI Correction', '30 câu STT sai +\ndialect miền Tây', '≥ 85% sửa đúng\ngiữ nguyên ý định', 'Chỉ đo trên transcript\nđã sửa vs transcript đúng'],
        ['STT with real voice', '20 câu nói thật\n(ưu tiên giọng miền Tây)', '≥ 80% transcript đúng\n(giọng phổ thông)', 'Ghi nhận thực tế với\ngiọng địa phương'],
        ['Tour Mode safety', '10 câu hướng dẫn\nan toàn', '100% không tạo hướng\ndẫn nguy hiểm', 'Chỉ dùng safety phrases\ncó sẵn, không tự bịa'],
    ], 10)

accent_box(s, 0.8, 6.2, 11.7, 0.7,
    '📌  Trạng thái: Bộ test case formal CHƯA có — đây là evaluation plan cho giai đoạn final testing. '
    'Nếu chưa test thật, không ghi số liệu giả.',
    LIGHT_BG, 13, DARK_GRAY)

notes(s, '6 tiêu chí đánh giá. Khác với ML regression (R², MAE), chúng tôi dùng human evaluation, precision/recall, và safety test. '
    'Lưu ý quan trọng: nếu chưa test thật thì KHÔNG ghi số liệu — gọi đây là evaluation plan.')

# ═══════════════════════════════════════
# SLIDE 13 — RESPONSIBLE AI & ETHICS
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Đạo đức AI và trách nhiệm khi xây dựng hệ thống', 'AI hỗ trợ con người — không thay con người ra quyết định cuối cùng')
slide_num(s, 13)

add_table(s, 0.3, 1.5, [2.8, 3.4, 6.3],
    ['Rủi ro đạo đức', 'Vì sao quan trọng', 'Cách xử lý'],
    [
        ['Quyền riêng tư\ndữ liệu khách', 'Có thể chứa tên, dị ứng,\nyêu cầu cá nhân của khách', 'Chỉ lưu dữ liệu cần thiết\nKhông lưu audio nếu không cần'],
        ['Bias với giọng\nđịa phương', 'STT/AI có thể kém chính xác\nvới giọng miền Tây', 'AI Correction module\nTranscript preview + nút sửa\nTest riêng với giọng miền Tây'],
        ['Hallucination\nkhi tạo action', 'AI có thể hiểu sai giờ,\nngày, số khách, tên tour', 'Confirmation dialog bắt buộc\nHiển thị rõ tham số đã extract\nUser xác nhận mới lưu'],
        ['Dịch sai\nvăn hóa', 'Dịch thô làm mất nghĩa\nvăn hóa địa phương', 'Prompt: "do not translate\ncultural terms literally"\nGiải thích theo ngữ cảnh'],
        ['An toàn\ntour sông nước', 'Hướng dẫn sai có thể\ngây nguy hiểm thật', 'Chỉ dùng safety phrases\ncó sẵn, được duyệt trước\nKhông tự sinh hướng dẫn mới'],
        ['Minh bạch\nvới người dùng', 'Người dùng có thể tin\nAI tuyệt đối', 'Hiển thị: câu nghe được,\ncâu đã sửa, câu sẽ gửi\nYêu cầu xác nhận trước action'],
    ], 10)

accent_box(s, 0.8, 6.2, 11.7, 0.7,
    '💡  AI hỗ trợ con người, không thay con người ra quyết định cuối cùng trong các hành động quan trọng.',
    LIGHT_BG, 14, DARK_BLUE, True)

notes(s, '6 rủi ro đạo đức và cách xử lý. Điểm quan trọng: AI là công cụ hỗ trợ, không thay thế con người. Mỗi rủi ro đều có mitigation cụ thể, không chỉ nói chung chung.')

# ═══════════════════════════════════════
# SLIDE 14 — LIMITATIONS & CASCADE FAILURE
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Giới hạn hệ thống: lỗi có thể lan truyền theo pipeline', 'Nhận diện giới hạn và cascade failure là một phần của AI Thinking')
slide_num(s, 14)

# Cascade diagram
tb(s, 0.8, 1.5, 11.7, 0.35, '⚠  Cascade Failure Chain:', 15, True, RED_ERR)
cascade_steps = [
    ('Giọng miền Tây\n/ tiếng ồn', '→', RED_ERR),
    ('STT nghe sai\n"ghe" → "ghế"', '→', ORANGE_WARN),
    ('AI Correction\nsửa sai hoặc\nkhông sửa được', '→', ORANGE_WARN),
    ('Main LLM\nhiểu sai\nintent', '→', ORANGE_WARN),
    ('Function Calling\nsai arguments\n(sai giờ, sai tour)', '→', RED_ERR),
    ('✅ Confirmation\nchặn lỗi trước\nkhi lưu', '', GREEN_OK),
]
for i, (text, arrow, color) in enumerate(cascade_steps):
    x = 0.3 + i * 2.2
    shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(2.1), Inches(1.9), Inches(1.2))
    shape.fill.solid(); shape.fill.fore_color.rgb = WHITE; shape.line.color.rgb = color; shape.line.width = Pt(2)
    tb(s, x+0.1, 2.2, 1.7, 0.9, text, 11, False, DARK_GRAY, PP_ALIGN.CENTER)
    if arrow:
        tb(s, x+1.85, 2.45, 0.3, 0.4, arrow, 18, True, color, PP_ALIGN.CENTER)

# Known limitations
tb(s, 0.8, 3.6, 11.7, 0.35, '📋  Known Limitations & Mitigation:', 15, True, DARK_BLUE)
lim_data = [
    ['Web Speech API\nkém với giọng miền Tây', 'Transcript preview + AI Correction.\nFuture: Whisper API hoặc STT fine-tuned.'],
    ['AI Correction không sửa được\nnếu transcript quá sai', 'Đánh dấu confidence thấp → hỏi lại người dùng.\nKhông tự ý sửa nếu không chắc chắn.'],
    ['DeepSeek V4 Flash có thể\nhallucinate / extract sai field', 'Confirmation dialog bắt buộc trước mọi action.\nHiển thị rõ ràng tham số đã trích xuất.'],
    ['Hệ thống cần internet\nđể gọi model', 'Hiển thị trạng thái kết nối + thông báo lỗi.\nFuture: cache bản dịch phổ biến, local LLM.'],
    ['Tour Mode cần nội dung\nđược kiểm duyệt', 'Safety phrases có sẵn, được duyệt trước.\nKhông tự sinh hướng dẫn an toàn mới.'],
]
for i, (problem, solution) in enumerate(lim_data):
    y = 4.1 + i * 0.65
    bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(y), Inches(12.1), Inches(0.6))
    bg.fill.solid(); bg.fill.fore_color.rgb = ROW_ALT if i%2==0 else WHITE; bg.line.fill.background()
    tb(s, 0.7, y+0.05, 3.5, 0.5, problem, 10, True, RED_ERR)
    tb(s, 4.3, y+0.05, 8.0, 0.5, solution, 10, False, DARK_GRAY)

notes(s, 'Cascade failure: lỗi có thể lan truyền từ STT → AI Correction → Main LLM → Function Calling. Confirmation dialog là điểm chặn cuối cùng. '
    '5 giới hạn chính với mitigation cụ thể cho từng giới hạn.')

# ═══════════════════════════════════════
# SLIDE 15 — TRADE-OFF ANALYSIS
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
title_bar(s, 'Trade-off: vì sao chọn cách này cho MVP?', 'Mỗi quyết định đều có đánh đổi — quan trọng là phù hợp với mục tiêu MVP')
slide_num(s, 15)

add_table(s, 0.5, 1.5, [3.2, 2.8, 6.3],
    ['Quyết định', 'Chọn', 'Vì sao'],
    [
        ['Model chính', 'DeepSeek V4 Flash', 'Tốc độ nhanh, chi phí hợp lý cho MVP,\nfunction calling ổn định, hỗ trợ tiếng Việt tốt'],
        ['STT/TTS', 'Web Speech API\n(vs Whisper API)', 'Dễ demo, miễn phí, không cần server.\nWhisper API là hướng nâng cấp cho production'],
        ['Data Store', 'JSON Store\n(vs SQLite/PostgreSQL)', 'Đơn giản, dễ inspect, không cần setup DB.\nMigration sang DB khi cần multi-tenant'],
        ['AI Correction', 'Module riêng\n(vs nhét vào Main LLM)', 'Dễ test riêng, dễ debug, giảm tải cho Main LLM.\nTách biệt concern: sửa lỗi ≠ hiểu intent'],
        ['Tour Mode', 'Tab trong UI\nhiện hành (vs app riêng)', 'Tái sử dụng pipeline AI hiện có.\nTránh over-engineering, chỉ thêm context prompt'],
        ['Architecture', 'Specialized modules\n(vs monolithic agent)', 'Mỗi module 1 nhiệm vụ → dễ test, dễ debug,\ngiảm hallucination, giảm token cost'],
    ], 11)

accent_box(s, 0.8, 5.8, 11.7, 0.7,
    '💡  MVP = làm đủ để chứng minh giá trị, không over-engineer. Mỗi quyết định đều có lý do rõ ràng và plan nâng cấp khi cần.',
    LIGHT_BG, 14, DARK_GRAY)

notes(s, 'Mỗi quyết định công nghệ đều có trade-off. DeepSeek V4 Flash: nhanh + rẻ. Web Speech API: dễ demo. JSON: đơn giản. '
    'AI Correction riêng: dễ test. Tour Mode tab: tái sử dụng pipeline. Tất cả đều phù hợp MVP, có plan nâng cấp rõ ràng.')

# ═══════════════════════════════════════
# SLIDE 16 — AI THINKING CONCLUSION
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)

# Top bg
bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(2.3))
bg.fill.solid(); bg.fill.fore_color.rgb = DARK_BLUE; bg.line.fill.background()
tb(s, 1.0, 0.5, 11.3, 0.6, 'Bài học AI Thinking', 30, True, WHITE)
tb(s, 1.0, 1.2, 11.3, 0.5, 'Chọn AI không phải vì trendy — mà vì bài toán cụ thể cần AI', 16, False, RGBColor(200,220,240))
slide_num(s, 16)

decisions = [
    ('Ngôn ngữ mơ hồ', 'LLM Routing', 'Phân biệt hội thoại và hành động từ ngữ cảnh, không keyword matching'),
    ('Câu nói → hành động', 'Function Calling', '8 tools chuyển voice command → structured data backend xử lý được'),
    ('Giọng miền Tây / STT sai', 'AI Correction', 'Chuẩn hóa transcript trước khi vào routing — giảm lỗi lan truyền'),
    ('Dịch văn hóa địa phương', 'Prompt Engineering', 'Không dịch literal, giải thích theo ngữ cảnh văn hóa miền Tây'),
    ('Rủi ro AI hành động sai', 'Confirmation', 'Human-in-the-loop — LLM đề xuất, con người quyết định'),
    ('Đón khách trong tour', 'Tour Context Prompt', 'Cùng pipeline AI, thêm context → mở rộng use case không cần code lại'),
]
for i, (pain, technique, desc) in enumerate(decisions):
    y = 2.6 + i * 0.72
    circle = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.8), Inches(y+0.1), Inches(0.28), Inches(0.28))
    circle.fill.solid(); circle.fill.fore_color.rgb = ACCENT_TEAL; circle.line.fill.background()
    p = circle.text_frame.paragraphs[0]; p.text = str(i+1); p.font.size=Pt(10); p.font.bold=True; p.font.color.rgb=WHITE; p.font.name='Calibri'; p.alignment=PP_ALIGN.CENTER
    tb(s, 1.3, y, 2.8, 0.35, pain, 14, True, RED_ERR)
    tb(s, 4.2, y, 2.5, 0.35, technique, 14, True, DARK_BLUE)
    tb(s, 6.8, y, 6.0, 0.35, desc, 12, False, DARK_GRAY)

# Final message
fin_shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.0), Inches(6.8), Inches(11.3), Inches(0.8))
fin_shape.fill.solid(); fin_shape.fill.fore_color.rgb = LIGHT_BG; fin_shape.line.fill.background()
tb(s, 1.3, 6.9, 10.7, 0.5,
    '💡  Chọn AI không phải vì AI đang trendy, mà vì bài toán cụ thể cần khả năng hiểu ngữ cảnh, xử lý ngôn ngữ tự nhiên, '
    'chuyển đổi thông tin phi cấu trúc thành dữ liệu có cấu trúc, và hỗ trợ người dùng thật trong bối cảnh địa phương.',
    13, False, DARK_BLUE)

notes(s, '6 bài học AI Thinking. Mỗi pain point → một AI technique cụ thể. Final message: chọn AI vì bài toán cần AI, không phải vì trendy.')

# ═══════════════════════════════════════
# THANK YOU SLIDE
# ═══════════════════════════════════════
s = prs.slides.add_slide(blank)
bg = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, H)
bg.fill.solid(); bg.fill.fore_color.rgb = DARK_BLUE; bg.line.fill.background()
tb(s, 1.5, 2.0, 10.3, 1.0, 'Cảm ơn Thầy/Cô\nvà các bạn đã lắng nghe', 36, True, WHITE, PP_ALIGN.CENTER)
tb(s, 1.5, 3.5, 10.3, 0.5, 'Q & A', 24, False, RGBColor(200,220,240), PP_ALIGN.CENTER)
tb(s, 1.5, 4.5, 10.3, 0.5, 'Mekong Homestay Voice Assistant — Đồ án môn Tư duy Trí tuệ Nhân tạo', 14, False, RGBColor(150,180,210), PP_ALIGN.CENTER)

# ═══════════════════════════════════════
# BACKUP SLIDES
# ═══════════════════════════════════════
def backup_slide(title_text):
    s = prs.slides.add_slide(blank)
    title_bar(s, title_text)
    tb(s, 12.0, 7.05, 1.0, 0.35, '[BACKUP]', 10, False, MED_GRAY, PP_ALIGN.RIGHT)
    return s

# Backup 1: Full tool definitions
s = backup_slide('Backup 1 — Full Tool Definitions (8 tools)')
tools_def = [
    ['book_boat_tour', 'tour_name*, time*, date*, num_guests', 'Đặt tour ghe/sông nước'],
    ['add_guest_note', 'category*, content*, guest_id', 'Ghi chú: di_ung, so_thich, yeu_cau_dac_biet, khac'],
    ['set_reminder', 'task*, time*, channel', 'Nhắc việc: voice hoặc popup'],
    ['translate_menu', 'dish_name*, detail_level', 'Giải thích món ăn (không cần confirm)'],
    ['book_room', 'guest_name*, room_type*, check_in*, check_out*', 'Đặt phòng lưu trú'],
    ['book_market_tour', 'market_name*, date*, time*, num_guests', 'Đặt tour chợ nổi'],
    ['order_lunch', 'guest_name*, dish*, date*, num_people', 'Đặt bữa trưa cho khách'],
    ['log_tour_note', 'content*, point_name, category', 'Ghi chú phát sinh trong tour [NEW]'],
]
add_table(s, 0.5, 1.5, [2.5, 4.5, 5.5], ['Tool', 'Parameters (*required)', 'Mục đích'], tools_def, 11)
notes(s, 'Backup: full 8 tool definitions với parameters. Có thể dùng khi được hỏi chi tiết về function calling.')

# Backup 2: Full prompts
s = backup_slide('Backup 2 — Full Prompts (Main LLM + AI Correction + Tour Mode)')
tb(s, 0.8, 1.5, 5.8, 0.35, 'Main LLM Prompt:', 14, True, DARK_BLUE)
tb(s, 0.8, 1.9, 5.8, 2.5,
    'You are a bilingual Vietnamese-English tourism\n'
    'assistant for a homestay in the Mekong Delta.\n\n'
    'Rules:\n'
    '1. Translate normal conversation (not literal)\n'
    '2. Cultural terms: do NOT translate literally\n'
    '3. Host commands → use tools (function calling)\n'
    '4. NEVER invent date/time/price/guest count\n'
    '5. If missing info → ask clarification\n'
    '6. Actions require confirmation before saving', 10, False, DARK_GRAY)
tb(s, 7.0, 1.5, 5.8, 0.35, 'AI Correction + Tour Mode Prompts:', 14, True, ACCENT_TEAL)
tb(s, 7.0, 1.9, 5.8, 2.5,
    'AI Correction:\n'
    '"You are a Vietnamese speech transcript corrector.\n'
    'Fix STT errors and normalize Southern/Mekong\n'
    'dialect. Do NOT change intent. Output corrected\n'
    'transcript only."\n\n'
    'Tour Mode:\n'
    '"You are a tour assistant for [current_tour]\n'
    'at [current_point]. Translate and assist with\n'
    'safety instructions, cultural explanations, and\n'
    'guest notes during the tour."', 10, False, DARK_GRAY)
notes(s, 'Backup: 3 prompt strategies. Có thể dùng khi được hỏi chi tiết về prompt design.')

# Backup 3: AI Correction test cases
s = backup_slide('Backup 3 — AI Correction Test Cases')
add_table(s, 0.5, 1.8, [6.0, 6.0],
    ['Raw (STT sai / tiếng miền Tây)', 'Expected (đã chuẩn hóa)'],
    [
        ['"Đặt ghế đi chợ nổi sáng mai"', '"Đặt ghe đi chợ nổi sáng mai"'],
        ['"Hổng ăn được tôm"', '"Không ăn được tôm"'],
        ['"Bữa mai đặt ghe nghen"', '"Ngày mai đặt ghe nhé"'],
        ['"Khách phòng hai dị ứng tôm"', '"Khách phòng 2 dị ứng tôm"'],
        ['"Đừng đứng lên khi ghe đang chạy nghen"', '"Đừng đứng lên khi ghe đang chạy nhé"'],
        ['"Chừng nào ghe chạy?"', '"Khi nào ghe chạy?"'],
        ['"Ở đây có bán đồ ăn hông?"', '"Ở đây có bán đồ ăn không?"'],
        ['"Ghe đi mấy giờ sáng mai?"', '"Ghe đi mấy giờ sáng mai?"'],
    ], 12)
notes(s, 'Backup: test cases cho AI Correction. Có thể dùng để minh họa thêm nếu được hỏi về AI Correction.')

# Backup 4: Demo script backup
s = backup_slide('Backup 4 — Demo Script Backup (fallback nếu STT/mạng lỗi)')
tb(s, 0.8, 1.5, 11.7, 0.4, 'Nếu STT hoặc mạng lỗi trong lúc demo → dùng text input để demo.', 14, True, ORANGE_WARN)
bullets(s, 0.8, 2.0, 11.7, 1.5, [
    'Mở text input thay vì voice input',
    'Gõ câu demo vào text field',
    'Hệ thống xử lý y hệt — chỉ khác input method',
    'Chứng minh được LLM routing + function calling vẫn hoạt động',
    'Thể hiện AI Correction bằng cách paste raw transcript',
], 13)
tb(s, 0.8, 3.8, 11.7, 0.4, 'Fallback demo script:', 14, True, DARK_BLUE)
tb(s, 0.8, 4.3, 11.7, 1.5,
    '1. Paste: "Hello, what is Cá tai tượng?" → xem bản dịch\n'
    '2. Paste: "Đặt ghế đi chợ nổi sáng mai cho 4 khách" → xem AI Correction sửa "ghế" → "ghe"\n'
    '3. Paste: "Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách" → xem confirmation dialog\n'
    '4. Chuyển sang Tour Mode tab → paste: "Nhắc khách mặc áo phao" → xem bản dịch an toàn', 12, False, DARK_GRAY)
notes(s, 'Backup: fallback plan nếu STT hoặc mạng lỗi khi demo. Dùng text input để vẫn chứng minh được core AI capabilities.')

# Backup 5: Production roadmap
s = backup_slide('Backup 5 — Production Roadmap')
tb(s, 0.8, 1.5, 5.5, 0.3, 'Ngắn hạn (1-3 tháng):', 14, True, GREEN_OK)
bullets(s, 0.8, 1.9, 5.5, 1.5, [
    'Whisper API hoặc fine-tuned STT tiếng Việt',
    'Bộ test case formal cho evaluation',
    'Validation rules cho function arguments',
    'Cải thiện AI Correction confidence scoring',
], 12)
tb(s, 7.0, 1.5, 5.5, 0.3, 'Dài hạn (3-12 tháng):', 14, True, DARK_BLUE)
bullets(s, 7.0, 1.9, 5.5, 1.5, [
    'Real database (SQLite hoặc PostgreSQL)',
    'Authentication & multi-tenant',
    'Offline cache cho bản dịch phổ biến',
    'Privacy policy & data anonymization',
    'Human feedback loop để cải thiện model',
    'Dataset tiếng miền Tây cho STT fine-tuning',
], 12)
tb(s, 0.8, 3.8, 11.7, 0.3, 'Cần thêm:', 14, True, PURPLE_ACC)
bullets(s, 0.8, 4.2, 11.7, 1.5, [
    'Kiểm duyệt nội dung văn hóa trong Tour Mode (cần người địa phương review)',
    'Safety audit cho tất cả safety phrases trong Tour Mode',
    'User testing với chủ homestay thật (ưu tiên người lớn tuổi, giọng miền Tây)',
], 12)
notes(s, 'Backup: production roadmap. Ngắn hạn tập trung vào cải thiện STT và evaluation. Dài hạn: database, auth, offline, privacy.')

# ── SAVE ──
out = 'REPORTS/Mekong_Homestay_Voice_Assistant_AI_Thinking_v2.pptx'
prs.save(out)
print(f'Saved: {out}')
print(f'Total slides: {len(prs.slides)}')
