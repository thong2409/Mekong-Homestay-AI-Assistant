import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadQueryPipeline({
  retrievalLevel = 'flat_fallback_no_parents',
  flatEvidence = [{ memoryRecord: { id: 'flat-1', type: 'memory_fact' }, similarityScore: 1, matchType: 'text' }],
} = {}) {
  vi.resetModules();

  const retrieveHierarchical = vi.fn(async () => ({
    hierarchicalEvidence: [],
    flatEvidence,
    sourceMessages: [],
    timeline: [],
    level: retrievalLevel,
  }));
  const buildContext = vi.fn(async () => ({
    evidence: [
      {
        id: 'flat-1',
        type: 'memory_fact',
        content: 'Flat memory evidence',
        source_message_ids: ['message-1'],
        similarityScore: 1,
        matchType: 'text',
      },
    ],
    sourceMessages: [],
    timeline: [],
  }));
  const insertRagAuditLog = vi.fn(async () => []);
  const insertRagEvaluation = vi.fn(async () => []);

  vi.doMock('../queryRouter.js', () => ({
    route: () => ({
      intent: 'memory_lookup',
      filters: {},
      targetTypes: ['memory_fact'],
      needsVectorSearch: false,
      needsTextSearch: true,
      needsRawMessages: false,
      sensitivityLevel: 'normal',
    }),
  }));
  vi.doMock('../retrievers/flatRetriever.js', () => ({
    normalizeRetrievalConfig: (config = {}) => ({
      mode: config.mode || 'hybrid',
      vectorTopK: 20,
      textTopK: 10,
      evidenceLimit: 8,
    }),
    retrieve: vi.fn(),
  }));
  vi.doMock('../retrievers/hierarchicalRetriever.js', () => ({ retrieveHierarchical }));
  vi.doMock('../contextBuilder.js', () => ({ buildContext }));
  vi.doMock('../embeddings.js', () => ({ embed: vi.fn() }));
  vi.doMock('../privacy.js', () => ({
    maskText: (text) => text,
    hashText: () => 'query-hash',
    redactResponse: (text) => text,
  }));
  vi.doMock('../promptBuilder.js', () => ({
    buildAnswerPrompt: vi.fn(() => 'answer prompt'),
  }));
  vi.doMock('../../store/dbStore.js', () => ({
    insertRagAuditLog,
    insertRagEvaluation,
  }));
  vi.doMock('../../llm.js', () => ({
    getModel: () => 'test-model',
    getLLMClient: () => ({
      chat: {
        completions: {
          create: vi.fn(async () => ({
            choices: [{ message: { content: 'Answer from flat evidence. Muc do: thap' } }],
          })),
        },
      },
    }),
  }));
  vi.doMock('../evaluation.js', () => ({
    evaluateAnswer: vi.fn(async () => ({
      faithfulness: 1,
      relevance: 1,
      completeness: 1,
      hallucinationFlags: [],
      overallScore: 1,
    })),
  }));

  const mod = await import('./queryPipeline.js');
  return { ...mod, retrieveHierarchical, buildContext, insertRagAuditLog, insertRagEvaluation };
}

describe('runQueryPipeline hierarchical fallback metadata', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('uses flat fallback evidence and exposes retrieval mode', async () => {
    const {
      runQueryPipeline,
      retrieveHierarchical,
      buildContext,
      insertRagAuditLog,
      insertRagEvaluation,
    } = await loadQueryPipeline();

    const result = await runQueryPipeline({
      question: 'Can old flat records answer this?',
      filters: {},
      retrievalConfig: {},
      options: { hierarchical: true, skipAuditLog: false },
    });

    expect(retrieveHierarchical).toHaveBeenCalledOnce();
    expect(buildContext).toHaveBeenCalledWith(
      [{ memoryRecord: { id: 'flat-1', type: 'memory_fact' }, similarityScore: 1, matchType: 'text' }],
      { needsRawMessages: false },
    );
    expect(result.level).toBe('flat_fallback_no_parents');
    expect(result.retrieval_mode).toBe('flat_fallback_no_parents');
    expect(result.evidence).toHaveLength(1);
    expect(result.evidence[0].id).toBe('flat-1');
    expect(result.source_message_ids).toEqual(['message-1']);
    expect(insertRagAuditLog.mock.calls[0][0].route).toMatchObject({
      retrieval_mode: 'flat_fallback_no_parents',
    });
    expect(insertRagEvaluation.mock.calls[0][0]).toMatchObject({
      retrieval_mode: 'flat_fallback_no_parents',
    });
  });
});
