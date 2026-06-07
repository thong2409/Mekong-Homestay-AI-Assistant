// backend/rag/promptBuilder.js

export function buildAnswerPrompt(question, evidence, options = {}) {
  const { hierarchical = false } = options;

  if (hierarchical) {
    return buildHierarchicalPrompt(question, evidence);
  }
  return buildFlatPrompt(question, evidence);
}

function buildFlatPrompt(question, evidence) {
  const evidenceText = evidence.map((e, i) =>
    `[${i + 1}] Loại: ${e.type} | Chủ đề: ${e.topic || 'không rõ'}\n` +
    `Nội dung: ${e.content}\n` +
    `Trạng thái: ${e.status || 'N/A'}\n` +
    `Thời gian: ${e.start_time || 'không rõ'}\n` +
    `${e.overridden_by ? '(Đã bị ghi đè bởi thông tin mới hơn)' : ''}`
  ).join('\n\n');

  return `Bạn là trợ lý homestay. Trả lời câu hỏi dựa trên các ký ức được cung cấp.

QUAN TRỌNG:
- Chỉ dùng thông tin từ các ký ức bên dưới.
- Nếu không có đủ thông tin để trả lời chắc chắn, hãy nêu rõ mức độ không chắc chắn.
- Nếu các ký ức mâu thuẫn, ưu tiên thông tin mới hơn.
- Ký ức bị ghi đè (đã bị ghi đè bởi thông tin mới hơn) chỉ mang tính tham khảo.
- KHÔNG tiết lộ số điện thoại, email, CCCD, số thẻ, hoặc thông tin cá nhân khác.
- Trả lời bằng tiếng Việt.

Câu hỏi: ${question}

Ký ức liên quan:
${evidenceText}

Trả lời (kèm mức độ không chắc chắn: thấp / trung bình / cao):`;
}

function buildHierarchicalPrompt(question, evidence) {
  const sections = evidence.map((group, i) => {
    const summaryText = `[Tóm tắt ${i + 1}] ${group.summary.type}: ${group.summary.content}`;
    const detailsText = (group.details || [])
      .map((d, j) => `  ├─ Chi tiết ${j + 1} [${d.type}]: ${d.content}`)
      .join('\n');
    return `${summaryText}\n${detailsText}`;
  }).join('\n\n');

  return `Bạn là trợ lý homestay. Trả lời câu hỏi dựa trên các ký ức được cung cấp.

QUAN TRỌNG:
- Sử dụng "Tóm tắt" để hiểu ngữ cảnh chung của cuộc trò chuyện.
- Sử dụng "Chi tiết" để trả lời chính xác câu hỏi.
- Nếu không có đủ thông tin để trả lời chắc chắn, hãy nêu rõ mức độ không chắc chắn.
- Nếu các ký ức mâu thuẫn, ưu tiên thông tin mới hơn.
- KHÔNG tiết lộ số điện thoại, email, CCCD, số thẻ, hoặc thông tin cá nhân khác.
- Trả lời bằng tiếng Việt.

Câu hỏi: ${question}

Ký ức liên quan (phân cấp):
${sections}

Trả lời (kèm mức độ không chắc chắn: thấp / trung bình / cao):`;
}
