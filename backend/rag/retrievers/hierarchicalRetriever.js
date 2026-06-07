// backend/rag/retrievers/hierarchicalRetriever.js
import { inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { memoryRecords } from '../../db/schema/index.js';
import { queryMemoryRecords } from '../../store/dbStore.js';
import { normalizeRetrievalConfig, retrieve } from './flatRetriever.js';
import { rerankChildren } from '../reranker.js';

export const PARENT_TYPES = ['session_summary'];
export const CHILD_TYPES = [
  'topic_segment',
  'message',
  'memory_fact',
  'action_item',
  'guest_preference',
  'service_request',
  'promise',
];

/**
 * Hierarchical two-stage retrieval.
 *
 * Stage 1: Search ONLY root session summaries (session_summary)
 *          where parent_id IS NULL.
 * Stage 2: Drill down to child records via parent_id IN (...).
 * Stage 3: Group children by parent, score against query.
 *
 * @param {Object} plan - From queryRouter.route()
 * @param {Object} params
 * @param {string} params.queryMasked
 * @param {number[]} params.embedding - Query embedding vector
 * @param {Object} params.filters - { customer_id, conversation_id, date_from, date_to }
 * @param {Object} params.retrievalConfig - { mode, vectorTopK, textTopK, evidenceLimit }
 * @returns {Promise<Object>} { hierarchicalEvidence, flatEvidence, sourceMessages, timeline, level }
 */
export async function retrieveHierarchical(plan, { queryMasked, embedding, filters, retrievalConfig }) {
  const config = normalizeRetrievalConfig(retrievalConfig);
  const retrievalParams = { queryMasked, embedding, filters, retrievalConfig: config };

  // === Stage 1: Coarse retrieval — only parent summaries ===
  const parentCandidates = await searchParentSummaries(embedding, queryMasked, filters, config);

  if (parentCandidates.length === 0) {
    return runFlatFallback(plan, retrievalParams, 'flat_fallback_no_parents');
  }

  const parentIds = parentCandidates.map((p) => p.memoryRecord.id);

  // === Stage 2: Drill down to children ===
  const childRecords = await fetchChildMemories(parentIds, filters);
  if (childRecords.length === 0) {
    return runFlatFallback(plan, retrievalParams, 'flat_fallback_no_children');
  }

  // === Score children against query ===
  const scoredChildren = rerankChildren(childRecords, queryMasked).map((r) => ({
    ...r,
    parentId: r.parent_id || r.parentId,
    sourceMessageIds: r.source_message_ids || r.sourceMessageIds || [],
  }));

  // === Stage 3: Group children by parent ===
  const hierarchicalEvidence = parentCandidates.map((parent) => {
    const children = scoredChildren
      .filter((c) => c.parentId === parent.memoryRecord.id)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    // Aggregate source_message_ids from all children for frontend navigation
    const allSourceMessageIds = children.flatMap((c) => c.sourceMessageIds || []);

    return {
      // Top-level fields for frontend display & clickability
      conversation_id: parent.memoryRecord.conversationId || parent.memoryRecord.conversation_id,
      content: parent.memoryRecord.topic || parent.memoryRecord.content,
      source_message_ids: allSourceMessageIds,
      // Hierarchical structure for LLM prompt & detail expansion
      summary: {
        id: parent.memoryRecord.id,
        type: parent.memoryRecord.type,
        topic: parent.memoryRecord.topic,
        content: parent.memoryRecord.content,
        similarityScore: parent.similarityScore,
        matchType: parent.matchType,
      },
      details: children.map((c) => ({
        id: c.id,
        type: c.type,
        topic: c.topic,
        content: c.content,
        score: c.score,
        source_message_ids: c.sourceMessageIds || [],
      })),
    };
  });

  // Flat evidence for audit/fallback
  const flatEvidence = parentCandidates.map((p) => ({
    memoryRecord: p.memoryRecord,
    similarityScore: p.similarityScore,
    matchType: p.matchType,
  }));

  return {
    hierarchicalEvidence,
    flatEvidence,
    sourceMessages: [],
    timeline: buildTimeline(parentCandidates, scoredChildren),
    level: 'hierarchical',
  };
}

async function runFlatFallback(plan, retrievalParams, level) {
  const flatEvidence = await retrieve(plan, retrievalParams);
  return {
    hierarchicalEvidence: [],
    flatEvidence,
    sourceMessages: [],
    timeline: [],
    level,
  };
}

/**
 * Stage 1: Vector + text search over parent summaries only.
 * CRITICAL: Only searches records where parent_id IS NULL.
 */
async function searchParentSummaries(embedding, queryMasked, filters, config) {
  const results = [];
  const stage1Filters = buildStage1ParentFilters(filters);

  // Vector search on parent types
  if (embedding && embedding.length > 0 && config.mode !== 'text_only') {
    const embeddingStr = `[${embedding.join(',')}]`;
    const conditions = buildFilterConditions(stage1Filters);

    const query = sql`
      SELECT *, 1 - (${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}) AS similarity
      FROM ${memoryRecords}
      WHERE ${conditions}
        AND ${memoryRecords.embedding} IS NOT NULL
      ORDER BY ${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}
      LIMIT ${config.vectorTopK}
    `;

    const dbResult = await db.execute(query);
    for (const row of (dbResult.rows || dbResult)) {
      results.push({ memoryRecord: row, similarityScore: row.similarity || 0, matchType: 'vector' });
    }
  }

  // Text search on parent types
  if (queryMasked && queryMasked.trim().length > 0 && config.mode !== 'vector_only') {
    const textFilters = {
      ...stage1Filters,
      limit: config.textTopK,
      searchTerms: extractSearchTermsForHierarchy(queryMasked),
    };
    const textResults = await queryMemoryRecords(textFilters);
    for (const r of textResults) {
      if (!results.some((existing) => existing.memoryRecord.id === r.id)) {
        results.push({ memoryRecord: r, similarityScore: 0.5, matchType: 'text' });
      }
    }
  }

  return results
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, config.evidenceLimit);
}

