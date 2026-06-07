// backend/rag/retrievers/hierarchicalRetriever.js
import { inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { memoryRecords } from '../../db/schema/index.js';
import { queryMemoryRecords } from '../../store/dbStore.js';
import { normalizeRetrievalConfig } from './flatRetriever.js';

const PARENT_TYPES = ['session_summary', 'topic_segment'];

/**
 * Hierarchical two-stage retrieval.
 *
 * Stage 1: Search ONLY parent summaries (session_summary, topic_segment)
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

  // === Stage 1: Coarse retrieval — only parent summaries ===
  const parentCandidates = await searchParentSummaries(embedding, queryMasked, filters, config);

  if (parentCandidates.length === 0) {
    return { hierarchicalEvidence: [], flatEvidence: [], sourceMessages: [], timeline: [], level: 'none' };
  }

  const parentIds = parentCandidates.map((p) => p.memoryRecord.id);

  // === Stage 2: Drill down to children ===
  const childRecords = await fetchChildMemories(parentIds, filters);

  // === Score children against query ===
  const scoredChildren = scoreChildrenAgainstQuery(childRecords, queryMasked);

  // === Stage 3: Group children by parent ===
  const hierarchicalEvidence = parentCandidates.map((parent) => ({
    summary: {
      id: parent.memoryRecord.id,
      type: parent.memoryRecord.type,
      topic: parent.memoryRecord.topic,
      content: parent.memoryRecord.content,
      similarityScore: parent.similarityScore,
      matchType: parent.matchType,
    },
    details: scoredChildren
      .filter((c) => c.parentId === parent.memoryRecord.id)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        type: c.type,
        topic: c.topic,
        content: c.content,
        score: c.score,
        source_message_ids: c.sourceMessageIds || [],
      })),
  }));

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

/**
 * Stage 1: Vector + text search over parent summaries only.
 * CRITICAL: Only searches records where parent_id IS NULL.
 */
async function searchParentSummaries(embedding, queryMasked, filters, config) {
  const results = [];

  // Vector search on parent types
  if (embedding && embedding.length > 0 && config.mode !== 'text_only') {
    const embeddingStr = `[${embedding.join(',')}]`;
    const conditions = buildFilterConditions(filters, PARENT_TYPES);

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
      ...filters,
      types: PARENT_TYPES,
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

/**
 * Score child records against the query.
 */
function scoreChildrenAgainstQuery(childRecords, queryMasked) {
  const queryLower = (queryMasked || '').toLowerCase();
  const queryTokens = queryLower.split(/\s+/).filter((t) => t.length > 1);

  const typePriority = {
    'guest_preference': 0.3,
    'service_request': 0.3,
    'action_item': 0.25,
    'promise': 0.2,
    'memory_fact': 0.15,
    'message': 0.1,
  };

  return childRecords.map((r) => {
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();

    let keywordScore = 0;
    for (const token of queryTokens) {
      if (contentLower.includes(token)) keywordScore += 0.1;
      if (topicLower.includes(token)) keywordScore += 0.2;
    }

    let recencyBonus = 0;
    if (r.created_at) {
      const ageDays = (Date.now() - new Date(r.created_at).getTime()) / (1000 * 60 * 60 * 24);
      recencyBonus = Math.max(0, 0.1 * (1 - ageDays / 90));
    }

    const statusBonus = r.status === 'open' ? 0.1 : 0;

    const score = keywordScore + (typePriority[r.type] || 0) + recencyBonus + statusBonus;

    return {
      ...r,
      parentId: r.parent_id,
      sourceMessageIds: r.source_message_ids,
      score,
    };
  });
}

function buildFilterConditions(filters, targetTypes) {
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
  if (targetTypes && targetTypes.length > 0) {
    conditions.push(inArray(memoryRecords.type, targetTypes));
  }
  // CRITICAL: Only search parent-level records (parent_id IS NULL)
  conditions.push(sql`${memoryRecords.parentId} IS NULL`);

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
