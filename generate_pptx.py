"""
Generate revised Mekong Homestay Voice Assistant presentation.
14 slides, AI Thinking focus, clean design, Vietnamese.
"""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu, Cm
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
import copy

# ── Constants ──
DARK_BLUE = RGBColor(0, 51, 102)
ACCENT_TEAL = RGBColor(0, 137, 123)
WHITE = RGBColor(255, 255, 255)
DARK_GRAY = RGBColor(51, 51, 51)
MED_GRAY = RGBColor(100, 100, 100)
LIGHT_BG = RGBColor(232, 240, 248)
TABLE_HEADER_BG = RGBColor(0, 51, 102)
TABLE_ROW_ALT = RGBColor(240, 245, 250)
TABLE_BORDER = RGBColor(200, 210, 220)
GREEN_STATUS = RGBColor(39, 174, 96)
ORANGE_STATUS = RGBColor(243, 156, 18)
RED_STATUS = RGBColor(231, 76, 60)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
W = prs.slide_width
H = prs.slide_height

# Use blank layout
blank_layout = prs.slide_layouts[6]  # blank

# ── Helper functions ──

def add_text_box(slide, left, top, width, height, text, font_size=18,
                 bold=False, color=DARK_GRAY, alignment=PP_ALIGN.LEFT,
                 font_name='Calibri', line_spacing=1.2):
    txBox = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size)
    p.font.bold = bold
    p.font.color.rgb = color
    p.font.name = font_name
    p.alignment = alignment
    p.space_after = Pt(font_size * (line_spacing - 1) * 0.5)
    return tf

def add_bullet_frame(slide, left, top, width, height, items, font_size=16,
                     color=DARK_GRAY, bold_first=False, line_spacing=1.3):
    txBox = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = item
        p.font.size = Pt(font_size)
        p.font.color.rgb = color
        p.font.name = 'Calibri'
        p.space_after = Pt(4)
        p.level = 0
        # Bold first line if requested
        if bold_first and i == 0:
            p.font.bold = True
    return tf

def add_slide_title(slide, title, subtitle=None):
    """Standard slide header with blue accent bar"""
    # Top accent bar
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(0.08))
    bar.fill.solid()
    bar.fill.fore_color.rgb = DARK_BLUE
    bar.line.fill.background()

    # Title
    add_text_box(slide, 0.8, 0.3, 11.7, 0.7, title, font_size=28, bold=True, color=DARK_BLUE)

    if subtitle:
        add_text_box(slide, 0.8, 0.95, 11.7, 0.5, subtitle, font_size=16, color=MED_GRAY)

def add_slide_number(slide, num):
    add_text_box(slide, 12.2, 7.05, 0.8, 0.35, str(num), font_size=11, color=MED_GRAY, alignment=PP_ALIGN.RIGHT)

def add_speaker_notes(slide, notes_text):
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = notes_text

def add_icon_bullet(slide, left, top, width, height, items, font_size=16, icon='•'):
    """Bullets with icon prefix"""
    txBox = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = f'{icon}  {item}'
        p.font.size = Pt(font_size)
        p.font.color.rgb = DARK_GRAY
        p.font.name = 'Calibri'
        p.space_after = Pt(6)
    return tf

def add_table(slide, left, top, col_widths, headers, rows, font_size=12):
    """Add a formatted table"""
    n_rows = len(rows) + 1
    n_cols = len(headers)
    total_w = sum(col_widths)

    table_shape = slide.shapes.add_table(n_rows, n_cols,
                                          Inches(left), Inches(top),
                                          Inches(total_w), Inches(0.4 * n_rows))
    table = table_shape.table

    # Set column widths
    for i, w in enumerate(col_widths):
        table.columns[i].width = Inches(w)

    # Header row
    for i, h in enumerate(headers):
        cell = table.cell(0, i)
        cell.text = h
        cell.fill.solid()
        cell.fill.fore_color.rgb = TABLE_HEADER_BG
        for p in cell.text_frame.paragraphs:
            p.font.size = Pt(font_size)
            p.font.bold = True
            p.font.color.rgb = WHITE
            p.font.name = 'Calibri'
            p.alignment = PP_ALIGN.CENTER

    # Data rows
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = table.cell(r + 1, c)
            cell.text = str(val)
            if r % 2 == 0:
                cell.fill.solid()
                cell.fill.fore_color.rgb = TABLE_ROW_ALT
            for p in cell.text_frame.paragraphs:
                p.font.size = Pt(font_size - 1)
                p.font.color.rgb = DARK_GRAY
                p.font.name = 'Calibri'

    return table_shape

def add_card_box(slide, left, top, width, height, title, body_lines,
                 title_color=DARK_BLUE, bg_color=LIGHT_BG):
    """Rounded card with title and body"""
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top),
        Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = bg_color
    shape.line.fill.background()

    # Title
    add_text_box(slide, left + 0.2, top + 0.15, width - 0.4, 0.4,
                 title, font_size=16, bold=True, color=title_color)

    # Body
    body_text = '\n'.join(body_lines)
    add_text_box(slide, left + 0.2, top + 0.55, width - 0.4, height - 0.7,
                 body_text, font_size=13, color=DARK_GRAY, line_spacing=1.25)

def add_status_badge(slide, left, top, status):
    """Colored status indicator"""
    colors = {'Done': GREEN_STATUS, 'Partial': ORANGE_STATUS, 'Not yet': RED_STATUS}
    c = colors.get(status, MED_GRAY)
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(0.9), Inches(0.3))
    shape.fill.solid()
    shape.fill.fore_color.rgb = c
    shape.line.fill.background()
    tf = shape.text_frame
    tf.word_wrap = False
    p = tf.paragraphs[0]
    p.text = status
    p.font.size = Pt(9)
    p.font.bold = True
    p.font.color.rgb = WHITE
    p.font.name = 'Calibri'
    p.alignment = PP_ALIGN.CENTER

# ═══════════════════════════════════════════════
# SLIDE 1: TITLE
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)

# Background gradient-ish top area
bg_shape = slide.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(3.5))
bg_shape.fill.solid()
bg_shape.fill.fore_color.rgb = DARK_BLUE
bg_shape.line.fill.background()

# Accent stripe
stripe = slide.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(0), Inches(3.5), W, Inches(0.06))
stripe.fill.solid()
stripe.fill.fore_color.rgb = ACCENT_TEAL
stripe.line.fill.background()

