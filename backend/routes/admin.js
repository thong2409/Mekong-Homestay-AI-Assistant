import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import {
  seedAll,
  listConversations, listMessages, getConversation,
  updateMessageMasked, insertMemoryRecords,
  getExistingMemoryHash, deleteMemoryRecordsByConversation,
} from '../store/dbStore.js';
import { maskText, hashText, assertSafeText } from '../rag/privacy.js';
import { embedBatch, getModelName } from '../rag/embeddings.js';
import { extractMemories } from '../rag/memoryExtractor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const CHECKPOINT_DIR = path.join(DATA_DIR, 'sample_checkpoint');

const router = Router();

function serializeError(err) {
  return {
    name: err?.name,
    message: err?.message,
    code: err?.code,
    detail: err?.detail,
    stack: err?.stack,
  };
}

function logBackfill(level, payload) {
  const entry = {
    ts: new Date().toISOString(),
    route: '/api/admin/rag/backfill',
    ...payload,
  };
  const line = JSON.stringify(entry);

  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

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
  let routePhase = 'init';

  const stats = {
    request_id: requestId,
    conversations_processed: 0,
    messages_masked: 0,
    memories_extracted: 0,
    memories_inserted: 0,
    memories_skipped: 0,
    errors: [],
  };

  logBackfill('info', {
    event: 'backfill-start',
    request_id: requestId,
    conversation_id: conversation_id || null,
    force: Boolean(force),
    limit: limit ?? null,
  });

  try {
    routePhase = 'select-conversations';
    let conversations;
    if (conversation_id) {
      const conv = await getConversation(conversation_id);
      conversations = conv ? [conv] : [];
    } else {
      conversations = await listConversations();
      if (limit) {
        conversations = conversations.slice(0, limit);
      }
    }

    stats.conversations_processed = conversations.length;
    logBackfill('info', {
      event: 'backfill-conversations-selected',
      request_id: requestId,
      conversation_count: conversations.length,
    });

    routePhase = 'process-conversations';
    for (const conversation of conversations) {
      let conversationPhase = 'list-messages';
      const conversationStats = {
        conversation_id: conversation.id,
        message_count: 0,
        messages_masked: 0,
        memories_extracted: 0,
        memories_skipped: 0,
        memories_inserted: 0,
      };

      try {
        const msgs = await listMessages(conversation.id);
        conversationStats.message_count = msgs.length;

        if (msgs.length === 0) {
          logBackfill('info', {
            event: 'backfill-conversation-skipped',
            request_id: requestId,
            conversation_id: conversation.id,
            reason: 'no-messages',
          });
          continue;
        }

        conversationPhase = 'mask-messages';
        for (const msg of msgs) {
          if (!msg.contentMasked) {
            const masked = maskText(msg.displayText);
            const hash = hashText(masked);
            await updateMessageMasked(msg.id, masked, hash);
            msg.contentMasked = masked;
            msg.contentHash = hash;
            stats.messages_masked++;
            conversationStats.messages_masked++;
          }
        }

        if (force) {
          conversationPhase = 'delete-existing-memories';
          await deleteMemoryRecordsByConversation(conversation.id);
        }

        conversationPhase = 'extract-memories';
        const { records } = await extractMemories({
          conversation: {
            id: conversation.id,
            customerId: conversation.customerId,
            guestName: conversation.guestName,
            checkinDate: conversation.checkinDate,
            checkoutDate: conversation.checkoutDate,
            language: conversation.language,
            type: conversation.type,
          },
          messages: msgs,
        });

        if (records.length === 0) {
          logBackfill('info', {
            event: 'backfill-conversation-skipped',
            request_id: requestId,
            conversation_id: conversation.id,
            reason: 'no-memories-extracted',
            message_count: conversationStats.message_count,
            messages_masked: conversationStats.messages_masked,
          });
          continue;
        }

        stats.memories_extracted += records.length;
        conversationStats.memories_extracted = records.length;

        const contents = [];
        const toInsert = [];

        conversationPhase = 'prepare-memory-records';
        for (const record of records) {
          const maskedContent = maskText(record.content);
          assertSafeText(maskedContent);
          const contentHash = hashText(maskedContent);

          if (!force && await getExistingMemoryHash(conversation.id, record.type, contentHash)) {
            stats.memories_skipped++;
            conversationStats.memories_skipped++;
            continue;
          }

          record.content = maskedContent;
          record.content_hash = contentHash;
          record.conversation_id = conversation.id;
          record.embedding_model = getModelName();

          contents.push(maskedContent);
          toInsert.push(record);
        }

        if (toInsert.length === 0) {
          logBackfill('info', {
            event: 'backfill-conversation-skipped',
            request_id: requestId,
            conversation_id: conversation.id,
            reason: 'all-memories-already-exist',
            ...conversationStats,
          });
          continue;
        }

        conversationPhase = 'embed-memories';
        const embeddings = await embedBatch(contents);

        for (let i = 0; i < toInsert.length; i++) {
          toInsert[i].embedding = embeddings[i];
        }

        conversationPhase = 'insert-memory-records';
        await insertMemoryRecords(toInsert);
        stats.memories_inserted += toInsert.length;
        conversationStats.memories_inserted = toInsert.length;

        logBackfill('info', {
          event: 'backfill-conversation-complete',
          request_id: requestId,
          ...conversationStats,
        });

      } catch (convErr) {
        stats.errors.push({
          conversation_id: conversation.id,
          phase: conversationPhase,
          error: convErr.message,
        });
        logBackfill('error', {
          event: 'backfill-conversation-error',
          request_id: requestId,
          conversation_id: conversation.id,
          phase: conversationPhase,
          error: serializeError(convErr),
          conversation_stats: conversationStats,
        });
      }
    }

    const totalMs = Date.now() - startTime;
    logBackfill(stats.errors.length > 0 ? 'warn' : 'info', {
      event: 'backfill-complete',
      request_id: requestId,
      elapsed_ms: totalMs,
      stats,
    });
    res.json({
      ...stats,
      elapsed_ms: totalMs,
    });
  } catch (err) {
    const totalMs = Date.now() - startTime;
    logBackfill('error', {
      event: 'backfill-failed',
      request_id: requestId,
      phase: routePhase,
      elapsed_ms: totalMs,
      error: serializeError(err),
      stats,
    });
    res.status(500).json({ error: `Backfill failed: ${err.message}`, ...stats, elapsed_ms: totalMs });
  }
});

export { router as adminRouter };
