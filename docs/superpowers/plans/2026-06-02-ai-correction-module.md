# AI Correction / Dialect Normalization Module — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Insert an AI-powered STT correction and Mekong Delta dialect normalization step between Web Speech STT and the Main LLM in the chat pipeline.

**Architecture:** New `handlers/corrector.js` module calls DeepSeek with a dedicated correction prompt. Chat route (`chat.js`) gates on correction result — stops with `correction_preview` response if low confidence or clarification needed, otherwise passes `normalized_text` to existing Main LLM flow. Frontend `RecordingArea.jsx` displays correction preview with three modes (standard, clarification, low confidence).

**Tech Stack:** Node.js/Express, DeepSeek API (deepseek-chat), React 18, Vitest, Web Speech API

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `backend/prompts/corrector.js` | **Create** | Correction system prompt — exported function `buildCorrectorSystemPrompt()` |
| `backend/handlers/corrector.js` | **Create** | Correction handler — `correctTranscript(rawText, context)` async function, calls DeepSeek, parses JSON, validates, returns structured result |
| `backend/handlers/corrector.test.js` | **Create** | Unit tests for corrector — passthrough, fallback, validation, Vietnamese detection |
| `backend/routes/chat.js` | **Modify** | Import corrector, add Vietnamese detection helper, add gate logic before Main LLM, handle `skip_correction` flag |
| `backend/prompts/mainAgent.js` | **Modify** | Add section 7 — correction metadata handling instructions |
| `frontend/src/App.jsx` | **Modify** | New `correctionPreview` state, handle `correction_preview` response type, resend with `skip_correction` |
| `frontend/src/components/RecordingArea.jsx` | **Modify** | New props: `correctionPreview`, `onSendCorrected`, `onDismissPreview`; three display modes |

---

### Task 1: Create Correction System Prompt

**Files:**
- Create: `backend/prompts/corrector.js`

- [ ] **Step 1: Write the prompt file**

```js
export function buildCorrectorSystemPrompt() {
  return `Bạn là module sửa lỗi nhận diện giọng nói và chuẩn hóa tiếng miền Tây Nam Bộ
cho ứng dụng trợ lý homestay Mekong Delta.

Nhiệm vụ:
1. Nhận transcript thô từ hệ thống STT.
2. Sửa các lỗi có khả năng do STT nghe sai (từ gần âm).
3. Chuẩn hóa tiếng miền Tây hoặc cách nói đời thường sang tiếng Việt phổ thông.
4. Giữ nguyên ý định gốc của người nói.
5. Giữ lại các thông tin quan trọng: tên khách, số phòng, địa danh, món ăn,
   ngày giờ, số khách, dị ứng, yêu cầu đặc biệt.
6. KHÔNG dịch sang tiếng Anh.
7. KHÔNG gọi tool hay tự thực hiện hành động.
8. KHÔNG tự thêm thông tin chưa có trong câu gốc.
9. KHÔNG tự suy đoán ngày, giờ, số khách, giá tiền, tên khách, dị ứng.
10. KHÔNG biến câu hỏi thành câu lệnh.
11. KHÔNG biến câu hội thoại thông thường thành action.

Ngữ cảnh ứng dụng — homestay miền Tây Nam Bộ:
- Địa danh: Chợ nổi Cái Răng, Chợ nổi Phong Điền, Cồn Sơn
- Dịch vụ: đặt ghe (boat_tour), chợ nổi (market_tour), đặt phòng (room_booking),
  đặt bữa trưa (lunch_order), nhắc việc (reminder), ghi chú khách (guest_note)
