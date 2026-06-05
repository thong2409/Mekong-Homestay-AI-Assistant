import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';

const mocks = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  getConversation: vi.fn(),
  createConversation: vi.fn(),
  updateConversation: vi.fn(),
  touchConversation: vi.fn(),
  appendMessages: vi.fn(),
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

vi.mock('../store/dbStore.js', () => ({
  getConversation: mocks.getConversation,
  createConversation: mocks.createConversation,
  updateConversation: mocks.updateConversation,
  touchConversation: mocks.touchConversation,
  appendMessages: mocks.appendMessages,
}));

let server;
let baseUrl;
let chatRouter;
let isInvalidGuestTranslation;
let isInvalidHostAssistantResponse;
let inferAssistantResponseLanguage;

beforeAll(async () => {
  ({
    chatRouter,
    isInvalidGuestTranslation,
    isInvalidHostAssistantResponse,
    inferAssistantResponseLanguage,
  } = await import('./chat.js'));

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
  mocks.getConversation.mockReset();
  mocks.createConversation.mockReset();
  mocks.updateConversation.mockReset();
  mocks.touchConversation.mockReset();
  mocks.appendMessages.mockReset();

  mocks.getConversation.mockResolvedValue(null);
  mocks.createConversation.mockResolvedValue({ id: 'test-chat-id' });
  mocks.touchConversation.mockResolvedValue();
  mocks.appendMessages.mockResolvedValue();
});

