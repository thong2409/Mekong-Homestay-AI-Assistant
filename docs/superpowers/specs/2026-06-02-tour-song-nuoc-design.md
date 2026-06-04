# Tour Sông Nước — River Tour Mode

**Date:** 2026-06-02
**Status:** Design approved
**Project:** Mekong Homestay Voice Assistant

## Overview

Add a new **Tour Sông Nước** tab to the existing Mekong Homestay Voice Assistant. This tab supports the homestay host or local guide during river tours (floating markets, islet tours, breakfast tours) by providing bilingual translation, cultural explanation, safety instructions, tour note logging, and end-of-tour summaries.

This is **not** a separate app. It reuses the existing frontend/backend architecture: Express + React, LLM routing via DeepSeek, function calling, JSON storage, and the confirmation-before-save pattern.

## Scope

**In scope:**
- New "Tour Sông Nước" tab in the sidebar
- Tour selection (5 hardcoded templates)
- Current stop selection (7 stops)
- Voice interaction: Host/Guest speech → AI response (translation, explanation, safety)
- 6 quick action buttons calling LLM
- Tour conversation timeline (reuses ChatWindow)
- Tour notes panel (logged per session, saved to JSON)
- End-tour summary generation
- Confirmation flow for notes and end-tour

**Out of scope:**
GPS, maps, payment, scheduling, boat dispatch, booking calendar, separate database, separate agent runtime

## Architecture

### Approach

Separate tour routes following the existing project pattern. Tour sessions are fully independent from chat sessions — they use their own JSON storage and do not appear in the chat list.

### New Files

**Backend (4 files + 3 data files):**
```
backend/
├── routes/tour.js              ← POST /api/tour/chat, quick-action, notes, end
├── prompts/tourMode.js          ← buildTourSystemPrompt(tourName, stop)
├── tools/tourDefinitions.js     ← start_tour_session, log_tour_note, end_tour_session
├── handlers/tourExecutor.js     ← execute tour-specific tools
└── data/
    ├── tour_templates.json      ← hardcoded tour/stop definitions
    ├── tour_sessions.json       ← active/completed sessions
    └── tour_notes.json          ← notes logged during tours
```

**Frontend (6 components):**
```
frontend/src/components/
├── TourModeView.jsx             ← top-level container, state owner
├── TourSelector.jsx             ← dropdown for tour name
├── TourStopSelector.jsx         ← dropdown for current stop
├── TourQuickActions.jsx         ← 6 quick action buttons
├── TourNotesPanel.jsx           ← scrollable notes list
└── TourSummaryModal.jsx         ← end-tour summary popup
```

### Modified Files

- `backend/server.js` — add `app.use('/api/tour', tourRouter)`
- `frontend/src/components/SidebarTabs.jsx` — add tab `{ key: 'tour', icon: '🚣', label: 'Tour Sông Nước' }`
- `frontend/src/App.jsx` — add tour tab case rendering `<TourModeView />`
- `frontend/src/services/apiClient.js` — add ~5 tour API functions

### Key Reuse (no changes)

- **Backend:** `llm.js`, `corrector.js`, `store/jsonStore.js`, confirmation flow
- **Frontend:** `ChatWindow`, `ChatBubble`, `RecordingArea`, `RecordingWave`, `ConfirmationDialog`, `ErrorBanner`, `useSpeech` hook

## Backend Design

### API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/tour/chat` | Main voice/text interaction for tour mode |
| POST | `/api/tour/quick-action` | Execute a quick action (welcome, safety, explain, etc.) |
| POST | `/api/tour/notes` | Create a tour note (with confirmation) |
| GET | `/api/tour/templates` | Return `tour_templates.json` |
| GET | `/api/tour/sessions/:id` | Get full session with messages + notes |
| POST | `/api/tour/end` | End session + generate summary |

### POST /api/tour/chat — Flow

```
Validate (speaker, text)
  → Correction gate (reuse corrector.js for host Vietnamese)
  → Build tour system prompt (tourMode.js)
  → Call LLM with tour tools (tourDefinitions.js)
  → Handle response:
    - tool_call → generate confirmation → return pending_action
    - content → return message
    - correction issue → return correction_preview
```

**Request:**
```json
{
  "speaker": "host",
  "text": "Nhắc khách mặc áo phao trước khi lên ghe",
  "sessionId": "tour_session_001",
  "tourName": "Chợ nổi Cái Răng",
  "currentStop": "Khu chợ nổi",
  "language": "vi-VN"
}
```

**Response types (same as /api/chat):**
- `{ type: "message", speaker: "assistant", text: "...", language: "en" }`
- `{ type: "pending_action", action: { toolName, arguments, confirmationText } }`
- `{ type: "correction_preview", correction: {...} }`

### POST /api/tour/quick-action

**Request:**
```json
{
  "action": "welcome_script",
  "sessionId": "tour_session_001",
  "tourName": "Chợ nổi Cái Răng",
  "currentStop": "Đón khách",
  "params": { "num_guests": 4, "language": "en" }
}
```

**Actions:** `welcome_script`, `safety_briefing`, `explain_stop`, `translate_phrase`, `log_note`, `end_tour`

