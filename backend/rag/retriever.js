// backend/rag/retriever.js
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { memoryRecords } from '../db/schema/index.js';
import { queryMemoryRecords } from '../store/dbStore.js';

const VECTOR_LIMIT = 20;
const TEXT_LIMIT = 10;

async function vectorSearch(embedding, filters, targetTypes) {
  if (!embedding || embedding.length === 0) return [];

  const embeddingStr = `[${embedding.join(',')}]`;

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
    conditions.push(
      sql`${memoryRecords.type} IN ${targetTypes}`
    );
  }

  const whereClause = sql.join(conditions, sql` AND `);

  const query = sql`
    SELECT *, 1 - (${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}) AS similarity
    FROM ${memoryRecords}
    WHERE ${whereClause}
      AND ${memoryRecords.embedding} IS NOT NULL
    ORDER BY ${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}
    LIMIT ${VECTOR_LIMIT}
  `;

  const result = await db.execute(query);
  return (result.rows || result).map((r) => ({
    memoryRecord: r,
    similarityScore: r.similarity || 0,
    matchType: 'vector',
  }));
}

async function textSearch(queryMasked, filters, targetTypes) {
  if (!queryMasked || queryMasked.trim().length === 0) return [];

  const metadataFilters = { ...filters };
  if (targetTypes && targetTypes.length > 0) {
    metadataFilters.types = targetTypes;
  }
  metadataFilters.limit = TEXT_LIMIT;

  const records = await queryMemoryRecords(metadataFilters);

  const keywords = queryMasked.split(/\s+/).filter((w) => w.length > 1);
  if (keywords.length === 0) {
    return records.map((r) => ({ memoryRecord: r, similarityScore: 0, matchType: 'metadata' }));
  }

  const scored = records.map((r) => {
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      const kwLower = kw.toLowerCase();
      if (contentLower.includes(kwLower)) score += 0.5;
      if (topicLower.includes(kwLower)) score += 1.0;
    }
    return { memoryRecord: r, similarityScore: score, matchType: 'text' };
  });

  return scored.filter((s) => s.similarityScore > 0).sort((a, b) => b.similarityScore - a.similarityScore);
}

function deduplicate(vectorResults, textResults) {
  const seen = new Set();
  const merged = [];

  for (const result of [...vectorResults, ...textResults]) {
    const id = result.memoryRecord.id;
    if (seen.has(id)) continue;
    seen.add(id);
    merged.push(result);
  }

  merged.sort((a, b) => {
    if (a.matchType === 'vector' && b.matchType !== 'vector') return -1;
    if (a.matchType !== 'vector' && b.matchType === 'vector') return 1;
    const aTime = a.memoryRecord.start_time || a.memoryRecord.created_at;
    const bTime = b.memoryRecord.start_time || b.memoryRecord.created_at;
    return new Date(bTime) - new Date(aTime);
  });

  return merged;
}

export async function retrieve(plan, { queryMasked, embedding, filters }) {
  const targetTypes = plan.targetTypes;

  let vectorResults = [];
  let textResults = [];

  if (plan.needsVectorSearch && embedding) {
    vectorResults = await vectorSearch(embedding, filters, targetTypes);
  }

  if (plan.needsTextSearch) {
    textResults = await textSearch(queryMasked, filters, targetTypes);
  }

  return deduplicate(vectorResults, textResults);
}