describe('POST /api/chat guest translation routing', () => {
  it('flags speaker labels and mixed Vietnamese-English guest translations', () => {
    expect(isInvalidGuestTranslation('[Guest] Khach muon dat phong.')).toBe(true);
    expect(isInvalidGuestTranslation('Khách muốn đặt phòng cho hai người. Hello! I can help you book a room.')).toBe(true);
    expect(isInvalidGuestTranslation('Khách muốn đặt phòng cho hai người.')).toBe(false);
  });

  it('flags mixed host assistant responses but allows English with Vietnamese dish names', () => {
    expect(isInvalidHostAssistantResponse(`Tôi có thể giúp bạn đặt bữa trưa cho ngày mai. Cho tôi hỏi tên của bạn và món gì?

---

I'd be happy to help book lunch for tomorrow! Could you please tell me your name and dish?`)).toBe(true);
    expect(isInvalidHostAssistantResponse('Please tell me your name and what dish you would like to have.')).toBe(false);
    expect(isInvalidHostAssistantResponse('Bánh xèo is a Vietnamese crispy pancake.')).toBe(false);
  });

  it('infers assistant response language from response content', () => {
    expect(inferAssistantResponseLanguage('Ch\u1ecb \u01a1i, ch\u1ecb mu\u1ed1n \u0111\u1eb7t lo\u1ea1i ph\u00f2ng n\u00e0o cho ch\u1ecb Lan?', 'en')).toBe('vi');
    expect(inferAssistantResponseLanguage('Da chi muon dat phong don hay phong doi?', 'en')).toBe('vi');
    expect(inferAssistantResponseLanguage('B\u00e1nh x\u00e8o is a Vietnamese crispy pancake.', 'en')).toBe('en');
  });

  it('uses inferred Vietnamese metadata for host-facing assistant messages', async () => {
    const responseText = 'D\u1ea1 em ki\u1ec3m tra r\u1ed3i \u1ea1.';
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: responseText,
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'kiem tra giup chi',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toMatchObject({
      type: 'message',
      speaker: 'assistant',
      text: responseText,
      language: 'vi',
      speech: {
        lang: 'vi-VN',
        voiceProfile: 'vi_default',
      },
    });

    const savedMessages = mocks.appendMessages.mock.calls[0][1];
    expect(savedMessages[1]).toMatchObject({
      speaker: 'assistant',
      displayText: responseText,
      language: 'vi',
      speech: {
        lang: 'vi-VN',
        voiceProfile: 'vi_default',
      },
    });
  });

  it('classifies Vietnamese host follow-up questions as clarifications', async () => {
    const clarificationText = 'Ch\u1ecb \u01a1i, ch\u1ecb mu\u1ed1n \u0111\u1eb7t lo\u1ea1i ph\u00f2ng n\u00e0o cho ch\u1ecb Lan? Ph\u00f2ng \u0111\u01a1n, ph\u00f2ng \u0111\u00f4i hay ph\u00f2ng gia \u0111\u00ecnh \u1ea1?';
    mocks.createCompletion.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: clarificationText,
          },
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'dat phong cho chi lan check in ngay mai check out ngay mot',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toMatchObject({
      type: 'clarification',
      text: clarificationText,
      language: 'vi',
      speech: {
        lang: 'vi-VN',
        voiceProfile: 'vi_default',
      },
    });

    const savedMessages = mocks.appendMessages.mock.calls[0][1];
    expect(savedMessages[1]).toMatchObject({
      speaker: 'system',
      displayText: clarificationText,
      language: 'vi',
      speech: {
        lang: 'vi-VN',
        voiceProfile: 'vi_default',
      },
    });
  });

  it('retries polluted guest booking responses without tools and stores only the Vietnamese translation', async () => {
    mocks.createCompletion
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: `[Host] Khach muon dat phong cho hai nguoi a. De toi hoi them thong tin.

---

Hello! I'd be happy to help you book a room! What type of room would you like?`,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: 'Khách muốn đặt phòng cho hai người.',
            },
          },
        ],
      });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'guest',
        text: 'I want to book a room for two people',
        conversationContext: [
          { role: 'host', text: 'Xin chao quy khach', timestamp: '2026-06-02T16:46:15.492Z' },
          { role: 'assistant', text: 'Hello! Welcome! How can I help you today?', timestamp: '2026-06-02T16:46:15.493Z' },
          { role: 'guest', text: 'Do you have rooms available?', timestamp: '2026-06-02T16:46:20.000Z' },
        ],
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toMatchObject({
      type: 'message',
      speaker: 'assistant',
      text: 'Khách muốn đặt phòng cho hai người.',
      language: 'vi',
    });
    expect(body.text).not.toContain('[Host]');
    expect(body.text).not.toContain('[Guest]');
    expect(body.text).not.toContain('Hello!');

    expect(mocks.createCompletion).toHaveBeenCalledTimes(2);
    for (const call of mocks.createCompletion.mock.calls) {
      expect(call[0].tools).toBeUndefined();
      expect(call[0].tool_choice).toBeUndefined();
    }

    const firstMessages = mocks.createCompletion.mock.calls[0][0].messages;
    expect(firstMessages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: 'user', content: '[Host]: Xin chao quy khach' }),
        expect.objectContaining({ role: 'assistant', content: '[Assistant]: Hello! Welcome! How can I help you today?' }),
        expect.objectContaining({ role: 'user', content: '[Guest]: Do you have rooms available?' }),
        expect.objectContaining({ role: 'user', content: '[Guest]: I want to book a room for two people' }),
      ])
    );

    expect(mocks.appendMessages).toHaveBeenCalledTimes(1);
    const savedMessages = mocks.appendMessages.mock.calls[0][1];
    expect(savedMessages).toHaveLength(2);
    expect(savedMessages[0]).toMatchObject({
      speaker: 'guest',
      displayText: 'I want to book a room for two people',
      language: 'en',
    });
    expect(savedMessages[1]).toMatchObject({
      speaker: 'assistant',
      displayText: 'Khách muốn đặt phòng cho hai người.',
      language: 'vi',
    });
  });

  it('retries polluted host responses and stores the single-language correction', async () => {
    mocks.createCompletion
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: `Tôi có thể giúp bạn đặt bữa trưa cho ngày mai. Cho tôi hỏi: 1. **Tên của bạn** là gì? 2. Bạn muốn **món gì** cho bữa trưa ngày mai?

---

I'd be happy to help book lunch for tomorrow! Could you please tell me: 1. **Your name** 2. What **dish** would you like to have?`,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: 'Could you please tell me your name and what dish you would like to have?',
            },
          },
        ],
      });

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        speaker: 'host',
        text: 'hỏi khách tên của khách và món khách ăn',
        conversationContext: [],
        skip_correction: true,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toMatchObject({
      type: 'message',
      speaker: 'assistant',
      text: 'Could you please tell me your name and what dish you would like to have?',
      language: 'en',
    });
    expect(body.text).not.toContain('---');
    expect(body.text).not.toContain('Tôi có thể');

    expect(mocks.createCompletion).toHaveBeenCalledTimes(2);
    const retryMessages = mocks.createCompletion.mock.calls[1][0].messages;
    expect(retryMessages.at(-1).content).toContain('Retry');
    expect(retryMessages.at(-1).content).toContain('[Host]: hỏi khách tên của khách và món khách ăn');

    const savedMessages = mocks.appendMessages.mock.calls[0][1];
    expect(savedMessages[1]).toMatchObject({
      speaker: 'assistant',
      displayText: 'Could you please tell me your name and what dish you would like to have?',
      language: 'en',
    });
  });
});
