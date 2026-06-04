import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  readJSON: vi.fn(),
  writeJSON: vi.fn(),
  appendToChatHistory: vi.fn(),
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

vi.mock('../store/jsonStore.js', () => ({
  readJSON: mocks.readJSON,
  writeJSON: mocks.writeJSON,
  appendToChatHistory: mocks.appendToChatHistory,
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
  mocks.readJSON.mockReset();
  mocks.writeJSON.mockReset();
  mocks.appendToChatHistory.mockReset();

  mocks.readJSON.mockImplementation((relativePath) => {
    if (relativePath === 'chats/index.json') {
      return [];
    }
    return [];
  });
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
});
