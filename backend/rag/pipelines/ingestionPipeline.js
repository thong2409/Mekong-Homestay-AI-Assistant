import { v4 as uuidv4 } from 'uuid';
import {
  listConversations, getConversation, listMessages,
  updateMessageMasked, insertMemoryRecords,
  getExistingMemoryHash, deleteMemoryRecordsByConversation,
} from '../../store/dbStore.js';
import { maskText, hashText, assertSafeText } from '../privacy.js';
import { embedBatch, getModelName } from '../embeddings.js';
import { extractMemories } from '../memoryExtractor.js';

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
    conversations = conv ? [conv] : [];
  } else {
    conversations = await listConversations();
    if (limit) conversations = conversations.slice(0, limit);
  }
  stats.conversationsProcessed = conversations.length;

  // Step 2: Process each conversation
  for (const conversation of conversations) {
    try {
      onProgress?.({ phase: 'start', conversationId: conversation.id, stats: {} });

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

      if (records.length === 0) continue;
      stats.memoriesExtracted += records.length;

      // Step 3: Prepare records with parent-child linking
      onProgress?.({ phase: 'prepare', conversationId: conversation.id, stats: {} });
      const idMap = new Map(); // index -> generated UUID
      const toInsert = [];

      // Pre-generate IDs for all records
      for (let i = 0; i < records.length; i++) {
        idMap.set(i, uuidv4());
      }

      for (let i = 0; i < records.length; i++) {
        const record = records[i];

        // Privacy: second pass masking
        const maskedContent = maskText(record.content);
        assertSafeText(maskedContent);
        const contentHash = hashText(maskedContent);

        // Dedup check
        if (!force && await getExistingMemoryHash(conversation.id, record.type, contentHash)) {
          stats.memoriesSkipped++;
          continue;
        }

        // Resolve parent_id from parent_index
        let parentId = null;
        if (record.parent_index !== null && record.parent_index !== undefined) {
          parentId = idMap.get(record.parent_index) || null;
        }
        // session_summary has parent_index=null -> parentId stays null (root)

        toInsert.push({
          id: idMap.get(i),
          conversation_id: conversation.id,
          customer_id: record.customer_id || conversation.customerId || null,
          parent_id: parentId,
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