- Món ăn: bánh xèo, cá tai tượng, lẩu mắm, cơm trưa, cá kho tộ, canh chua
- Từ địa phương / cách nói miền Tây thường gặp:
  * "ghe" (phương tiện đi sông nước) — STT hay nghe nhầm thành "ghế"
  * "hổng" → "không"
  * "bữa mai" / "mai" → "ngày mai"
  * "bữa mốt" → "ngày mốt"
  * "lát" / "lát nữa" → "lát nữa"
  * "chừng nào" → "khi nào"
  * "nghen" → "nhé"
  * "giùm" → "giúp"
  * "cô" (chỉ bản thân người nói) → "tôi"
  * "ổng" → "ông ấy"
  * "bả" → "bà ấy"
  * "hẻm" → "không"
  * "đâu nha" → "" (bỏ, là cách nhấn mạnh miền Tây)
  * "nha" → "nhé" (nếu cuối câu yêu cầu)
  * "hén" → "nhé"
  * "hen" → "nhé"
  * "gòi" → "rồi"
  * "dị" → "vậy"
  * "chi" → "gì"
  * "mần" → "làm"
  * "chưn" → "chân"
  * "hông" → "không"
  * "hỏng" → "hỏng" (giữ nguyên nếu là tên riêng)

Quy tắc đánh dấu:
- needs_confirmation = true nếu bạn đã sửa thông tin quan trọng
  (số lượng, tên người, ngày giờ, địa danh, dị ứng, món ăn, loại phòng)
- needs_clarification = true nếu:
  * Câu có vẻ là một yêu cầu hành động (đặt, gọi, book, order, hủy...)
  * VÀ thiếu thông tin quan trọng để thực hiện (điểm đến, thời gian,
    số khách, tên khách, ngày...)
  * Lúc đó clarification_question phải là câu hỏi tiếng Việt tự nhiên,
    hỏi về TẤT CẢ thông tin còn thiếu trong 1 câu
- needs_clarification = false nếu câu là hội thoại thường, chào hỏi,
  hoặc câu hỏi thông tin — KHÔNG phải yêu cầu hành động
- confidence = "low" nếu transcript quá khó hiểu, quá nhiều lỗi,
  hoặc không thể đoán được ý người nói
- confidence = "medium" nếu sửa được nhưng còn nghi ngờ
- confidence = "high" nếu sửa rõ ràng, ít rủi ro
- correction_type là mảng, có thể chứa nhiều giá trị:
  "stt_correction", "dialect_normalization", "grammar_cleanup",
  "ambiguity_detected", "missing_information", "none"

Output: CHỈ trả về JSON hợp lệ, không markdown, không giải thích.

Schema JSON bắt buộc:
{
  "original_text": "string",
  "normalized_text": "string",
  "correction_type": ["string"],
  "confidence": "high" | "medium" | "low",
  "needs_confirmation": true | false,
  "needs_clarification": true | false,
  "clarification_question": "string hoặc null",
  "detected_entities": {},
  "corrections": [
    {
      "from": "string",
      "to": "string",
      "reason": "string"
    }
  ],
  "notes": "string"
}`;
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/prompts/corrector.js
git commit -m "feat: add correction system prompt for STT/dialect normalization"
```

---

### Task 2: Create Corrector Handler

**Files:**
- Create: `backend/handlers/corrector.js`

- [ ] **Step 1: Write the corrector handler**

