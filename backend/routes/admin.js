import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { seedAll, deleteMemoryRecordsByConversationType } from '../store/dbStore.js';
import { runIngestionPipeline } from '../rag/pipelines/ingestionPipeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const CHECKPOINT_DIR = path.join(DATA_DIR, 'sample_checkpoint');

const router = Router();

// POST /api/admin/reset-sample-data
router.post('/reset-sample-data', async (_req, res) => {
  try {
    if (!fs.existsSync(CHECKPOINT_DIR)) {
      return res.status(400).json({ error: 'Sample checkpoint not found. Run generate_sample_data.cjs first.' });
    }

    const readCheckpoint = (filename) => {
      const filePath = path.join(CHECKPOINT_DIR, filename);
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      }
      return [];
    };

    const readCheckpointChats = () => {
      const chatsDir = path.join(CHECKPOINT_DIR, 'chats');
      const indexPath = path.join(chatsDir, 'index.json');
      if (!fs.existsSync(indexPath)) {
        return { conversations: [], messages: [] };
      }

      const conversations = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
      const messages = [];
      for (const chat of conversations) {
        const messagesPath = path.join(chatsDir, `chat-${chat.id}.json`);
        if (!fs.existsSync(messagesPath)) continue;

        const chatMessages = JSON.parse(fs.readFileSync(messagesPath, 'utf-8'));
        for (let sequenceIndex = 0; sequenceIndex < chatMessages.length; sequenceIndex++) {
          messages.push({
            ...chatMessages[sequenceIndex],
            conversation_id: chat.id,
            sequenceIndex,
          });
        }
      }

      return { conversations, messages };
    };

    const tours = readCheckpoint('tours.json');
    const notes = readCheckpoint('notes.json');
    const reminders = readCheckpoint('reminders.json');
    const rooms = readCheckpoint('rooms.json');
    const marketTours = readCheckpoint('market_tours.json');
    const lunchOrders = readCheckpoint('lunch_orders.json');
    const customers = readCheckpoint('customers.json');
    const { conversations, messages } = readCheckpointChats();

    const result = await seedAll({ tours, notes, reminders, rooms, marketTours, lunchOrders, customers, conversations, messages });

    const totalRecords = Object.values(result).reduce((a, b) => a + b, 0);

    res.json({
      success: true,
      message: `Đã khôi phục dữ liệu mẫu thành công! (${totalRecords} bản ghi)`,
      results: Object.entries(result).map(([key, entries]) => ({ file: `${key}.json`, entries })),
    });
  } catch (err) {
    console.error('Reset sample data error:', err);
    res.status(500).json({ error: `Lỗi khôi phục dữ liệu: ${err.message}` });
  }
});

// POST /api/admin/rag/backfill
router.post('/rag/backfill', async (req, res) => {
  const requestId = req.get('x-request-id') || uuidv4();
  const startTime = Date.now();
  const { conversation_id, force = false, limit = null } = req.body || {};

  try {
    const excludedAssistantMemoriesDeleted = await deleteMemoryRecordsByConversationType('assistant');

    const stats = await runIngestionPipeline({
      conversationId: conversation_id || undefined,
      force: Boolean(force),
      limit: limit ?? null,
      onProgress: ({ phase, conversationId, stats: phaseStats }) => {
        console.log(JSON.stringify({
          ts: new Date().toISOString(),
          event: `backfill-${phase}`,
          request_id: requestId,
          conversation_id: conversationId,
          phase,
        }));
      },
    });

    const totalMs = Date.now() - startTime;
    res.json({
      ...stats,
      excludedAssistantMemoriesDeleted,
      request_id: requestId,
      elapsed_ms: totalMs,
      conversations_processed: stats.conversationsProcessed,
      conversations_skipped: stats.conversationsSkipped,
      messages_masked: stats.messagesMasked,
      memories_extracted: stats.memoriesExtracted,
      memories_inserted: stats.memoriesInserted,
      memories_skipped: stats.memoriesSkipped,
      excluded_assistant_memories_deleted: excludedAssistantMemoriesDeleted,
    });
  } catch (err) {
    const totalMs = Date.now() - startTime;
    console.error(JSON.stringify({
      ts: new Date().toISOString(),
      event: 'backfill-failed',
      request_id: requestId,
      elapsed_ms: totalMs,
      error: err.message,
    }));
    res.status(500).json({ error: `Backfill failed: ${err.message}`, elapsed_ms: totalMs });
  }
});

export { router as adminRouter };
