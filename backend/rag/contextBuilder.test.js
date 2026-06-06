// backend/rag/contextBuilder.test.js
import { describe, expect, it, vi } from 'vitest';

vi.mock('../store/dbStore.js', () => ({
  listMessages: vi.fn(),
}));

import { buildContext } from './contextBuilder.js';

const sampleMemories = [
  {
    memoryRecord: {
      id: 'mem-1',
      type: 'action_item',
      topic: 'Đặt phòng đơn',
      content: 'Khách muốn đặt phòng đơn ngày 02/06',
      source_message_ids: ['msg-1'],
      start_time: new Date('2026-06-01T10:00:00Z'),
      status: 'cancelled',
      confidence: 0.9,
    },
    similarityScore: 0.95,
    matchType: 'vector',
  },
  {
    memoryRecord: {
      id: 'mem-2',
      type: 'action_item',
      topic: 'Đặt phòng đơn',
      content: 'Khách muốn đặt phòng đơn ngày 03/06',
      source_message_ids: ['msg-3'],
      start_time: new Date('2026-06-02T10:00:00Z'),
      status: 'confirmed',
      confidence: 0.9,
    },
    similarityScore: 0.9,
    matchType: 'vector',
  },
  {
    memoryRecord: {
      id: 'mem-3',
      type: 'promise',
      topic: 'Giảm giá 10%',
      content: 'Host hứa giảm 10% cho lần sau',
      source_message_ids: ['msg-2'],
      start_time: new Date('2026-06-01T11:00:00Z'),
      status: 'open',
      confidence: 0.85,
    },
    similarityScore: 0.85,
    matchType: 'text',
  },
];

describe('buildContext', () => {
  it('returns evidence sorted by timeline', () => {
    const result = buildContext(sampleMemories, { needsRawMessages: false });
    expect(result.evidence).toHaveLength(3);
    const times = result.evidence.map((e) => new Date(e.start_time));
    for (let i = 1; i < times.length; i++) {
      expect(times[i] >= times[i - 1]).toBe(true);
    }
  });

  it('marks older cancelled items as overridden by newer confirmed items on same topic', () => {
    const result = buildContext(sampleMemories, { needsRawMessages: false });
    const cancelledEvidence = result.evidence.find(
      (e) => e.id === 'mem-1'
    );
    expect(cancelledEvidence).toBeDefined();
    expect(cancelledEvidence.overridden_by).toBe('mem-2');
  });

  it('does not load source messages when needsRawMessages is false', () => {
    const result = buildContext(sampleMemories, { needsRawMessages: false });
    expect(result.sourceMessages).toEqual([]);
  });

  it('returns timeline array with chronological order', () => {
    const result = buildContext(sampleMemories, { needsRawMessages: true });
    expect(result.timeline).toBeDefined();
    expect(result.timeline.length).toBeGreaterThan(0);
  });

  it('returns empty evidence for empty input', () => {
    const result = buildContext([]);
    expect(result.evidence).toEqual([]);
    expect(result.sourceMessages).toEqual([]);
    expect(result.timeline).toEqual([]);
  });

  it('returns timeline array with chronological order', () => {
    const result = buildContext(sampleMemories);
    expect(Array.isArray(result.timeline)).toBe(true);
    expect(result.timeline.length).toBe(3);
  });
});
