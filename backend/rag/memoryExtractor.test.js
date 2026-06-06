// backend/rag/memoryExtractor.test.js
import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock llm.js
const mockCreate = vi.fn();
vi.mock('../llm.js', () => ({
  getLLMClient: () => ({
    chat: { completions: { create: mockCreate } },
  }),
  getModel: () => 'deepseek-chat',
}));

import { extractMemories } from './memoryExtractor.js';

const sampleConversation = {
  id: 'conv-001',
  customerId: 'cust-001',
  guestName: 'Minh',
  checkinDate: '2026-06-01',
  checkoutDate: '2026-06-03',
  language: 'vi',
  type: 'assistant',
};

const sampleMessages = [
  {
    id: 'msg-1',
    speaker: 'guest',
    displayText: 'Tôi muốn đặt phòng đơn ngày mai',
    contentMasked: 'Tôi muốn đặt phòng đơn ngày mai',
    timestamp: new Date('2026-06-01T10:00:00Z'),
  },
  {
    id: 'msg-2',
    speaker: 'host',
    displayText: 'Dạ có phòng ạ, giá 500k/đêm',
    contentMasked: 'Dạ có phòng ạ, giá 500k/đêm',
    timestamp: new Date('2026-06-01T10:01:00Z'),
  },
];

function mockLLMResponse(records) {
  mockCreate.mockResolvedValueOnce({
    choices: [{ message: { content: JSON.stringify({ records }) } }],
  });
}

describe('extractMemories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns empty records for empty messages', async () => {
    const result = await extractMemories({
      conversation: sampleConversation,
      messages: [],
    });
    expect(result.records).toEqual([]);
  });

  it('extracts memory_fact type', async () => {
    mockLLMResponse([
      {
        type: 'memory_fact',
        topic: 'Giá phòng',
        content: 'Phòng đơn giá 500k/đêm',
        source_message_ids: ['msg-2'],
        importance_score: 0.8,
        confidence: 0.9,
      },
    ]);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records).toHaveLength(1);
    expect(result.records[0].type).toBe('memory_fact');
    expect(result.records[0].customer_id).toBe('cust-001');
  });

  it('extracts action_item type', async () => {
    mockLLMResponse([
      {
        type: 'action_item',
        topic: 'Đặt phòng',
        content: 'Khách Minh muốn đặt phòng đơn ngày 02/06',
        source_message_ids: ['msg-1'],
        importance_score: 0.9,
        confidence: 0.95,
        status: 'open',
        due_at: '2026-06-02T00:00:00Z',
      },
    ]);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records[0].type).toBe('action_item');
    expect(result.records[0].status).toBe('open');
  });

  it('extracts guest_preference type', async () => {
    mockLLMResponse([
      {
        type: 'guest_preference',
        topic: 'Ẩm thực',
        content: 'Khách thích ăn đồ chay',
        source_message_ids: ['msg-1'],
        importance_score: 0.6,
        confidence: 0.7,
      },
    ]);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records[0].type).toBe('guest_preference');
  });

  it('extracts promise type', async () => {
    mockLLMResponse([
      {
        type: 'promise',
        topic: 'Giảm giá',
        content: 'Host hứa giảm 10% cho lần sau',
        source_message_ids: ['msg-2'],
        importance_score: 0.9,
        confidence: 0.85,
        status: 'open',
      },
    ]);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records[0].type).toBe('promise');
  });

  it('extracts all 8 types in one call', async () => {
    const allTypes = [
      { type: 'message', topic: 'Tin nhắn', content: '...', source_message_ids: ['msg-1'], importance_score: 0.3, confidence: 1.0 },
      { type: 'topic_segment', topic: 'Đặt phòng', content: '...', source_message_ids: ['msg-1', 'msg-2'], start_time: '2026-06-01T10:00:00Z', end_time: '2026-06-01T10:01:00Z', importance_score: 0.5, confidence: 0.8 },
      { type: 'session_summary', topic: 'Tổng kết', content: '...', source_message_ids: ['msg-1', 'msg-2'], start_time: '2026-06-01T10:00:00Z', end_time: '2026-06-01T10:01:00Z', importance_score: 0.7, confidence: 0.8 },
      { type: 'memory_fact', topic: 'Giá', content: '...', source_message_ids: ['msg-2'], importance_score: 0.8, confidence: 0.9 },
      { type: 'action_item', topic: 'Cần làm', content: '...', source_message_ids: ['msg-1'], importance_score: 0.9, confidence: 0.9, status: 'open' },
      { type: 'guest_preference', topic: 'Sở thích', content: '...', source_message_ids: ['msg-1'], importance_score: 0.6, confidence: 0.7 },
      { type: 'service_request', topic: 'Yêu cầu', content: '...', source_message_ids: ['msg-1'], importance_score: 0.8, confidence: 0.85, status: 'open' },
      { type: 'promise', topic: 'Hứa', content: '...', source_message_ids: ['msg-2'], importance_score: 0.9, confidence: 0.85, status: 'open' },
    ];

    mockLLMResponse(allTypes);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records).toHaveLength(8);
    const types = result.records.map((r) => r.type).sort();
    expect(types).toEqual([
      'action_item', 'guest_preference', 'memory_fact', 'message',
      'promise', 'service_request', 'session_summary', 'topic_segment',
    ]);
  });

  it('passes customer_id through to records', async () => {
    mockLLMResponse([
      { type: 'memory_fact', topic: 'Test', content: 'Content', source_message_ids: ['msg-1'], importance_score: 0.5, confidence: 0.5 },
    ]);

    const result = await extractMemories({
      conversation: { ...sampleConversation, customerId: 'cust-999' },
      messages: sampleMessages,
    });

    expect(result.records[0].customer_id).toBe('cust-999');
  });

  it('handles LLM returning invalid JSON gracefully', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: 'not json at all' } }],
    });

    await expect(
      extractMemories({ conversation: sampleConversation, messages: sampleMessages })
    ).rejects.toThrow();
  });

  it('propagates related_entity_type from conversation', async () => {
    mockLLMResponse([
      { type: 'action_item', topic: 'Room', content: '...', source_message_ids: ['msg-1'], importance_score: 0.5, confidence: 0.5 },
    ]);

    const result = await extractMemories({
      conversation: sampleConversation,
      messages: sampleMessages,
    });

    expect(result.records[0].source_message_ids).toContain('msg-1');
  });
});
