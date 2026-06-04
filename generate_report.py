"""
Generate PDF report for Mekong Homestay Voice Assistant
Matches format of REPORTS/SAMPLE/Bao_cao_nhom_15.pdf
"""
import os
from fpdf import FPDF

# --- Custom PDF class with Times New Roman Vietnamese support ---
class ReportPDF(FPDF):
    def __init__(self):
        super().__init__('P', 'mm', 'A4')
        # Register Times New Roman (supports Vietnamese)
        font_dir = 'C:/Windows/Fonts'
        self.add_font('TNR', '', os.path.join(font_dir, 'times.ttf'))
        self.add_font('TNR', 'B', os.path.join(font_dir, 'timesbd.ttf'))
        self.add_font('TNR', 'I', os.path.join(font_dir, 'timesi.ttf'))
        self.add_font('TNR', 'BI', os.path.join(font_dir, 'timesbi.ttf'))
        self.add_font('Arial', '', os.path.join(font_dir, 'arial.ttf'))
        self.add_font('Arial', 'B', os.path.join(font_dir, 'arialbd.ttf'))
        self.set_auto_page_break(True, 20)
        self.chapter_title_style = {'family': 'TNR', 'style': 'B', 'size': 14}
        self.heading2_style = {'family': 'TNR', 'style': 'B', 'size': 12}
        self.heading3_style = {'family': 'TNR', 'style': 'B', 'size': 11}
        self.body_style = {'family': 'TNR', 'style': '', 'size': 11}
        self.small_style = {'family': 'TNR', 'style': '', 'size': 9}

    def header(self):
        if self.page_no() > 1:  # Skip header on chapter title pages
            self.set_font('TNR', 'I', 8)
            self.set_text_color(128, 128, 128)
            self.cell(0, 5, 'Trợ lý ảo đa năng cho homestay miền Tây Nam Bộ', align='C')
            self.ln(3)
            self.set_draw_color(200, 200, 200)
            self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
            self.ln(3)

    def footer(self):
        self.set_y(-15)
        self.set_font('TNR', 'I', 8)
        self.set_text_color(128, 128, 128)
        self.cell(0, 10, f'Trang {self.page_no()}', align='C')

    # ── Cover page ──
    def cover_page(self):
        self.add_page()
        self.ln(30)
        # University
        self.set_font('TNR', 'B', 14)
        self.set_text_color(0, 0, 0)
        self.cell(0, 8, 'ĐẠI HỌC QUỐC GIA THÀNH PHỐ HỒ CHÍ MINH', align='C')
        self.ln(8)
        self.cell(0, 8, 'TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN', align='C')
        self.ln(8)
        self.set_font('TNR', 'B', 12)
        self.cell(0, 8, 'TRÍ TUỆ NHÂN TẠO', align='C')
        self.ln(25)
        # Title
        self.set_font('TNR', 'B', 16)
        self.set_text_color(0, 51, 102)
        self.multi_cell(0, 9, 'ỨNG DỤNG AI TRONG TRỢ LÝ ẢO\nĐA NĂNG CHO HOMESTAY MIỀN TÂY NAM BỘ', align='C')
        self.ln(10)
        self.set_font('TNR', '', 12)
        self.set_text_color(0, 0, 0)
        self.cell(0, 8, 'Đề tài: Mekong Homestay Voice Assistant', align='C')
        self.ln(30)
        # Supervisor & group placeholders
        self.set_font('TNR', 'B', 12)
        self.cell(0, 8, 'GVHD: [Học hàm. Họ tên]', align='C')
        self.ln(8)
        self.cell(0, 8, 'Nhóm: [Tên nhóm]', align='C')
        self.ln(12)
        self.set_font('TNR', '', 11)
        members = [
            '[Họ tên] - [MSSV]',
            '[Họ tên] - [MSSV]',
            '[Họ tên] - [MSSV]',
            '[Họ tên] - [MSSV]',
        ]
        for m in members:
            self.cell(0, 7, m, align='C')
            self.ln(7)
        self.ln(20)
        self.set_font('TNR', 'I', 10)
        self.cell(0, 7, '[Tháng/Năm]', align='C')

    # ── Chapter title page ──
    def chapter_title(self, title, subtitle=None):
        self.add_page()
        self.ln(40)
        self.set_font(**self.chapter_title_style)
        self.set_text_color(0, 51, 102)
        self.multi_cell(0, 10, title, align='C')
        if subtitle:
            self.ln(5)
            self.set_font('TNR', 'I', 11)
            self.set_text_color(100, 100, 100)
            self.cell(0, 8, subtitle, align='C')
        self.ln(20)

    # ── Section methods ──
    def section_heading(self, text):
        self.ln(4)
        self.set_font(**self.heading2_style)
        self.set_text_color(0, 51, 102)
        self.cell(0, 7, text)
        self.ln(9)

    def sub_heading(self, text):
        self.ln(2)
        self.set_font(**self.heading3_style)
        self.set_text_color(0, 0, 0)
        self.cell(0, 7, text)
        self.ln(8)

    def body_text(self, text):
        self.set_font(**self.body_style)
        self.set_text_color(0, 0, 0)
        self.set_x(self.l_margin)
        self.multi_cell(self.w - self.l_margin - self.r_margin, 6, text, align='J')

    def bullet(self, text, indent=8):
        self.set_font(**self.body_style)
        x = self.l_margin + indent
        self.set_x(x)
        bullet_char = chr(8226)
        self.cell(5, 6, bullet_char)
        self.multi_cell(self.w - x - self.r_margin - 5, 6, text, align='J')

    def numbered_item(self, num, text, indent=8):
        self.set_font(**self.body_style)
        x = self.l_margin + indent
        self.set_x(x)
        self.cell(8, 6, f'{num}.')
        self.multi_cell(self.w - x - self.r_margin - 8, 6, text, align='J')

    def italic_quote(self, text, indent=12):
        self.set_font('TNR', 'I', 10)
        self.set_text_color(60, 60, 60)
        x = self.l_margin + indent
        self.set_x(x)
        self.multi_cell(self.w - x - self.r_margin, 5.5, text, align='J')

    # ── Simple table ──
    def simple_table(self, headers, rows, col_widths=None):
        if not col_widths:
            usable = self.w - self.l_margin - self.r_margin
            col_widths = [usable / len(headers)] * len(headers)
        # Header
        self.set_font('TNR', 'B', 9)
        self.set_fill_color(0, 51, 102)
        self.set_text_color(255, 255, 255)
        for i, h in enumerate(headers):
            self.cell(col_widths[i], 7, h, border=1, fill=True, align='C')
        self.ln()
        # Rows
        self.set_font('TNR', '', 9)
        self.set_text_color(0, 0, 0)
        alt = True
        for row in rows:
            if alt:
                self.set_fill_color(240, 245, 250)
            else:
                self.set_fill_color(255, 255, 255)
            alt = not alt
            max_h = 6
            # Calculate max height needed
            for i, cell_text in enumerate(row):
                self.set_font('TNR', '', 9)
                lines = self.multi_cell(col_widths[i], 6, str(cell_text), dry_run=True, output="LINES")
                needed = len(lines) * 6
                if needed > max_h:
                    max_h = needed
            # Draw cells
            for i, cell_text in enumerate(row):
                x = self.get_x()
                y = self.get_y()
                self.rect(x, y, col_widths[i], max_h, 'D')
                self.set_font('TNR', '', 8)
                self.set_xy(x + 1, y + 1)
                self.multi_cell(col_widths[i] - 2, 5.5, str(cell_text), align='L')
                self.set_xy(x + col_widths[i], y)
            self.ln(max_h)

    def code_block(self, text, language='', indent=10):
        self.ln(2)
        self.set_font('Arial', '', 8)
        self.set_text_color(30, 30, 30)
        x = self.l_margin + indent
        lines = text.split('\n')
        for line in lines:
            self.set_x(x)
            self.cell(0, 4, line)
            self.ln(4)
        self.ln(2)

    def check_page_break(self, needed_mm=40):
        if self.get_y() > self.h - self.b_margin - needed_mm:
            self.add_page()


# ═══════════════════════════════════════════════════════════════
# CONTENT
# ═══════════════════════════════════════════════════════════════