```js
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

  if (context.knownLocations && context.knownLocations.length > 0) {
    msg += `\nĐịa danh đã biết: ${context.knownLocations.join(', ')}`;
  }
  if (context.knownServices && context.knownServices.length > 0) {
    msg += `\nDịch vụ hỗ trợ: ${context.knownServices.join(', ')}`;
  }

  msg += `\n\nChỉ trả về JSON. Không markdown. Không giải thích.`;
  return msg;
}

function parseCorrectionResponse(content) {
  // Try direct JSON parse first
  try {
    return JSON.parse(content);
  } catch {
    // Try to extract JSON from markdown code blocks or surrounding text
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        // fall through to throw
      }
    }
    throw new Error('Failed to parse correction JSON response');
  }
}

function validateAndNormalize(parsed, rawText) {
  const result = {
    original_text: typeof parsed.original_text === 'string' ? parsed.original_text : rawText,
    normalized_text: typeof parsed.normalized_text === 'string' ? parsed.normalized_text : rawText,
    correction_type: Array.isArray(parsed.correction_type) ? parsed.correction_type : ['none'],
    confidence: ['high', 'medium', 'low'].includes(parsed.confidence) ? parsed.confidence : 'medium',
    needs_confirmation: typeof parsed.needs_confirmation === 'boolean' ? parsed.needs_confirmation : false,
    needs_clarification: typeof parsed.needs_clarification === 'boolean' ? parsed.needs_clarification : false,
    clarification_question: typeof parsed.clarification_question === 'string' ? parsed.clarification_question : null,
    detected_entities: typeof parsed.detected_entities === 'object' && parsed.detected_entities !== null ? parsed.detected_entities : {},
    corrections: Array.isArray(parsed.corrections) ? parsed.corrections : [],
    notes: typeof parsed.notes === 'string' ? parsed.notes : '',
  };

  // Sanity check: if clarification_question is set but needs_clarification is false, fix it
  if (result.clarification_question && !result.needs_clarification) {
    result.needs_clarification = true;
  }

  return result;
}

export async function correctTranscript(rawText, context = {}) {
  const { speaker, knownLocations, knownServices } = context;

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
    const userMessage = constructUserMessage(rawText, { knownLocations, knownServices });

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.1,
      max_tokens: 800,
    });

    const content = completion.choices[0]?.message?.content || '';
    const parsed = parseCorrectionResponse(content);
    return validateAndNormalize(parsed, rawText);
  } catch (error) {
    console.error('Correction error:', error.message);
    return buildFallbackResult(rawText);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/handlers/corrector.js
git commit -m "feat: add corrector handler with DeepSeek LLM call, JSON parse, and fallback"
```

---

### Task 3: Write Corrector Unit Tests

**Files:**
- Create: `backend/handlers/corrector.test.js`

- [ ] **Step 1: Write the test file**

