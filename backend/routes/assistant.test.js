import express from 'express';
import { describe, expect, it, vi } from 'vitest';

async function postJson(app, path, body) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, async () => {
      const { port } = server.address();
      try {
        const response = await fetch(`http://127.0.0.1:${port}${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        resolve({
          status: response.status,
          body: await response.json(),
        });
      } catch (error) {
        reject(error);
      } finally {
        server.close();
      }
    });
  });
}

async function loadAssistantApp(options = {}) {
  vi.resetModules();

  const customerData = { id: 'cust-1', name: 'Alex Nguyen' };
  const executeAction = vi.fn(async () => ({
    success: true,
    data: customerData,
    alreadyExisted: false,
    message: 'Created customer Alex Nguyen',
  }));
  const generateConfirmationText = vi.fn(() => 'Xac nhan dat phong?');
  const getCustomer = vi.fn(async () => customerData);
  const updateConversation = vi.fn(async () => customerData);

  let completionCallCount = 0;
  const firstMessage = options.firstMessage || {
    tool_calls: [{
      id: 'tool-call-1',
      type: 'function',
      function: {
        name: 'find_or_create_customer',
        arguments: JSON.stringify({
          name: 'Alex Nguyen',
          phone: '0987654321',
          id_number: '11223344556',
        }),
      },
    }],
  };
  const secondMessage = options.secondMessage || { content: 'Da tao khach Alex Nguyen.' };
  const createCompletion = vi.fn(async () => {
    completionCallCount += 1;
    if (completionCallCount === 1) {
      return {
        choices: [{ message: firstMessage }],
      };
    }

    return {
      choices: [{ message: secondMessage }],
    };
  });

  vi.doMock('../tools/definitions.js', () => ({
    TOOLS: [
      {
        type: 'function',
        function: {
          name: 'find_or_create_customer',
          parameters: { type: 'object', properties: {}, required: [] },
        },
      },
      {
        type: 'function',
        function: {
          name: 'find_customer',
          parameters: { type: 'object', properties: {}, required: [] },
        },
      },
      {
        type: 'function',
        function: {
          name: 'order_lunch',
          parameters: { type: 'object', properties: {}, required: [] },
        },
      },
    ],
  }));
  vi.doMock('../prompts/assistantAgent.js', () => ({
    buildAssistantAgentSystemPrompt: () => 'assistant system prompt',
  }));
  vi.doMock('../handlers/toolExecutor.js', () => ({
    executeAction,
    generateConfirmationText,
  }));
  vi.doMock('../store/dbStore.js', () => ({
    getConversation: vi.fn(async () => ({
      id: 'chat-1',
      name: 'Existing chat',
      type: 'assistant',
      customerId: null,
    })),
    createConversation: vi.fn(),
    updateConversation,
    touchConversation: vi.fn(async () => {}),
    appendMessages: vi.fn(async () => []),
    getCustomer,
  }));
  vi.doMock('../llm.js', () => ({
    getModel: () => 'test-model',
    getLLMClient: () => ({
      chat: {
        completions: {
          create: createCompletion,
        },
      },
    }),
  }));
  vi.doMock('../handlers/corrector.js', () => ({
    containsVietnameseChars: () => false,
    correctTranscript: vi.fn(),
  }));
  vi.doMock('../speech.js', () => ({
    speechForAssistantResponse: () => ({ text: 'speech' }),
  }));
  vi.doMock('../rag/queryRouter.js', () => ({
    isSensitiveQuery: () => false,
  }));
  vi.doMock('./ragChat.js', () => ({
    classifyRagIntent: () => null,
    runRagQuery: vi.fn(),
  }));

  const { assistantRouter } = await import('./assistant.js');
  const app = express();
  app.use(express.json());
  app.use('/api/assistant', assistantRouter);

  return { app, createCompletion, executeAction, generateConfirmationText, getCustomer, updateConversation, customerData };
}

describe('/api/assistant', () => {
  it('awaits auto-executed customer tool results before feeding them back to the LLM', async () => {
    const { app, createCompletion, executeAction, customerData } = await loadAssistantApp();

    const response = await postJson(app, '/api/assistant', {
      speaker: 'host',
      text: 'ten Alex Nguyen, dien thoai 0987654321 can cuoc so 11223344556, phong don',
      conversationContext: [],
      chatId: 'chat-1',
      rag_config: { mode: 'hybrid' },
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      type: 'message',
      text: 'Da tao khach Alex Nguyen.',
    });
    expect(executeAction).toHaveBeenCalledWith('find_or_create_customer', {
      name: 'Alex Nguyen',
      phone: '0987654321',
      id_number: '11223344556',
    });

    const secondCompletionPayload = createCompletion.mock.calls[1][0];
    const toolMessage = secondCompletionPayload.messages.find((message) => message.role === 'tool');
    expect(toolMessage).toMatchObject({
      tool_call_id: 'tool-call-1',
      content: JSON.stringify(customerData),
    });
  });

  it('handles DeepSeek DSML tool calls emitted in assistant content', async () => {
    const { app, executeAction, generateConfirmationText, getCustomer } = await loadAssistantApp({
      firstMessage: {
        content: `Da co thong tin khach Alex Nguyen.
<｜｜DSML｜｜tool_calls>
<｜｜DSML｜｜invoke name="book_room">
<｜｜DSML｜｜parameter name="customer_id" string="true">4df07d57-0b36-4475-bcb0-b5365e0899a0</｜｜DSML｜｜parameter>
<｜｜DSML｜｜parameter name="room_type" string="true">single</｜｜DSML｜｜parameter>
<｜｜DSML｜｜parameter name="check_in" string="true">2026-06-08</｜｜DSML｜｜parameter>
<｜｜DSML｜｜parameter name="check_out" string="true">2026-06-14</｜｜DSML｜｜parameter>
</｜｜DSML｜｜invoke>
</｜｜DSML｜｜tool_calls>`,
      },
    });

    const response = await postJson(app, '/api/assistant', {
      speaker: 'host',
      text: 'nhan hom nay, check out 12 trua chu nhat, phong don',
      conversationContext: [{
        role: 'assistant',
        text: 'Da tim thay khach Alex Nguyen (ID: 4df07d57).',
      }],
      chatId: 'chat-1',
      rag_config: { mode: 'hybrid' },
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      type: 'pending_action',
      action: {
        toolName: 'book_room',
        arguments: {
          customer_id: '4df07d57-0b36-4475-bcb0-b5365e0899a0',
          room_type: 'single',
          check_in: '2026-06-08',
          check_out: '2026-06-14',
          _customer_name: 'Alex Nguyen',
        },
        confirmationText: 'Xac nhan dat phong?',
      },
    });
    expect(executeAction).not.toHaveBeenCalled();
    expect(getCustomer).toHaveBeenCalledWith('4df07d57-0b36-4475-bcb0-b5365e0899a0');
    expect(generateConfirmationText).toHaveBeenCalledWith('book_room', {
      customer_id: '4df07d57-0b36-4475-bcb0-b5365e0899a0',
      room_type: 'single',
      check_in: '2026-06-08',
      check_out: '2026-06-14',
      _customer_name: 'Alex Nguyen',
    });
  });

  it('looks up an existing customer before returning a lunch order action', async () => {
    const { app, executeAction, generateConfirmationText, getCustomer, updateConversation } = await loadAssistantApp({
      firstMessage: {
        tool_calls: [{
          id: 'tool-call-find-customer',
          type: 'function',
          function: {
            name: 'find_customer',
            arguments: JSON.stringify({ name: 'Alex Nguyen' }),
          },
        }],
      },
      secondMessage: {
        tool_calls: [{
          id: 'tool-call-order-lunch',
          type: 'function',
          function: {
            name: 'order_lunch',
            arguments: JSON.stringify({
              customer_id: 'cust-1',
              date: '2026-06-08',
              dish: 'ca kho to',
              num_people: 1,
            }),
          },
        }],
      },
    });

    const response = await postJson(app, '/api/assistant', {
      speaker: 'host',
      text: 'khach Alex Nguyen dat ca kho to an trua hom nay cho 1 nguoi',
      conversationContext: [],
      chatId: 'chat-1',
      rag_config: { mode: 'hybrid' },
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      type: 'pending_action',
      action: {
        toolName: 'order_lunch',
        arguments: {
          customer_id: 'cust-1',
          guest_name: 'Alex Nguyen',
          date: '2026-06-08',
          dish: 'ca kho to',
          num_people: 1,
          _customer_name: 'Alex Nguyen',
        },
        confirmationText: 'Xac nhan dat phong?',
      },
    });
    expect(executeAction).toHaveBeenCalledTimes(1);
    expect(executeAction).toHaveBeenCalledWith('find_customer', { name: 'Alex Nguyen' });
    expect(updateConversation).toHaveBeenCalledWith('chat-1', { customerId: 'cust-1' });
    expect(getCustomer).toHaveBeenCalledWith('cust-1');
    expect(generateConfirmationText).toHaveBeenCalledWith('order_lunch', {
      customer_id: 'cust-1',
      guest_name: 'Alex Nguyen',
      date: '2026-06-08',
      dish: 'ca kho to',
      num_people: 1,
      _customer_name: 'Alex Nguyen',
    });
  });
});
