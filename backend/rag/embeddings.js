// backend/rag/embeddings.js
let pipeline = null;
let embedder = null;
let initPromise = null;

const MODEL_NAME = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const DIMENSIONS = 384;

export function getDimensions() {
  return DIMENSIONS;
}

export function getModelName() {
  return MODEL_NAME;
}

export async function initEmbedder() {
  if (embedder) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const { pipeline: transformersPipeline } = await import('@huggingface/transformers');
    pipeline = transformersPipeline;
    embedder = await pipeline('feature-extraction', MODEL_NAME);
  })();

  await initPromise;
}

export async function embed(text) {
  await initEmbedder();
  const result = await embedder(String(text), { pooling: 'mean', normalize: true });
  return Array.from(result.data);
}

export async function embedBatch(texts) {
  const results = [];
  for (const text of texts) {
    results.push(await embed(text));
  }
  return results;
}