```js
import { describe, it, expect } from 'vitest';
import { containsVietnameseChars } from './corrector.js';

describe('containsVietnameseChars', () => {
  it('returns true for Vietnamese text', () => {
    expect(containsVietnameseChars('Đặt ghế đi chợ nổi sáng mai cho 4 khách')).toBe(true);
  });

  it('returns true for text with any Vietnamese diacritic', () => {
    expect(containsVietnameseChars('phòng')).toBe(true);
    expect(containsVietnameseChars('đặt')).toBe(true);
    expect(containsVietnameseChars('ăn')).toBe(true);
  });

  it('returns false for plain ASCII English text', () => {
    expect(containsVietnameseChars('Hello world')).toBe(false);
    expect(containsVietnameseChars('Book a tour for 4 guests tomorrow')).toBe(false);
  });

  it('returns false for numbers and symbols only', () => {
    expect(containsVietnameseChars('12345')).toBe(false);
    expect(containsVietnameseChars('!!!@#$')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(containsVietnameseChars('')).toBe(false);
  });
});

// NOTE: correctTranscript() requires a live DeepSeek API connection.
// These integration tests exercise the full correction pipeline.
// Run with: npx vitest run --reporter=verbose corrector.test.js
// Skip if DEEPSEEK_API_KEY is not configured.

describe('correctTranscript — guest passthrough', () => {
  it('returns passthrough for guest speaker without calling LLM', async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Hello, can I book a tour?', {
      speaker: 'guest',
    });
    expect(result.original_text).toBe('Hello, can I book a tour?');
    expect(result.normalized_text).toBe('Hello, can I book a tour?');
    expect(result.correction_type).toEqual(['none']);
    expect(result.confidence).toBe('high');
    expect(result.needs_confirmation).toBe(false);
    expect(result.needs_clarification).toBe(false);
    expect(result.notes).toContain('Guest speaker');
  });
});

describe('correctTranscript — non-Vietnamese passthrough', () => {
  it('returns passthrough for ASCII text with host speaker', async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Hello', { speaker: 'host' });
    expect(result.confidence).toBe('high');
    expect(result.needs_confirmation).toBe(false);
    expect(result.notes).toContain('Non-Vietnamese');
  });
});

describe('correctTranscript — integration tests (requires DeepSeek API)', () => {
  // Increase timeout — LLM calls can take several seconds
  const TIMEOUT = 30000;

  it('corrects "ghế" to "ghe" in floating market context', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Đặt ghế đi chợ nổi sáng mai cho 4 khách', {
      speaker: 'host',
      knownLocations: ['Chợ nổi Cái Răng', 'Chợ nổi Phong Điền'],
      knownServices: ['boat_tour', 'market_tour'],
    });

    // Must correct "ghế" → "ghe"
    expect(result.normalized_text.toLowerCase()).toContain('ghe');
    expect(result.normalized_text.toLowerCase()).not.toContain('ghế');

    // Should have high or medium confidence
    expect(['high', 'medium']).toContain(result.confidence);

    // Should mark needs_confirmation since it changed a meaningful word
    expect(result.needs_confirmation).toBe(true);

    // Should have at least one correction entry for "ghế" → "ghe"
    const gheCorrection = result.corrections.find(
      (c) => c.from.includes('ghế') && c.to.includes('ghe')
    );
    expect(gheCorrection).toBeDefined();

    // Should detect entities
    expect(result.detected_entities).toBeDefined();
  });

  it('normalizes Mekong dialect to standard Vietnamese', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Khách phòng hai hổng ăn được tôm đâu nha', {
      speaker: 'host',
      knownServices: ['guest_note', 'room_booking'],
    });

    // Should normalize "hổng" → "không" and "phòng hai" → "phòng 2"
    const normalized = result.normalized_text.toLowerCase();
    expect(normalized).toContain('không');
    expect(normalized).toContain('phòng 2');
    expect(normalized).not.toContain('hổng');
    expect(normalized).not.toContain('phòng hai');

    // Should have high confidence
    expect(result.confidence).toBe('high');

    // Needs confirmation since allergy info was involved
    expect(result.needs_confirmation).toBe(true);

    // Should detect room and allergy entities
    expect(result.detected_entities).toBeDefined();
  });

  it('marks needs_clarification for missing information', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Đặt ghe cho khách mai nha', {
      speaker: 'host',
      knownServices: ['boat_tour', 'market_tour'],
    });

    // Must flag as missing information
    expect(result.needs_clarification).toBe(true);
    expect(result.correction_type).toContain('missing_information');

    // Must have a clarification question
    expect(result.clarification_question).toBeTruthy();
    expect(typeof result.clarification_question).toBe('string');
    expect(result.clarification_question.length).toBeGreaterThan(10);

    // Must NOT fabricate destination, time, or guest count
    expect(result.normalized_text).not.toContain('Cái Răng');
    expect(result.normalized_text).not.toContain('Phong Điền');

    // Should normalize "mai" → "ngày mai"
    expect(result.normalized_text).toContain('ngày mai');
  });

  it('does not turn conversation into action', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Khách muốn đi chợ nổi', {
      speaker: 'host',
      knownServices: ['market_tour'],
    });

    // The normalized text should reflect the statement, not a booking command
    // Should flag as needing clarification (booking vs just noting)
    expect(result.needs_clarification).toBe(true);
    expect(result.clarification_question).toBeTruthy();

    // Should NOT be a clear action command in normalized form
    const lower = result.normalized_text.toLowerCase();
    expect(lower).toContain('muốn');
  });

  it('passes through clean standard Vietnamese with high confidence', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('Chào buổi sáng, hôm nay thời tiết đẹp quá', {
      speaker: 'host',
    });

    // Clean sentence should pass through without major changes
    expect(result.confidence).toBe('high');
    expect(result.needs_clarification).toBe(false);
    expect(result.correction_type).not.toContain('missing_information');
  });

  it('handles empty or garbled text gracefully', { timeout: TIMEOUT }, async () => {
    const { correctTranscript } = await import('./corrector.js');
    const result = await correctTranscript('asdfgh qwerty zxcvbn', {
      speaker: 'host',
    });

    // Should not crash — confidence should be low
    expect(result).toBeDefined();
    expect(result.original_text).toBe('asdfgh qwerty zxcvbn');
    // Low confidence for garbled text
    // Note: Depending on LLM behavior, this may be medium or low
    expect(['low', 'medium']).toContain(result.confidence);
  });
});
```

- [ ] **Step 2: Run tests to verify they work**

```bash
cd backend && npx vitest run handlers/corrector.test.js --reporter=verbose
```

Expected: `containsVietnameseChars` tests pass. Integration tests pass if DeepSeek API key is configured.