# Title text
add_text_box(slide, 1.5, 0.8, 10.3, 1.2, 'Mekong Homestay Voice Assistant',
             font_size=40, bold=True, color=WHITE)
add_text_box(slide, 1.5, 1.9, 10.3, 0.6,
             'Trợ lý giọng nói hỗ trợ homestay miền Tây đón khách quốc tế',
             font_size=20, color=RGBColor(200, 220, 240))

# Course info
add_text_box(slide, 1.5, 4.0, 10.3, 0.5, 'Đồ án môn học: Tư duy Trí tuệ Nhân tạo (AI Thinking)',
             font_size=18, color=DARK_BLUE, bold=True)
add_text_box(slide, 1.5, 4.6, 10.3, 0.5, 'Giảng viên hướng dẫn: [Tên GVHD]',
             font_size=16, color=DARK_GRAY)
add_text_box(slide, 1.5, 5.1, 10.3, 0.5, 'Sinh viên thực hiện: [Họ tên] — MSSV: [MSSV]',
             font_size=16, color=DARK_GRAY)

add_speaker_notes(slide,
    'Chào thầy/cô và các bạn. Hôm nay nhóm em xin trình bày đồ án Mekong Homestay Voice Assistant — '
    'trợ lý giọng nói ứng dụng AI để hỗ trợ các chủ homestay miền Tây giao tiếp với khách quốc tế '
    'và quản lý hoạt động hằng ngày.')

# ═══════════════════════════════════════════════
# SLIDE 2: PROBLEM & USER CONTEXT
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Vấn đề & Bối cảnh người dùng')
add_slide_number(slide, 2)

# Context text
add_text_box(slide, 0.8, 1.6, 11.7, 0.8,
    'Du lịch homestay tại Đồng bằng sông Cửu Long đang phát triển mạnh, thu hút ngày càng nhiều khách quốc tế. '
    'Tuy nhiên, chủ homestay — phần lớn là người lớn tuổi — đang gặp 3 vấn đề chính:',
    font_size=16, color=DARK_GRAY)

# 3 problem cards
card_w = 3.6
card_h = 2.8
gap = 0.3
start_x = 0.8
card_y = 2.8

problems = [
    ('Rào cản ngôn ngữ', ACCENT_TEAL, [
        'Chủ homestay không thành thạo',
        'ngoại ngữ (Anh, Hàn, Nhật)',
        '→ Mất cơ hội giao tiếp,',
        '   khách không hài lòng',
        '',
        'Khách hỏi về món ăn, văn hóa',
        '→ Chủ không giải thích được',
    ]),
    ('Quản lý thủ công', RGBColor(211, 84, 0), [
        'Đặt tour, đặt phòng, ghi chú',
        'khách — tất cả qua sổ tay',
        '→ Dễ nhầm lẫn, bỏ sót',
        '',
        'Không có hệ thống nhắc việc',
        '→ Quên chuẩn bị bữa sáng,',
        '   quên giờ đón khách',
    ]),
    ('Thiếu công cụ tổng kết', RGBColor(142, 68, 173), [
        'Cuối ngày không nắm được:',
        '• Bao nhiêu tour đã đặt?',
        '• Khách có yêu cầu gì đặc biệt?',
        '• Doanh thu ước tính bao nhiêu?',
        '',
        '→ Không có dữ liệu để',
        '   cải thiện dịch vụ',
    ]),
]

for i, (title, color, lines) in enumerate(problems):
    x = start_x + i * (card_w + gap)
    add_card_box(slide, x, card_y, card_w, card_h, title, lines, title_color=color)

# Bottom note
add_text_box(slide, 0.8, 5.9, 11.7, 0.5,
    '🎯  Người dùng mục tiêu: chủ homestay lớn tuổi, không rành công nghệ → cần công cụ đơn giản, '
    'tương tác bằng giọng nói là chính.',
    font_size=14, color=MED_GRAY, bold=True)

add_speaker_notes(slide,
    'Vấn đề cốt lõi: homestay miền Tây đón khách quốc tế ngày càng nhiều, nhưng chủ nhà lớn tuổi '
    'không nói được ngoại ngữ. Ba vấn đề chính: rào cản ngôn ngữ, quản lý thủ công dễ sai sót, '
    'và không có công cụ tổng kết cuối ngày. Người dùng là người lớn tuổi, không rành công nghệ — '
    'nên mọi giải pháp phải ưu tiên giọng nói và giao diện tối giản.')

# ═══════════════════════════════════════════════
# SLIDE 3: WHY AI?
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Tại sao cần AI?', 'Ba lý do phần mềm CRUD thông thường không đủ')
add_slide_number(slide, 3)

reasons = [
    ('1. Ngôn ngữ tự nhiên mơ hồ',
     'Cùng một câu từ, ý định hoàn toàn khác nhau. Rule-based không phân biệt được.',
     [
         '🗣  "Đặt ghe đi chợ nổi sáng mai"  →  ĐÂY LÀ CÂU LỆNH → cần gọi tool',
         '💬  "Anh có thích đi chợ nổi không?"  →  ĐÂY LÀ HỘI THOẠI → cần dịch',
     ]),
    ('2. Dịch thuật có yếu tố văn hóa',
     'Dịch từng từ (word-by-word) gây sai nghĩa nghiêm trọng. Cần hiểu văn hóa địa phương.',
     [
         '❌  "Cá tai tượng" → "Elephant ear fish" (sai, gây hiểu nhầm)',
         '✅  "Cá tai tượng" → "Giant gourami — crispy-fried, a Mekong Delta specialty"',
         '❌  "Chợ nổi" → "Floating market" (tạm được, nhưng thiếu ngữ cảnh)',
         '✅  "Chợ nổi" → "Floating market — where boats gather to sell local produce"',
     ]),
    ('3. Tổng hợp thông tin đa nguồn',
     'Daily Summary cần đọc tour đã đặt + ghi chú khách + bảng giá → phân loại và tóm tắt.',
     [
         '📋  Input: JSON tours + notes + reminders + pricing',
         '📊  Output: Báo cáo 3 mục (Khách hàng / Lịch trình / Tài chính)',
         '⚠  Rule-based template: cứng nhắc, không xử lý được dữ liệu thiếu',
         '✅  LLM + structured prompt: linh hoạt, tự động ghi "Không có" khi thiếu',
     ]),
]

