// backend/rag/retriever.js
import { inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { memoryRecords } from '../../db/schema/index.js';
import { queryMemoryRecords } from '../../store/dbStore.js';

const DEFAULT_VECTOR_LIMIT = 20;
const DEFAULT_TEXT_LIMIT = 10;
const DEFAULT_EVIDENCE_LIMIT = 8;

export const DEFAULT_RETRIEVAL_CONFIG = {
  mode: 'hybrid',
  vectorTopK: DEFAULT_VECTOR_LIMIT,
  textTopK: DEFAULT_TEXT_LIMIT,
  evidenceLimit: DEFAULT_EVIDENCE_LIMIT,
};

function clampInteger(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeRetrievalConfig(config = {}) {
  const raw = config && typeof config === 'object' ? config : {};
  const mode = raw.mode === 'vector_only' ? 'vector_only' : 'hybrid';

  return {
    mode,
    vectorTopK: clampInteger(raw.vectorTopK ?? raw.vector_top_k, 1, 50, DEFAULT_RETRIEVAL_CONFIG.vectorTopK),
    textTopK: clampInteger(raw.textTopK ?? raw.text_top_k, 1, 50, DEFAULT_RETRIEVAL_CONFIG.textTopK),
    evidenceLimit: clampInteger(raw.evidenceLimit ?? raw.evidence_limit, 1, 20, DEFAULT_RETRIEVAL_CONFIG.evidenceLimit),
  };
}

const STOP_WORDS = new Set([
  'anh', 'chị', 'cho', 'của', 'có', 'còn', 'đã', 'đang', 'đâu', 'gì',
  'hỏi', 'khách', 'không', 'là', 'mình', 'nào', 'nói', 'này', 'ra',
  'rằng', 'thì', 'tôi', 'trong', 'và', 'về', 'với', 'vì', 'con', 'bị',
  'a', 'an', 'and', 'are', 'ask', 'asked', 'about', 'did', 'do', 'does',
  'for', 'guest', 'in', 'is', 'me', 'of', 'the', 'to', 'what', 'where',
]);

function extractSearchTerms(queryMasked) {
  const tokens = String(queryMasked || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));

  const terms = new Set(tokens);
  for (let i = 0; i < tokens.length - 1; i++) {
    terms.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return [...terms];
}

function getRecordId(result) {
  return result.memoryRecord.id;
}

function getRecordTime(result) {
  return result.memoryRecord.start_time || result.memoryRecord.created_at || 0;
}

async function vectorSearch(embedding, filters, targetTypes, limit) {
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
    conditions.push(inArray(memoryRecords.type, targetTypes));
  }

  const whereClause = sql.join(conditions, sql` AND `);

  const query = sql`
    SELECT *, 1 - (${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}) AS similarity
    FROM ${memoryRecords}
    WHERE ${whereClause}
      AND ${memoryRecords.embedding} IS NOT NULL
    ORDER BY ${memoryRecords.embedding} <=> ${sql.raw(`'${embeddingStr}'::vector`)}
    LIMIT ${limit}
  `;

  const result = await db.execute(query);
  return (result.rows || result).map((r) => ({
    memoryRecord: r,
    similarityScore: r.similarity || 0,
    matchType: 'vector',
  }));
}

async function textSearch(queryMasked, filters, targetTypes, limit) {
  if (!queryMasked || queryMasked.trim().length === 0) return [];

  const metadataFilters = { ...filters };
  if (targetTypes && targetTypes.length > 0) {
    metadataFilters.types = targetTypes;
  }
  const searchTerms = extractSearchTerms(queryMasked);
  if (searchTerms.length === 0) return [];

  metadataFilters.searchTerms = searchTerms;
  metadataFilters.limit = limit;

  const records = await queryMemoryRecords(metadataFilters);

  const scored = records.map((r) => {
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();
    let score = 0;
    for (const term of searchTerms) {
      const isPhrase = term.includes(' ');
      if (contentLower.includes(term)) score += isPhrase ? 1.5 : 0.5;
      if (topicLower.includes(term)) score += isPhrase ? 3.0 : 1.0;
    }
    return { memoryRecord: r, similarityScore: score, matchType: 'text' };
  });

  const minTextScore = searchTerms.length > 2 ? 1.0 : 0.5;
  return scored
    .filter((s) => s.similarityScore >= minTextScore)
    .sort((a, b) => b.similarityScore - a.similarityScore);
}

function deduplicate(vectorResults, textResults, evidenceLimit) {
  const byId = new Map();

  function addResult(result) {
    const id = getRecordId(result);
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, {
        ...result,
        vectorScore: result.matchType === 'vector' ? result.similarityScore : 0,
        textScore: result.matchType === 'text' ? result.similarityScore : 0,
      });
      return;
    }

    existing.vectorScore = Math.max(
      existing.vectorScore || 0,
      result.matchType === 'vector' ? result.similarityScore : 0
    );
    existing.textScore = Math.max(
      existing.textScore || 0,
      result.matchType === 'text' ? result.similarityScore : 0
    );
    existing.similarityScore = Math.max(existing.similarityScore || 0, result.similarityScore || 0);
    existing.matchType = existing.textScore > 0 && existing.vectorScore > 0
      ? 'hybrid'
      : existing.textScore > 0 ? 'text' : 'vector';
  }

  for (const result of textResults) addResult(result);
  for (const result of vectorResults) addResult(result);

  const hasTextMatches = textResults.length > 0;
  const merged = [...byId.values()]
    .filter((result) => !hasTextMatches || result.textScore > 0);

  merged.sort((a, b) => {
    const aRank = (a.textScore || 0) * 10 + (a.vectorScore || 0);
    const bRank = (b.textScore || 0) * 10 + (b.vectorScore || 0);
    if (bRank !== aRank) return bRank - aRank;
    return new Date(getRecordTime(b)) - new Date(getRecordTime(a));
  });

  return merged.slice(0, evidenceLimit);
}

export async function retrieve(plan, { queryMasked, embedding, filters, retrievalConfig }) {
  const targetTypes = plan.targetTypes;
  const config = normalizeRetrievalConfig(retrievalConfig);

  let vectorResults = [];
  let textResults = [];

  if ((plan.needsVectorSearch || config.mode === 'vector_only') && embedding) {
    vectorResults = await vectorSearch(embedding, filters, targetTypes, config.vectorTopK);
  }

  if (config.mode === 'hybrid' && plan.needsTextSearch) {
    textResults = await textSearch(queryMasked, filters, targetTypes, config.textTopK);
  }

  return deduplicate(vectorResults, textResults, config.evidenceLimit);
}
