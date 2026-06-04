# Mekong Homestay Voice Assistant

Trợ lý ảo bằng giọng nói cho homestay miền Tây Nam Bộ.

## Quick Start

### Backend

```bash
cd backend
cp .env.example .env  # Add your OPENAI_API_KEY
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in Chrome or Edge (required for Web Speech API).

## Features

- 🎤 Voice input for host (Vietnamese) and guest (English)
- 🔄 Bidirectional translation with cultural context
- 🚤 Book boat tours via voice commands
- 📝 Guest notes (allergies, preferences, special requests)
- ⏰ Voice reminders
- 🍜 Menu translation with cultural explanations
- 📋 End-of-day AI summary
- 💾 All data stored as JSON files

## Tech Stack

- **Frontend:** React 18 + Vite 5 + Tailwind CSS 3
- **Backend:** Node.js 20 + Express 4
- **AI:** GPT-4o-mini (OpenAI SDK)
- **Speech:** Web Speech API (STT + TTS)

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/chat` | Send speech transcript, get translation or pending tool action |
| POST | `/api/actions/confirm` | Confirm and execute a pending tool action |
| POST | `/api/summarize` | Generate end-of-day summary from structured data |
| GET | `/api/health` | Health check |

## Project Structure

```
├── backend/
│   ├── server.js              # Express entry
│   ├── routes/
│   │   ├── chat.js            # POST /api/chat
│   │   ├── actions.js         # POST /api/actions/confirm
│   │   └── summarize.js       # POST /api/summarize
│   ├── handlers/
│   │   └── toolExecutor.js    # Execute confirmed tool calls
│   ├── tools/
│   │   └── definitions.js     # OpenAI function definitions
│   ├── prompts/
│   │   ├── mainAgent.js       # Main Agent system prompt
│   │   └── managerAgent.js    # Manager Agent system prompt
│   ├── store/
│   │   └── jsonStore.js       # JSON read/write with .bak fallback
│   └── data/
│       └── config/
│           └── pricing.json   # Fixed pricing table
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Root component + state management
│   │   ├── main.jsx           # React entry point
│   │   ├── index.css          # Tailwind + custom animations
│   │   ├── components/        # UI components
│   │   ├── hooks/
│   │   │   └── useSpeech.js   # Web Speech API hook
│   │   └── services/
│   │       └── apiClient.js   # API client
│   ├── index.html
│   └── vite.config.js
└── README.md
```