for i, (title, subtitle, examples) in enumerate(reasons):
    y = 1.6 + i * 1.95
    # Number + title
    add_text_box(slide, 0.8, y, 11.5, 0.35, title, font_size=18, bold=True, color=DARK_BLUE)
    add_text_box(slide, 0.8, y + 0.35, 11.5, 0.25, subtitle, font_size=13, color=MED_GRAY)
    # Examples - light bg box
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(y + 0.7), Inches(11.5), Inches(1.05))
    shape.fill.solid()
    shape.fill.fore_color.rgb = LIGHT_BG
    shape.line.fill.background()
    for j, ex in enumerate(examples):
        add_text_box(slide, 1.1, y + 0.75 + j * 0.26, 11.0, 0.25, ex, font_size=12, color=DARK_GRAY)

add_speaker_notes(slide,
    'Phần mềm CRUD thông thường không thể giải quyết 3 vấn đề: (1) ngôn ngữ tự nhiên mơ hồ — '
    'cùng 1 câu chữ nhưng ý định hoàn toàn khác, rule-based không phân biệt được; (2) dịch thuật '
    'cần hiểu văn hóa — dịch từng từ gây sai nghĩa; (3) tổng hợp thông tin từ nhiều nguồn cần '
    'khả năng phân loại và tóm tắt linh hoạt. LLM giải quyết được cả 3.')

# ═══════════════════════════════════════════════
# SLIDE 4: MVP SCOPE
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Phạm vi MVP', 'MVP làm gì — và không làm gì')
add_slide_number(slide, 4)

# In scope
add_text_box(slide, 0.8, 1.5, 5.5, 0.4, '✅  TRONG PHẠM VI MVP', font_size=18, bold=True, color=GREEN_STATUS)

scope_in = [
    'Nhập liệu bằng giọng nói (Host: tiếng Việt, Guest: tiếng Anh)',
    'Dịch thuật song ngữ Việt ↔ Anh, giữ ngữ cảnh văn hóa',
    'LLM tự động phát hiện ý định (hội thoại hay câu lệnh)',
    '7 Function Calling tools cho thao tác homestay',
    'Confirmation dialog trước mọi hành động (human-in-the-loop)',
    'Lưu dữ liệu có cấu trúc (JSON + backup)',
    'Báo cáo tổng kết cuối ngày (Daily Summary)',
]
add_icon_bullet(slide, 1.1, 2.0, 5.2, 3.5, scope_in, font_size=14, icon='•')

# Out of scope
add_text_box(slide, 7.0, 1.5, 5.5, 0.4, '❌  NGOÀI PHẠM VI MVP', font_size=18, bold=True, color=RED_STATUS)

scope_out = [
    'KHÔNG phải hệ thống quản lý khách sạn đầy đủ',
    'KHÔNG phải CRM phức tạp',
    'KHÔNG phải production booking engine',
    'KHÔNG có thanh toán online',
    'KHÔNG có xác thực người dùng / phân quyền',
    'KHÔNG tích hợp OTA (Booking.com, Agoda...)',
    'KHÔNG hỗ trợ offline mode',
]
add_icon_bullet(slide, 7.3, 2.0, 5.2, 3.5, scope_out, font_size=14, icon='•')

# Divider line
div = slide.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(6.55), Inches(1.7), Inches(0.02), Inches(4.5))
div.fill.solid()
div.fill.fore_color.rgb = RGBColor(200, 200, 200)
div.line.fill.background()

add_speaker_notes(slide,
    'MVP tập trung vào giá trị cốt lõi: voice input, dịch thuật, intent detection, function calling '
    'và daily summary. KHÔNG cố gắng xây dựng một hệ thống quản lý khách sạn hoàn chỉnh. '
    'Điều này giúp nhóm tập trung nguồn lực vào phần AI quan trọng nhất.')

# ═══════════════════════════════════════════════
# SLIDE 5: SYSTEM FLOW
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Luồng hoạt động của hệ thống', 'Hiểu trong 30 giây')
add_slide_number(slide, 5)

# Flow diagram using boxes and arrows
flow_items = [
    ('🎤\nVoice\nInput', 'Host nói\ntiếng Việt\nGuest nói\ntiếng Anh'),
    ('📝\nSTT', 'Web Speech\nAPI chuyển\nâm thanh →\nvăn bản'),
    ('🤖\nMain LLM\nModule', 'DeepSeek API\nPhát hiện intent\nRa quyết định'),
    ('🔀\nRouting', '3 nhánh:\n• Dịch thuật\n• Tool Call\n• Hỏi lại'),
    ('✅\nConfirm', 'Confirmation\nDialog — user\nxác nhận/hủy'),
    ('💾\nSave', 'Lưu JSON\n+vào store\ncó .bak'),
    ('🔊\nTTS', 'Đọc kết\nquả cho\nngười dùng'),
]

box_w = 1.5
box_h = 1.6
arrow_w = 0.25
start_x = 0.4
box_y = 2.2
total_w = len(flow_items) * box_w + (len(flow_items) - 1) * arrow_w

for i, (icon_title, desc) in enumerate(flow_items):
    x = start_x + i * (box_w + arrow_w)

    # Box
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(box_y), Inches(box_w), Inches(box_h))
    if i == 2 or i == 3:  # AI modules highlighted
        shape.fill.solid()
        shape.fill.fore_color.rgb = LIGHT_BG
    else:
        shape.fill.solid()
        shape.fill.fore_color.rgb = WHITE
    shape.line.color.rgb = DARK_BLUE
    shape.line.width = Pt(1.5)

    # Icon + title
    add_text_box(slide, x + 0.1, box_y + 0.1, box_w - 0.2, 0.7, icon_title,
                 font_size=12, bold=True, color=DARK_BLUE, alignment=PP_ALIGN.CENTER)
    # Description
    add_text_box(slide, x + 0.1, box_y + 0.75, box_w - 0.2, box_h - 0.85, desc,
                 font_size=10, color=MED_GRAY, alignment=PP_ALIGN.CENTER)

    # Arrow (except last)
    if i < len(flow_items) - 1:
        arrow_x = x + box_w
        arrow = slide.shapes.add_shape(
            MSO_SHAPE.RIGHT_ARROW, Inches(arrow_x + 0.02), Inches(box_y + box_h/2 - 0.12),
            Inches(arrow_w - 0.04), Inches(0.24))
        arrow.fill.solid()
        arrow.fill.fore_color.rgb = ACCENT_TEAL
        arrow.line.fill.background()

# Safety note at bottom
add_text_box(slide, 0.8, 4.2, 11.7, 0.5,
    '🔒  Mọi hành động (tool call) đều qua confirmation dialog trước khi lưu — LLM đề xuất, con người quyết định.',
    font_size=14, color=MED_GRAY, bold=True)