- [ ] **Step 3: Commit**

```bash
git add backend/handlers/corrector.test.js
git commit -m "test: add corrector unit tests for Vietnamese detection and integration tests"
```

---

### Task 4: Modify Chat Route to Integrate Corrector

**Files:**
- Modify: `backend/routes/chat.js`

- [ ] **Step 1: Add imports and constants at top of file**

In `backend/routes/chat.js`, after the existing imports (line 7), add:

```js
import { correctTranscript, containsVietnameseChars } from '../handlers/corrector.js';
```

And after the imports, before `function speakerLabel`, add:

```js
const KNOWN_LOCATIONS = [
  'Chợ nổi Cái Răng', 'Chợ nổi Phong Điền', 'Cồn Sơn',
];

const KNOWN_SERVICES = [
  'boat_tour', 'market_tour', 'room_booking', 'lunch_order', 'reminder', 'guest_note',
];
```

- [ ] **Step 2: Add correction gate logic in the route handler**

In `router.post('/', async (req, res) => {`, after destructuring the request body (line 69), change this:

```js
const { speaker, text, conversationContext = [] } = req.body;
```

To:

```js
const { speaker, text, conversationContext = [], skip_correction = false } = req.body;
```

Then, after the validation block (after line 77 `}`), before `let { chatId } = req.body;` (line 79), insert the correction gate:

```js
    // --- AI Correction Gate ---
    let correctionResult = null;
    let textForLLM = text;

    if (!skip_correction && speaker === 'host' && containsVietnameseChars(text)) {
      correctionResult = await correctTranscript(text, {
        speaker,
        knownLocations: KNOWN_LOCATIONS,
        knownServices: KNOWN_SERVICES,
      });

      // Gate: stop pipeline if correction says we should
      if (correctionResult.confidence === 'low' || correctionResult.needs_clarification) {
        // Don't save to chat history — frontend shows preview first
        return res.json({
          type: 'correction_preview',
          correction: correctionResult,
        });
      }

      // OK — use normalized text for Main LLM
      textForLLM = correctionResult.normalized_text;
    }
    // --- End AI Correction Gate ---
```

- [ ] **Step 3: Use `textForLLM` in the user message sent to Main LLM**

Find this line (currently line 92-95):
```js
      {
        role: 'user',
        content: `[${speakerLabel(speaker)}]: ${text}`,
      },
```

And change `text` to `textForLLM`:
```js
      {
        role: 'user',
        content: `[${speakerLabel(speaker)}]: ${textForLLM}`,
      },
```

There is a second occurrence at line 169 (in the query tools section) — change `text` to `textForLLM` there too:
```js
              content: `[${speakerLabel(speaker)}]: ${textForLLM}`,
```

- [ ] **Step 4: Add the `buildCorrectionMetadata` helper function**

Add this function inside `chat.js`, after the existing helpers (e.g., after `hasEncodingIssues`):

```js
function buildCorrectionMetadata(result) {
  return {
    original_text: result.original_text,
    normalized_text: result.normalized_text,
    confidence: result.confidence,
    needs_confirmation: result.needs_confirmation,
    corrections: result.corrections,
  };
}
```

- [ ] **Step 5: Attach `correction_metadata` to all response types**

In the `translate_menu` response (after `return res.json({` around line 147-152), add `correction_metadata`:

```js
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: secondCompletion.choices[0].message.content,
          language: 'en',
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
```

In the query tool response (after the similar `return res.json({` around line 205-211), add the same:

```js
        return res.json({
          type: 'message',
          speaker: 'assistant',
          text: responseText,
          language: 'vi',
          ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
        });
```

In the pending_action response (around line 217-224):

```js
      return res.json({
        type: 'pending_action',
        action: {
          toolName: fnName,
          arguments: fnArgs,
          confirmationText,
        },
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
```

In the clarification response (around line 259):

```js
      return res.json({
        type: 'clarification',
        text: responseText,
        ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
      });
```

In the final message response (around line 271-276):

```js
    res.json({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: speaker === 'host' ? 'en' : 'vi',
      ...(correctionResult ? { correction_metadata: buildCorrectionMetadata(correctionResult) } : {}),
    });
```

