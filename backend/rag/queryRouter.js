// backend/rag/queryRouter.js

const FEEDBACK_KEYWORDS = [
  'khen', 'chê', 'nhận xét', 'đánh giá', 'review', 'feedback',
  'phàn nàn', 'than phiền', 'hài lòng',
];

const FEEDBACK_SPEECH_PHRASES = [
  'nói là', 'nói rằng', 'khách nào nói', 'có khách nào nói', 'có ai nói', 'ai nói',
];

const FEEDBACK_OBJECT_TERMS = [
  'phòng', 'room', 'tour', 'món', 'đồ ăn', 'bữa ăn', 'view', 'ban công',
  'bếp', 'ồn', 'sạch', 'đẹp', 'xấu', 'ngon', 'dịch vụ', 'giá',
];

const PREFERENCE_KEYWORDS = [
  'thích', 'không thích', 'preference', 'sở thích', 'gu', 'dị ứng', 'allergy', 'ghét',
];

const SERVICE_REQUEST_KEYWORDS = [
  'cần', 'cần thêm', 'muốn thêm', 'xin', 'xin thêm', 'yêu cầu',
  'nhờ', 'đòi', 'request', 'need', 'needs', 'asked for',
];

function includesAny(queryLower, terms) {
  return terms.some((term) => queryLower.includes(term));
}

function getTokens(queryLower) {
  return queryLower
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function hasToken(queryLower, token) {
  return getTokens(queryLower).includes(token);
}

function getLastToken(queryLower) {
  const tokens = getTokens(queryLower);
  return tokens[tokens.length - 1] || '';
}

function isLookupQuestion(queryLower) {
  return queryLower.trim().endsWith('?') ||
    getLastToken(queryLower) === 'không' ||
    includesAny(queryLower, [
      'khách nào', 'có khách nào', 'có ai', 'ai nói', 'ai khen', 'ai chê',
      'nói gì', 'nhận xét gì', 'đánh giá gì', 'tìm', 'tra', 'xem',
    ]);
}

function isGuestFeedbackLookup(queryLower) {
  if (!isLookupQuestion(queryLower)) {
    return false;
  }

  const hasGuestReference =
    queryLower.includes('khách') ||
    queryLower.includes('guest') ||
    queryLower.includes('có ai') ||
    hasToken(queryLower, 'ai');

  const hasFeedbackTerm = includesAny(queryLower, FEEDBACK_KEYWORDS);
  const hasSpeechAboutObject =
    includesAny(queryLower, FEEDBACK_SPEECH_PHRASES) &&
    includesAny(queryLower, FEEDBACK_OBJECT_TERMS);

  return hasGuestReference && (hasFeedbackTerm || hasSpeechAboutObject);
}

function isActionItemLookup(queryLower) {
  const explicitActionPhrases = [
    'chưa làm', 'cần làm', 'phải làm', 'còn việc', 'việc gì chưa',
    'còn gì chưa', 'todo', 'action item', 'task', 'nợ',
  ];

  if (includesAny(queryLower, explicitActionPhrases)) {
    return true;
  }

  const hasTaskContext = includesAny(queryLower, ['việc', 'task', 'todo', 'action', 'nợ']);
  const hasOpenSignal = includesAny(queryLower, ['còn', 'chưa', 'cần', 'phải', 'đang chờ', 'xử lý']);

  return hasTaskContext && hasOpenSignal;
}

function isServiceRequestLookup(queryLower) {
  if (!isLookupQuestion(queryLower)) {
    return false;
  }

  const hasGuestReference =
    queryLower.includes('khách') ||
    queryLower.includes('guest') ||
    queryLower.includes('có ai') ||
    hasToken(queryLower, 'ai');

  return hasGuestReference && includesAny(queryLower, SERVICE_REQUEST_KEYWORDS);
}

function isPreferenceLookup(queryLower) {
  if (!isLookupQuestion(queryLower)) {
    return false;
  }

  if (includesAny(queryLower, PREFERENCE_KEYWORDS)) {
    return true;
  }

  const hasGuestReference = queryLower.includes('khách') || queryLower.includes('guest');
  const asksFoodOrDrinkPreference = includesAny(queryLower, ['muốn', 'ăn', 'uống']);

  return hasGuestReference && asksFoodOrDrinkPreference;
}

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
    intent: 'feedback_lookup',
    keywords: [],
    matches: isGuestFeedbackLookup,
    targetTypes: ['message', 'memory_fact', 'topic_segment'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: true,
  },
  {
    intent: 'service_request_lookup',
    keywords: [],
    matches: isServiceRequestLookup,
    targetTypes: ['service_request', 'action_item', 'message', 'memory_fact', 'topic_segment'],
    needsVectorSearch: true,
    needsTextSearch: true,
    needsRawMessages: true,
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
    keywords: [],
    matches: isActionItemLookup,
    targetTypes: ['action_item', 'service_request', 'promise'],
    needsVectorSearch: false,
    needsTextSearch: true,
    needsRawMessages: false,
    defaultStatus: ['open'],
  },
  {
    intent: 'preference_lookup',
    keywords: [],
    matches: isPreferenceLookup,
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
    if (pattern.matches && pattern.matches(queryLower)) {
      return pattern;
    }

    for (const kw of pattern.keywords) {
      if (queryLower.includes(kw)) {
        return pattern;
      }
    }
  }
  return null;
}

export function isSensitiveQuery(text) {
  const queryLower = text.toLowerCase().trim();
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
  const sensitivityLevel = isSensitiveQuery(queryLower) ? 'sensitive' : 'normal';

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
