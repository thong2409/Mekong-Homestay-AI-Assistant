import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getConversation: vi.fn(),
  createConversation: vi.fn(),
  updateConversation: vi.fn(),
  touchConversation: vi.fn(),
  appendMessages: vi.fn(),
  ragClassifyRagIntent: vi.fn(() => null),
  ragRunRagQuery: vi.fn(),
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

vi.mock('./ragChat.js', () => ({
  classifyRagIntent: (...args) => mocks.ragClassifyRagIntent(...args),
  runRagQuery: (...args) => mocks.ragRunRagQuery(...args),
}));

vi.mock('../store/dbStore.js', () => ({
  getConversation: mocks.getConversation,
  createConversation: mocks.createConversation,
  updateConversation: mocks.updateConversation,
  touchConversation: mocks.touchConversation,
  appendMessages: mocks.appendMessages,
  findCustomer: vi.fn().mockResolvedValue([]),
  createCustomer: vi.fn().mockResolvedValue({ id: 'new-cust', name: 'Test Customer' }),
  getCustomer: vi.fn().mockResolvedValue({ id: 'cust-1', name: 'Test Customer' }),
}));

let server;
let baseUrl;

beforeAll(async () => {
  const { assistantRouter } = await import('./assistant.js');

  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/assistant', assistantRouter);
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  mocks.createCompletion.mockReset();
  mocks.getConversation.mockReset();
  mocks.createConversation.mockReset();
  mocks.updateConversation.mockReset();
  mocks.touchConversation.mockReset();
  mocks.appendMessages.mockReset();

  mocks.getConversation.mockResolvedValue(null);
  mocks.createConversation.mockResolvedValue({ id: 'test-chat-id' });
  mocks.touchConversation.mockResolvedValue();
  mocks.appendMessages.mockResolvedValue();
  mocks.ragClassifyRagIntent.mockReset();
  mocks.ragClassifyRagIntent.mockReturnValue(null); // default: no RAG match
  mocks.ragRunRagQuery.mockReset();
});

describe('POST /api/assistant', () => {
  it('returns 400 when text is missing', async () => {
    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'host' }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it('returns 400 when speaker is not host', async () => {
    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'guest', text: 'Hello' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when text is empty string', async () => {
    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speaker: 'host', text: '   ' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns message type for simple host query (no tools called)', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Dạ có, hiện tại homestay có phòng đơn và phòng đôi còn trống ạ.',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'còn phòng không',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('message');
    expect(body.speaker).toBe('assistant');
    expect(body.language).toBe('vi');
  });

  it('returns pending_action when tool is called for booking', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            tool_calls: [
              {
                id: 'call_123',
                type: 'function',
                function: {
                  name: 'book_boat_tour',
                  arguments: JSON.stringify({
                    tour_name: 'Chợ nổi Cái Răng',
                    date: 'ngày mai',
                    time: '5 giờ sáng',
                  }),
                },
              },
            ],
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'đặt tour chợ nổi cái răng ngày mai 5 giờ sáng',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('pending_action');
    expect(body.action.toolName).toBe('book_boat_tour');
    expect(body.action.arguments).toMatchObject({
      tour_name: 'Chợ nổi Cái Răng',
    });
  });

  it('returns clarification when message ends with question mark', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Chị ơi, chị muốn đặt loại phòng nào cho chị Lan? Phòng đơn, phòng đôi hay phòng gia đình ạ?',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'đặt phòng cho chị Lan',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('clarification');
    expect(body.language).toBe('vi');
  });

  it('auto-executes find_or_create_customer and returns result', async () => {
    // First LLM call: returns the tool call
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            tool_calls: [
              {
                id: 'call_456',
                type: 'function',
                function: {
                  name: 'find_or_create_customer',
                  arguments: JSON.stringify({
                    name: 'Nguyễn Văn A',
                    phone: '0912345678',
                    id_number: '079123456789',
                  }),
                },
              },
            ],
          },
        },
      ],
    });

    // Second LLM call: the tool result is fed back and LLM produces a message
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Dạ, em đã tìm thấy thông tin khách hàng Nguyễn Văn A ạ.',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'đặt phòng cho anh A 0912345678 CCCD 079123456789',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    // find_or_create_customer is auto-executed (query tool),
    // then the result is fed back to LLM which produces a message
    expect(body.type).toBe('message');
    expect(body.speaker).toBe('assistant');
    expect(body.language).toBe('vi');
  });

  it('returns RAG answer when classifyRagIntent detects a preference query', async () => {
    mocks.ragClassifyRagIntent.mockReturnValueOnce({
      intent: 'preference_lookup',
      sensitivityLevel: 'normal',
    });

    mocks.ragRunRagQuery.mockResolvedValueOnce({
      answer: 'Khách Minh thích ăn chay, đặc biệt là các món từ nấm.',
      uncertainty: 'low',
      intent: 'preference_lookup',
      evidence: [
        {
          id: 'mem-1',
          content: 'guest_preference / Ẩm thực / Khách Minh thích ăn chay',
          conversation_id: 'conv-1',
          source_message_ids: ['msg-1'],
        },
      ],
      source_message_ids: ['msg-1'],
      sensitive_flag: false,
      latency_ms: 500,
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'Khách Minh thích ăn gì',
        conversationContext: [],
        skip_correction: true,
        rag_config: {
          mode: 'vector_only',
          vector_top_k: 5,
          text_top_k: 6,
          evidence_limit: 3,
        },
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('message');
    expect(body.speaker).toBe('assistant');
    expect(body.rag).toBeDefined();
    expect(body.rag.intent).toBe('preference_lookup');
    expect(body.rag.uncertainty).toBe('low');
    expect(body.rag.evidence).toEqual([
      {
        id: 'mem-1',
        content: 'guest_preference / Ẩm thực / Khách Minh thích ăn chay',
        conversation_id: 'conv-1',
        source_message_ids: ['msg-1'],
      },
    ]);
    expect(mocks.ragRunRagQuery).toHaveBeenCalledWith('Khách Minh thích ăn gì', {}, {
      mode: 'vector_only',
      vector_top_k: 5,
      text_top_k: 6,
      evidence_limit: 3,
    });
    // LLM should NOT have been called
    expect(mocks.createCompletion).not.toHaveBeenCalled();
  });

  it('returns refusal for sensitive RAG query', async () => {
    mocks.ragClassifyRagIntent.mockReturnValueOnce({
      intent: 'exact_message',
      sensitivityLevel: 'sensitive',
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'Số điện thoại của khách Minh là gì',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('clarification');
    expect(body.text).toContain('thông tin cá nhân');
    // LLM and RAG should NOT have been called
    expect(mocks.ragRunRagQuery).not.toHaveBeenCalled();
    expect(mocks.createCompletion).not.toHaveBeenCalled();
  });

  it('bypasses RAG gate for normal action queries', async () => {
    // classifyRagIntent returns null (default mock) → falls through to LLM
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Dạ có, homestay hiện còn phòng đơn và phòng đôi ạ.',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'còn phòng không',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('message');
    expect(body.rag).toBeUndefined();
    expect(mocks.createCompletion).toHaveBeenCalled();
    expect(mocks.ragClassifyRagIntent).toHaveBeenCalled();
    expect(mocks.ragRunRagQuery).not.toHaveBeenCalled();
  });
});
