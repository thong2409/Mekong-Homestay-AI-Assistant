import { getLLMClient, getModel } from '../llm.js';
import { buildCorrectorSystemPrompt } from '../prompts/corrector.js';

// Characters in Vietnamese extended Latin range (U+00C0–U+024F + U+0111)
// plus tonal marks and combining diacritics
const VIETNAMESE_CHAR_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function containsVietnameseChars(text) {
  return VIETNAMESE_CHAR_RE.test(text);
}

function buildFallbackResult(rawText) {
  return {
    original_text: rawText,
    normalized_text: rawText,
    correction_type: ['none'],
    confidence: 'low',
    needs_confirmation: true,
    needs_clarification: false,
    clarification_question: null,
    detected_entities: {},
    corrections: [],
    notes: 'AI correction failed. Fallback to original transcript.',
  };
}

function buildGuestPassthroughResult(rawText) {
  return {
    original_text: rawText,
    normalized_text: rawText,
    correction_type: ['none'],
    confidence: 'high',
    needs_confirmation: false,
    needs_clarification: false,
    clarification_question: null,
    detected_entities: {},
    corrections: [],
    notes: 'Guest speaker — correction skipped.',
  };
}

function constructUserMessage(rawText, context) {
  let msg = `Transcript thô: "${rawText}"`;

  if (Array.isArray(context.recentContext) && context.recentContext.length > 0) {
    const contextLines = context.recentContext
      .map((m) => `[${m.role}]: ${m.text}`)
      .join('\n');
    msg += `\n\nHội thoại gần đây (để hiểu ngữ cảnh):\n${contextLines}`;
  }

  if (Array.isArray(context.knownLocations) && context.knownLocations.length > 0) {
    msg += `\nĐịa danh đã biết: ${context.knownLocations.join(', ')}`;
  }
  if (Array.isArray(context.knownServices) && context.knownServices.length > 0) {
    msg += `\nDịch vụ hỗ trợ: ${context.knownServices.join(', ')}`;
  }

  msg += `\n\nQuan trọng: Module này chỉ sửa transcript/nghe nhầm/chính tả. Không phân tích ý định đặt dịch vụ, không kiểm tra thiếu thông tin booking, không hỏi lại người dùng về tên khách, ngày, giờ, số khách, loại phòng.`;
  msg += `\nLuôn đặt needs_clarification = false và clarification_question = null. Nếu câu thiếu thông tin để thực hiện hành động, cứ giữ nguyên/chuẩn hóa câu đó; Main Agent sẽ tự hỏi tiếp sau.`;
  msg += `\n\nChỉ trả về JSON. Không markdown. Không giải thích.`;
  return msg;
}

function parseCorrectionResponse(content) {
  // Try direct JSON parse first
  try {
    return JSON.parse(content);
  } catch (directParseErr) {
    // Try to extract JSON from markdown code blocks (```json ... ``` or ``` ... ```)
    const fenceMatch = content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (fenceMatch) {
      try {
        return JSON.parse(fenceMatch[1].trim());
      } catch {
        // fall through
      }
    }

    // Try to extract first complete JSON object using balanced brace counting
    const startIdx = content.indexOf('{');
    if (startIdx !== -1) {
      let depth = 0;
      for (let i = startIdx; i < content.length; i++) {
        if (content[i] === '{') depth++;
        if (content[i] === '}') depth--;
        if (depth === 0) {
          try {
            return JSON.parse(content.slice(startIdx, i + 1));
          } catch (braceParseErr) {
            // fall through — log and throw below
          }
          break;
        }
      }
    }

    console.error('Correction JSON parse failed. Raw content (first 500 chars):', content.slice(0, 500));
    throw new Error('Failed to parse correction JSON response');
  }
}

function validateAndNormalize(parsed, rawText) {
  const result = {
    original_text: typeof parsed.original_text === 'string' ? parsed.original_text : rawText,
    normalized_text: typeof parsed.normalized_text === 'string' ? parsed.normalized_text : rawText,
    correction_type: Array.isArray(parsed.correction_type)
      ? parsed.correction_type.filter((type) => type !== 'missing_information')
      : ['none'],
    confidence: ['high', 'medium', 'low'].includes(parsed.confidence) ? parsed.confidence : 'medium',
    needs_confirmation: typeof parsed.needs_confirmation === 'boolean' ? parsed.needs_confirmation : false,
    needs_clarification: false,
    clarification_question: null,
    detected_entities: typeof parsed.detected_entities === 'object' && parsed.detected_entities !== null ? parsed.detected_entities : {},
    corrections: Array.isArray(parsed.corrections) ? parsed.corrections : [],
    notes: typeof parsed.notes === 'string' ? parsed.notes : '',
  };

  if (result.correction_type.length === 0) {
    result.correction_type = ['none'];
  }

  return result;
}

export async function correctTranscript(rawText, context = {}) {
  const { speaker, recentContext, knownLocations, knownServices } = context;

  // Guest speaker — skip correction
  if (speaker === 'guest') {
    return buildGuestPassthroughResult(rawText);
  }

  // Non-Vietnamese text — skip correction (passthrough with high confidence)
  if (!containsVietnameseChars(rawText)) {
    return {
      original_text: rawText,
      normalized_text: rawText,
      correction_type: ['none'],
      confidence: 'high',
      needs_confirmation: false,
      needs_clarification: false,
      clarification_question: null,
      detected_entities: {},
      corrections: [],
      notes: 'Non-Vietnamese text — correction skipped.',
    };
  }

  try {
    const llm = getLLMClient();
    const systemPrompt = buildCorrectorSystemPrompt();
    const userMessage = constructUserMessage(rawText, { recentContext, knownLocations, knownServices });

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.1,
      max_tokens: 2000,
      // deepseek-v4-flash is a reasoning model — it uses reasoning_content tokens
      // before producing content. We need enough headroom for both.
    });

    const content = completion.choices[0]?.message?.content || '';
    const parsed = parseCorrectionResponse(content);
    return validateAndNormalize(parsed, rawText);
  } catch (error) {
    console.error('Correction error:', error.message);
    return buildFallbackResult(rawText);
  }
}
