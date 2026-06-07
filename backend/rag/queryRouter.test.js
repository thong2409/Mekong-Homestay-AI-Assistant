// backend/rag/queryRouter.test.js
import { describe, expect, it } from 'vitest';
import { route } from './queryRouter.js';

describe('queryRouter', () => {
  const baseFilters = {};

  it('classifies stay summary intent from Vietnamese query', () => {
    const plan = route('Tổng kết thời gian ở của khách Minh', baseFilters);
    expect(plan.intent).toBe('stay_summary');
    expect(plan.targetTypes).toContain('session_summary');
  });

  it('classifies promise lookup', () => {
    const plan = route('Tôi đã hứa gì với khách tuần trước?', baseFilters);
    expect(plan.intent).toBe('promise_lookup');
    expect(plan.targetTypes).toContain('promise');
  });

  it('classifies action items', () => {
    const plan = route('Còn việc gì chưa làm không?', baseFilters);
    expect(plan.intent).toBe('action_items');
    expect(plan.targetTypes).toContain('action_item');
    expect(plan.targetTypes).toContain('service_request');
    expect(plan.filters.status).toEqual(['open']);
  });

  it('does not classify room availability as RAG action items', () => {
    const plan = route('còn phòng không', baseFilters);
    expect(plan.intent).toBe('general');
  });

  it('classifies guest service request lookup from natural host wording', () => {
    const plan = route('có có khách nào cần thêm gối không', baseFilters);
    expect(plan.intent).toBe('service_request_lookup');
    expect(plan.targetTypes).toEqual(['service_request', 'action_item', 'message', 'memory_fact', 'topic_segment']);
    expect(plan.needsRawMessages).toBe(true);
    expect(plan.needsTextSearch).toBe(true);
  });

  it('classifies spoken guest service request lookups', () => {
    const spoken = route('có khách nào nói cần thêm gối không', baseFilters);
    expect(spoken.intent).toBe('service_request_lookup');

    const requested = route('có khách nào yêu cầu thêm gối không', baseFilters);
    expect(requested.intent).toBe('service_request_lookup');

    const askedFor = route('khách nào xin thêm gối', baseFilters);
    expect(askedFor.intent).toBe('service_request_lookup');
  });

  it('does not treat new service request statements as lookup queries', () => {
    const plan = route('Khách phòng 2 cần thêm gối', baseFilters);
    expect(plan.intent).toBe('general');
  });

  it('classifies preference lookup', () => {
    const plan = route('Khách tên Minh thích ăn gì?', baseFilters);
    expect(plan.intent).toBe('preference_lookup');
    expect(plan.targetTypes).toContain('guest_preference');
  });

  it('classifies exact message lookup', () => {
    const plan = route('Khách nói gì về giá phòng hôm qua?', baseFilters);
    expect(plan.intent).toBe('exact_message');
    expect(plan.needsRawMessages).toBe(true);
    expect(plan.needsTextSearch).toBe(true);
  });

  it('classifies guest feedback lookup from natural host wording', () => {
    const plan = route('Có khách nào nói là phòng đẹp không?', baseFilters);
    expect(plan.intent).toBe('feedback_lookup');
    expect(plan.targetTypes).toEqual(['message', 'memory_fact', 'topic_segment']);
    expect(plan.needsRawMessages).toBe(true);
    expect(plan.needsTextSearch).toBe(true);
  });

  it('classifies guest praise and complaints before broad action-item terms', () => {
    const praise = route('Khách khen phòng đẹp không?', baseFilters);
    expect(praise.intent).toBe('feedback_lookup');

    const complaint = route('Có khách nào chưa hài lòng về phòng không?', baseFilters);
    expect(complaint.intent).toBe('feedback_lookup');
  });

  it('does not treat new guest feedback statements as lookup queries', () => {
    const plan = route('Khách nói là muốn hủy phòng', baseFilters);
    expect(plan.intent).toBe('general');
  });

  it('classifies health service lookups before broad message lookup', () => {
    const plan = route('Khách hỏi bác sĩ ở đâu vì con bị sốt nhẹ?', baseFilters);
    expect(plan.intent).toBe('health_service_lookup');
    expect(plan.targetTypes).toEqual(['message', 'memory_fact', 'service_request', 'topic_segment']);
    expect(plan.needsRawMessages).toBe(true);
  });

  it('classifies general for unclassified queries', () => {
    const plan = route('xin chào', baseFilters);
    expect(plan.intent).toBe('general');
    expect(plan.needsVectorSearch).toBe(true);
  });

  it('passes through filters from request', () => {
    const filters = {
      customer_id: 'cust-001',
      conversation_id: 'conv-001',
      date_from: '2026-06-01',
      date_to: '2026-06-05',
      status: ['open', 'confirmed'],
    };
    const plan = route('Còn việc gì chưa làm?', filters);
    expect(plan.filters.customer_id).toBe('cust-001');
    expect(plan.filters.conversation_id).toBe('conv-001');
    expect(plan.filters.date_from).toBe('2026-06-01');
    expect(plan.filters.date_to).toBe('2026-06-05');
    expect(plan.filters.status).toEqual(['open', 'confirmed']);
  });

  it('does not guess customer_id from names in query', () => {
    const plan = route('Khách tên Minh thích gì?', {});
    expect(plan.filters.customer_id).toBeUndefined();
  });

  it('sets needsVectorSearch true for semantic queries', () => {
    const plan = route('Khách thích ăn gì?', baseFilters);
    expect(plan.needsVectorSearch).toBe(true);
  });

  it('sets needsVectorSearch false for status-only action item lookup', () => {
    const plan = route('Còn việc gì chưa làm?', { customer_id: 'cust-001' });
    expect(plan.intent).toBe('action_items');
    expect(plan.needsTextSearch).toBe(true);
  });

  it('sets sensitivity level for preference queries', () => {
    const plan = route('Thông tin cá nhân của khách Minh?', baseFilters);
    expect(plan.sensitivityLevel).toBe('sensitive');
  });

  it('defaults sensitivity level to normal', () => {
    const plan = route('Tổng kết thời gian ở', baseFilters);
    expect(plan.sensitivityLevel).toBe('normal');
  });
});
