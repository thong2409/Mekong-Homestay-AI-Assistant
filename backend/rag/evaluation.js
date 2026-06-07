// backend/rag/evaluation.js
import { getLLMClient, getModel } from '../llm.js';

/**
 * LLM-as-judge evaluation of RAG answer quality.
 */
export async function evaluateAnswer({ question, answer, evidence }) {
  const client = getLLMClient();

  const evidenceSummary = evidence.map((e) => {
    if (e.summary) {
      return `[${e.summary.type}] ${e.summary.content}\n` +
        (e.details || []).map((d) => `  - [${d.type}] ${d.content}`).join('\n');
    }
    return `[${e.type || 'unknown'}] ${e.content || JSON.stringify(e)}`;
  }).join('\n\n');

  const prompt = `Đánh giá chất lượng câu trả lời RAG dựa trên câu hỏi và bằng chứng được cung cấp.

Câu hỏi: ${question}

Câu trả lời: ${answer}

Bằng chứng sử dụng:
${evidenceSummary}

Trả về một đối tượng JSON với các trường sau:
{
  "faithfulness": <0.0-1.0>,
  "relevance": <0.0-1.0>,
  "completeness": <0.0-1.0>,
  "hallucination_flags": []
}

QUAN TRỌNG:
- faithfulness = 0 nếu câu trả lời bịa đặt thông tin không có trong bằng chứng
- hallucination_flags liệt kê chính xác phần bịa đặt (để trống nếu không có)
- Chỉ trả về JSON, không thêm text khác`;

  const response = await client.chat.completions.create({
    model: getModel(),
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  let parsed;
  try {
    parsed = JSON.parse(response.choices[0].message.content);
  } catch {
    return { faithfulness: 0, relevance: 0, completeness: 0, hallucinationFlags: [], overallScore: 0, _parseError: true };
  }

  return {
    faithfulness: clampScore(parsed.faithfulness),
    relevance: clampScore(parsed.relevance),
    completeness: clampScore(parsed.completeness),
    hallucinationFlags: Array.isArray(parsed.hallucination_flags) ? parsed.hallucination_flags : [],
    overallScore: (clampScore(parsed.faithfulness) + clampScore(parsed.relevance) + clampScore(parsed.completeness)) / 3,
  };
}

function clampScore(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0;
}
