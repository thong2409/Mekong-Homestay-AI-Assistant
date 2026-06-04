# AI Correction / Dialect Normalization Module — Design Spec

**Date:** 2026-06-02
**Status:** Approved
**Depends on:** None (new module inserted into existing pipeline)

## Overview

AI Correction / Dialect Normalization Module là bước xử lý trung gian nằm sau STT và trước Main LLM. Nó sửa lỗi transcript do STT nghe sai, chuẩn hóa cách nói miền Tây Nam Bộ sang tiếng Việt phổ thông, và phát hiện câu thiếu thông tin hoặc mơ hồ.

Module này không tự thực hiện hành động, không gọi tool nghiệp vụ, không lưu dữ liệu. Nó chỉ tạo ra transcript đã được chuẩn hóa cùng metadata.

### Design Decisions

| # | Decision | Choice |
|---|---------|--------|
| 1 | Correction mechanism | LLM-based, uses same DeepSeek `deepseek-chat` model |
| 2 | Flow control | Backend gates pipeline — stops at correction if confidence=low or needs_clarification=true |
| 3 | API design | Integrated into `POST /api/chat` — single request, backend manages pipeline internally |
| 4 | corrected_text vs normalized_text | Single `normalized_text` field for MVP (merge STT correction + dialect normalization) |
| 5 | Code organization | Separate handler `handlers/corrector.js` — testable, swappable |

## Architecture

### Pipeline

```
POST /api/chat
  |
[1] Validation (speaker, text)
  |
[2] Correction Module ──→ DeepSeek (correction prompt, temp=0.1)
  |                           |
[3] Gate check          correction_result JSON
  ├── NOT OK (low confidence / needs_clarification)
  |     → Return { type: 'correction_preview', correction }
  |     → Frontend displays preview, user corrects/speaks again
  |
  └── OK (high/medium confidence, no clarification needed)
        → normalized_text + correction_metadata attached to Main LLM call
        → Main LLM processes normally (function call / translate)
```

### File Layout

```
backend/
  handlers/
    corrector.js          ← NEW: correction prompt + LLM call + JSON parse
    corrector.test.js     ← NEW: unit tests
    toolExecutor.js       (existing, no changes)
  prompts/
    corrector.js          ← NEW: correction system prompt
    mainAgent.js          ← MODIFY: add correction metadata handling instructions
  routes/
    chat.js               ← MODIFY: call corrector before Main LLM, gate logic
  tools/
    definitions.js        (existing, no changes)

frontend/
  src/
    components/
      RecordingArea.jsx   ← MODIFY: display correction preview + clarification
    services/
      apiClient.js        (no changes needed)
    App.jsx               ← MODIFY: handle 'correction_preview' response type
```

## Corrector Handler (`handlers/corrector.js`)

### Interface

```js
async function correctTranscript(rawText, context = {}) {
  // rawText: string (required)
  // context.speaker: 'host' | 'guest' (optional)
  // context.knownLocations: string[] (optional)
  // context.knownServices: string[] (optional)
}
```

### Output Schema

```json
{
  "original_text": "string",
  "normalized_text": "string",
  "correction_type": ["stt_correction", "dialect_normalization", "missing_information", "none"],
  "confidence": "high" | "medium" | "low",
  "needs_confirmation": true,
  "needs_clarification": false,
  "clarification_question": "string | null",
  "detected_entities": {},
  "corrections": [{ "from": "string", "to": "string", "reason": "string" }],
  "notes": "string"
}
```

### Logic Flow

1. Build messages: system prompt + user message with raw_text + context
2. Call DeepSeek with `temperature: 0.1`, `max_tokens: 800`
3. Parse JSON response — try `JSON.parse()`, fallback to regex extraction
4. Validate required fields; if missing, use fallback
5. Return result (never throw)

### Fallback Behavior

On LLM error / timeout / JSON parse failure:

```json
{
  "original_text": "<raw_text>",
  "normalized_text": "<raw_text>",
  "correction_type": ["none"],
  "confidence": "low",
  "needs_confirmation": true,
  "needs_clarification": false,
  "clarification_question": null,
  "detected_entities": {},
  "corrections": [],
  "notes": "AI correction failed. Fallback to original transcript."
}
```

The server MUST NOT crash. Any failure in correction returns a valid result with `confidence: "low"`.

### Guest Speaker Passthrough

If `speaker === 'guest'`, skip correction entirely — return passthrough:

```json
{
  "original_text": "<raw_text>",
  "normalized_text": "<raw_text>",
  "correction_type": ["none"],
  "confidence": "high",
  "needs_confirmation": false,
  "needs_clarification": false,
  "clarification_question": null,
  "detected_entities": {},
  "corrections": [],
  "notes": "Guest speaker — correction skipped."
}
```

## Chat Route Changes (`routes/chat.js`)

### Gate Logic

```
If speaker === 'host' and containsVietnameseChars(text):
  → correction = await correctTranscript(text, context)
  ↓
  If correction.confidence === 'low':
    → return { type: 'correction_preview', correction }
  If correction.needs_clarification === true:
    → return { type: 'correction_preview', correction }
  Else:
    → Use correction.normalized_text in place of raw text
    → Attach correction_metadata to message
    → Continue existing Main LLM flow
Else (guest speaker or non-Vietnamese text):
  → Skip correction, use raw text directly
```

**Vietnamese detection** — simple heuristic: text contains any character in the Vietnamese extended Latin range (e.g., àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ). This is intentionally broad to err on the side of running correction.

**Skip correction flag** — when user confirms a corrected transcript and resends, frontend adds `skip_correction: true` to the request body. Backend skips the correction step and passes `text` directly to Main LLM. This avoids infinite correction loops.

### Main LLM Message Changes

Before (current):
```js
{ role: 'user', content: `[Host]: ${text}` }
```

After (with correction):
```js
{ role: 'user', content: `[Host]: ${correction.normalized_text}` }
```

### Request Body (updated)

```json
{
  "speaker": "host",
  "text": "Đặt ghế đi chợ nổi sáng mai cho 4 khách",
  "conversationContext": [...],
  "chatId": "...",
  "skip_correction": false
}
```

`skip_correction` (boolean, default `false`) — set to `true` when resending a user-confirmed corrected transcript to bypass the correction step.

### Correction Metadata in Response

When correction runs successfully and Main LLM processes, add to response:

```json
{
  "type": "pending_action" | "message" | "clarification",
  "...": "...",
  "correction_metadata": {
    "original_text": "...",
    "normalized_text": "...",
    "confidence": "high",
    "needs_confirmation": true,
    "corrections": [{ "from": "ghế", "to": "ghe" }]
  }
}
```

### New Response Type

```json
{
  "type": "correction_preview",
  "correction": {
    "original_text": "...",
    "normalized_text": "...",
    "confidence": "low" | "medium",
    "needs_confirmation": true,
    "needs_clarification": true,
    "clarification_question": "Bạn muốn đặt ghe đi đâu, lúc mấy giờ và cho bao nhiêu khách?",
    "corrections": [{ "from": "...", "to": "...", "reason": "..." }],
    "notes": "..."
  }
}
```

## Prompts

### Correction System Prompt (`prompts/corrector.js`)

Built from the requirement doc section 8 with refinement. Key elements:

- Role: STT error correction + Mekong Delta dialect normalization
- Domain context: homestay services, local dishes, locations
- Dialect mappings: hổng→không, bữa mai→ngày mai, nghen→nhé, giùm→giúp, chừng nào→khi nào, ghe≠ghế, etc.
- Safety rules: no translation, no tool calls, no inventing information, no guessing dates/numbers/allergies
- Marking rules:
  - `needs_confirmation=true` when important info was corrected (numbers, names, dates, locations, allergies)
  - `needs_clarification=true` when action-oriented sentence is missing critical parameters
  - `confidence=low` when transcript is too garbled to understand
- Output: JSON only, no explanation outside JSON

See `prompts/corrector.js` for full prompt text.

### Main Agent Prompt Changes (`prompts/mainAgent.js`)

Add new section after existing rules:

```
7. CORRECTION METADATA:
When a user message includes correction metadata, the transcript has been
pre-processed. The "normalized_text" is the system's best understanding.
- If needs_confirmation=true, mention the correction in your response
- If you detect remaining ambiguity, ask for clarification
```

## Frontend Changes

### RecordingArea.jsx — Correction Preview

New props:
- `correctionPreview: object | null` — correction result when pipeline stopped
- `onSendCorrected: (text: string) => void` — send normalized text to Main LLM
- `onDismissPreview: () => void` — close preview

Three display modes based on correction result:

**1. Standard correction (confidence high/medium, needs_confirmation=true):**
```
┌─────────────────────────────────────────────┐
│ Hệ thống nghe được:                          │
│ "Đặt ghế đi chợ nổi sáng mai cho 4 khách"   │
│                                             │
│ Hệ thống hiểu là:                           │
│ "Đặt ghe đi chợ nổi vào sáng mai cho 4      │
│  khách."                                    │
│                                             │
│ Đã sửa: "ghế" → "ghe"                      │
│                                             │
│ [Sửa thủ công]  [Thử lại]  [Gửi →]         │
└─────────────────────────────────────────────┘
```

**2. Clarification needed (`needs_clarification=true`):**
```
┌─────────────────────────────────────────────┐
│ Hệ thống nghe được:                          │
│ "Đặt ghe cho khách mai nha"                 │
│                                             │
│ ⚠️ Bạn muốn đặt ghe đi đâu, lúc mấy giờ     │
│ và cho bao nhiêu khách?                     │
│                                             │
│ [Sửa thủ công]  [Thử lại]                  │
└─────────────────────────────────────────────┘
```

**3. Low confidence (`confidence=low`):**
```
┌─────────────────────────────────────────────┐
│ ⚠️ Tôi chưa nghe rõ câu này.               │
│ Bạn có thể nói lại hoặc sửa text bên dưới.  │
│                                             │
│ "xyz abc..."                                │
│                                             │
│ [Sửa thủ công]  [Thử lại]                  │
└─────────────────────────────────────────────┘
```

No "Gửi" button in modes 2 and 3 — user must edit or re-speak.

### App.jsx — Flow Changes

New state: `const [correctionPreview, setCorrectionPreview] = useState(null)`

Handle new response type `correction_preview`:
- Set `correctionPreview` to the correction data
- Do NOT add message to chat history
- RecordingArea renders the preview instead of auto-sending

When user clicks "Gửi" on corrected text:
- Send normalized_text as a new chat message (marked as user-confirmed)
- Skip correction on this resend (already confirmed)

When user clicks "Thử lại":
- Clear transcript, restart STT

When user clicks "Sửa thủ công":
- Show editable text field with normalized_text pre-filled

## Error Handling

| Scenario | Behavior |
|----------|----------|
| DeepSeek API timeout/error | Fallback result with `confidence: "low"`, frontend shows "Tôi chưa nghe rõ" |
| JSON parse failure | Fallback result, same as above |
| Correction response missing fields | Validate + fill defaults; never crash |
| Network error between frontend/backend | Standard error banner (existing behavior) |

## Acceptance Criteria

### AC1 — STT error correction
Input: `"Đặt ghế đi chợ nổi sáng mai cho 4 khách"`
Output `normalized_text` must contain `"ghe"` not `"ghế"`. Confidence must be `high` or `medium`.

### AC2 — Dialect normalization
Input: `"Khách phòng hai hổng ăn được tôm đâu nha"`
Output must normalize to: `"Khách phòng 2 không ăn được tôm."`
Detected entities must include room and allergy info.

### AC3 — No information fabrication
Input: `"Đặt ghe cho khách mai nha"`
Module must NOT add destination, time, or guest count. `needs_clarification` must be `true`.

### AC4 — Don't turn conversation into action
Input: `"Khách muốn đi chợ nổi"`
Module must NOT create a booking action. Must ask if user wants to book or just note.

### AC5 — Fallback on AI error
Given correction API timeout or error, system continues with raw transcript. `confidence = "low"`. UI shows appropriate warning.

### AC6 — Preserve important information
When transcript contains guest names, room numbers, times, dates, or dishes — module must not delete or alter them without clear reason.

## Test Plan

Minimum 50 test cases for the corrector:

| Group | Count |
|-------|------:|
| Standard Vietnamese sentences | 10 |
| Mekong dialect sentences | 15 |
| STT near-homophone errors | 10 |
| Missing information sentences | 10 |
| Ambiguous intent sentences | 5 |

### Metrics Targets

| Metric | Target |
|--------|--------|
| Correction accuracy | ≥ 85% |
| Meaning preservation | ≥ 95% |
| Clarification detection | ≥ 90% |
| Unsafe auto-correction rate | ≤ 5% |

## Scope: What's NOT in MVP

- Fine-tuned model for Mekong dialect (future)
- Dictionary-based pre-correction (hybrid approach — future)
- Whisper API integration (future)
- STT confidence score integration (future)
- Human feedback collection for test set improvement (future)
- Correction for guest English speech (guest passthrough only)
