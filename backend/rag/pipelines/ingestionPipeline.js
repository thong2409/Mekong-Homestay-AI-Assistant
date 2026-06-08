import { v4 as uuidv4 } from 'uuid';
import {
  listConversations, getConversation, listMessages,
  updateMessageMasked, insertMemoryRecords,
  getExistingMemoryHash, deleteMemoryRecordsByConversation,
  getRootSessionSummary,
} from '../../store/dbStore.js';
import { maskText, hashText, assertSafeText } from '../privacy.js';
import { embedBatch, getModelName } from '../embeddings.js';
import { extractMemories } from '../memoryExtractor.js';

function firstTimestamp(messages) {
  return messages.length > 0 ? messages[0].timestamp || null : null;
}

function lastTimestamp(messages) {
  return messages.length > 0 ? messages[messages.length - 1].timestamp || null : null;
}

function buildFallbackSessionSummary(conversation, messages) {
  const snippets = messages
    .map((m) => m.contentMasked || maskText(m.displayText))
    .filter((text) => typeof text === 'string' && text.trim().length > 0)
    .slice(0, 5)
    .join(' | ');

  return {
    type: 'session_summary',
    topic: 'Conversation summary',
    content: snippets
      ? `Conversation summary: ${snippets}`
      : `Conversation summary for conversation ${conversation.id}`,
    source_message_ids: messages.map((m) => m.id).filter(Boolean),
    start_time: firstTimestamp(messages),
    end_time: lastTimestamp(messages),
    importance_score: 0.3,
    confidence: 0.3,
    status: 'unknown',
    due_at: null,
    related_entity_type: 'conversation',
    related_entity_id: conversation.id,
    customer_id: conversation.customerId || null,
    parent_index: null,
  };
}

function selectSessionSummary(records, conversation, messages) {
  const summaries = records.filter((record) => record.type === 'session_summary');
  if (summaries.length === 0) {
    return buildFallbackSessionSummary(conversation, messages);
  }

  return [...summaries].sort((a, b) => {
    const confidenceDelta = (b.confidence ?? -1) - (a.confidence ?? -1);
    if (confidenceDelta !== 0) return confidenceDelta;
    return (b.importance_score ?? -1) - (a.importance_score ?? -1);
  })[0];
}

export function buildDeterministicHierarchy({ records = [], conversation, messages = [], createId = uuidv4 }) {
  const summary = selectSessionSummary(records, conversation, messages);
  const summaryId = createId();

  const rootSummary = {
    ...summary,
    id: summaryId,
    parent_id: null,
    parent_index: null,
  };

  const childRecords = records
    .filter((record) => record.type !== 'session_summary')
    .map((record) => ({
      ...record,
      id: createId(),
      parent_id: summaryId,
      parent_index: 0,
    }));

  return [rootSummary, ...childRecords];
}

function shouldIngestConversation(conversation) {
  return conversation?.type !== 'assistant';
}

/**
 * Run memory extraction + embedding for one or more conversations.
 *
 * @param {Object} options
 * @param {string} [options.conversationId] - Single conversation (omit for all)
 * @param {boolean} [options.force=false] - Delete existing memories before re-extracting
 * @param {number} [options.limit] - Max conversations to process
 * @param {function} [options.onProgress] - ({ phase, conversationId, stats }) => void
 * @returns {Promise<IngestionResult>}
 */
export async function runIngestionPipeline(options = {}) {
  const { conversationId, force = false, limit = null, onProgress } = options;

  const stats = {
    conversationsProcessed: 0,
    conversationsSkipped: 0,
    messagesMasked: 0,
    memoriesExtracted: 0,
    memoriesInserted: 0,
    memoriesSkipped: 0,
    errors: [],
  };

  // Step 1: Select conversations
  let conversations;
  if (conversationId) {
    const conv = await getConversation(conversationId);
    conversations = conv && shouldIngestConversation(conv) ? [conv] : [];
  } else {
    conversations = (await listConversations()).filter(shouldIngestConversation);
    if (limit) conversations = conversations.slice(0, limit);
  }
  stats.conversationsProcessed = conversations.length;

  // Step 2: Process each conversation
  for (const conversation of conversations) {
    try {
      onProgress?.({ phase: 'start', conversationId: conversation.id, stats: {} });

      const existingSummary = force ? null : await getRootSessionSummary(conversation.id);
      if (existingSummary) {
        stats.conversationsSkipped++;
        onProgress?.({ phase: 'skip-existing', conversationId: conversation.id, stats: {} });
        continue;
      }

      // Load messages
      const msgs = await listMessages(conversation.id);
      if (msgs.length === 0) continue;

      // Mask messages
      onProgress?.({ phase: 'mask', conversationId: conversation.id, stats: {} });
      for (const msg of msgs) {
        if (!msg.contentMasked) {
          const masked = maskText(msg.displayText);
          const hash = hashText(masked);
          await updateMessageMasked(msg.id, masked, hash);
          msg.contentMasked = masked;
          msg.contentHash = hash;
          stats.messagesMasked++;
        }
      }

      // Delete existing memories if force
      if (force) {
        await deleteMemoryRecordsByConversation(conversation.id);
      }

      // Extract memories (now hierarchy-aware)
      onProgress?.({ phase: 'extract', conversationId: conversation.id, stats: {} });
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

      const hierarchyRecords = buildDeterministicHierarchy({
        records,
        conversation,
        messages: msgs,
      });
      stats.memoriesExtracted += hierarchyRecords.length;

      // Step 3: Prepare records with parent-child linking
      onProgress?.({ phase: 'prepare', conversationId: conversation.id, stats: {} });
      const toInsert = [];
      const summaryId = hierarchyRecords[0].id;

      for (const record of hierarchyRecords) {
        const isSummary = record.type === 'session_summary';

        // Privacy: second pass masking
        const maskedContent = maskText(record.content);
        assertSafeText(maskedContent);
        const contentHash = hashText(maskedContent);

        // Dedup check
        if (!isSummary && !force && await getExistingMemoryHash(conversation.id, record.type, contentHash)) {
          stats.memoriesSkipped++;
          continue;
        }

        toInsert.push({
          id: isSummary ? summaryId : record.id,
          conversation_id: conversation.id,
          customer_id: record.customer_id || conversation.customerId || null,
          parent_id: isSummary ? null : summaryId,
          type: record.type,
          topic: record.topic || null,
          content: maskedContent,
          embedding: null,
          source_message_ids: record.source_message_ids || [],
          start_time: record.start_time || null,
          end_time: record.end_time || null,
          importance_score: record.importance_score,
          confidence: record.confidence,
          status: record.status || 'unknown',
          due_at: record.due_at || null,
          related_entity_type: record.related_entity_type || null,
          related_entity_id: record.related_entity_id || null,
          embedding_model: getModelName(),
          content_hash: contentHash,
          metadata: {},
        });
      }

      if (toInsert.length === 0) continue;

      // Step 4: Embed all records (both parent summaries AND child details)
      onProgress?.({ phase: 'embed', conversationId: conversation.id, stats: {} });
      const contents = toInsert.map((r) => r.content);
      const embeddings = await embedBatch(contents);
      for (let i = 0; i < toInsert.length; i++) {
        toInsert[i].embedding = embeddings[i];
      }

      // Step 5: Insert
      onProgress?.({ phase: 'insert', conversationId: conversation.id, stats: {} });
      await insertMemoryRecords(toInsert);
      stats.memoriesInserted += toInsert.length;

    } catch (err) {
      stats.errors.push({ conversationId: conversation.id, error: err.message });
    }
  }

  return stats;
}
