import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadIngestionPipeline() {
  vi.resetModules();

  vi.doMock('../../store/dbStore.js', () => ({
    listConversations: vi.fn(),
    getConversation: vi.fn(),
    listMessages: vi.fn(),
    updateMessageMasked: vi.fn(),
    insertMemoryRecords: vi.fn(),
    getExistingMemoryHash: vi.fn(),
    deleteMemoryRecordsByConversation: vi.fn(),
    getRootSessionSummary: vi.fn(),
  }));
  vi.doMock('../embeddings.js', () => ({
    embedBatch: vi.fn(),
    getModelName: () => 'test-embedding-model',
  }));
  vi.doMock('../memoryExtractor.js', () => ({
    extractMemories: vi.fn(),
  }));

  const pipeline = await import('./ingestionPipeline.js');
  const store = await import('../../store/dbStore.js');
  const embeddings = await import('../embeddings.js');
  const memoryExtractor = await import('../memoryExtractor.js');

  return { ...pipeline, store, embeddings, memoryExtractor };
}

function idFactory(...ids) {
  const queue = [...ids];
  return () => {
    if (queue.length === 0) throw new Error('No test IDs left');
    return queue.shift();
  };
}

const conversation = {
  id: 'conversation-1',
  customerId: 'customer-1',
};

const messages = [
  {
    id: 'message-1',
    displayText: 'Guest asked for lunch.',
    contentMasked: 'Guest asked for lunch.',
    timestamp: '2026-06-07T08:00:00.000Z',
  },
  {
    id: 'message-2',
    displayText: 'Host confirmed.',
    contentMasked: 'Host confirmed.',
    timestamp: '2026-06-07T08:05:00.000Z',
  },
];

describe('buildDeterministicHierarchy', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('creates exactly one root session_summary and keeps parent_id null', async () => {
    const { buildDeterministicHierarchy } = await loadIngestionPipeline();

    const hierarchy = buildDeterministicHierarchy({
      records: [
        {
          type: 'session_summary',
          content: 'Lower confidence summary',
          source_message_ids: ['message-1'],
          confidence: 0.2,
        },
        {
          type: 'session_summary',
          content: 'Higher confidence summary',
          source_message_ids: ['message-2'],
          confidence: 0.9,
        },
        {
          type: 'memory_fact',
          content: 'Guest likes quiet rooms.',
          source_message_ids: ['message-2'],
          parent_index: null,
        },
      ],
      conversation,
      messages,
      createId: idFactory('summary-id', 'child-id'),
    });

    const summaries = hierarchy.filter((record) => record.type === 'session_summary');
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({
      id: 'summary-id',
      content: 'Higher confidence summary',
      parent_id: null,
      parent_index: null,
    });
  });

  it('assigns every child/detail record to the session summary id', async () => {
    const { buildDeterministicHierarchy } = await loadIngestionPipeline();

    const hierarchy = buildDeterministicHierarchy({
      records: [
        {
          type: 'session_summary',
          content: 'Summary',
          source_message_ids: ['message-1'],
          confidence: 0.8,
        },
        {
          type: 'topic_segment',
          content: 'Lunch discussion',
          source_message_ids: ['message-1'],
          parent_index: 99,
        },
        {
          type: 'service_request',
          content: 'Guest requested lunch.',
          source_message_ids: ['message-2'],
          parent_index: -1,
        },
      ],
      conversation,
      messages,
      createId: idFactory('summary-id', 'topic-id', 'request-id'),
    });

    const children = hierarchy.filter((record) => record.type !== 'session_summary');
    expect(children).toHaveLength(2);
    for (const child of children) {
      expect(child.parent_id).toBe('summary-id');
      expect(child.parent_index).toBe(0);
    }
    expect(children[0]).toMatchObject({
      id: 'topic-id',
      type: 'topic_segment',
      source_message_ids: ['message-1'],
    });
    expect(children[1]).toMatchObject({
      id: 'request-id',
      type: 'service_request',
      source_message_ids: ['message-2'],
    });
  });

  it('creates a fallback session_summary when extracted records contain no summary', async () => {
    const { buildDeterministicHierarchy } = await loadIngestionPipeline();

    const hierarchy = buildDeterministicHierarchy({
      records: [
        {
          type: 'guest_preference',
          content: 'Guest prefers vegetarian lunch.',
          source_message_ids: ['message-1'],
          parent_index: null,
        },
      ],
      conversation,
      messages,
      createId: idFactory('fallback-summary-id', 'preference-id'),
    });

    expect(hierarchy[0]).toMatchObject({
      id: 'fallback-summary-id',
      type: 'session_summary',
      parent_id: null,
      related_entity_type: 'conversation',
      related_entity_id: 'conversation-1',
      source_message_ids: ['message-1', 'message-2'],
    });
    expect(hierarchy[0].content).toContain('Conversation summary:');
    expect(hierarchy[1]).toMatchObject({
      id: 'preference-id',
      parent_id: 'fallback-summary-id',
      source_message_ids: ['message-1'],
    });
  });

  it('does not let missing or invalid parent_index create orphan child records', async () => {
    const { buildDeterministicHierarchy } = await loadIngestionPipeline();

    const hierarchy = buildDeterministicHierarchy({
      records: [
        {
          type: 'memory_fact',
          content: 'No parent_index was supplied.',
          source_message_ids: ['message-1'],
        },
        {
          type: 'promise',
          content: 'Invalid parent_index was supplied.',
          source_message_ids: ['message-2'],
          parent_index: 12345,
        },
      ],
      conversation,
      messages,
      createId: idFactory('fallback-summary-id', 'fact-id', 'promise-id'),
    });

    const children = hierarchy.filter((record) => record.type !== 'session_summary');
    expect(children).toHaveLength(2);
    expect(children.every((child) => child.parent_id === 'fallback-summary-id')).toBe(true);
    expect(children.every((child) => child.parent_id !== null)).toBe(true);
  });
});