/**
 * Stage 2: Fetch child records by parent_id.
 * Uses IN clause on parent_id — this is the hierarchy link.
 */
async function fetchChildMemories(parentIds, filters) {
  if (parentIds.length === 0) return [];

  const conditions = [inArray(memoryRecords.parentId, parentIds)];

  if (filters.customer_id) {
    conditions.push(sql`${memoryRecords.customerId} = ${filters.customer_id}`);
  }
  if (filters.status && filters.status.length > 0) {
    conditions.push(inArray(memoryRecords.status, filters.status));
  }

  const whereClause = sql.join(conditions, sql` AND `);

  const query = sql`
    SELECT id, type, topic, content, parent_id, source_message_ids,
           status, start_time, created_at, confidence
    FROM ${memoryRecords}
    WHERE ${whereClause}
    ORDER BY COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) DESC
    LIMIT 200
  `;

  const dbResult = await db.execute(query);
  return (dbResult.rows || dbResult);
}

export function buildStage1ParentFilters(filters = {}) {
  return {
    ...filters,
    types: PARENT_TYPES,
    parentIdIsNull: true,
  };
}

export function buildFilterConditions(filters = {}) {
  const conditions = [sql`1=1`];

  if (filters.customer_id) {
    conditions.push(sql`${memoryRecords.customerId} = ${filters.customer_id}`);
  }
  if (filters.conversation_id) {
    conditions.push(sql`${memoryRecords.conversationId} = ${filters.conversation_id}`);
  }
  if (filters.date_from) {
    conditions.push(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) >= ${filters.date_from}`);
  }
  if (filters.date_to) {
    conditions.push(sql`COALESCE(${memoryRecords.startTime}, ${memoryRecords.createdAt}) <= ${filters.date_to}`);
  }
  if (filters.types && filters.types.length > 0) {
    conditions.push(inArray(memoryRecords.type, filters.types));
  }
  if (filters.parentIdIsNull) {
    conditions.push(sql`${memoryRecords.parentId} IS NULL`);
  }

  return sql.join(conditions, sql` AND `);
}

function extractSearchTermsForHierarchy(queryMasked) {
  const tokens = String(queryMasked || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
  return [...new Set(tokens)];
}

function buildTimeline(parentCandidates, childRecords) {
  const entries = [];
  for (const p of parentCandidates) {
    entries.push({
      time: p.memoryRecord.start_time || p.memoryRecord.created_at,
      type: p.memoryRecord.type,
      topic: p.memoryRecord.topic,
      id: p.memoryRecord.id,
      level: 'parent',
    });
  }
  for (const c of childRecords) {
    entries.push({
      time: c.start_time || c.created_at,
      type: c.type,
      topic: c.topic,
      id: c.id,
      level: 'child',
      parentId: c.parent_id,
    });
  }
  return entries.sort((a, b) => new Date(a.time) - new Date(b.time));
}
