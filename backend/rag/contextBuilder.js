// backend/rag/contextBuilder.js

function sortByTimeline(memories) {
  return [...memories].sort((a, b) => {
    const aTime = a.memoryRecord.start_time || a.memoryRecord.created_at;
    const bTime = b.memoryRecord.start_time || b.memoryRecord.created_at;
    return new Date(aTime) - new Date(bTime);
  });
}

function applyPrecedence(memories) {
  // Group by topic, then for each topic: newer decisions override older ones
  const byTopic = {};
  for (const item of memories) {
    const mr = item.memoryRecord;
    const topic = mr.topic || mr.type;
    if (!byTopic[topic]) byTopic[topic] = [];
    byTopic[topic].push(item);
  }

  const overrides = new Map();

  for (const items of Object.values(byTopic)) {
    if (items.length < 2) continue;

    // Sort by time descending
    const sorted = [...items].sort(
      (a, b) => new Date(b.memoryRecord.start_time || b.memoryRecord.created_at) - new Date(a.memoryRecord.start_time || a.memoryRecord.created_at)
    );

    // The newest item is the current decision
    // Older items with conflicting status are overridden
    const current = sorted[0].memoryRecord;
    const currentStatus = current.status;

    for (let i = 1; i < sorted.length; i++) {
      const older = sorted[i].memoryRecord;
      if (currentStatus && older.status && currentStatus !== older.status) {
        if (['confirmed', 'cancelled'].includes(currentStatus)) {
          overrides.set(older.id, current.id);
        }
      }
    }
  }

  return { overrides };
}

export function buildContext(retrievedMemories, options = {}) {
  if (!retrievedMemories || retrievedMemories.length === 0) {
    return { evidence: [], sourceMessages: [], timeline: [] };
  }

  const sorted = sortByTimeline(retrievedMemories);

  // Build evidence array with overrides marked
  const { overrides } = applyPrecedence(sorted);

  const evidence = sorted.map((item) => ({
    id: item.memoryRecord.id,
    conversation_id: item.memoryRecord.conversationId || item.memoryRecord.conversation_id,
    type: item.memoryRecord.type,
    topic: item.memoryRecord.topic,
    content: item.memoryRecord.content,
    source_message_ids: item.memoryRecord.source_message_ids || [],
    start_time: item.memoryRecord.start_time || item.memoryRecord.created_at,
    status: item.memoryRecord.status,
    confidence: item.memoryRecord.confidence,
    similarityScore: item.similarityScore,
    matchType: item.matchType,
    overridden_by: overrides.get(item.memoryRecord.id) || null,
  }));

  const timeline = sorted.map((item) => ({
    time: item.memoryRecord.start_time || item.memoryRecord.created_at,
    type: item.memoryRecord.type,
    topic: item.memoryRecord.topic,
    id: item.memoryRecord.id,
  }));

  const sourceMessages = [];

  return { evidence, sourceMessages, timeline };
}