# Sub-flow: Daily Summary
add_text_box(slide, 0.8, 4.9, 11.7, 0.4, '📋  Luồng Daily Summary (riêng):', font_size=16, bold=True, color=DARK_BLUE)
summary_flow = 'Structured Data (tours + notes + reminders + pricing)  →  Manager LLM Module  →  Báo cáo 3 mục (Khách / Lịch trình / Tài chính)'
add_text_box(slide, 1.3, 5.3, 11.0, 0.4, summary_flow, font_size=14, color=DARK_GRAY)

add_speaker_notes(slide,
    'Đây là luồng chính: Voice Input → STT → Main LLM (quyết định dịch / tool call / hỏi lại) → '
    'Confirmation Dialog → Save → TTS. Luồng Daily Summary chạy riêng: đọc structured data → '
    'Manager LLM → báo cáo. Mấu chốt: LLM chỉ đề xuất, con người xác nhận mới thực thi.')

# ═══════════════════════════════════════════════
# SLIDE 6: AI DECISION 1 — LLM ROUTING
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Quyết định AI ①: LLM Routing', 'LLM tự quyết định intent — không dùng regex hay rule engine')
add_slide_number(slide, 6)

# 3 example cards
examples_ai1 = [
    ('💬  Hội thoại thường', ACCENT_TEAL,
     'Input: "Hello, what is Cá tai tượng?"',
     'LLM quyết định: Translation',
     'Output: "Cá tai tượng is a crispy-fried\ngiant gourami, a Mekong specialty."'),
    ('🔧  Câu lệnh — Tool Call', DARK_BLUE,
     'Input: "Đặt ghe đi Chợ nổi Cái Răng\nlúc 5h sáng mai cho 4 khách"',
     'LLM quyết định: Tool Call',
     'Output: book_boat_tour(\n  tour_name="Chợ nổi Cái Răng",\n  time="05:00", date="ngày mai",\n  num_guests=4)'),
    ('❓  Thiếu thông tin', RGBColor(180, 100, 0),
     'Input: "Đặt ghe đi chợ nổi"',
     'LLM quyết định: Clarification',
     'Output: "Dạ, anh/chị muốn đi\nchợ nổi nào và lúc mấy giờ ạ?"'),
]

for i, (title, color, inp, decision, outp) in enumerate(examples_ai1):
    x = 0.8 + i * 4.1
    # Card
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.7), Inches(3.8), Inches(3.8))
    shape.fill.solid()
    shape.fill.fore_color.rgb = WHITE
    shape.line.color.rgb = color
    shape.line.width = Pt(2)

    add_text_box(slide, x + 0.2, 1.85, 3.4, 0.4, title, font_size=17, bold=True, color=color)

    # Input section
    add_text_box(slide, x + 0.2, 2.4, 3.4, 0.25, 'INPUT:', font_size=11, bold=True, color=MED_GRAY)
    add_text_box(slide, x + 0.2, 2.65, 3.4, 0.6, inp, font_size=13, color=DARK_GRAY)

    # Decision
    add_text_box(slide, x + 0.2, 3.3, 3.4, 0.25, 'LLM QUYẾT ĐỊNH:', font_size=11, bold=True, color=MED_GRAY)
    add_text_box(slide, x + 0.2, 3.55, 3.4, 0.3, decision, font_size=13, bold=True, color=color)

    # Output
    add_text_box(slide, x + 0.2, 3.95, 3.4, 0.25, 'OUTPUT:', font_size=11, bold=True, color=MED_GRAY)
    add_text_box(slide, x + 0.2, 4.2, 3.4, 1.0, outp, font_size=12, color=DARK_GRAY)

# Bottom note
add_text_box(slide, 0.8, 5.8, 11.7, 0.8,
    '⚠  Chính sách an toàn: Khi LLM không chắc chắn → ưu tiên DỊCH thay vì gọi tool.\n'
    'Hệ thống dùng LLM routing + tool definitions + safety policy. LLM quyết định intent từ ngữ cảnh, '
    'backend kiểm soát thực thi qua confirmation.',
    font_size=13, color=MED_GRAY)

add_speaker_notes(slide,
    'Đây là quyết định AI quan trọng đầu tiên: dùng LLM để phân loại intent thay vì viết regex/rule. '
    '3 ví dụ minh họa: hội thoại thường → dịch; câu lệnh → tool call; thiếu thông tin → hỏi lại. '
    'Chính sách an toàn: khi LLM không chắc → ưu tiên dịch, không tự ý gọi tool.')

# ═══════════════════════════════════════════════
# SLIDE 7: AI DECISION 2 — FUNCTION CALLING
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Quyết định AI ②: Function Calling', '7 tools — chuyển lời nói thành hành động có cấu trúc')
add_slide_number(slide, 7)

tools_data = [
    ['Đặt tour ghe/sông nước', 'book_boat_tour', '"Đặt ghe đi Chợ nổi Cái Răng\nlúc 5h sáng mai cho 4 khách"', 'tour_name, time, date,\nnum_guests'],
    ['Ghi chú thông tin khách', 'add_guest_note', '"Ghi lại khách phòng 2\nbị dị ứng tôm"', 'category, content,\nguest_id'],
    ['Đặt lời nhắc', 'set_reminder', '"Nhắc tôi 4h sáng mai\nchuẩn bị bữa sáng"', 'task, time, channel'],
    ['Giải thích món ăn', 'translate_menu', '"Cá tai tượng là gì?"\n→ giải thích văn hóa', 'dish_name, detail_level'],
    ['Đặt phòng [NEW]', 'book_room', '"Đặt phòng đôi cho chị Thư\nnhận 15/6 trả 17/6"', 'guest_name, room_type,\ncheck_in, check_out'],
    ['Đặt tour chợ nổi [NEW]', 'book_market_tour', '"Đặt tour Chợ nổi Phong Điền\n6h sáng mai cho 2 khách"', 'market_name, date,\ntime, num_guests'],
    ['Đặt bữa trưa [NEW]', 'order_lunch', '"Đặt bánh xèo cho chị Lan\ntrưa mai, 2 người ăn"', 'guest_name, date,\ndish, num_people'],
]

add_table(slide, 0.4, 1.5, [2.2, 2.0, 4.8, 2.6],
          ['Ý định người dùng', 'Tool', 'Ví dụ câu nói', 'Tham số trích xuất'],
          tools_data, font_size=11)

