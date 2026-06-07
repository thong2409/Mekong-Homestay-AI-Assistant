import { pgTable, uuid, text, real, integer, timestamp, jsonb } from 'drizzle-orm/pg-core';

export const ragEvaluations = pgTable('rag_evaluations', {
  id: uuid('id').defaultRandom().primaryKey(),
  queryHash: text('query_hash').notNull(),
  answer: text('answer'),
  faithfulness: real('faithfulness'),
  relevance: real('relevance'),
  completeness: real('completeness'),
  overallScore: real('overall_score'),
  hallucinationFlags: jsonb('hallucination_flags').default([]),
  retrievedParentIds: jsonb('retrieved_parent_ids').default([]),
  retrievedChildIds: jsonb('retrieved_child_ids').default([]),
  intent: text('intent'),
  latencyMs: integer('latency_ms'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});
