// backend/rag/queryRouter.js

const INTENT_PATTERNS = [
  {
    intent: 'health_service_lookup',
    keywords: ['bác sĩ', 'phòng khám', 'nhà thuốc', 'hạ sốt', 'sốt', 'thuốc', 'doctor', 'clinic', 'pharmacy', 'medicine'],
    targetTypes: ['message', 'memory_fact', 'service_request', 'topic_segment'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: true,
  },
  {
    intent: 'stay_summary',
    keywords: ['tổng kết', 'tóm tắt', 'lưu trú', 'stay', 'summary', 'trong thời gian', 'thời gian ở'],
    targetTypes: ['session_summary', 'topic_segment'],
    needsVectorSearch: true,
    needsTextSearch: false,
    needsRawMessages: false,
  },
  {
    intent: 'promise_lookup',
    keywords: ['hứa', 'đã nói', 'promise', 'cam kết', 'đồng ý', 'sẽ', 'bảo', 'hẹn'],
    targetTypes: ['promise'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: true,
  },
  {
    intent: 'action_items',
    keywords: ['chưa làm', 'cần làm', 'phải làm', 'todo', 'action', 'việc', 'còn', 'chưa', 'task', 'nợ'],
    targetTypes: ['action_item', 'service_request', 'promise'],
    needsVectorSearch: false,
    needsTextSearch: true,
    needsRawMessages: false,
    defaultStatus: ['open'],
  },
  {
    intent: 'preference_lookup',
    keywords: ['thích', 'không thích', 'preference', 'sở thích', 'gu', 'muốn', 'ăn', 'uống', 'dị ứng', 'allergy', 'ghét'],
    targetTypes: ['guest_preference', 'memory_fact'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: false,
  },
  {
    intent: 'exact_message',
    keywords: ['nói gì', 'đã nói', 'nhắn', 'tin nhắn', 'message', 'chat', 'bảo', 'kể', 'hỏi'],
    targetTypes: ['message', 'memory_fact'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: true,
  },
];

const SENSITIVE_QUERY_KEYWORDS = [
  'thông tin cá nhân', 'số điện thoại', 'email', 'cccd', 'hộ chiếu',
  'passport', 'personal', 'identity', 'id number',
];

function classifyIntent(queryLower) {
  for (const pattern of INTENT_PATTERNS) {
    for (const kw of pattern.keywords) {
      if (queryLower.includes(kw)) {
        return pattern;
      }
    }
  }
  return null;
}

function isSensitive(queryLower) {
  return SENSITIVE_QUERY_KEYWORDS.some((kw) => queryLower.includes(kw));
}

export function route(queryMasked, requestFilters = {}) {
  const queryLower = queryMasked.toLowerCase().trim();
  const matched = classifyIntent(queryLower);

  const intent = matched ? matched.intent : 'general';
  const targetTypes = matched ? matched.targetTypes : ['session_summary', 'topic_segment', 'memory_fact'];
  const needsVectorSearch = matched ? matched.needsVectorSearch : true;
  const needsTextSearch = matched ? matched.needsTextSearch : true;
  const needsRawMessages = matched ? matched.needsRawMessages : false;
  const sensitivityLevel = isSensitive(queryLower) ? 'sensitive' : 'normal';

  // Build filters from request only — never guess customer_id from query text
  const filters = {};

  if (requestFilters.customer_id) {
    filters.customer_id = requestFilters.customer_id;
  }
  if (requestFilters.conversation_id) {
    filters.conversation_id = requestFilters.conversation_id;
  }
  if (requestFilters.date_from) {
    filters.date_from = requestFilters.date_from;
  }
  if (requestFilters.date_to) {
    filters.date_to = requestFilters.date_to;
  }
  if (requestFilters.status && requestFilters.status.length > 0) {
    filters.status = requestFilters.status;
  } else if (matched && matched.defaultStatus) {
    filters.status = matched.defaultStatus;
  }

  return {
    intent,
    targetTypes,
    needsVectorSearch,
    needsTextSearch,
    needsRawMessages,
    filters,
    sensitivityLevel,
  };
}
