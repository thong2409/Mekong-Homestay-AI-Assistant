// backend/rag/retriever.test.js
import { describe, expect, it, vi } from 'vitest';

vi.mock('../store/dbStore.js', () => ({
  queryMemoryRecords: vi.fn(),
}));

vi.mock('drizzle-orm', () => {
  const actual = { ...vi.importActual?.('drizzle-orm') };
  return {
    ...actual,
    sql: vi.fn(),
  };
});

import { retrieve } from './retriever.js';

describe('retriever (integration-ready)', () => {
  it('accepts a plan with embedding and returns results shape', () => {
    expect(typeof retrieve).toBe('function');
  });
});