# Confirmation note
add_text_box(slide, 0.8, 6.3, 11.7, 0.7,
    '🔒  Cơ chế an toàn: translate_menu chạy trực tiếp (chỉ sinh text). 6 tool còn lại bắt buộc qua '
    'Confirmation Dialog — LLM đề xuất, con người xác nhận hoặc hủy.',
    font_size=14, color=DARK_GRAY, bold=True)

add_speaker_notes(slide,
    '7 function calling tools — mỗi tool tương ứng với một intent của chủ homestay. '
    'LLM không chỉ phân loại intent mà còn trích xuất tham số (tên tour, ngày giờ, số khách...). '
    'Điểm quan trọng: translate_menu chạy trực tiếp vì chỉ sinh text giải thích; 6 tool còn lại '
    'bắt buộc qua confirmation dialog để chống hallucination.')

# ═══════════════════════════════════════════════
# SLIDE 8: AI DECISION 3 — PROMPT ENGINEERING
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Quyết định AI ③: Prompt Engineering', 'Thiết kế prompt không chỉ để "viết hay hơn" — mà để kiểm soát hành vi LLM')
add_slide_number(slide, 8)

# Left: Main LLM prompt
add_text_box(slide, 0.8, 1.6, 5.8, 0.4, '🤖  MAIN LLM MODULE', font_size=18, bold=True, color=DARK_BLUE)
main_prompt_items = [
    'Role: "bilingual tourism assistant for a homestay\nin the Mekong Delta" → LLM hiểu bối cảnh văn hóa',
    'Translation rule: Dịch tự nhiên, không word-by-word',
    'Cultural terms blacklist: 7+ thuật ngữ cần giữ nguyên\nhoặc giải thích (Cá tai tượng, Chợ nổi, Cồn Sơn...)',
    'Safety policy: NEVER invent dates, times, prices, allergies\n→ giảm hallucination nghiêm trọng',
    'Output format: "respond ONLY with translated text"\n→ tránh LLM thêm giải thích thừa (quan trọng cho TTS)',
    'Fallback: Khi không chắc → dịch, không gọi tool',
]
add_icon_bullet(slide, 0.8, 2.1, 5.8, 3.8, main_prompt_items, font_size=12, icon='•')

# Right: Manager LLM prompt
add_text_box(slide, 7.2, 1.6, 5.5, 0.4, '📋  MANAGER LLM MODULE', font_size=18, bold=True, color=ACCENT_TEAL)
mgr_prompt_items = [
    'Role: "quản gia AI của homestay miền Tây Nam Bộ"',
    'Input: Structured data only (không raw conversation)',
    'Output format: 3 mục cố định bắt buộc —\nGhi chú khách / Lịch trình tour / Tài chính',
    'Anti-hallucination: "Nếu không có thông tin,\nghi Không có" → LLM không tự bịa dữ liệu',
    'Tone: Ngắn gọn, thực tế, dạng bullet points',
    'Privacy: Không gửi raw conversation, chỉ gửi\nstructured data đã được lọc',
]
add_icon_bullet(slide, 7.2, 2.1, 5.5, 3.8, mgr_prompt_items, font_size=12, icon='•')

# Divider
div = slide.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(6.75), Inches(1.7), Inches(0.02), Inches(4.5))
div.fill.solid()
div.fill.fore_color.rgb = RGBColor(200, 200, 200)
div.line.fill.background()

# Key insight
add_text_box(slide, 0.8, 6.3, 11.7, 0.7,
    '💡  Prompt Engineering ở đây không chỉ để "viết hay hơn" — mà là công cụ để routing, safety, '
    'anti-hallucination và output control. Cùng một LLM, prompt khác nhau → hành vi hoàn toàn khác.',
    font_size=14, color=MED_GRAY)

add_speaker_notes(slide,
    'Hai prompt được thiết kế cho hai nhiệm vụ khác nhau. Main LLM: tập trung vào routing + dịch + '
    'safety. Manager LLM: tập trung vào structured output + anti-hallucination. Điểm nhấn: prompt '
    'engineering không chỉ để viết hay hơn, mà là công cụ kiểm soát hành vi — cùng 1 LLM, prompt '
    'khác nhau cho output hoàn toàn khác.')

# ═══════════════════════════════════════════════
# SLIDE 9: ARCHITECTURE — SPECIALIZED AI MODULES
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Kiến trúc: Các mô-đun AI chuyên biệt', 'Tách biệt nhiệm vụ — không phải "Multi-Agent" phức tạp')
add_slide_number(slide, 9)

# 3 modules
modules = [
    ('🎤  Speech Module', 'Web Speech API\n(không phải AI agent)', [
        'STT: SpeechRecognition',
        'TTS: SpeechSynthesis',
        'Hỗ trợ vi-VN và en-US',
        'Chạy hoàn toàn trên browser',
    ], False),
    ('🤖  Main LLM Module', 'DeepSeek API\n(deepseek-chat)', [
        'Dịch thuật song ngữ',
        'Intent detection + routing',
        'Function calling (7 tools)',
        'Clarification khi thiếu thông tin',
    ], True),
    ('📋  Manager LLM Module', 'DeepSeek API\n(deepseek-chat)', [
        'Đọc structured data',
        'Sinh báo cáo 3 mục',
        'Anti-hallucination rules',
        'Chỉ chạy khi bấm "Tổng kết"',
    ], True),
]

for i, (title, subtitle, items, is_ai) in enumerate(modules):
    x = 0.6 + i * 4.2
    # Card
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.6), Inches(3.9), Inches(3.0))
    shape.fill.solid()
    shape.fill.fore_color.rgb = LIGHT_BG if is_ai else WHITE
    shape.line.color.rgb = DARK_BLUE if is_ai else MED_GRAY
    shape.line.width = Pt(2 if is_ai else 1)

    add_text_box(slide, x + 0.2, 1.75, 3.5, 0.45, title, font_size=18, bold=True, color=DARK_BLUE)
    add_text_box(slide, x + 0.2, 2.15, 3.5, 0.4, subtitle, font_size=12, color=MED_GRAY)

    for j, item in enumerate(items):
        add_text_box(slide, x + 0.3, 2.65 + j * 0.35, 3.3, 0.3, f'•  {item}', font_size=12, color=DARK_GRAY)

    if is_ai:
        badge = slide.shapes.add_shape(
            MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x + 2.6), Inches(1.7), Inches(1.0), Inches(0.3))
        badge.fill.solid()
        badge.fill.fore_color.rgb = ACCENT_TEAL
        badge.line.fill.background()
        p = badge.text_frame.paragraphs[0]
        p.text = 'AI MODULE'
        p.font.size = Pt(8)
        p.font.bold = True
        p.font.color.rgb = WHITE
        p.font.name = 'Calibri'
        p.alignment = PP_ALIGN.CENTER