- `welcome_script`, `safety_briefing`, `explain_stop` — Direct LLM calls with fixed prompts. Return `message` immediately.
- `translate_phrase` — Opens voice recording for the host. The spoken phrase is sent for direct translation (no function calling). Useful for translating a specific phrase the host wants to say.
- `log_note`, `end_tour` — Return `pending_action` requiring confirmation before saving.

### Tour Tools (3 new function-calling tools)

1. **start_tour_session** — Creates a session in `tour_sessions.json`. Auto-called when first message arrives with no active session.
2. **log_tour_note** — Proposes a note. Requires confirmation. Saved to `tour_notes.json` after confirm.
3. **end_tour_session** — Marks session complete. Requires confirmation. Triggers summary generation.

### Tour System Prompt

Built by `buildTourSystemPrompt(tourName, currentStop)` — injects tour context dynamically. The prompt instructs the LLM to:
- Translate host/guest conversation naturally
- Explain local culture in simple English
- Handle safety instructions clearly (no jokes)
- Propose tour notes when guest requests are detected
- Never invent historical facts, prices, times, or locations

### Confirmation Rules

- **Requires confirmation:** `log_tour_note`, `end_tour_session`
- **No confirmation:** translation, cultural explanation, safety instruction, welcome script
- Uses existing `/api/actions/confirm` endpoint flow

## Frontend Design

### TourModeView — State

```
selectedTour    — current tour object from templates
currentStop     — current stop object
sessionId       — active session ID (null until first message)
messages        — array: { speaker, displayText, language, timestamp, type? }
notes           — array: { id, type, content, created_at }
correctionPreview — same pattern as App.jsx
isLoading       — boolean
```

### Layout (vertical stack)

```
┌─────────────────────────────────┐
│ Tour Selector │ Stop Selector   │  ← 2 dropdowns side by side
├─────────────────────────────────┤
│ Quick Actions (3×2 grid)        │  ← 6 buttons
├─────────────────────────────────┤
│ Tour Conversation (ChatWindow)  │  ← reused component
│ - Host messages                 │
│ - Guest messages                │
│ - AI Translation/Explanation    │
│ - Safety Instructions           │
│ - System messages               │
├─────────────────────────────────┤
│ Tour Notes Panel                │  ← scrollable list
├─────────────────────────────────┤
│ Recording Area (RecordingArea)  │  ← reused component
│  🎤 Chủ tour nói | 🎤 Guest    │
└─────────────────────────────────┘
```

### Reused Components

- **ChatWindow** — Takes `messages` array prop, renders ChatBubble for each message. No modification needed.
- **RecordingArea** — Takes same props as in chat mode. Button labels may need minor prop additions for tour-specific text ("Chủ tour nói" vs "Chủ nói").
- **ConfirmationDialog** — Reused for tour note and end-tour confirmations.
- **ErrorBanner** — Reused for error display.

### RecordingArea Adaptation

Add optional props to RecordingArea: `hostLabel` (default `"Chủ nói"`), `guestLabel` (default `"Guest speaks"`), `showSummaryButton` (default `true`), `onQuickAction` (optional callback for a third button). Tour mode passes `hostLabel="Chủ tour nói"` and `showSummaryButton={false}`.

## Data Models

### tour_templates.json
```json
[{
  "id": "cai_rang_floating_market",
  "name": "Chợ nổi Cái Răng",
  "duration_minutes": 120,
  "description_vi": "...",
  "description_en": "...",
  "stops": [
    { "id": "welcome", "name_vi": "Đón khách", "name_en": "Welcome", "description_vi": "...", "description_en": "..." }
  ],
  "culture_keywords": ["chợ nổi", "ghe", "xuồng", "cây bẹo", ...]
}]
```

### tour_sessions.json
```json
[{
  "id": "tour_session_001",
  "tour_template_id": "cai_rang_floating_market",
  "tour_name": "Chợ nổi Cái Răng",
  "current_stop": "welcome",
  "num_guests": 4,
  "language": "en",
  "status": "active",
  "started_at": "2026-06-02T08:00:00.000Z",
  "ended_at": null,
  "messages": [],
  "notes": []
}]
```

### tour_notes.json
```json
[{
  "id": "note_001",
  "tour_session_id": "tour_session_001",
  "type": "guest_request",
  "content": "One guest requested vegetarian lunch after the tour.",
  "created_at": "2026-06-02T08:30:00.000Z"
}]
```

## Acceptance Criteria

1. **New tab** — "Tour Sông Nước" tab appears in sidebar
2. **Tour context** — Selecting a tour includes its name in AI responses
3. **Welcome script** — Quick action generates English welcome for selected tour
4. **Safety phrase** — Host Vietnamese safety instruction → clear English output
5. **Cultural explanation** — Guest question about floating market → simple English explanation
6. **Log note** — Note proposed → confirmation → saved only after confirm
7. **End tour summary** — Session with messages + notes → Vietnamese summary
8. **Backend reuse** — Uses existing LLM client, JSON store, confirmation flow
9. **No overengineering** — No GPS, maps, payment, or scheduling

## Error Handling

- **Network errors** — Show ErrorBanner with retry message
- **LLM unavailable** — Return 500 with Vietnamese error message (same pattern as chat.js)
- **Invalid session** — Return 404 for session lookups on unknown IDs
- **Missing required fields** — Return 400 with field name
- **JSON write failures** — .bak fallback already handled by jsonStore
