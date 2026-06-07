// backend/rag/retriever.test.js
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../store/dbStore.js', () => ({
  queryMemoryRecords: vi.fn(),
}));

vi.mock('../db/index.js', () => ({
  db: {
    execute: vi.fn(),
  },
}));

import { retrieve } from './retriever.js';
import { db } from '../db/index.js';
import { queryMemoryRecords } from '../store/dbStore.js';

describe('retriever (integration-ready)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a plan with embedding and returns results shape', () => {
    expect(typeof retrieve).toBe('function');
  });

  it('uses lexical medical matches instead of unrelated vector-only evidence', async () => {
    db.execute.mockResolvedValueOnce({
      rows: [
        {
          id: 'mem-ahmed-booking',
          type: 'memory_fact',
          topic: 'Đặt phòng',
          content: 'Khách Ahmed đặt phòng gia đình, nhận 05/06, trả 08/06, 5 người.',
          source_message_ids: ['msg-ahmed'],
          created_at: '2026-06-07T10:00:00Z',
          similarity: 0.43,
        },
      ],
    });
    queryMemoryRecords.mockResolvedValueOnce([
      {
        id: 'mem-medical',
        type: 'memory_fact',
        topic: 'Hỗ trợ bác sĩ',
        content: 'Khách nói con bị sốt nhẹ. Có nhà thuốc cách 1km và phòng khám cách 3km nếu cần bác sĩ.',
        source_message_ids: ['msg-medical'],
        created_at: '2026-06-05T10:00:00Z',
      },
      {
        id: 'mem-weather',
        type: 'memory_fact',
        topic: 'Thời tiết',
        content: 'Chiều nay có thể mưa nhẹ.',
        source_message_ids: ['msg-weather'],
        created_at: '2026-06-06T10:00:00Z',
      },
    ]);

    const results = await retrieve({
      targetTypes: ['message', 'memory_fact', 'service_request', 'topic_segment'],
      needsVectorSearch: true,
      needsTextSearch: true,
    }, {
      queryMasked: 'Khách hỏi bác sĩ ở đâu vì con bị sốt nhẹ?',
      embedding: [0.1, 0.2, 0.3],
      filters: {},
    });

    expect(queryMemoryRecords).toHaveBeenCalledWith(expect.objectContaining({
      searchTerms: expect.arrayContaining(['bác', 'sĩ', 'sốt', 'bác sĩ']),
    }));
    expect(results.map((r) => r.memoryRecord.id)).toEqual(['mem-medical']);
  });

  it('keeps vector-only results when no lexical evidence matches', async () => {
    db.execute.mockResolvedValueOnce({
      rows: [
        {
          id: 'mem-semantic',
          type: 'session_summary',
          topic: 'Tổng kết lưu trú',
          content: 'Khách hài lòng với phòng và tour chợ nổi.',
          source_message_ids: ['msg-semantic'],
          created_at: '2026-06-07T10:00:00Z',
          similarity: 0.72,
        },
      ],
    });
    queryMemoryRecords.mockResolvedValueOnce([]);

    const results = await retrieve({
      targetTypes: ['session_summary', 'topic_segment', 'memory_fact'],
      needsVectorSearch: true,
      needsTextSearch: true,
    }, {
      queryMasked: 'Tóm tắt trải nghiệm của khách',
      embedding: [0.1, 0.2, 0.3],
      filters: {},
    });

    expect(results.map((r) => r.memoryRecord.id)).toEqual(['mem-semantic']);
  });
});