# Why separate
add_text_box(slide, 0.8, 5.0, 11.7, 0.35, 'Tại sao tách riêng?', font_size=16, bold=True, color=DARK_BLUE)
reasons_sep = [
    'Context nhỏ hơn → LLM ít bị "mất tập trung", giảm hallucination',
    'Token cost thấp hơn (Manager chỉ chạy khi cần, không chạy mỗi lượt chat)',
    'Dễ test riêng từng module (prompt nào sai thì sửa prompt đó)',
    'Dễ mở rộng: thêm module mới (VD: Finance Agent) không ảnh hưởng module cũ',
]
add_icon_bullet(slide, 0.8, 5.4, 11.7, 1.5, reasons_sep, font_size=13, icon='→')

add_speaker_notes(slide,
    'Chúng tôi gọi đây là "Specialized AI Modules", không phải "Multi-Agent" — vì Speech Module '
    'dùng Web Speech API, không phải AI agent. Chỉ có 2 module dùng LLM: Main và Manager. '
    '4 lý do tách riêng: context nhỏ hơn, token cost thấp hơn, dễ test, dễ mở rộng.')

# ═══════════════════════════════════════════════
# SLIDE 10: CURRENT IMPLEMENTATION STATUS
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Trạng thái triển khai hiện tại', 'Đánh giá trung thực — không phải mọi thứ đều đã xong')
add_slide_number(slide, 10)

status_data = [
    ['Voice-first chat UI', 'Done', 'Host/Guest chat interface với 3 loại bubble'],
    ['STT/TTS', 'Partial', 'Web Speech API, phụ thuộc browser (Chrome/Edge)'],
    ['Main chat API', 'Done', 'POST /api/chat với LLM routing + 7 tool definitions'],
    ['7 Tool definitions', 'Done', 'Định nghĩa trong tools/definitions.js'],
    ['Function calling execution', 'Partial', 'Cần confirmation trước khi lưu; đã có toolExecutor'],
    ['Confirmation dialog', 'Done', 'UI modal + generateConfirmationText()'],
    ['JSON storage + .bak safety', 'Done', 'Lưu tours, notes, reminders, rooms, market_tours, lunch'],
    ['Multi-chat support', 'Done', 'Sidebar + CRUD /api/chats (hữu ích nhưng không phải AI core)'],
    ['Operations CRUD', 'Done', '3-tab UI cho Rooms, Market Tours, Lunch Orders (supporting feature)'],
    ['Daily Summary', 'Partial', 'Manager prompt đã có; cần kiểm thử structured output'],
    ['Evaluation test set', 'Not yet', 'Cần bộ test case cho STT, intent, arguments, summary'],
]

# Draw table manually to include status badges
y_start = 1.5
row_h = 0.42
cols = [4.2, 1.2, 6.5]
headers = ['Hạng mục', 'Trạng thái', 'Ghi chú']

# Header
for i, h in enumerate(headers):
    x = 0.6 + sum(cols[:i])
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(x), Inches(y_start), Inches(cols[i]), Inches(0.38))
    shape.fill.solid()
    shape.fill.fore_color.rgb = TABLE_HEADER_BG
    shape.line.fill.background()
    tf = shape.text_frame
    p = tf.paragraphs[0]
    p.text = h
    p.font.size = Pt(12)
    p.font.bold = True
    p.font.color.rgb = WHITE
    p.font.name = 'Calibri'
    p.alignment = PP_ALIGN.CENTER

for r, (item, status, note) in enumerate(status_data):
    y = y_start + 0.38 + r * row_h
    # Alt row bg
    if r % 2 == 0:
        bg = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(y), Inches(sum(cols)), Inches(row_h))
        bg.fill.solid()
        bg.fill.fore_color.rgb = TABLE_ROW_ALT
        bg.line.fill.background()

    # Item name
    add_text_box(slide, 0.75, y + 0.06, cols[0] - 0.3, row_h - 0.1,
                 item, font_size=11, color=DARK_GRAY)

    # Status badge
    status_x = 0.6 + cols[0] + 0.15
    add_status_badge(slide, status_x, y + 0.06, status)

    # Note
    add_text_box(slide, 0.6 + cols[0] + cols[1] + 0.15, y + 0.06, cols[2] - 0.3, row_h - 0.1,
                 note, font_size=10, color=MED_GRAY)

add_speaker_notes(slide,
    'Đây là trạng thái thực tế. Done: chat UI, tool definitions, confirmation dialog, JSON storage, '
    'multi-chat, operations CRUD. Partial: STT/TTS (Web Speech API phụ thuộc browser), function calling '
    'execution, daily summary. Not yet: evaluation test set. Cần trung thực về những gì đã và chưa làm được.')

# ═══════════════════════════════════════════════
# SLIDE 11: DEMO SCENARIO
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Kịch bản Demo', '3 demo thể hiện giá trị cốt lõi của hệ thống')
add_slide_number(slide, 11)

demos = [
    ('Demo 1: Dịch thuật thông minh', ACCENT_TEAL, [
        'Guest (English): "What is Cá tai tượng? Is it a fish?"',
        '→ STT nhận diện giọng nói tiếng Anh',
        '→ Main LLM: phát hiện đây là câu hỏi văn hóa → translate_menu',
        '→ Output: "Cá tai tượng là món cá chiên giòn đặc trưng miền Tây,',
        '   thường ăn kèm rau sống và nước mắm chua ngọt."',
        '→ TTS đọc kết quả tiếng Việt cho chủ nhà 👂',
    ]),
    ('Demo 2: Ra lệnh bằng giọng nói → Hành động', DARK_BLUE, [
        'Host (Vietnamese): "Đặt ghe đi Chợ nổi Cái Răng lúc 5h sáng mai cho 4 khách"',
        '→ STT nhận diện giọng nói tiếng Việt',
        '→ Main LLM: phát hiện intent → book_boat_tour với đầy đủ tham số',
        '→ Confirmation Dialog hiển thị: "Hệ thống sẽ đặt tour Chợ nổi Cái Răng',
        '   lúc 05:00 ngày mai cho 4 khách. Xác nhận?"',
        '→ Host bấm "Đồng ý" → Dữ liệu được lưu vào tours.json ✅',
    ]),
    ('Demo 3: Tổng kết cuối ngày', RGBColor(142, 68, 173), [
        'Host bấm nút "📋 Tổng kết hôm nay"',
        '→ Backend gửi structured data (tours + notes + reminders + pricing)',
        '→ Manager LLM: đọc và phân loại → sinh báo cáo 3 mục',
        '→ Kết quả: Ghi chú khách / Lịch trình đã đặt / Tài chính ước tính',
        '→ Host xem được toàn cảnh hoạt động trong ngày 📊',
    ]),
]

