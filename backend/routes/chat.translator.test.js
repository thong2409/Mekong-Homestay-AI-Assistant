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
  const { chatRouter } = await import('./chat.js');

  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/chat', chatRouter);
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

describe('POST /api/chat (translator-only)', () => {
  it('does NOT pass tools to LLM for host messages', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'Hello! Welcome to our homestay.',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'xin chào quý khách',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('message');

    // Verify no tools were passed to the LLM
    const callArgs = mocks.createCompletion.mock.calls[0][0];
    expect(callArgs.tools).toBeUndefined();
    expect(callArgs.tool_choice).toBeUndefined();
  });

  it('does NOT return pending_action even for booking-like host messages', async () => {
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: 'I would like to book a room for two people.',
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'đặt phòng cho 2 người',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    // Should translate, not create pending_action
    expect(body.type).toBe('message');
  });
});