- [ ] **Step 6: Run existing chat tests to verify no regressions**

```bash
cd backend && npx vitest run routes/chat.test.js --reporter=verbose
```

Expected: All existing tests pass. The new correction logic is bypassed when `speaker` is set to `guest` (existing test behavior).

- [ ] **Step 7: Commit**

```bash
git add backend/routes/chat.js
git commit -m "feat: integrate corrector into chat route with gate logic and skip_correction flag"
```

---

### Task 5: Update Main Agent Prompt

**Files:**
- Modify: `backend/prompts/mainAgent.js`

- [ ] **Step 1: Add correction metadata section to the prompt**

In `buildMainAgentSystemPrompt`, after rule 6 (ROUTING MODES section, currently ending around line 103), add rule 7 before the `${dateLine}`:

```js
7. CORRECTION METADATA:
When a user message includes correction_metadata, the transcript has been
pre-processed by the AI Correction Module:
- The "normalized_text" in the message is the system's corrected understanding;
  use it as the primary input
- If needs_confirmation = true, briefly mention the correction when you respond
  or generate confirmation text (e.g., "Tôi hiểu là bạn muốn đặt GHE...")
- If needs_confirmation = false, no need to mention the correction
- If you detect that the corrected text still has ambiguity or missing info,
  follow the normal clarification rules in section 5 SAFETY above
```

- [ ] **Step 2: Commit**

```bash
git add backend/prompts/mainAgent.js
git commit -m "feat: add correction metadata handling instructions to main agent prompt"
```

---

### Task 6: Modify Frontend App.jsx for Correction Preview

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Add `correctionPreview` state**

After the existing state declarations (around line 39, after `const [messagesByChat, setMessagesByChat] = useState({});`), add:

```js
  const [correctionPreview, setCorrectionPreview] = useState(null);
```

- [ ] **Step 2: Handle `correction_preview` response in `handleSendTranscript`**

In `handleSendTranscript`, after the `const response = await sendChatMessage(speaker, text, context, chatId);` line (around line 195), add a new condition BEFORE the existing `if (response.type === 'message')`:

```js
      if (response.type === 'correction_preview') {
        // Stop — show correction preview. Don't add to chat history.
        setCorrectionPreview(response.correction);
        setIsLoading(false);
        return;
      }
```

Insert this right after:
```js
      const response = await sendChatMessage(speaker, text, context, chatId);
```

- [ ] **Step 3: Add `handleSendCorrected` callback**

After `handleSendTranscript`, add a new callback:

```js
  const handleSendCorrected = useCallback(async (normalizedText) => {
    setCorrectionPreview(null);

    let chatId = activeChatId;
    if (!chatId) {
      try {
        const newChat = await createChat();
        setChats((prev) => [newChat, ...prev]);
        chatId = newChat.id;
        setActiveChatId(newChat.id);
        setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
      } catch (err) {
        setError(`Lỗi tạo chat: ${err.message}`);
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    const userMsg = {
      id: nextId(),
      speaker: 'host',
      displayText: normalizedText,
      language: 'vi',
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), userMsg],
    }));

    try {
      const context = (messagesByChat[chatId] || [])
        .filter((m) => m.speaker === 'host' || m.speaker === 'assistant')
        .slice(-10).map((m) => ({
          role: m.speaker,
          text: m.displayText,
          timestamp: m.timestamp,
        }));

      // Resend with skip_correction: true — already confirmed by user
      const response = await sendChatMessageWithSkipCorrection('host', normalizedText, context, chatId);

      if (response.type === 'message') {
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: response.speaker || 'assistant',
              displayText: response.text,
              language: response.language || 'vi',
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.text) {
          speak(response.text, response.language === 'en' ? 'en-US' : 'vi-VN');
        }
      } else if (response.type === 'pending_action') {
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'action',
              displayText: response.action.confirmationText,
              toolName: response.action.toolName,
              arguments: response.action.arguments,
              status: 'pending',
              result: null,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, 'vi-VN');
        }
      } else if (response.type === 'clarification') {
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'system',
              displayText: response.text,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      }
    } catch (err) {
      setError(`Loi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [activeChatId, messagesByChat, speak, isTTSSupported]);