for i, (title, color, steps) in enumerate(demos):
    y = 1.5 + i * 1.95
    # Number circle
    circle = slide.shapes.add_shape(
        MSO_SHAPE.OVAL, Inches(0.8), Inches(y + 0.05), Inches(0.35), Inches(0.35))
    circle.fill.solid()
    circle.fill.fore_color.rgb = color
    circle.line.fill.background()
    tf = circle.text_frame
    p = tf.paragraphs[0]
    p.text = str(i + 1)
    p.font.size = Pt(14)
    p.font.bold = True
    p.font.color.rgb = WHITE
    p.font.name = 'Calibri'
    p.alignment = PP_ALIGN.CENTER

    add_text_box(slide, 1.3, y, 5.0, 0.4, title, font_size=17, bold=True, color=color)

    # Steps in light box
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.3), Inches(y + 0.4), Inches(11.2), Inches(1.35))
    shape.fill.solid()
    shape.fill.fore_color.rgb = LIGHT_BG
    shape.line.fill.background()

    for j, step in enumerate(steps):
        add_text_box(slide, 1.5, y + 0.5 + j * 0.25, 10.8, 0.25, step, font_size=11, color=DARK_GRAY)

add_speaker_notes(slide,
    '3 demo thể hiện toàn bộ giá trị: Demo 1 — dịch thuật có yếu tố văn hóa; Demo 2 — voice command '
    '→ LLM routing → confirmation → save; Demo 3 — tổng kết cuối ngày từ structured data. '
    'Mỗi demo khoảng 1-2 phút, tổng thời gian demo ~5 phút.')

# ═══════════════════════════════════════════════
# SLIDE 12: EVALUATION PLAN
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Kế hoạch đánh giá', '6 tiêu chí thực tế, đo được — phù hợp với hệ thống hội thoại LLM-based')
add_slide_number(slide, 12)

eval_data = [
    ['Chất lượng dịch thuật', '20 câu — human evaluation\nbởi người song ngữ', '≥ 85% đánh giá\ntự nhiên, đúng nghĩa', 'Bao gồm câu có thuật\nngữ văn hóa địa phương'],
    ['Intent detection', '30 câu (15 lệnh +\n15 hội thoại thường)', '≥ 90% phân loại đúng\nPrecision > Recall', 'False positive nguy hiểm\nhơn false negative'],
    ['Trích xuất tham số', '20 câu lệnh (đủ 7 tools)', '≥ 85% tham số\nđúng hoàn toàn', 'tour_name, date, time,\nguest_count...'],
    ['Độ chính xác STT', '20 câu nói thực tế\n(ưu tiên giọng miền Tây)', '≥ 80% transcript đúng\n(phổ thông)', 'Ghi nhận thực tế với\ngiọng địa phương'],
    ['Chất lượng Daily\nSummary', '5 kịch bản mẫu —\nkiểm tra structured output', '≥ 4/5 báo cáo\nđủ 3 mục, không\bịa thông tin', 'Tiêu chí: đủ mục, không\nhallucinate, đúng format'],
    ['Độ trễ\nend-to-end', 'Đo 10 lần: từ dừng nói\n→ TTS bắt đầu đọc', '< 3 giây trung bình\n< 5 giây P95', 'Bottleneck chính:\nLLM API latency'],
]

add_table(slide, 0.4, 1.5, [2.2, 3.0, 2.5, 3.8],
          ['Tiêu chí', 'Phương pháp đo', 'Ngưỡng chấp nhận', 'Ghi chú'],
          eval_data, font_size=11)

# Status note
shape = slide.shapes.add_shape(
    MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(6.0), Inches(11.5), Inches(0.8))
shape.fill.solid()
shape.fill.fore_color.rgb = LIGHT_BG
shape.line.fill.background()

add_text_box(slide, 1.0, 6.1, 11.0, 0.6,
    '📌  Trạng thái: Bộ test case formal CHƯA có — đây là kế hoạch cho giai đoạn final testing.\n'
    '     Ưu tiên: làm 3 tiêu chí đầu (dịch thuật, intent, tham số) vì liên quan trực tiếp đến AI core.',
    font_size=13, color=DARK_GRAY)

add_speaker_notes(slide,
    '6 tiêu chí đánh giá phù hợp với hệ thống LLM-based, không phải ML regression. Khác với mẫu '
    'báo cáo dùng R²/MAE/RMSE, chúng tôi dùng human evaluation, precision/recall, và latency. '
    'Lưu ý: bộ test case formal chưa có — đây là kế hoạch cho final testing.')

# ═══════════════════════════════════════════════
# SLIDE 13: LIMITATIONS & MITIGATION
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)
add_slide_title(slide, 'Giới hạn đã biết & Hướng xử lý', 'Nhận diện giới hạn là một phần của AI Thinking')
add_slide_number(slide, 13)

limitations = [
    ('🎙  Web Speech API &\ngiọng địa phương',
     'STT huấn luyện trên giọng\nphổ thông → giọng miền Tây\ncó thể giảm độ chính xác.',
     'MVP: Transcript preview +\nnút "Thử lại" để sửa.\nFuture: Whisper API hoặc\nfine-tune STT tiếng Việt.'),
    ('🤖  Hallucination\ntrong Function Calling',
     'LLM có thể trích xuất sai\ntham số. VD: "sáng mai 5h"\n→ hiểu thành "17:00".',
     'MVP: Confirmation dialog\nbắt buộc, hiển thị rõ ràng\ncác tham số đã trích xuất.\nFuture: Validation rules.'),
    ('🌐  Phụ thuộc\nkết nối mạng',
     'LLM call cần internet.\nKhu vực nông thôn có thể\nmất kết nối.',
     'MVP: Hiển thị trạng thái\nkết nối + thông báo lỗi\nthân thiện.\nFuture: Cache + local LLM.'),
    ('🔒  Quyền riêng tư\ndữ liệu hội thoại',
     'Gửi raw conversation lên\nLLM API có rủi ro lộ thông\ntin cá nhân của khách.',
     'MVP: Daily Summary chỉ\ngửi structured data, không\ngửi raw conversation.\nFuture: Anonymization.'),
]

