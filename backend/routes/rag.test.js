// backend/routes/rag.test.js
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { ragRouter } from './rag.js';

const runIntegration = process.env.RUN_RAG_TESTS === '1';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/rag', ragRouter);
  return app;
}

describe('POST /api/rag/query (unit)', () => {
  it('returns 400 for empty question', async () => {
    const app = buildApp();
    const server = app.listen(3098);
    try {
      const res = await fetch('http://localhost:3098/api/rag/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: '' }),
      });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBeDefined();
    } finally {
      server.close();
    }
  });
});

describe('RAG query endpoint', () => {
  (runIntegration ? it : it.skip)('returns structured response for a query', async () => {
    const app = buildApp();
    const server = app.listen(3099);

    try {
      const res = await fetch('http://localhost:3099/api/rag/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: 'Tổng kết thời gian ở của khách',
          customer_id: 'test-cust-001',
        }),
      });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toHaveProperty('answer');
      expect(body).toHaveProperty('uncertainty');
      expect(body).toHaveProperty('intent');
      expect(body).toHaveProperty('evidence');
      expect(body).toHaveProperty('source_message_ids');
      expect(body).toHaveProperty('sensitive_flag');
      expect(body).toHaveProperty('latency_ms');
      expect(['low', 'medium', 'high']).toContain(body.uncertainty);
    } finally {
      server.close();
    }
  }, 30000);
});
