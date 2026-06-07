// backend/routes/ragChat.test.js
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the RAG pipeline modules
const mocks = vi.hoisted(() => ({
  routeResult: null,
  retrieveCandidates: [],
  embedVector: null,
  createCompletion: vi.fn(),
}));

vi.mock('../rag/queryRouter.js', () => ({
  route: vi.fn(() => mocks.routeResult || {
    intent: 'general',
    targetTypes: ['session_summary', 'topic_segment', 'memory_fact'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: false,
    filters: {},
    sensitivityLevel: 'normal',
  }),
}));

vi.mock('../rag/retriever.js', () => ({
  retrieve: vi.fn(() => Promise.resolve(mocks.retrieveCandidates)),
  normalizeRetrievalConfig: vi.fn((config = {}) => ({
    mode: config.mode === 'vector_only' ? 'vector_only' : 'hybrid',
    vectorTopK: Number(config.vector_top_k ?? config.vectorTopK ?? 20),
    textTopK: Number(config.text_top_k ?? config.textTopK ?? 10),
    evidenceLimit: Number(config.evidence_limit ?? config.evidenceLimit ?? 8),
  })),
}));

vi.mock('../rag/contextBuilder.js', () => ({
  buildContext: vi.fn(() => ({
    evidence: [],
    sourceMessages: [],
    timeline: [],
  })),
}));

vi.mock('../rag/embeddings.js', () => ({
  embed: vi.fn(() => Promise.resolve(mocks.embedVector)),
}));

vi.mock('../rag/privacy.js', () => ({
  maskText: vi.fn((text) => text),
  hashText: vi.fn(() => 'abc123hash'),
  redactResponse: vi.fn((text) => text),
}));

vi.mock('../llm.js', () => ({
  getModel: () => 'test-model',
  getLLMClient: () => ({
    chat: {
      completions: {
        create: mocks.createCompletion,
      },
    },
  }),
}));

import { runRagQuery, classifyRagIntent } from './ragChat.js';
import { route } from '../rag/queryRouter.js';
import { retrieve } from '../rag/retriever.js';
import { embed } from '../rag/embeddings.js';

describe('classifyRagIntent', () => {
  beforeEach(() => {
    mocks.routeResult = null;
  });

  it('returns null for empty text', () => {
    expect(classifyRagIntent('')).toBeNull();
    expect(classifyRagIntent(null)).toBeNull();
    expect(classifyRagIntent(undefined)).toBeNull();
    expect(classifyRagIntent('   ')).toBeNull();
  });

  it('returns null for non-string types', () => {
    expect(classifyRagIntent(123)).toBeNull();
    expect(classifyRagIntent({})).toBeNull();
  });

  it('calls route with masked text and empty filters', () => {
    classifyRagIntent('Khách Minh thích ăn gì');
    expect(route).toHaveBeenCalled();
  });

  it('returns non-null plan when intent is detected', () => {
    mocks.routeResult = {
      intent: 'preference_lookup',
      targetTypes: ['guest_preference', 'memory_fact'],
      needsVectorSearch: true,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: {},
      sensitivityLevel: 'normal',
    };
    const result = classifyRagIntent('Khách Minh thích ăn gì');
    expect(result).not.toBeNull();
    expect(result.intent).toBe('preference_lookup');
  });

  it('returns null when intent is general', () => {
    mocks.routeResult = {
      intent: 'general',
      targetTypes: ['session_summary', 'topic_segment'],
      needsVectorSearch: true,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: {},
      sensitivityLevel: 'normal',
    };
    const result = classifyRagIntent('xin chào');
    expect(result).toBeNull();
  });
});

describe('runRagQuery', () => {
  beforeEach(() => {
    mocks.createCompletion.mockReset();
    mocks.retrieveCandidates = [];
    mocks.embedVector = null;
    mocks.routeResult = null;
  });

  it('throws for empty/null question', async () => {
    await expect(runRagQuery('')).rejects.toThrow('non-empty string');
    await expect(runRagQuery(null)).rejects.toThrow('non-empty string');
    await expect(runRagQuery('   ')).rejects.toThrow('non-empty string');
  });

  it('returns structured result for a successful RAG query', async () => {
    mocks.routeResult = {
      intent: 'preference_lookup',
      targetTypes: ['guest_preference', 'memory_fact'],
      needsVectorSearch: true,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: { customer_id: 'cust-1' },
      sensitivityLevel: 'normal',
    };

    mocks.embedVector = [0.1, 0.2, 0.3];
    mocks.retrieveCandidates = [
      {
        memoryRecord: {
          id: 'mem-1',
          type: 'guest_preference',
          topic: 'Ẩm thực',
          content: 'Khách Minh thích ăn chay',
          source_message_ids: ['msg-1'],
          start_time: '2026-06-01T10:00:00Z',
          status: 'confirmed',
        },
        similarityScore: 0.95,
        matchType: 'vector',
      },
    ];

    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Khách Minh thích ăn chay, đặc biệt là các món từ nấm. (mức độ không chắc chắn: thấp)',
          },
        },
      ],
    });

    const result = await runRagQuery('Khách Minh thích ăn gì', { customer_id: 'cust-1' });

    expect(result).toHaveProperty('answer');
    expect(result).toHaveProperty('uncertainty');
    expect(result).toHaveProperty('intent', 'preference_lookup');
    expect(result).toHaveProperty('evidence');
    expect(result).toHaveProperty('source_message_ids');
    expect(result).toHaveProperty('sensitive_flag', false);
    expect(result).toHaveProperty('latency_ms');
    expect(result.uncertainty).toBe('low');
  });

  it('returns medium uncertainty when LLM does not specify level', async () => {
    mocks.routeResult = {
      intent: 'general',
      targetTypes: ['session_summary', 'memory_fact'],
      needsVectorSearch: false,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: {},
      sensitivityLevel: 'normal',
    };

    mocks.retrieveCandidates = [];
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Không tìm thấy thông tin về khách hàng này trong ký ức.',
          },
        },
      ],
    });

    const result = await runRagQuery('Khách X thích ăn gì');

    expect(result.uncertainty).toBe('medium');
    expect(result.answer).toContain('Không tìm thấy');
  });

  it('passes retrieval config through and embeds for vector-only mode', async () => {
    mocks.routeResult = {
      intent: 'action_items',
      targetTypes: ['action_item'],
      needsVectorSearch: false,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: {},
      sensitivityLevel: 'normal',
    };
    mocks.embedVector = [0.4, 0.5, 0.6];
    mocks.retrieveCandidates = [];
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [{ message: { content: 'Không tìm thấy. (mức độ không chắc chắn: cao)' } }],
    });

    const result = await runRagQuery('Có việc gì chưa làm?', {}, {
      mode: 'vector_only',
      vector_top_k: 3,
      text_top_k: 4,
      evidence_limit: 2,
    });

    expect(embed).toHaveBeenCalledWith('Có việc gì chưa làm?');
    expect(retrieve).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({
      embedding: [0.4, 0.5, 0.6],
      retrievalConfig: {
        mode: 'vector_only',
        vectorTopK: 3,
        textTopK: 4,
        evidenceLimit: 2,
      },
    }));
    expect(result._retrievalConfig.mode).toBe('vector_only');
  });

  it('handles sensitive queries by setting sensitive_flag', async () => {
    mocks.routeResult = {
      intent: 'exact_message',
      targetTypes: ['message'],
      needsVectorSearch: true,
      needsTextSearch: true,
      needsRawMessages: true,
      filters: {},
      sensitivityLevel: 'sensitive',
    };

    mocks.embedVector = [0.1, 0.2, 0.3];
    mocks.retrieveCandidates = [];
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [{ message: { content: '...' } }],
    });

    const result = await runRagQuery('Số điện thoại của khách Minh là gì');

    expect(result.sensitive_flag).toBe(true);
  });

  it('maps uncertainty từ thấp/trung bình/cao to low/medium/high', async () => {
    mocks.routeResult = {
      intent: 'general',
      targetTypes: ['memory_fact'],
      needsVectorSearch: false,
      needsTextSearch: true,
      needsRawMessages: false,
      filters: {},
      sensitivityLevel: 'normal',
    };
    mocks.retrieveCandidates = [];

    // Test "cao" → "high"
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [{ message: { content: 'Câu trả lời. (mức độ không chắc chắn: cao)' } }],
    });
    const resultHigh = await runRagQuery('test');
    expect(resultHigh.uncertainty).toBe('high');

    // Test "trung bình" → "medium"
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [{ message: { content: 'Câu trả lời. (mức độ không chắc chắn: trung bình)' } }],
    });
    const resultMedium = await runRagQuery('test');
    expect(resultMedium.uncertainty).toBe('medium');

    // Test "thấp" → "low"
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [{ message: { content: 'Câu trả lời. (mức độ không chắc chắn: thấp)' } }],
    });
    const resultLow = await runRagQuery('test');
    expect(resultLow.uncertainty).toBe('low');
  });
});