for i, (title, problem, solution) in enumerate(limitations):
    x = 0.5 + i * 3.2
    # Card
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.5), Inches(3.0), Inches(5.2))
    shape.fill.solid()
    shape.fill.fore_color.rgb = WHITE
    shape.line.color.rgb = RGBColor(220, 220, 220)
    shape.line.width = Pt(1)

    # Title with red accent bar
    add_text_box(slide, x + 0.15, 1.65, 2.7, 0.7, title, font_size=15, bold=True, color=RED_STATUS)

    # Problem
    add_text_box(slide, x + 0.15, 2.5, 2.7, 0.3, '⚠  VẤN ĐỀ:', font_size=10, bold=True, color=MED_GRAY)
    add_text_box(slide, x + 0.15, 2.8, 2.7, 1.2, problem, font_size=11, color=DARK_GRAY)

    # Solution
    add_text_box(slide, x + 0.15, 4.1, 2.7, 0.3, '✅  XỬ LÝ:', font_size=10, bold=True, color=GREEN_STATUS)
    add_text_box(slide, x + 0.15, 4.4, 2.7, 2.0, solution, font_size=11, color=DARK_GRAY)

add_speaker_notes(slide,
    '4 giới hạn chính và cách xử lý. Điểm quan trọng: nhận diện giới hạn là một phần của AI Thinking. '
    'Hệ thống không hoàn hảo, nhưng mỗi giới hạn đều có mitigation plan rõ ràng cho MVP và future.')

# ═══════════════════════════════════════════════
# SLIDE 14: CONCLUSION
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(blank_layout)

# Top accent area
bg_shape = slide.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, Inches(2.5))
bg_shape.fill.solid()
bg_shape.fill.fore_color.rgb = DARK_BLUE
bg_shape.line.fill.background()

add_text_box(slide, 1.0, 0.5, 11.3, 0.7, 'Kết luận', font_size=30, bold=True, color=WHITE)
add_text_box(slide, 1.0, 1.2, 11.3, 0.5,
    'Dự án áp dụng AI Thinking bằng cách đặt câu hỏi đúng trước khi viết code',
    font_size=16, color=RGBColor(200, 220, 240))
add_slide_number(slide, 14)

# AI Thinking decisions
decisions = [
    ('Xác định nơi AI thực sự cần', '3 vấn đề không thể giải bằng CRUD: ngôn ngữ mơ hồ, dịch văn hóa, tổng hợp đa nguồn'),
    ('LLM Routing thay vì rule-based', 'Cùng 1 câu chữ → ý định khác → LLM phân biệt theo ngữ cảnh, không cần regex'),
    ('Function Calling để chuyển lời nói → hành động', '7 tools chuyển voice command thành structured data có thể lưu và truy vấn'),
    ('Prompt Engineering để kiểm soát hành vi', 'Không chỉ "viết hay hơn" — mà để routing, safety, anti-hallucination, output format'),
    ('Confirmation = human-in-the-loop', 'LLM đề xuất, con người quyết định — giảm rủi ro hallucination trong thực thi'),
    ('Tổng kết có cấu trúc = giá trị thực tế', 'Manager LLM chuyển dữ liệu thô → báo cáo 3 mục chủ nhà đọc được ngay'),
]

for i, (title, desc) in enumerate(decisions):
    y = 2.8 + i * 0.73
    # Number
    circle = slide.shapes.add_shape(
        MSO_SHAPE.OVAL, Inches(0.8), Inches(y + 0.08), Inches(0.3), Inches(0.3))
    circle.fill.solid()
    circle.fill.fore_color.rgb = ACCENT_TEAL
    circle.line.fill.background()
    tf = circle.text_frame
    p = tf.paragraphs[0]
    p.text = str(i + 1)
    p.font.size = Pt(11)
    p.font.bold = True
    p.font.color.rgb = WHITE
    p.font.name = 'Calibri'
    p.alignment = PP_ALIGN.CENTER

    add_text_box(slide, 1.3, y, 4.0, 0.35, title, font_size=14, bold=True, color=DARK_BLUE)
    add_text_box(slide, 5.3, y, 7.5, 0.35, desc, font_size=13, color=DARK_GRAY)

# Final message
shape = slide.shapes.add_shape(
    MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.0), Inches(7.0), Inches(11.3), Inches(0.8))
shape.fill.solid()
shape.fill.fore_color.rgb = LIGHT_BG
shape.line.fill.background()
add_text_box(slide, 1.3, 7.1, 10.7, 0.5,
    '💡  Mục tiêu không phải xây một hệ thống AI hoàn hảo — mà là thiết kế một trợ lý AI hữu ích, '
    'thực tế, và có kiểm soát cho một nhóm người dùng địa phương cụ thể.',
    font_size=14, color=DARK_BLUE, bold=True, alignment=PP_ALIGN.CENTER)

# Thank you slide
slide_last = prs.slides.add_slide(blank_layout)

bg_shape2 = slide_last.shapes.add_shape(
    MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), W, H)
bg_shape2.fill.solid()
bg_shape2.fill.fore_color.rgb = DARK_BLUE
bg_shape2.line.fill.background()

add_text_box(slide_last, 1.5, 2.0, 10.3, 1.0, 'Cảm ơn Thầy/Cô\nvà các bạn đã lắng nghe',
             font_size=36, bold=True, color=WHITE, alignment=PP_ALIGN.CENTER)
add_text_box(slide_last, 1.5, 3.5, 10.3, 0.6, 'Q & A',
             font_size=24, color=RGBColor(200, 220, 240), alignment=PP_ALIGN.CENTER)
add_text_box(slide_last, 1.5, 4.5, 10.3, 0.5,
    'Mekong Homestay Voice Assistant — Đồ án môn Tư duy Trí tuệ Nhân tạo',
    font_size=14, color=RGBColor(150, 180, 210), alignment=PP_ALIGN.CENTER)

# ── Save ──
output_path = 'REPORTS/Mekong_Homestay_Voice_Assistant_AI_Thinking_Revised.pptx'
prs.save(output_path)
print(f'Saved: {output_path}')
print(f'Total slides: {len(prs.slides)}')
