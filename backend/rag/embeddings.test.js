// backend/rag/embeddings.test.js
import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock @huggingface/transformers before importing our module
vi.mock('@huggingface/transformers', () => {
  const mockEmbedder = vi.fn(async (text, opts) => {
    // Return a deterministic pseudo-embedding based on string hash
    const seed = text.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const dim = 384;
    const data = new Float32Array(dim);
    for (let i = 0; i < dim; i++) {
      data[i] = Math.sin(seed + i * 0.1) * 0.01;
    }
    // Normalize
    const norm = Math.sqrt(data.reduce((s, v) => s + v * v, 0));
    for (let i = 0; i < dim; i++) data[i] /= norm;
    return { data };
  });

  return {
    pipeline: vi.fn(async (_task, _model) => mockEmbedder),
  };
});

// Dynamic import so mocks apply
const embeddings = await import('./embeddings.js');

describe('embeddings module (unit)', () => {
  it('returns 384 from getDimensions()', () => {
    expect(embeddings.getDimensions()).toBe(384);
  });

  it('returns model name string from getModelName()', () => {
    expect(embeddings.getModelName()).toBe('Xenova/paraphrase-multilingual-MiniLM-L12-v2');
  });

  it('embed() returns number[384]', async () => {
    const result = await embeddings.embed('xin chào');
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(384);
    expect(typeof result[0]).toBe('number');
  });

  it('embed() is deterministic for same input', async () => {
    const a = await embeddings.embed('hello');
    const b = await embeddings.embed('hello');
    expect(a).toEqual(b);
  });

  it('embed() returns different vectors for different inputs', async () => {
    const a = await embeddings.embed('hello');
    const b = await embeddings.embed('world');
    // At least one dimension should differ
    const anyDiff = a.some((v, i) => v !== b[i]);
    expect(anyDiff).toBe(true);
  });

  it('embedBatch() returns number[][]', async () => {
    const results = await embeddings.embedBatch(['a', 'b', 'c']);
    expect(results).toHaveLength(3);
    results.forEach((r) => {
      expect(r).toHaveLength(384);
    });
  });

  it('embed() handles empty string', async () => {
    const result = await embeddings.embed('');
    expect(result).toHaveLength(384);
  });

  it('embed() handles long text', async () => {
    const longText = 'x'.repeat(10000);
    const result = await embeddings.embed(longText);
    expect(result).toHaveLength(384);
  });

  it('initEmbedder loads model only once', async () => {
    const { pipeline } = await import('@huggingface/transformers');
    await embeddings.initEmbedder();
    await embeddings.initEmbedder();
    expect(pipeline).toHaveBeenCalledTimes(1);
  });
});

describe('embeddings module (optional live integration)', () => {
  const runLive = process.env.RUN_EMBEDDING_TESTS === '1';

  (runLive ? it : it.skip)('real model loads and produces 384-dim embedding', async () => {
    // Re-import without mock — this test runs only when opted in
    const real = await vi.importActual('./embeddings.js');
    await real.initEmbedder();
    const vec = await real.embed('xin chào');
    expect(vec).toHaveLength(384);
    // All values should be finite numbers between -1 and 1 (normalized)
    vec.forEach((v) => {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    });
  }, 30000);
});