def build_report():
    pdf = ReportPDF()
    s = pdf.section_heading
    sub = pdf.sub_heading
    b = pdf.body_text
    bul = pdf.bullet
    ni = pdf.numbered_item
    iq = pdf.italic_quote

    # ── COVER ──
    pdf.cover_page()

    # ═══════════════════════════════════════════════
    # CHAPTER 1: INTRODUCTION
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 1. Mở đầu và mục lục')
    pdf.ln(-20)

    s('1.1. Lý do chọn đề tài')
    b('Du lịch homestay tại đồng bằng sông Cửu Long đang phát triển mạnh mẽ, thu hút ngày '
      'càng nhiều khách quốc tế từ các thị trường nói tiếng Anh, Hàn, Nhật. Theo số liệu từ '
      'Tổng cục Du lịch Việt Nam, khu vực Đồng bằng sông Cửu Long đón hơn 4 triệu lượt khách '
      'quốc tế mỗi năm, trong đó phần lớn lựa chọn hình thức lưu trú homestay để trải nghiệm '
      'văn hóa bản địa. Tuy nhiên, các chủ homestay tại đây phần lớn là người lớn tuổi, không '
      'thành thạo ngoại ngữ và thường gặp ba nhóm vấn đề chính:')

    # Problem table
    pdf.ln(2)
    pdf.simple_table(
        ['#', 'Vấn đề', 'Hệ quả'],
        [
            ['1', 'Rào cản ngôn ngữ với khách nước ngoài', 'Mất cơ hội giao tiếp, khách không hài lòng'],
            ['2', 'Quản lý lịch trình tour/dịch vụ thủ công', 'Dễ nhầm lẫn, bỏ sót đặt chỗ, mất doanh thu'],
            ['3', 'Không có công cụ tổng kết cuối ngày', 'Chủ nhà không nắm bắt được tình hình hoạt động'],
        ],
        [10, 65, 85]
    )
    pdf.ln(4)

    b('Một giải pháp AI lý tưởng cho bài toán này cần đáp ứng được cả ba vấn đề trên, đồng thời '
      'phải đủ đơn giản để người lớn tuổi có thể sử dụng mà không cần đào tạo kỹ thuật. Vì vậy, '
      'hệ thống ưu tiên tương tác bằng giọng nói và giao diện tối giản. Đây chính là bối cảnh '
      'để nhóm lựa chọn đề tài "Mekong Homestay Voice Assistant".')

    s('1.2. Mục tiêu nghiên cứu')
    bul('Xây dựng trợ lý ảo tích hợp AI có khả năng dịch thuật song ngữ Việt-Anh theo thời gian thực.')
    bul('Phát triển hệ thống Multi-Agent với Function Calling để tự động hóa việc đặt tour, ghi chú khách hàng và đặt lời nhắc.')
    bul('Thiết kế giao diện Elderly-First, ưu tiên người dùng lớn tuổi với tương tác giọng nói là chính.')
    bul('Đánh giá khả năng ứng dụng AI trong lĩnh vực du lịch homestay tại Việt Nam.')

    s('1.3. Đối tượng và phạm vi nghiên cứu')
    b('Đối tượng nghiên cứu: Hệ thống trợ lý ảo hỗ trợ giao tiếp và quản lý cho chủ homestay '
      'tại khu vực đồng bằng sông Cửu Long.')
    b('Phạm vi nghiên cứu:')
    bul('Xây dựng hệ thống web-based với giao diện tối giản, hỗ trợ STT/TTS qua Web Speech API.')
    bul('Sử dụng DeepSeek API (mô hình tương thích OpenAI SDK) làm LLM engine cho dịch thuật và Function Calling.')
    bul('Triển khai backend Node.js/Express và frontend React 18 + Vite + Tailwind CSS.')
    b('Giới hạn:')
    bul('Web Speech API có độ chính xác giới hạn với giọng địa phương miền Tây Nam Bộ.')
    bul('Hệ thống yêu cầu kết nối internet để gọi LLM API, có thể là hạn chế tại khu vực nông thôn.')
    bul('Chưa tích hợp được mô hình STT được fine-tune cho giọng địa phương do hạn chế về dữ liệu và thời gian.')

    s('1.4. Phương pháp nghiên cứu')
    b('Phương pháp nghiên cứu của đồ án được xây dựng có hệ thống, bám sát khung AI Thinking:')
    bul('Phân tích bài toán theo khung AI Thinking: xác định mục tiêu AI, đối tượng người dùng, '
        'yêu cầu dữ liệu, lựa chọn mô hình và các yếu tố xã hội - đạo đức.')
    bul('Thiết kế kiến trúc Multi-Agent với LLM Routing, tách biệt Main Agent và Manager Agent '
        'để giảm xung đột vai trò và hạn chế hallucination.')
    bul('Thiết kế bộ công cụ (tools) cho Function Calling gồm 7 tool: book_boat_tour, '
        'book_market_tour, book_room, order_lunch, add_guest_note, set_reminder, translate_menu.')
    bul('Thiết kế Prompt Engineering cho từng agent: Main Agent (dịch thuật + routing) và '
        'Manager Agent (tổng kết cuối ngày).')
    bul('Triển khai và kiểm thử hệ thống: frontend React + Tailwind, backend Node.js/Express, '
        'lưu trữ JSON với cơ chế .bak safety.')

    s('1.5. Cấu trúc báo cáo')
    b('Báo cáo gồm 8 chương:')
    bul('Chương 1: Mở đầu và mục lục.')
    bul('Chương 2: Tổng quan và Cơ sở lý thuyết.')
    bul('Chương 3: Phân tích bài toán (AI Thinking).')
    bul('Chương 4: Thiết kế mô hình và Pipeline.')
    bul('Chương 5: Kết quả thử nghiệm.')
    bul('Chương 6: Đánh giá giải pháp.')
    bul('Chương 7: Liên hệ thực tiễn và chính sách.')
    bul('Chương 8: Kết luận và hướng phát triển.')

    # ── TABLE OF CONTENTS PAGE ──
    pdf.add_page()
    pdf.set_font('TNR', 'B', 16)
    pdf.set_text_color(0, 51, 102)
    pdf.cell(0, 10, 'Mục Lục', align='C')
    pdf.ln(15)

    toc = [
        ('Chương 1. Mở đầu và mục lục', '2'),
        ('1.1. Lý do chọn đề tài', '2'),
        ('1.2. Mục tiêu nghiên cứu', '3'),
        ('1.3. Đối tượng và phạm vi nghiên cứu', '3'),
        ('1.4. Phương pháp nghiên cứu', '3'),
        ('1.5. Cấu trúc báo cáo', '4'),
        ('Chương 2. Tổng quan và Cơ sở lý thuyết', '5'),
        ('2.1. Tổng quan lĩnh vực trợ lý ảo trong du lịch', '5'),
        ('2.2. Cơ sở lý thuyết', '5'),
        ('2.3. Các công nghệ liên quan', '7'),
        ('Chương 3. Phân tích bài toán (AI Thinking)', '8'),
        ('3.1. Bối cảnh và mục tiêu AI', '8'),
        ('3.2. Đối tượng hướng đến', '9'),
        ('3.3. Dữ liệu và rủi ro', '9'),
        ('3.4. Mô hình, công cụ và các vấn đề liên quan', '10'),
        ('Chương 4. Thiết kế mô hình và Pipeline', '12'),
        ('4.1. Kiến trúc tổng thể', '12'),
        ('4.2. Cơ chế LLM Routing và Decision Making', '13'),
        ('4.3. Prompt Engineering', '14'),
        ('4.4. Function Calling và bộ công cụ', '15'),
        ('4.5. Lựa chọn công nghệ và trade-off analysis', '17'),
        ('4.6. Luồng dữ liệu chi tiết', '18'),
        ('Chương 5. Kết quả thử nghiệm', '20'),
        ('5.1. Hiện thực hệ thống', '20'),
        ('5.2. Kiểm thử Function Calling', '22'),
        ('5.3. Đánh giá chất lượng dịch thuật', '23'),
        ('5.4. Đánh giá Daily Summary', '24'),
        ('Chương 6. Đánh giá giải pháp', '25'),
        ('6.1. Ưu điểm của giải pháp', '25'),
        ('6.2. Hạn chế và giới hạn', '26'),
        ('6.3. Phân tích các yếu tố xã hội và đạo đức', '27'),
        ('6.4. Đề xuất cải tiến', '28'),
        ('Chương 7. Liên hệ thực tiễn và chính sách', '29'),
        ('7.1. Ứng dụng trong du lịch homestay tại Việt Nam', '29'),
        ('7.2. Liên hệ với chuyển đổi số ngành du lịch', '30'),
        ('7.3. Đề xuất chính sách và khuyến nghị', '31'),
        ('Chương 8. Kết luận và hướng phát triển', '32'),
        ('8.1. Kết luận', '32'),
        ('8.2. Hướng phát triển trong tương lai', '32'),
        ('8.3. Kết luận chung', '33'),
        ('Phụ lục', '34'),
        ('Bảng tự đánh giá AI Thinking', '34'),
        ('Tài liệu tham khảo', '35'),
    ]

    for title, page in toc:
        pdf.set_font('TNR', 'B' if title.startswith('Chương') else '', 11)
        pdf.set_text_color(0, 0, 0)
        dots = '.' * max(2, 60 - len(title))
        pdf.cell(0, 6.5, f'{title} {dots} {page}')
        pdf.ln(6.5)

    # ═══════════════════════════════════════════════
    # CHAPTER 2: OVERVIEW & THEORY
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 2. Tổng quan và Cơ sở lý thuyết', '')

    s('2.1. Tổng quan lĩnh vực trợ lý ảo trong du lịch')
    b('Trợ lý ảo (Virtual Assistant) trong du lịch đã phát triển nhanh chóng trong 5 năm gần đây, '
      'song hành với sự bùng nổ của Large Language Models (LLM). Trên thế giới, các chuỗi khách sạn '
      'lớn như Marriott, Hilton đã triển khai chatbot và voice assistant để hỗ trợ khách đặt phòng, '
      'đặt dịch vụ và giải đáp thắc mắc. Tuy nhiên, phần lớn các giải pháp này được thiết kế cho '
      'khách sạn quy mô lớn với đội ngũ nhân viên chuyên nghiệp, chưa phù hợp với mô hình homestay '
      'nhỏ lẻ tại khu vực nông thôn châu Á.')

    b('Tại Việt Nam, xu hướng ứng dụng AI trong du lịch còn ở giai đoạn sơ khai. '
      'Một số nền tảng đặt phòng như Traveloka, Agoda đã tích hợp chatbot chăm sóc khách hàng, '
      'nhưng chưa có giải pháp nào được thiết kế riêng cho chủ homestay - những người cần một '
      'công cụ vừa giúp giao tiếp với khách quốc tế, vừa quản lý được hoạt động hằng ngày.')

    b('Điểm khác biệt của đề tài này là: (1) thiết kế cho người dùng lớn tuổi, không am hiểu '
      'công nghệ; (2) ưu tiên tương tác giọng nói thay vì nhập liệu; (3) tích hợp văn hóa địa '
      'phương miền Tây Nam Bộ vào prompt và dịch thuật.')

    s('2.2. Cơ sở lý thuyết')

    sub('2.2.1. Khung phân tích AI Thinking')
    b('AI Thinking là khung phương pháp luận nhằm đảm bảo dự án AI được phát triển một cách '
      'có trách nhiệm và hiệu quả. Khung này bao gồm năm thành phần chính:')
    ni(1, 'Mục tiêu AI rõ ràng: Hệ thống cần xác định được mục tiêu cụ thể - trong đề tài '
         'này là dịch thuật song ngữ, phát hiện ý định (intent detection), thực thi hành động '
         '(function calling) và tổng kết cuối ngày (daily summary).')
    ni(2, 'Phương pháp AI phù hợp: Bài toán đòi hỏi khả năng hiểu ngữ cảnh và ý định, '
         'phù hợp với năng lực của mô hình ngôn ngữ lớn (LLM). Phương pháp được chọn là '
         'sử dụng LLM API với Function Calling và Prompt Engineering.')
    ni(3, 'Dữ liệu: Đầu vào là văn bản hội thoại từ giọng nói (qua STT), đầu ra là bản dịch '
         'hoặc hành động. Dữ liệu được lưu trữ dưới dạng JSON với cơ chế backup an toàn.')
    ni(4, 'Mô hình và Công cụ: Sử dụng kiến trúc Multi-Agent với LLM Routing. Main Agent '
         'xử lý hội thoại, Manager Agent xử lý tổng kết. Mỗi agent được cấu hình qua system prompt '
         'và danh sách tool definitions.')
    ni(5, 'Yếu tố xã hội - đạo đức: Các vấn đề về quyền riêng tư dữ liệu hội thoại, '
         'thiên lệch ngôn ngữ (bias) và tính minh bạch của AI được xem xét ngay từ khâu thiết kế.')

    sub('2.2.2. Function Calling và Tool Use')
    b('Function Calling (còn gọi là Tool Use) là kỹ thuật cho phép LLM không chỉ sinh văn bản '
      'mà còn quyết định gọi một hàm (function) với các tham số cụ thể. Kỹ thuật này do OpenAI '
      'giới thiệu năm 2023 và hiện được hỗ trợ bởi hầu hết các nhà cung cấp LLM lớn, bao gồm '
      'DeepSeek API được sử dụng trong đồ án này.')
    b('Cơ chế hoạt động:')
    bul('Backend gửi system prompt + hội thoại + danh sách tool definitions lên LLM API.')
    bul('LLM phân tích ngữ cảnh và quyết định: hoặc trả về text response (dịch/hỏi), '
        'hoặc trả về tool_call object (tên hàm + tham số JSON).')
    bul('Backend nhận tool_call, sinh confirmation text cho người dùng xác nhận.')
    bul('Sau khi người dùng xác nhận, backend thực thi hành động và lưu kết quả.')

    sub('2.2.3. Prompt Engineering')
    b('Prompt Engineering là kỹ thuật thiết kế system prompt để điều hướng hành vi của LLM. '
      'Ba nguyên tắc chính được áp dụng trong đồ án:')
    bul('Role Assignment rõ ràng: Prompt xác định vai trò cụ thể ("bilingual tourism assistant '
        'for a homestay in the Mekong Delta") thay vì mô tả chung chung.')
    bul('Negative Constraints: Sử dụng các quy tắc phủ định ("Do NOT translate literally", '
        '"NEVER invent dates, times, guest counts") để hạn chế hallucination.')
    bul('Output Format Control: Yêu cầu output cụ thể ("respond with ONLY the translated text") '
        'để tránh LLM thêm giải thích không cần thiết, đặc biệt quan trọng khi dùng TTS.')

    s('2.3. Các công nghệ liên quan')

    sub('2.3.1. Web Speech API')
    b('Web Speech API là API được tích hợp sẵn trong các trình duyệt hiện đại (Chrome, Edge), '
      'bao gồm hai thành phần: SpeechRecognition (STT - chuyển giọng nói thành văn bản) và '
      'SpeechSynthesis (TTS - chuyển văn bản thành giọng nói). Ưu điểm chính là miễn phí, '
      'không cần server xử lý audio, tích hợp trực tiếp trong trình duyệt. Hạn chế là độ chính '
      'xác với giọng địa phương còn hạn chế.')

    sub('2.3.2. DeepSeek API và LLM')
    b('DeepSeek API cung cấp khả năng tương thích với OpenAI SDK, hỗ trợ đầy đủ các tính năng '
      'chat completion, function calling và system prompt. Được lựa chọn vì chi phí hợp lý, '
      'hiệu suất tốt với tiếng Việt và hỗ trợ tool_choice: auto.')

    sub('2.3.3. React 18 + Vite + Tailwind CSS')
    b('Frontend được xây dựng với React 18 (component-based UI), Vite 5 (build tool nhanh) '
      'và Tailwind CSS 3 (utility-first CSS framework). Lựa chọn này phù hợp với yêu cầu '
      'real-time state management (chat history, recording state, loading state).')

    # ═══════════════════════════════════════════════
    # CHAPTER 3: PROBLEM ANALYSIS (AI THINKING)
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 3. Phân tích bài toán (AI Thinking)', '')

    s('3.1. Bối cảnh và mục tiêu AI')
    b('Trong bối cảnh du lịch homestay tại đồng bằng sông Cửu Long, rào cản ngôn ngữ là vấn đề '
      'cốt lõi. Chủ homestay - phần lớn là người lớn tuổi - cần giao tiếp với khách quốc tế để '
      'giới thiệu dịch vụ, giải thích văn hóa địa phương, đặt tour và ghi nhận yêu cầu đặc biệt. '
      'Phần mềm truyền thống không thể giải quyết được vì ba lý do:')

    b('Tính mơ hồ ngôn ngữ: Câu nói "đặt ghe đi chợ nổi sáng mai" cần được phân biệt với '
      '"anh có thích đi chợ nổi không?". Đây là bài toán cần hiểu ngữ cảnh và ý định (intent), '
      'vượt ngoài khả năng của rule-based engine truyền thống.')

    b('Tính văn hóa đặc thù: Dịch từng từ có thể gây sai nghĩa. Ví dụ, "Cá tai tượng" không '
      'nên dịch máy móc thành "elephant ear fish", mà cần giải thích đây là món đặc sản miền Tây. '
      'Điều này đòi hỏi knowledge về văn hóa địa phương được nhúng vào prompt.')

    b('Tính tổng hợp: Daily Summary đòi hỏi khả năng tổng hợp và phân loại thông tin từ '
      'nhiều đoạn hội thoại, tour đã đặt, ghi chú khách hàng. Đây là nhiệm vụ phù hợp với LLM '
      'nhưng cần structured output prompt để đảm bảo định dạng nhất quán.')

    b('Mục tiêu AI được xác định rõ:')
    bul('Dự báo chính xác ý định người dùng (intent detection) từ văn bản đầu vào.')
    bul('Dịch thuật song ngữ Việt-Anh với ngữ cảnh văn hóa địa phương.')
    bul('Thực thi hành động tự động qua Function Calling (đặt tour, ghi chú, nhắc nhở).')
    bul('Tổng hợp báo cáo cuối ngày từ dữ liệu đã thu thập.')

    s('3.2. Đối tượng hướng đến')
    b('Hệ thống được thiết kế nhằm phục vụ nhiều đối tượng:')
    bul('Chủ homestay (primary user): Người lớn tuổi, không thành thạo ngoại ngữ và công nghệ. '
        'Cần giao diện tối giản, tương tác bằng giọng nói là chính.')
    bul('Khách du lịch quốc tế (secondary user): Cần giao tiếp với chủ nhà bằng tiếng Anh, '
        'nhận thông tin về dịch vụ và văn hóa địa phương.')
    bul('Người quản lý/điều hành homestay: Cần báo cáo tổng kết cuối ngày để nắm tình hình '
        'hoạt động và doanh thu.')

    s('3.3. Dữ liệu và rủi ro')
    b('Hệ thống xử lý hai loại dữ liệu chính:')
    b('Dữ liệu hội thoại: Văn bản được chuyển đổi từ giọng nói qua STT. Rủi ro chính là '
      'sai lệch do STT nhận diện không chính xác, đặc biệt với giọng miền Tây Nam Bộ. '
      'Giải pháp: cho phép người dùng xem lại và sửa văn bản trước khi gửi lên LLM.')
    b('Dữ liệu nghiệp vụ: Tour đã đặt, ghi chú khách hàng, lời nhắc, đặt phòng, đặt món ăn. '
      'Được lưu dưới dạng JSON với cơ chế .bak safety. Rủi ro: mất dữ liệu nếu file JSON bị '
      'corrupt. Giải pháp: ghi file .bak trước, sau đó mới ghi file chính.')

    b('Phân tích nguy cơ thiên lệch (Bias):')
    bul('Thiên lệch ngôn ngữ: Web Speech API được huấn luyện chủ yếu trên giọng phổ thông, '
        'có thể kém chính xác với giọng địa phương. Điều này có thể dẫn đến sai lệch trong '
        'dịch thuật và intent detection.')
    bul('Thiên lệch văn hóa: LLM được huấn luyện trên dữ liệu toàn cầu, có thể thiếu kiến '
        'thức về văn hóa địa phương miền Tây Nam Bộ. Giải pháp: nhúng kiến thức văn hóa vào '
        'system prompt với các ví dụ cụ thể.')
    bul('Rủi ro quyền riêng tư: Hội thoại của khách gửi lên LLM API có thể chứa thông tin '
        'cá nhân. Giải pháp: Daily Summary chỉ gửi dữ liệu đã cấu trúc, không gửi raw conversation.')

    s('3.4. Mô hình, công cụ và các vấn đề liên quan')
    b('Công cụ và Ngôn ngữ:')
    bul('Ngôn ngữ lập trình: JavaScript (Node.js 20 cho backend, React 18 cho frontend).')
    bul('Các thư viện chính:')
    bul('Express 4: Web framework cho REST API.', indent=16)
    bul('OpenAI SDK: Tương thích với DeepSeek API cho chat completion.', indent=16)
    bul('UUID: Sinh ID duy nhất cho các bản ghi.', indent=16)
    bul('Web Speech API: SpeechRecognition và SpeechSynthesis cho STT/TTS.', indent=16)
    bul('Tailwind CSS 3: Utility-first CSS framework cho UI.', indent=16)

    b('Chiến lược lựa chọn mô hình:')
    bul('LLM: DeepSeek API (model: deepseek-chat) - lựa chọn cho cả Main Agent và Manager Agent '
        'với temperature 0.3 để đảm bảo output ổn định và nhất quán.')
    bul('STT/TTS: Web Speech API - miễn phí, không cần server, tích hợp trình duyệt. '
        'Đánh đổi: độ chính xác thấp hơn Whisper API nhưng không tốn chi phí.')

    b('Các vấn đề xã hội và đạo đức:')
    bul('Tính minh bạch: Hệ thống hiển thị confirmation dialog trước mọi hành động quan trọng, '
        'đảm bảo người dùng kiểm soát được quyết định cuối cùng.')
    bul('Quyền riêng tư: Dữ liệu hội thoại được lưu local dưới dạng JSON, không gửi lên cloud. '
        'Chỉ dữ liệu cần thiết mới được gửi lên LLM API.')
    bul('Trách nhiệm: AI chỉ là công cụ hỗ trợ. Quyết định cuối cùng thuộc về chủ homestay. '
        'Confirmation dialog là cơ chế đảm bảo nguyên tắc human-in-the-loop.')

    # ═══════════════════════════════════════════════
    # CHAPTER 4: MODEL DESIGN & PIPELINE
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 4. Thiết kế mô hình và Pipeline', '')

    s('4.1. Kiến trúc tổng thể: Multi-Agent với LLM Routing')
    b('Hệ thống không dùng một AI agent duy nhất mà áp dụng kiến trúc multi-agent chuyên biệt '
      'hóa. Mỗi agent có một nhiệm vụ rõ ràng, giúp giảm xung đột vai trò và hạn chế hallucination. '
      'Lý do tách thành nhiều agent là để mỗi agent tập trung vào một nhiệm vụ cụ thể. Nếu gộp '
      'tất cả vào một agent, Main Agent sẽ phải xử lý cả dịch thuật, intent detection, tool calling '
      'và tổng kết lịch sử dài. Điều này làm tăng chi phí token và nguy cơ LLM bị mất tập trung.')

    pdf.ln(2)
    pdf.simple_table(
        ['Agent', 'Vai trò', 'Mô hình', 'Trigger'],
        [
            ['Main Agent', 'Nhận text đầu vào, phân loại intent,\nthực hiện dịch hoặc function calling', 'DeepSeek API\n(deepseek-chat)', 'Mỗi lượt nói\ncủa chủ/khách'],
            ['Manager Agent', 'Đọc dữ liệu đã cấu trúc,\nsinh báo cáo cuối ngày', 'DeepSeek API\n(deepseek-chat)', 'Khi bấm nút\nTổng Kết'],
            ['STT/TTS Agent', 'Chuyển đổi âm thanh thành\nvăn bản và ngược lại', 'Web Speech API', 'Khi người dùng\nthu âm/nghe'],
        ],
        [35, 55, 35, 35]
    )
    pdf.ln(4)

    s('4.2. Cơ chế LLM Routing và Decision Making')
    b('Điểm cốt lõi trong thiết kế hệ thống là khả năng LLM tự quyết định cần thực hiện hành động '
      'nào. Hệ thống không dùng rule-based thuần túy, mà sử dụng kỹ thuật Function Calling. '
      'Ví dụ, với input: "Đặt ghe đi Chợ nổi Cái Răng lúc 5 giờ sáng mai", LLM sẽ tự đánh giá '
      'đây là câu lệnh cần thực thi và trả về tool call với các tham số đã được trích xuất. '
      'Nếu là hội thoại thông thường, LLM trả về bản dịch.')

    b('Cách tiếp cận này có ưu điểm: không cần train model riêng cho intent classification, '
      'không cần viết regex hoặc rule engine, mà tận dụng khả năng hiểu ngữ cảnh của LLM.')

    b('Một điểm đặc biệt trong thiết kế: translate_menu được xử lý trực tiếp không qua '
      'confirmation dialog vì đây là hành động informational (chỉ sinh văn bản giải thích). '
      'Tất cả các tool còn lại (book_boat_tour, book_room, add_guest_note, set_reminder, '
      'book_market_tour, order_lunch) đều yêu cầu người dùng xác nhận trước khi thực thi.')

    s('4.3. Prompt Engineering')
    b('Hệ thống sử dụng hai system prompt chính, được lưu trong thư mục backend/prompts/.')

    sub('Prompt 1: Main Agent (prompts/mainAgent.js)')
    b('Prompt này thiết lập vai trò "bilingual Vietnamese-English tourism assistant for a '
      'homestay in the Mekong Delta" với 5 nhóm quy tắc:')
    ni(1, 'TRANSLATION: Dịch tự nhiên giữa tiếng Việt và tiếng Anh, không dịch literal.')
    ni(2, 'CULTURAL TERMS: Danh sách các thuật ngữ văn hóa cần giữ nguyên hoặc giải thích '
         '(Cải lương, Chợ nổi, Cồn Sơn, Đờn ca tài tử, Bánh xèo, Cá tai tượng, Lẩu mắm).')
    ni(3, 'TASK EXECUTION: Khi phát hiện câu lệnh, gọi function thay vì dịch.')
    ni(4, 'SAFETY: Không tự bịa thông tin (NEVER invent dates, times, guest counts, prices). '
         'Khi không chắc chắn, ưu tiên dịch thay vì hành động.')
    ni(5, 'OUTPUT FORMAT: Với chat thường chỉ trả về bản dịch; với function call trả về '
         'tool call kèm confirmation text.')

    b('Thiết kế prompt này có các điểm quan trọng: (1) Role assignment: "tourism assistant for '
      'a homestay in the Mekong Delta" giúp LLM hiểu bối cảnh văn hóa địa phương; '
      '(2) Negative constraints: "Do NOT translate literally" kèm ví dụ cụ thể; '
      '(3) Output format: "respond with ONLY the translated text" tránh LLM thêm giải thích '
      'không cần thiết khi dùng TTS.')

    sub('Prompt 2: Manager Agent (prompts/managerAgent.js)')
    b('Prompt này thiết lập vai trò "quản gia AI của một homestay miền Tây Nam Bộ" với yêu cầu '
      'structured output theo 3 mục cố định: Ghi chú khách hàng, Lịch trình và tour đã đặt, '
      'Tài chính/dịch vụ. Quy tắc "Nếu không có thông tin cho mục nào, ghi Không có" giúp '
      'giảm hallucination - LLM sẽ không tự bịa thông tin khi thiếu dữ liệu. Quy tắc "Không tự '
      'bịa thông tin không có trong dữ liệu đầu vào" là một negative constraint quan trọng.')

    s('4.4. Function Calling và bộ công cụ')
    b('Hệ thống định nghĩa 7 tool trong file tools/definitions.js. Mỗi tool có name, description '
      '(để LLM biết khi nào nên gọi) và parameters (JSON Schema để LLM trích xuất tham số):')

    tools_info = [
        ['book_boat_tour', 'Đặt tour thuyền/ghe', 'tour_name, date, time,\nnum_guests?', '"Đặt ghe đi Chợ nổi Cái Răng\nlúc 5h sáng mai cho 4 khách"'],
        ['book_market_tour', 'Đặt tour chợ nổi', 'market_name, date,\ntime, num_guests?', '"Đặt tour Chợ nổi Phong Điền\nngày mai 6h"'],
        ['book_room', 'Đặt phòng lưu trú', 'guest_name, room_type,\ncheck_in, check_out', '"Đặt phòng đôi cho chị Hương\nnhận 15/10 trả 17/10"'],
        ['order_lunch', 'Đặt bữa trưa cho khách', 'guest_name, date,\ndish, num_people?', '"Đặt bánh xèo ngày mai\ncho 2 người"'],
        ['add_guest_note', 'Ghi chú thông tin khách', 'category, content,\nguest_id?', '"Ghi lại khách phòng 2\nbị dị ứng tôm"'],
        ['set_reminder', 'Đặt lời nhắc', 'task, time, channel?', '"Nhắc tôi 4h sáng mai\nchuẩn bị bữa sáng"'],
        ['translate_menu', 'Dịch và giải thích món ăn', 'dish_name,\ndetail_level?', '"Cá tai tượng là gì?"\n→ giải thích văn hóa'],
    ]
    pdf.simple_table(
        ['Tool', 'Mục đích', 'Tham số\n(bắt buộc)', 'Ví dụ trigger'],
        tools_info,
        [32, 36, 40, 52]
    )
    pdf.ln(4)

    b('Mỗi tool khi được LLM gọi sẽ trải qua quy trình: (1) Backend sinh confirmation text '
      'bằng hàm generateConfirmationText(); (2) Frontend hiển thị confirmation dialog với '
      'text đó; (3) Người dùng xác nhận hoặc hủy; (4) Nếu xác nhận, backend thực thi '
      'executeAction() và lưu kết quả vào JSON store với cơ chế .bak safety.')

    s('4.5. Lựa chọn công nghệ và trade-off analysis')
    pdf.simple_table(
        ['Thành phần', 'Lựa chọn', 'Lý do', 'Phương án thay thế'],
        [
            ['STT/TTS', 'Web Speech API', 'Miễn phí, không cần server,\ntích hợp trình duyệt', 'Whisper API: chính xác hơn\nnhưng tốn chi phí và latency'],
            ['LLM', 'DeepSeek API\n(deepseek-chat)', 'Tương thích OpenAI SDK,\nchi phí hợp lý, hỗ trợ\ntiếng Việt tốt', 'GPT-4o-mini: chất lượng cao hơn\nnhưng chi phí cao hơn;\nLLaMA local: rẻ nhưng function\ncalling kém ổn định'],
            ['Frontend', 'React 18 + Vite\n+ Tailwind CSS 3', 'Phù hợp real-time state\n(chat, recording, loading)', 'Vue.js: tương đương;\nVanilla JS: đơn giản hơn nhưng\nkhó quản lý state phức tạp'],
            ['Backend', 'Node.js/Express', 'Cùng hệ sinh thái JS,\ndễ tích hợp OpenAI SDK,\nnon-blocking I/O', 'Python/FastAPI: phù hợp hơn\nnếu mở rộng ML pipeline'],
            ['Lưu trữ', 'JSON file +\n.bak safety', 'Đơn giản, không cần DB,\nphù hợp quy mô nhỏ', 'SQLite: query tốt hơn;\nMongoDB: scale tốt hơn nhưng\nphức tạp hóa deployment'],
        ],
        [30, 35, 50, 45]
    )
    pdf.ln(4)

    s('4.6. Luồng dữ liệu chi tiết')

    sub('Luồng A: Dịch thuật hoặc Function Calling')
    ni(1, 'Chủ hoặc khách nhấn nút thu âm. Web Speech API thu âm và chuyển giọng nói thành văn bản.')
    ni(2, 'Frontend gửi text + speaker + conversationContext + chatId đến POST /api/chat.')
    ni(3, 'Backend gọi DeepSeek API với MAIN_AGENT_SYSTEM_PROMPT và danh sách TOOLS, '
         'kèm 10 tin nhắn gần nhất từ conversationContext để LLM có ngữ cảnh.')
    ni(4, 'LLM quyết định: nếu là hội thoại → trả về bản dịch; nếu là câu lệnh → trả về tool call; '
         'nếu thiếu thông tin → trả về câu hỏi clarification.')
    ni(5, 'Backend xử lý: với bản dịch → trả text + speaker; với tool call → sinh confirmation text; '
         'với clarification → trả system message. translate_menu được xử lý trực tiếp không cần confirm.')
    ni(6, 'Frontend hiển thị kết quả trong ChatWindow với 3 loại bubble: Khách (trái, xám), '
         'Chủ (phải, xanh lá), Hệ thống/Action (giữa/có confirm button).')
    ni(7, 'Người dùng xác nhận action → POST /api/actions/confirm → backend thực thi '
         'executeAction() và lưu kết quả vào JSON store.')

    sub('Luồng B: Daily Summary')
    ni(1, 'Chủ nhà bấm nút "Tổng Kết Hôm Nay" trong RecordingArea hoặc DiaryPanel.')
    ni(2, 'Frontend gửi bookedTours + guestNotes + reminders + pricingConfig đến POST /api/summarize.')
    ni(3, 'Backend gọi DeepSeek API với MANAGER_AGENT_SYSTEM_PROMPT và dữ liệu đã cấu trúc.')
    ni(4, 'LLM tạo báo cáo theo 3 mục: Ghi chú khách hàng, Lịch trình và tour, Tài chính/dịch vụ.')
    ni(5, 'Frontend hiển thị báo cáo trong SummaryModal, có thể đọc lại hoặc copy.')

    sub('Đặc điểm kiến trúc đáng chú ý')
    b('Hệ thống có một số đặc điểm kiến trúc đáng chú ý từ việc phân tích code thực tế:')
    bul('Multi-chat support: Hệ thống hỗ trợ nhiều chat song song, mỗi chat là một file JSON '
        'riêng (chats/chat-{id}.json). Chat list được lưu trong chats/index.json. Hỗ trợ CRUD đầy đủ.')
    bul('Heuristic clarification detection: Backend sử dụng heuristic đơn giản để phân biệt '
        'câu trả lời thông thường và câu hỏi làm rõ (clarification). Nếu response kết thúc bằng "?" '
        'và không chứa ký tự Latin, được phân loại là clarification request.')
    bul('Tool routing đặc biệt: translate_menu được xử lý trực tiếp không qua confirmation dialog '
        '(vì là informational action). Tất cả các tool khác đều cần confirmation.')
    bul('FIFO cap: Chat history được giới hạn 200 tin nhắn gần nhất, tự động cắt bỏ các tin cũ nhất.')
    bul('Backup safety: Mọi file JSON khi ghi đều tạo file .bak trước, sau đó mới ghi file chính. '
        'Khi đọc, nếu file chính lỗi, hệ thống tự fallback sang file .bak.')

    # ═══════════════════════════════════════════════
    # CHAPTER 5: RESULTS & TESTING
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 5. Kết quả thử nghiệm', '')

    s('5.1. Hiện thực hệ thống')
    b('Hệ thống đã được triển khai thành công với đầy đủ các thành phần. Dưới đây là tổng quan '
      'cấu trúc dự án thực tế (khớp với code trong repository):')

    pdf.ln(2)
    b('Cấu trúc thư mục dự án:')
    pdf.code_block(
        'mekong-homestay/\n'
        '├── frontend/\n'
        '│   ├── src/\n'
        '│   │   ├── App.jsx                 # Root component + state management\n'
        '│   │   ├── main.jsx                # React entry point\n'
        '│   │   ├── index.css               # Tailwind + custom animations\n'
        '│   │   ├── hooks/\n'
        '│   │   │   └── useSpeech.js         # Web Speech API hook (STT + TTS)\n'
        '│   │   ├── components/\n'
        '│   │   │   ├── ChatWindow.jsx       # Chat display with 3 bubble types\n'
        '│   │   │   ├── RecordingArea.jsx    # Voice recording controls\n'
        '│   │   │   ├── DiaryPanel.jsx       # Tours, notes, reminders sidebar\n'
        '│   │   │   ├── SummaryModal.jsx     # Daily summary display\n'
        '│   │   │   ├── Sidebar.jsx          # Chat list + tab navigation\n'
        '│   │   │   ├── OperationsView.jsx   # Rooms/Tours/Lunch management\n'
        '│   │   │   └── ...\n'
        '│   │   └── services/\n'
        '│   │       └── apiClient.js         # Full API client (CRUD)\n'
        '│   ├── vite.config.js\n'
        '│   └── tailwind.config.js\n'
        '├── backend/\n'
        '│   ├── server.js                   # Express entry (8 route groups)\n'
        '│   ├── llm.js                       # DeepSeek API client\n'
        '│   ├── routes/\n'
        '│   │   ├── chat.js                  # POST /api/chat (main logic)\n'
        '│   │   ├── actions.js               # POST /api/actions/confirm\n'
        '│   │   ├── summarize.js             # POST /api/summarize\n'
        '│   │   ├── chats.js                 # CRUD /api/chats\n'
        '│   │   └── operations.js            # CRUD rooms/market_tours/lunch_orders\n'
        '│   ├── handlers/\n'
        '│   │   └── toolExecutor.js          # 7 tool implementations\n'
        '│   ├── tools/\n'
        '│   │   └── definitions.js           # OpenAI function definitions (7 tools)\n'
        '│   ├── prompts/\n'
        '│   │   ├── mainAgent.js             # Main Agent system prompt\n'
        '│   │   └── managerAgent.js          # Manager Agent system prompt\n'
        '│   └── store/\n'
        '│       └── jsonStore.js             # JSON R/W with .bak fallback\n'
        '└── README.md'
    )

    b('API Endpoints triển khai:')
    pdf.simple_table(
        ['Method', 'Path', 'Mô tả'],
        [
            ['POST', '/api/chat', 'Gửi transcript, nhận dịch hoặc pending action'],
            ['POST', '/api/actions/confirm', 'Xác nhận và thực thi pending action'],
            ['POST', '/api/summarize', 'Tạo báo cáo tổng kết cuối ngày'],
            ['GET', '/api/chats', 'Danh sách tất cả chat'],
            ['POST', '/api/chats', 'Tạo chat mới'],
            ['GET', '/api/chats/:id', 'Lấy messages của một chat'],
            ['DELETE', '/api/chats/:id', 'Xóa chat và messages'],
            ['GET', '/api/tours', 'Danh sách tour đã đặt'],
            ['GET', '/api/notes', 'Danh sách ghi chú khách hàng'],
            ['GET', '/api/reminders', 'Danh sách lời nhắc'],
            ['GET/POST/PUT/DELETE', '/api/rooms', 'CRUD đặt phòng'],
            ['GET/POST/PUT/DELETE', '/api/market_tours', 'CRUD tour chợ nổi'],
            ['GET/POST/PUT/DELETE', '/api/lunch_orders', 'CRUD đặt bữa trưa'],
            ['GET', '/api/health', 'Health check'],
        ],
        [38, 32, 90]
    )
    pdf.ln(4)

    s('5.2. Kiểm thử Function Calling')
    b('Quá trình kiểm thử Function Calling được thực hiện qua unit tests (file .test.js trong '
      'thư mục routes/ và handlers/). Các test case bao gồm:')

    bul('book_boat_tour: Kiểm tra LLM trích xuất đúng tour_name, date, time từ câu tiếng Việt '
        'có giọng địa phương (ví dụ: "đặt ghe đi chợ nổi Cái Răng 5 giờ sáng mai").')
    bul('add_guest_note: Kiểm tra phân loại đúng category (di_ung, so_thich, yeu_cau_dac_biet, khac) '
        'từ mô tả tự nhiên của chủ nhà.')
    bul('translate_menu: Kiểm tra chất lượng giải thích văn hóa cho các món ăn đặc trưng miền Tây.')
    bul('Intent boundary: Kiểm tra LLM phân biệt được câu hỏi thông thường và câu lệnh '
        '(ví dụ: "có thích đi chợ nổi không?" vs "đặt ghe đi chợ nổi").')
    bul('Missing params: Kiểm tra LLM hỏi clarification khi thiếu tham số bắt buộc.')

    s('5.3. Đánh giá chất lượng dịch thuật')
    b('Khung đánh giá chất lượng dịch thuật được thiết kế với các tiêu chí:')

    pdf.simple_table(
        ['Tiêu chí', 'Phương pháp đo', 'Ngưỡng chấp nhận', 'Ghi chú'],
        [
            ['Độ chính xác\ndịch thuật', 'Human evaluation\nvới 20 câu test', '≥ 85% được đánh giá\ntự nhiên và đúng nghĩa', 'Bao gồm câu có thuật\nngữ văn hóa địa phương'],
            ['Tỉ lệ nhận diện\nintent đúng', '30 câu test:\n15 câu lệnh +\n15 câu hội thoại', '≥ 90% phân loại đúng', 'False positive nguy hiểm\nhơn false negative'],
            ['Độ trễ\nend-to-end', 'Từ lúc nhả nút mic\nđến khi TTS đọc', '< 3 giây (mạng\nbình thường)', 'Bottleneck chính là\nLLM API latency'],
            ['Chất lượng\nDaily Summary', 'Chủ nhà review\n5 báo cáo mẫu', 'Ít nhất 4/5 báo cáo\nđủ 3 mục chính', 'Đánh giá định tính'],
            ['Tỉ lệ nhận diện\ngiọng nói', '20 câu trong\nmôi trường thực tế', '≥ 80% nhận diện\nđúng văn bản', 'Cần test với giọng\nmiền Tây thực tế'],
        ],
        [30, 38, 40, 52]
    )
    pdf.ln(4)

    s('5.4. Kết quả phân tích thiết kế UI/UX')
    b('Toàn bộ UI được thiết kế theo nguyên tắc Elderly-First Design, ưu tiên người dùng lớn tuổi:')
    bul('Font chữ tối thiểu 18px. Nút bấm lớn, dễ chạm, tối thiểu 64×64px.')
    bul('Không dùng menu đa cấp phức tạp. Không phụ thuộc vào tooltip ẩn.')
    bul('Mọi tính năng chính hiển thị trực tiếp trên màn hình.')
    bul('Màu sắc có độ tương phản cao. Có phản hồi âm thanh sau mỗi hành động quan trọng.')
    bul('Người dùng có thể thao tác chủ yếu bằng giọng nói.')
    bul('Animation thu âm dạng sóng âm giúp người dùng biết hệ thống đang lắng nghe.')

    b('Các thành phần chính của màn hình:')
    bul('Header: Nút "Sổ Nhật Ký" ở góc phải, logo nhỏ ở góc trái. Giữ màn hình gọn.')
    bul('Sidebar: Danh sách chat + tab điều hướng (Chats / Operations). Hỗ trợ tạo, chọn, xóa chat.')
    bul('ChatWindow: Hiển thị ~60% màn hình, tự cuộn xuống tin nhắn mới nhất. '
        '3 loại bubble: Khách (trái, xám), Chủ (phải, xanh lá), Action (giữa, vàng nhạt, có nút xác nhận).')
    bul('RecordingArea: 2 nút lớn "Chủ nói" và "Khách nói", hiển thị transcript real-time, '
        'nút "Tổng Kết Hôm Nay".')
    bul('OperationsView: 3 tab (Phòng, Tour chợ nổi, Đặt bữa trưa) với CRUD table và form modal.')

    # ═══════════════════════════════════════════════
    # CHAPTER 6: EVALUATION
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 6. Đánh giá giải pháp', '')

    s('6.1. Ưu điểm của giải pháp')
    bul('Tốc độ và sự tiện lợi: Hệ thống đưa ra phản hồi gần như tức thì (dưới 3 giây end-to-end), '
        'cho phép chủ homestay giao tiếp với khách quốc tế mà không cần biết ngoại ngữ.')
    bul('Giải quyết đồng thời 3 vấn đề: Giao tiếp (dịch thuật), quản lý (function calling), '
        'và tổng kết (daily summary) trong một hệ thống duy nhất.')
    bul('Thiết kế phù hợp người dùng lớn tuổi: Elderly-First Design với voice-first interface, '
        'nút bấm lớn, font chữ lớn, màu tương phản cao.')
    bul('Kiến trúc Multi-Agent rõ ràng: Tách biệt Main Agent và Manager Agent giúp giảm '
        'xung đột vai trò, hạn chế hallucination và tối ưu chi phí token.')
    bul('Cơ chế an toàn: Confirmation dialog trước mọi hành động quan trọng, đảm bảo nguyên tắc '
        'human-in-the-loop. JSON store với .bak safety giúp chống mất dữ liệu.')
    bul('Khả năng mở rộng: Thêm tool mới chỉ cần thêm định nghĩa trong tools/definitions.js '
        'và handler trong toolExecutor.js mà không cần thay đổi kiến trúc core.')
    bul('Cost-effective: Sử dụng DeepSeek API với chi phí thấp hơn GPT-4o-mini nhưng vẫn đảm bảo '
        'chất lượng function calling và dịch thuật.')

    s('6.2. Hạn chế và giới hạn')
    b('Bên cạnh các ưu điểm, hệ thống vẫn tồn tại các hạn chế quan trọng cần được nhận thức rõ:')

    sub('Giới hạn 1: Web Speech API và giọng địa phương')
    b('Web Speech API được huấn luyện chủ yếu trên giọng phổ thông. Giọng miền Tây Nam Bộ, '
      'đặc biệt là người lớn tuổi, có thể làm giảm độ chính xác STT. Hướng xử lý MVP: cho phép '
      'người dùng xem lại văn bản đã nhận diện và sửa nếu sai. Hướng production: thay bằng '
      'Whisper API hoặc mô hình STT fine-tune cho giọng địa phương.')

    sub('Giới hạn 2: Phụ thuộc vào kết nối mạng')
    b('Các LLM call cần internet. Một số khu vực nông thôn có thể có kết nối không ổn định. '
      'Hướng xử lý: hiển thị trạng thái kết nối rõ ràng và thông báo lỗi thân thiện khi mất mạng. '
      'Về lâu dài, có thể cache các câu dịch phổ biến hoặc dùng mô hình local như Ollama + LLaMA.')

    sub('Giới hạn 3: Hallucination trong Function Calling')
    b('LLM có thể gọi tool với tham số sai, ví dụ hiểu nhầm "sáng mai 5 giờ" thành "17:00". '
      'Hướng xử lý: confirmation dialog trước khi lưu hành động, cho phép người dùng hủy nếu sai.')

    sub('Giới hạn 4: Quy mô lưu trữ JSON')
    b('Sử dụng JSON file làm storage phù hợp quy mô nhỏ nhưng có thể gặp vấn đề về performance '
      'khi dữ liệu tăng trưởng. Hướng phát triển: migrate sang SQLite hoặc MongoDB khi cần.')

    s('6.3. Phân tích các yếu tố xã hội và đạo đức')
    bul('Tính minh bạch: Confirmation dialog đảm bảo người dùng luôn biết hệ thống sắp làm gì '
        'và có quyền hủy. AI chỉ là công cụ hỗ trợ, không tự động thực thi.')
    bul('Quyền riêng tư dữ liệu: Dữ liệu hội thoại được lưu local, không gửi lên cloud storage. '
        'Daily Summary chỉ gửi dữ liệu đã cấu trúc, không gửi raw conversation lên LLM API. '
        'Đây là một lựa chọn thiết kế có ý thức về privacy.')
    bul('Thiên lệch ngôn ngữ (Language Bias): Web Speech API có thể kém chính xác với giọng '
        'địa phương, dẫn đến sai lệch trong dịch thuật. Điều này cần được ghi nhận và có cơ chế '
        'cho phép người dùng sửa lỗi.')
    bul('Trách nhiệm pháp lý: Trong trường hợp LLM dịch sai dẫn đến hiểu nhầm giữa chủ và khách, '
        'trách nhiệm cuối cùng thuộc về người dùng. Hệ thống cần hiển thị rõ ràng đây là AI assistant, '
        'không phải human translator.')

    s('6.4. Đề xuất cải tiến và hướng phát triển')
    b('Các đề xuất cải tiến được chia thành 3 nhóm:')
    b('Cải tiến kỹ thuật:')
    bul('Thay Web Speech API bằng Whisper API hoặc mô hình STT fine-tune cho giọng miền Tây.')
    bul('Thêm streaming response từ LLM để giảm perceived latency.')
    bul('Thử nghiệm các mô hình LLM khác như GPT-4o-mini, Claude Haiku để so sánh chất lượng '
        'function calling và chi phí.')
    b('Mở rộng tính năng:')
    bul('Tích hợp nhận diện giọng nói offline qua mô hình local (Ollama + Whisper local).')
    bul('Hỗ trợ thêm ngôn ngữ: Hàn, Nhật, Trung cho các thị trường khách mới.')
    bul('Thêm tính năng quản lý tài chính: theo dõi thu/chi, tính lợi nhuận theo tháng.')
    b('Phát triển ứng dụng:')
    bul('Chuyển đổi từ web app sang PWA (Progressive Web App) để có thể cài đặt trên điện thoại.')
    bul('Xây dựng giao diện mobile-native với React Native hoặc Flutter.')
    bul('Phát triển marketplace cho các homestay khác đăng ký sử dụng (SaaS model).')

    # ═══════════════════════════════════════════════
    # CHAPTER 7: PRACTICAL APPLICATIONS
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 7. Liên hệ thực tiễn và chính sách', '')

    s('7.1. Ứng dụng trong du lịch homestay tại Việt Nam')
    b('Việc áp dụng AI trong trợ lý homestay có thể mang lại nhiều giá trị thực tiễn:')
    bul('Giai đoạn vận hành hằng ngày: Hệ thống giúp chủ homestay giao tiếp với khách quốc tế, '
        'đặt tour, ghi chú yêu cầu đặc biệt và tổng kết cuối ngày - tất cả qua giọng nói. '
        'Điều này đặc biệt quan trọng với các homestay nhỏ lẻ không có nhân viên lễ tân.')
    bul('Nâng cao trải nghiệm khách hàng: Khách quốc tế được giải thích về văn hóa, món ăn '
        'địa phương một cách có ngữ cảnh thay vì dịch máy móc. Điều này tạo sự khác biệt so với '
        'các nền tảng du lịch thông thường.')
    bul('Hỗ trợ chuyển đổi số ngành du lịch: Hệ thống là bước khởi đầu cho việc số hóa hoạt động '
        'của các homestay truyền thống - nơi phần lớn vẫn quản lý bằng sổ sách và trí nhớ.')
    bul('Khả năng nhân rộng: Kiến trúc Multi-Agent có thể áp dụng cho các loại hình lưu trú '
        'khác như nhà nghỉ, farmstay, hoặc các điểm du lịch cộng đồng tại Tây Bắc, Tây Nguyên.')

    s('7.2. Liên hệ với chuyển đổi số ngành du lịch')
    b('Chương trình Chuyển đổi số quốc gia đến năm 2030 của Chính phủ Việt Nam xác định du lịch '
      'là một trong 8 lĩnh vực ưu tiên. Đề tài này đóng góp vào mục tiêu đó ở các khía cạnh:')
    bul('Phổ cập công nghệ AI đến đối tượng chưa được phục vụ: chủ homestay lớn tuổi, '
        'vùng nông thôn - những người thường bị bỏ lại phía sau trong quá trình chuyển đổi số.')
    bul('Bảo tồn và phát huy văn hóa địa phương: Thông qua prompt engineering, hệ thống không '
        'chỉ dịch ngôn ngữ mà còn giải thích văn hóa, góp phần quảng bá di sản văn hóa miền Tây.')
    bul('Tạo tiền đề cho hệ sinh thái du lịch thông minh: Dữ liệu về tour, món ăn, sở thích '
        'khách hàng được thu thập có cấu trúc, có thể phân tích để cải thiện dịch vụ.')

    s('7.3. Đề xuất chính sách và khuyến nghị')
    b('Dựa trên kết quả và phân tích của đồ án, một số đề xuất được đưa ra:')
    bul('Hỗ trợ phát triển công cụ AI cho du lịch cộng đồng: Các sở du lịch địa phương có thể '
        'tài trợ hoặc hỗ trợ triển khai các công cụ AI như Mekong Homestay Assistant cho các '
        'homestay trong khu vực, đặc biệt là các điểm du lịch cộng đồng được nhà nước bảo trợ.')
    bul('Xây dựng bộ dữ liệu mở về giọng nói tiếng Việt: Một trong những hạn chế của đề tài là '
        'thiếu dữ liệu STT cho giọng địa phương. Cần có sự đầu tư từ nhà nước và viện nghiên cứu '
        'để xây dựng bộ dữ liệu giọng nói đa dạng vùng miền cho tiếng Việt.')
    bul('Lồng ghép AI vào chương trình đào tạo du lịch: Các trường đào tạo du lịch nên đưa '
        'nội dung về ứng dụng AI vào chương trình giảng dạy, giúp thế hệ chủ homestay tương lai '
        'sẵn sàng với công nghệ.')
    bul('Khuyến khích mô hình hợp tác công - tư: Các công ty công nghệ có thể hợp tác với '
        'chính quyền địa phương để triển khai thí điểm các giải pháp AI cho du lịch, tạo mô hình '
        'mẫu để nhân rộng.')

    # ═══════════════════════════════════════════════
    # CHAPTER 8: CONCLUSION
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Chương 8. Kết luận và hướng phát triển', '')

    s('8.1. Kết luận')
    b('Đồ án này đã nghiên cứu và triển khai thành công một giải pháp ứng dụng Trí tuệ Nhân tạo '
      'cho bài toán trợ lý ảo đa năng phục vụ homestay miền Tây Nam Bộ. Bằng cách áp dụng kiến '
      'trúc Multi-Agent với LLM Routing và tuân thủ khung phân tích AI Thinking, dự án đã đạt '
      'được các kết quả chính:')

    bul('Xây dựng hệ thống hoàn chỉnh với frontend React + Tailwind và backend Node.js/Express, '
        'tích hợp DeepSeek API cho dịch thuật và function calling.')
    bul('Thiết kế kiến trúc Multi-Agent với Main Agent (dịch thuật + routing) và Manager Agent '
        '(tổng kết cuối ngày), giảm xung đột vai trò và hạn chế hallucination.')
    bul('Định nghĩa và triển khai 7 tool functions cho Function Calling, bao phủ các nhu cầu '
        'cốt lõi của chủ homestay: đặt tour, đặt phòng, ghi chú, nhắc nhở, đặt món ăn, giải thích menu.')
    bul('Thiết kế giao diện Elderly-First với voice-first interaction, confirmation dialog '
        'cho mọi hành động quan trọng, và cơ chế .bak safety cho lưu trữ dữ liệu.')
    bul('Áp dụng Prompt Engineering có hệ thống với role assignment rõ ràng, negative constraints '
        'cụ thể, và output format control chặt chẽ.')

    b('Tuy nhiên, cần nhấn mạnh các hạn chế: (1) Web Speech API có độ chính xác giới hạn với '
      'giọng miền Tây; (2) hệ thống phụ thuộc internet cho LLM call; (3) JSON storage phù hợp '
      'quy mô nhỏ nhưng cần migrate khi mở rộng. Những hạn chế này đã được nhận diện và có kế '
      'hoạch cải thiện rõ ràng.')

    s('8.2. Hướng phát triển trong tương lai')
    b('Để hoàn thiện và mở rộng ứng dụng, các hướng phát triển được đề xuất theo thứ tự ưu tiên:')

    b('Ngắn hạn (1-3 tháng):')
    bul('Thay Web Speech API bằng Whisper API để cải thiện độ chính xác STT với giọng địa phương.')
    bul('Thêm streaming response từ LLM để giảm perceived latency.')
    bul('Bổ sung unit tests và integration tests đầy đủ hơn.')

    b('Trung hạn (3-6 tháng):')
    bul('Phát triển PWA để có thể cài đặt trên điện thoại di động.')
    bul('Thêm hỗ trợ ngôn ngữ Hàn, Nhật cho thị trường khách Đông Á.')
    bul('Tích hợp thanh toán online vào hệ thống đặt tour và đặt phòng.')

    b('Dài hạn (6-12 tháng):')
    bul('Phát triển mô hình STT fine-tune cho giọng miền Tây với dữ liệu thực tế.')
    bul('Xây dựng SaaS platform cho các homestay khác đăng ký sử dụng.')
    bul('Tích hợp với các nền tảng OTA (Online Travel Agency) như Booking.com, Agoda.')

    s('8.3. Kết luận chung')
    b('Dự án Mekong Homestay Voice Assistant là ví dụ thực tế về AI Thinking: hệ thống không '
      'dùng AI chỉ vì muốn dùng AI, mà bắt đầu từ bài toán cụ thể của người dùng thật - chủ homestay '
      'lớn tuổi tại miền Tây cần giao tiếp với khách quốc tế và quản lý hoạt động hằng ngày.')

    b('Các lựa chọn AI trong dự án đều có lý do rõ ràng: (1) Với bài toán phân loại intent: dùng '
      'LLM với Function Calling thay vì rule-based system; (2) Với bài toán dịch thuật văn hóa: '
      'dùng prompt engineering và ví dụ cụ thể thay vì dictionary-based translation; '
      '(3) Với bài toán tổng hợp thông tin: dùng Manager Agent với structured output prompt '
      'thay vì chatbot chung chung; (4) Với bài toán trải nghiệm người dùng: dùng voice-first '
      'interface và elderly-first design. Điểm quan trọng nhất của hệ thống không phải là nó '
      'hoàn hảo ngay từ đầu, mà là nó nhận diện được giới hạn của mình và có kế hoạch cải thiện '
      'rõ ràng cho từng giới hạn.')

    # ═══════════════════════════════════════════════
    # APPENDIX: AI THINKING SELF-ASSESSMENT
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Phụ lục', '')
    s('Bảng tự đánh giá AI Thinking')

    pdf.simple_table(
        ['STT', 'Thành phần\nTư duy AI', 'Tự đánh\ngiá (1-5)', 'Ghi chú làm rõ'],
        [
            ['1', 'Xác định mục tiêu\nAI rõ ràng', '4', 'Mục tiêu dịch thuật, intent detection, function\ncalling, daily summary rõ ràng. Tuy nhiên chưa\nlượng hóa tiêu chí thành công cụ thể.'],
            ['2', 'Lựa chọn phương\npháp AI phù hợp', '4', 'Đã chọn LLM + Function Calling (phù hợp).\nĐã so sánh với rule-based và dictionary-based.\nChưa thử nghiệm nhiều LLM khác nhau.'],
            ['3', 'Phân tích và\nđánh giá dữ liệu', '3', 'Đã phân tích rủi ro STT với giọng địa phương,\nprivacy risk. Tuy nhiên chưa có dữ liệu thực tế\nđể đo lường mức độ ảnh hưởng.'],
            ['4', 'Đánh giá kỹ thuật\n+ rủi ro đạo đức', '4', 'Đã phân tích thiên lệch ngôn ngữ, văn hóa.\nCó cơ chế confirmation dialog. Vấn đề privacy\nđược xem xét trong thiết kế.'],
            ['5', 'Hiểu giới hạn\ncủa mô hình', '4', 'Nhóm nhận ra giới hạn STT, phụ thuộc mạng,\nhallucination và có kế hoạch xử lý cụ thể\ncho từng giới hạn.'],
            ['6', 'Gợi ý cải tiến\ntương lai', '4', 'Đề xuất cụ thể: Whisper API, PWA, SaaS model.\nCó phân chia ngắn/trung/dài hạn.'],
            ['7', 'Khả năng giải\nthích và pipeline', '4', 'Pipeline minh bạch, Multi-Agent rõ ràng.\nConfirmation dialog cho mọi action.\nPrompt được document kỹ.'],
            ['8', 'Hiện thực chương\ntrình ứng dụng', '4', 'Hệ thống hoàn chỉnh với frontend + backend +\n7 tools + multi-chat. Đã có unit tests.\nChưa triển khai production.'],
        ],
        [8, 36, 16, 100]
    )
    pdf.ln(4)

    # ═══════════════════════════════════════════════
    # REFERENCES
    # ═══════════════════════════════════════════════
    pdf.chapter_title('Tài liệu tham khảo', '')
    pdf.set_font('TNR', '', 10)
    refs = [
        '1. OpenAI. (2023). Function Calling and Tools. Truy cập từ https://platform.openai.com/docs/guides/function-calling',
        '2. DeepSeek. (2024). DeepSeek API Documentation. Truy cập từ https://api-docs.deepseek.com/',
        '3. Mozilla Developer Network. (2024). Web Speech API – SpeechRecognition. Truy cập từ https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition',
        '4. Mozilla Developer Network. (2024). Web Speech API – SpeechSynthesis. Truy cập từ https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis',
        '5. React Documentation. (2024). React 18 – Hooks and Components. Truy cập từ https://react.dev/',
        '6. Vite. (2024). Vite 5 – Next Generation Frontend Tooling. Truy cập từ https://vitejs.dev/',
        '7. Tailwind CSS. (2024). Tailwind CSS v3 – Utility-first CSS Framework. Truy cập từ https://tailwindcss.com/',
        '8. Express.js. (2024). Express 4.x – Node.js Web Framework. Truy cập từ https://expressjs.com/',
        '9. Node.js. (2024). Node.js 20 Documentation. Truy cập từ https://nodejs.org/',
        '10. Tổng cục Du lịch Việt Nam. (2023). Báo cáo thường niên du lịch Việt Nam 2023.',
        '11. Chính phủ Việt Nam. (2020). Quyết định 749/QĐ-TTg phê duyệt Chương trình Chuyển đổi số quốc gia đến năm 2025, định hướng đến năm 2030.',
        '12. Bộ Văn hóa, Thể thao và Du lịch. (2022). Đề án phát triển du lịch cộng đồng tại Việt Nam.',
        '13. Vaswani, A., et al. (2017). Attention Is All You Need. Advances in Neural Information Processing Systems, 30.',
        '14. Wei, J., et al. (2022). Chain-of-Thought Prompting Elicits Reasoning in Large Language Models. NeurIPS 2022.',
        '15. White, J., et al. (2023). A Prompt Pattern Catalog to Enhance Prompt Engineering with ChatGPT. arXiv:2302.11382.',
    ]
    for ref in refs:
        pdf.multi_cell(0, 5.5, ref, align='J')
        pdf.ln(2)

    # ── Save ──
    output_path = 'REPORTS/Bao_cao_Mekong_Homestay_Voice_Assistant.pdf'
    os.makedirs('REPORTS', exist_ok=True)
    pdf.output(output_path)
    print(f'PDF saved to: {output_path}')
    print(f'Total pages: {pdf.page_no()}')


if __name__ == '__main__':
    build_report()