describe('runIngestionPipeline conversation filtering', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('skips assistant conversations by default during full backfill', async () => {
    const { runIngestionPipeline, store, embeddings, memoryExtractor } = await loadIngestionPipeline();

    store.listConversations.mockResolvedValue([
      { id: 'assistant-conversation', type: 'assistant', customerId: 'customer-1' },
      { id: 'translation-conversation', type: 'translation', customerId: 'customer-1' },
    ]);
    store.listMessages.mockResolvedValue(messages);
    store.getRootSessionSummary.mockResolvedValue(null);
    store.getExistingMemoryHash.mockResolvedValue(false);
    store.insertMemoryRecords.mockResolvedValue([]);
    embeddings.embedBatch.mockResolvedValue([[0.1, 0.2, 0.3]]);
    memoryExtractor.extractMemories.mockResolvedValue({
      records: [{
        type: 'session_summary',
        content: 'Guest asked for lunch.',
        source_message_ids: ['message-1'],
        importance_score: 0.8,
        confidence: 0.8,
      }],
    });

    const stats = await runIngestionPipeline();

    expect(stats.conversationsProcessed).toBe(1);
    expect(store.listMessages).toHaveBeenCalledOnce();
    expect(store.listMessages).toHaveBeenCalledWith('translation-conversation');
    expect(memoryExtractor.extractMemories).toHaveBeenCalledOnce();
    expect(memoryExtractor.extractMemories.mock.calls[0][0].conversation.id).toBe('translation-conversation');
  });

  it('skips an explicitly requested assistant conversation by default', async () => {
    const { runIngestionPipeline, store, memoryExtractor } = await loadIngestionPipeline();

    store.getConversation.mockResolvedValue({
      id: 'assistant-conversation',
      type: 'assistant',
      customerId: 'customer-1',
    });

    const stats = await runIngestionPipeline({ conversationId: 'assistant-conversation' });

    expect(stats.conversationsProcessed).toBe(0);
    expect(store.listMessages).not.toHaveBeenCalled();
    expect(memoryExtractor.extractMemories).not.toHaveBeenCalled();
  });

  it('skips already-indexed conversations unless force is enabled', async () => {
    const { runIngestionPipeline, store, memoryExtractor, embeddings } = await loadIngestionPipeline();

    store.listConversations.mockResolvedValue([
      { id: 'translation-conversation', type: 'translation', customerId: 'customer-1' },
    ]);
    store.getRootSessionSummary.mockResolvedValue({
      id: 'existing-summary',
      type: 'session_summary',
    });

    const stats = await runIngestionPipeline();

    expect(stats.conversationsProcessed).toBe(1);
    expect(stats.conversationsSkipped).toBe(1);
    expect(store.listMessages).not.toHaveBeenCalled();
    expect(memoryExtractor.extractMemories).not.toHaveBeenCalled();
    expect(embeddings.embedBatch).not.toHaveBeenCalled();
  });
});
