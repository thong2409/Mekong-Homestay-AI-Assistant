import { beforeEach, describe, expect, it, vi } from 'vitest';

function flattenSql(value, seen = new Set()) {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => flattenSql(item, seen)).join(' ');
  }
  if (Array.isArray(value.value)) {
    return value.value.join(' ');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'value')) {
    return flattenSql(value.value, seen);
  }
  if (Object.prototype.hasOwnProperty.call(value, 'name')) {
    return String(value.name);
  }
  if (Array.isArray(value.queryChunks)) {
    return flattenSql(value.queryChunks, seen);
  }
  if (Object.prototype.hasOwnProperty.call(value, 'encoder') && Object.prototype.hasOwnProperty.call(value, 'value')) {
    return flattenSql(value.value, seen);
  }

  return Object.values(value).map((item) => flattenSql(item, seen)).join(' ');
}

async function loadRetriever({
  dbExecuteImpl = async () => ({ rows: [] }),
  queryMemoryRecordsImpl = async () => [],
  flatRetrieveImpl = async () => [],
} = {}) {
  vi.resetModules();

  const dbExecute = vi.fn(dbExecuteImpl);
  const queryMemoryRecords = vi.fn(queryMemoryRecordsImpl);
  const flatRetrieve = vi.fn(flatRetrieveImpl);

  vi.doMock('../../db/index.js', () => ({ db: { execute: dbExecute } }));
  vi.doMock('../../store/dbStore.js', () => ({ queryMemoryRecords }));
  vi.doMock('./flatRetriever.js', () => ({
    normalizeRetrievalConfig: (config = {}) => ({
      mode: config.mode === 'vector_only' ? 'vector_only' : 'hybrid',
      vectorTopK: config.vectorTopK ?? 20,
      textTopK: config.textTopK ?? 10,
      evidenceLimit: config.evidenceLimit ?? 8,
    }),
    retrieve: flatRetrieve,
  }));

  const mod = await import('./hierarchicalRetriever.js');
  return { ...mod, dbExecute, queryMemoryRecords, flatRetrieve };
}

function parentRecord(overrides = {}) {
  return {
    id: 'summary-1',
    type: 'session_summary',
    topic: 'Stay',
    content: 'Guest discussed breakfast preferences.',
    parent_id: null,
    similarity: 0.9,
    ...overrides,
  };
}

function childRecord(overrides = {}) {
  return {
    id: 'child-1',
    type: 'topic_segment',
    topic: 'Breakfast',
    content: 'Guest prefers banh xeo.',
    parent_id: 'summary-1',
    source_message_ids: ['message-1'],
    status: 'unknown',
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

const plan = {
  intent: 'memory_lookup',
  targetTypes: ['session_summary', 'topic_segment', 'memory_fact'],
  needsVectorSearch: true,
  needsTextSearch: true,
};

describe('retrieveHierarchical strict parent Stage 1', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('PARENT_TYPES only contains session_summary', async () => {
    const { PARENT_TYPES } = await loadRetriever();

    expect(PARENT_TYPES).toEqual(['session_summary']);
  });

  it('treats topic_segment as child/detail, not parent', async () => {
    const { PARENT_TYPES, CHILD_TYPES } = await loadRetriever();

    expect(PARENT_TYPES).not.toContain('topic_segment');
    expect(CHILD_TYPES).toContain('topic_segment');
  });

  it('Stage 1 vector search requires type session_summary and parent_id IS NULL', async () => {
    const { retrieveHierarchical, dbExecute, flatRetrieve } = await loadRetriever({
      flatRetrieveImpl: async () => [],
    });

    await retrieveHierarchical(plan, {
      queryMasked: 'breakfast preference',
      embedding: [0.1, 0.2, 0.3],
      filters: {},
      retrievalConfig: { mode: 'vector_only' },
    });

    expect(flatRetrieve).toHaveBeenCalledOnce();
    const vectorSql = flattenSql(dbExecute.mock.calls[0][0]);
    expect(vectorSql).toContain('session_summary');
    expect(vectorSql).toMatch(/parent_id/i);
    expect(vectorSql).toMatch(/IS NULL/i);
  });

  it('Stage 1 text search requires type session_summary and parent_id IS NULL', async () => {
    const { retrieveHierarchical, queryMemoryRecords } = await loadRetriever();

    await retrieveHierarchical(plan, {
      queryMasked: 'breakfast preference',
      embedding: null,
      filters: { customer_id: 'customer-1' },
      retrievalConfig: {},
    });

    expect(queryMemoryRecords).toHaveBeenCalledOnce();
    expect(queryMemoryRecords.mock.calls[0][0]).toMatchObject({
      customer_id: 'customer-1',
      types: ['session_summary'],
      parentIdIsNull: true,
    });
  });
});

describe('retrieveHierarchical flat fallback modes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('falls back to flat mode when no parent summaries exist', async () => {
    const flatCandidate = { memoryRecord: { id: 'flat-1', type: 'memory_fact' }, similarityScore: 1 };
    const { retrieveHierarchical } = await loadRetriever({
      queryMemoryRecordsImpl: async () => [],
      flatRetrieveImpl: async () => [flatCandidate],
    });

    const result = await retrieveHierarchical(plan, {
      queryMasked: 'old flat data',
      embedding: null,
      filters: {},
      retrievalConfig: {},
    });

    expect(result.level).toBe('flat_fallback_no_parents');
    expect(result.flatEvidence).toEqual([flatCandidate]);
    expect(result.hierarchicalEvidence).toEqual([]);
  });

  it('falls back to flat mode when parents exist but no children exist', async () => {
    const flatCandidate = { memoryRecord: { id: 'flat-2', type: 'memory_fact' }, similarityScore: 1 };
    const { retrieveHierarchical } = await loadRetriever({
      queryMemoryRecordsImpl: async () => [parentRecord()],
      dbExecuteImpl: async () => ({ rows: [] }),
      flatRetrieveImpl: async () => [flatCandidate],
    });

    const result = await retrieveHierarchical(plan, {
      queryMasked: 'summary without details',
      embedding: null,
      filters: {},
      retrievalConfig: {},
    });

    expect(result.level).toBe('flat_fallback_no_children');
    expect(result.flatEvidence).toEqual([flatCandidate]);
  });

  it('returns hierarchical mode when parents and children exist', async () => {
    const { retrieveHierarchical, flatRetrieve } = await loadRetriever({
      queryMemoryRecordsImpl: async () => [parentRecord()],
      dbExecuteImpl: async () => ({ rows: [childRecord()] }),
      flatRetrieveImpl: async () => [],
    });

    const result = await retrieveHierarchical(plan, {
      queryMasked: 'banh xeo',
      embedding: null,
      filters: {},
      retrievalConfig: {},
    });

    expect(flatRetrieve).not.toHaveBeenCalled();
    expect(result.level).toBe('hierarchical');
    expect(result.hierarchicalEvidence).toHaveLength(1);
    expect(result.hierarchicalEvidence[0].summary.type).toBe('session_summary');
    expect(result.hierarchicalEvidence[0].details[0]).toMatchObject({
      id: 'child-1',
      type: 'topic_segment',
      source_message_ids: ['message-1'],
    });
  });
});
