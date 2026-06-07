// backend/rag/reranker.js

/**
 * Multi-signal reranker using Reciprocal Rank Fusion (RRF) +
 * type priority + recency + status bonus.
 *
 * Scoring formula:
 *   score = keywordScore * 0.4 + typePriority * 0.25 + recencyScore * 0.2 + statusBonus * 0.15
 */
export function rerankChildren(records, queryMasked) {
  const queryLower = (queryMasked || '').toLowerCase();
  const queryTokens = queryLower
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const TYPE_PRIORITY = {
    'guest_preference': 1.0,
    'service_request': 0.9,
    'action_item': 0.85,
    'promise': 0.8,
    'memory_fact': 0.5,
    'message': 0.3,
    'topic_segment': 0.2,
    'session_summary': 0.1,
  };

  const scored = records.map((r) => {
    const contentLower = (r.content || '').toLowerCase();
    const topicLower = (r.topic || '').toLowerCase();
    let keywordHits = 0;
    let maxPossible = queryTokens.length * 2;

    for (const token of queryTokens) {
      if (contentLower.includes(token)) keywordHits += 1;
      if (topicLower.includes(token)) keywordHits += 1.5;
    }
    const keywordScore = maxPossible > 0 ? Math.min(1, keywordHits / maxPossible) : 0;

    const typePriority = TYPE_PRIORITY[r.type] || 0.3;

    let recencyScore = 0;
    const createdAt = r.created_at || r.createdAt;
    if (createdAt) {
      const ageDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
      recencyScore = Math.max(0, 1 - ageDays / 90);
    }

    const statusBonus = r.status === 'open' ? 1.0
      : r.status === 'confirmed' ? 0.5
      : r.status === 'unknown' ? 0.3
      : 0;

    const score = keywordScore * 0.4 + typePriority * 0.25 + recencyScore * 0.2 + statusBonus * 0.15;

    return { ...r, score };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * RRF fusion of two ranked lists (vector + text results).
 * RRF(d) = Σ 1/(k + rank_i(d)), where k=60.
 */
export function rrfFusion(vectorResults, textResults, k = 60) {
  const scores = new Map();

  function addRank(list) {
    for (let i = 0; i < list.length; i++) {
      const id = list[i].id || list[i].memoryRecord?.id;
      if (!id) continue;
      const current = scores.get(id) || 0;
      scores.set(id, current + 1 / (k + i + 1));
    }
  }

  addRank(vectorResults.map((r) => r.memoryRecord || r));
  addRank(textResults);

  const all = new Map();
  for (const r of [...vectorResults, ...textResults]) {
    const id = r.id || r.memoryRecord?.id;
    if (!id) continue;
    all.set(id, { ...r, rrfScore: scores.get(id) || 0 });
  }

  return [...all.values()].sort((a, b) => b.rrfScore - a.rrfScore);
}
