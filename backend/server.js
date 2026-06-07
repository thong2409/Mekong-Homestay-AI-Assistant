import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { chatRouter } from './routes/chat.js';
import { actionsRouter } from './routes/actions.js';
import { summarizeRouter } from './routes/summarize.js';
import { chatsRouter } from './routes/chats.js';
import { operationsRouter } from './routes/operations.js';
import { tourRouter } from './routes/tour.js';
import { assistantRouter } from './routes/assistant.js';
import { adminRouter } from './routes/admin.js';
import { ragRouter } from './routes/rag.js';
import { listTours, listNotes, listReminders } from './store/dbStore.js';
import { toApiPayload } from './apiContract.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/actions/confirm', actionsRouter);
app.use('/api/summarize', summarizeRouter);
app.use('/api/tour', tourRouter);
app.use('/api/assistant', assistantRouter);

// Serve static data files (pricing config only — not runtime data)
app.use('/api/data/config', express.static('data/config'));

// GET endpoints for persisted data (so frontend can reload on refresh)
app.get('/api/tours', async (_req, res) => {
  try {
    res.json(toApiPayload(await listTours()));
  } catch (err) {
    console.error('Error reading tours:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu tours.' });
  }
});

app.get('/api/notes', async (_req, res) => {
  try {
    res.json(toApiPayload(await listNotes()));
  } catch (err) {
    console.error('Error reading notes:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu notes.' });
  }
});

app.get('/api/reminders', async (_req, res) => {
  try {
    res.json(toApiPayload(await listReminders()));
  } catch (err) {
    console.error('Error reading reminders:', err);
    res.status(500).json({ error: 'Không thể đọc dữ liệu reminders.' });
  }
});

app.use('/api', operationsRouter);

// Admin routes
app.use('/api/admin', adminRouter);

// RAG routes
app.use('/api/rag', ragRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
});

app.listen(PORT, () => {
  console.log(`Mekong Homestay backend running on http://localhost:${PORT}`);
});

export { app };