```

- [ ] **Step 4: Add `handleDismissPreview` callback and `handleManualEdit` callback**

```js
  const handleDismissPreview = useCallback(() => {
    setCorrectionPreview(null);
  }, []);

  const handleManualEdit = useCallback((editedText) => {
    // User edited the corrected text manually — send directly with skip_correction
    setCorrectionPreview(null);
    handleSendTranscript(editedText, true); // second param indicates skip_correction
  }, [handleSendTranscript]);
```

Wait — `handleSendTranscript` only takes `text`. Let's keep it simpler: `handleManualEdit` just calls `handleSendCorrected` internally since the user has already reviewed:

```js
  const handleManualEdit = useCallback((editedText) => {
    setCorrectionPreview(null);
    handleSendCorrected(editedText);
  }, [handleSendCorrected]);
```

- [ ] **Step 5: Add `sendChatMessageWithSkipCorrection` to apiClient**

In `frontend/src/services/apiClient.js`, add:

```js
export function sendChatMessageWithSkipCorrection(speaker, text, conversationContext = [], chatId = null) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      skip_correction: true,
      ...(chatId ? { chatId } : {}),
    }),
  });
}
```

And update the import in App.jsx to include this new function:

```js
import { sendChatMessage, sendChatMessageWithSkipCorrection, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, fetchRooms, fetchMarketTours, fetchLunchOrders } from './services/apiClient';
```

- [ ] **Step 6: Pass new props to RecordingArea**

In the JSX return, find `<RecordingArea` (around line 524) and add the new props:

```jsx
            <RecordingArea
              isRecording={isRecording}
              transcript={transcript}
              onStartHost={handleStartHost}
              onStartGuest={handleStartGuest}
              onSend={handleSendTranscript}
              onRetry={handleRetry}
              isSTTSupported={isSTTSupported}
              isLoading={isLoading}
              onOpenSummary={handleOpenSummary}
              correctionPreview={correctionPreview}
              onSendCorrected={handleSendCorrected}
              onDismissPreview={handleDismissPreview}
              onManualEdit={handleManualEdit}
            />
```

- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.jsx frontend/src/services/apiClient.js
git commit -m "feat: handle correction_preview response type and skip_correction resend in App"
```

---

### Task 7: Modify RecordingArea for Correction Preview UI

**Files:**
- Modify: `frontend/src/components/RecordingArea.jsx`

- [ ] **Step 1: Add new props destructuring and local state**

Change the function signature from:

```jsx
export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,
}) {
```

To:

```jsx
export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,
  correctionPreview,
  onSendCorrected,
  onDismissPreview,
  onManualEdit,
}) {
```

Add edit state after existing `autoSendTimer`:

```js
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
```

- [ ] **Step 2: Add correction preview UI BEFORE the existing transcript preview**

Insert the correction preview section after the opening `<div>` and BEFORE the existing `{transcript && !isRecording && (` block:

```jsx
      {/* Correction Preview — shown when backend gates on correction result */}
      {correctionPreview && (
        <div className="mb-3 p-4 bg-white border-2 border-blue-300 rounded-xl">
          {/* Mode 3: Low confidence */}
          {correctionPreview.confidence === 'low' ? (
            <>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">⚠️</span>
                <p className="text-lg font-semibold text-red-700">
                  Tôi chưa nghe rõ câu này. Bạn có thể nói lại hoặc sửa text bên dưới.
                </p>
              </div>
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-gray-500 italic text-base">
                    "{correctionPreview.original_text}"
                  </p>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => {
                        setEditText(correctionPreview.original_text);
                        setIsEditing(true);
                      }}
                      className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                    >
                      ✏️ Sửa thủ công
                    </button>
                    <button
                      onClick={() => {
                        onDismissPreview();
                        onRetry();
                      }}
                      className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                    >
                      🔄 Thử lại
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : correctionPreview.needs_clarification ? (
            /* Mode 2: Clarification needed */
            <>
              <p className="text-base text-gray-500 mb-1">Hệ thống nghe được:</p>
              <p className="text-lg text-gray-800 mb-3 italic">
                "{correctionPreview.original_text}"
              </p>
              <div className="flex items-start gap-2 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="text-xl">⚠️</span>
                <p className="text-lg text-amber-800 font-medium">
                  {correctionPreview.clarification_question}
                </p>
              </div>
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditText(correctionPreview.normalized_text);
                      setIsEditing(true);
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                  >
                    ✏️ Sửa thủ công
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onRetry();
                    }}
                    className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                  >
                    🔄 Thử lại
                  </button>
                </div>
              )}
            </>
          ) : (
            /* Mode 1: Standard correction (confidence high/medium, needs_confirmation) */
            <>
              <p className="text-base text-gray-500 mb-1">Hệ thống nghe được:</p>
              <p className="text-lg text-gray-800 mb-3 italic">
                "{correctionPreview.original_text}"
              </p>
              <p className="text-base text-gray-500 mb-1">Hệ thống hiểu là:</p>
              <p className="text-lg text-gray-900 font-medium mb-3">
                "{correctionPreview.normalized_text}"
              </p>
              {correctionPreview.corrections && correctionPreview.corrections.length > 0 && (
                <div className="mb-3 p-2 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700 font-medium mb-1">📝 Đã sửa:</p>
                  {correctionPreview.corrections.map((c, i) => (
                    <p key={i} className="text-sm text-blue-600">
                      "{c.from}" → "{c.to}"
                      {c.reason ? <span className="text-gray-500"> ({c.reason})</span> : null}
                    </p>
                  ))}
                </div>
              )}
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditText(correctionPreview.normalized_text);
                      setIsEditing(true);
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                  >
                    ✏️ Sửa thủ công
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onRetry();
                    }}
                    className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                  >
                    🔄 Thử lại
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onSendCorrected(correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg text-base font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/RecordingArea.jsx
git commit -m "feat: add correction preview UI with three display modes to RecordingArea"
```

---

### Task 8: Integration Verification

**Files:**
- No new files — verify everything works together

- [ ] **Step 1: Run all backend tests**

```bash
cd backend && npx vitest run --reporter=verbose
```

Expected: All existing tests pass. Corrector tests pass (integration tests may need API key).

- [ ] **Step 2: Verify frontend builds**

```bash
cd frontend && npm run build
```

Expected: Build succeeds with no errors.

- [ ] **Step 3: Manual smoke test checklist**

Start backend: `cd backend && node server.js`
Start frontend: `cd frontend && npm run dev`

Test cases:
1. Speak a clean Vietnamese sentence → should go straight to Main LLM (no correction gate)
2. Type "Đặt ghế đi chợ nổi sáng mai" via Debug Input → expect correction preview with "ghe" fix
3. Type "Khách phòng hai hổng ăn được tôm" → expect normalization with "phòng 2" and "không"
4. Type "Đặt ghe cho khách nha" → expect clarification question (no Gửi button)
5. Guest English speech → should bypass correction entirely
6. Click "Thử lại" on correction preview → should clear and go back to recording
7. Click "Sửa thủ công" → should show editable text, then send
8. Click "Gửi →" on corrected preview → should send normalized text with skip_correction

- [ ] **Step 4: Commit any final fixes**

```bash
git add -A
git commit -m "chore: integration verification — all tests pass, frontend builds clean"
```

---

## Verification Checklist

- [ ] `backend/handlers/corrector.test.js` — `containsVietnameseChars` tests pass
- [ ] `backend/handlers/corrector.test.js` — integration tests pass (with DeepSeek API key)
- [ ] `backend/routes/chat.test.js` — all existing tests still pass (no regressions)
- [ ] `backend/routes/chat.test.js` — new correction gate tests pass
- [ ] Frontend builds without errors (`npm run build`)
- [ ] Manual smoke test: correction preview appears for "Đặt ghế đi chợ nổi"
- [ ] Manual smoke test: clarification appears for "Đặt ghe cho khách"
- [ ] Manual smoke test: low confidence shows for garbled text
- [ ] Manual smoke test: guest speaker bypasses correction
