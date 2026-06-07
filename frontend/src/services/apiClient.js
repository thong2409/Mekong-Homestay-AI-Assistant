export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function request(url, options = {}) {
  const res = await fetch(apiUrl(url), {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.error || `Request failed with status ${res.status}`);
  }

  return res.json();
}

export function sendChatMessage(speaker, text, conversationContext = [], chatId = null) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      ...(chatId ? { chatId } : {}),
    }),
  });
}

export function sendChatMessageWithSkipCorrection(speaker, text, conversationContext = [], chatId = null) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      skip_correction: true,
      ...(chatId ? { chatId } : {}),
    }),
  });
}

export function sendAssistantMessage(speaker, text, conversationContext = [], chatId = null, ragConfig = null, directRag = false) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
      ...(directRag ? { direct_rag: true } : {}),
    }),
  });
}

export function sendAssistantMessageWithSkipCorrection(speaker, text, conversationContext = [], chatId = null, ragConfig = null, directRag = false) {
  return request('/assistant', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      conversationContext,
      skip_correction: true,
      ...(chatId ? { chatId } : {}),
      ...(ragConfig ? { rag_config: ragConfig } : {}),
      ...(directRag ? { direct_rag: true } : {}),
    }),
  });
}

export function confirmAction(toolName, args, chatId) {
  return request('/actions/confirm', {
    method: 'POST',
    body: JSON.stringify({ toolName, arguments: args, chatId }),
  });
}

export function getDailySummary(bookedTours, guestNotes, reminders, pricingConfig) {
  return request('/summarize', {
    method: 'POST',
    body: JSON.stringify({ bookedTours, guestNotes, reminders, pricingConfig }),
  });
}

export function checkHealth() {
  return request('/health');
}

export function fetchRooms() {
  return request('/rooms');
}

export function fetchMarketTours() {
  return request('/market_tours');
}

export function fetchLunchOrders() {
  return request('/lunch_orders');
}

export function fetchCustomers() {
  return request('/customers');
}

export function fetchChats(type, options = {}) {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (options.hasMessages) params.set('has_messages', 'true');

  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/chats${query}`);
}

export function createChat(type) {
  return request('/chats', {
    method: 'POST',
    body: JSON.stringify(type ? { type } : {}),
  });
}

export function fetchChatMessages(chatId) {
  return request(`/chats/${encodeURIComponent(chatId)}`);
}

export function deleteChat(chatId) {
  return fetch(apiUrl(`/chats/${encodeURIComponent(chatId)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      throw new Error(`Delete failed with status ${res.status}`);
    }
    // 204 No Content — return nothing
  });
}

export function updateChat(chatId, data) {
  return request(`/chats/${encodeURIComponent(chatId)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// --- Rooms CRUD ---

export function createRoom(data) {
  return request('/rooms', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateRoom(id, data) {
  return request(`/rooms/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteRoom(id) {
  return fetch(apiUrl(`/rooms/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Market Tours CRUD ---

export function createMarketTour(data) {
  return request('/market_tours', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateMarketTour(id, data) {
  return request(`/market_tours/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteMarketTour(id) {
  return fetch(apiUrl(`/market_tours/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Lunch Orders CRUD ---

export function createLunchOrder(data) {
  return request('/lunch_orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateLunchOrder(id, data) {
  return request(`/lunch_orders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteLunchOrder(id) {
  return fetch(apiUrl(`/lunch_orders/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Customers CRUD ---

export function createCustomer(data) {
  return request('/customers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateCustomer(id, data) {
  return request(`/customers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteCustomer(id) {
  return fetch(apiUrl(`/customers/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  }).then((res) => {
    if (!res.ok) {
      return res.json().then((body) => {
        throw new Error(body.error || `Delete failed with status ${res.status}`);
      });
    }
  });
}

// --- Tour Sông Nước ---

export function sendTourChatMessage(speaker, text, sessionId, tourName, currentStop, language) {
  return request('/tour/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      sessionId,
      tourName,
      currentStop,
      language,
    }),
  });
}

export function sendTourChatMessageSkipCorrection(speaker, text, sessionId, tourName, currentStop, language) {
  return request('/tour/chat', {
    method: 'POST',
    body: JSON.stringify({
      speaker,
      text,
      sessionId,
      tourName,
      currentStop,
      language,
      skip_correction: true,
    }),
  });
}

export function tourQuickAction(action, sessionId, tourName, currentStop, params = {}) {
  return request('/tour/quick-action', {
    method: 'POST',
    body: JSON.stringify({ action, sessionId, tourName, currentStop, params }),
  });
}

export function createTourNote(sessionId, note_type, content, guest_id) {
  return request('/tour/notes', {
    method: 'POST',
    body: JSON.stringify({ sessionId, note_type, content, guest_id }),
  });
}

export function fetchTourTemplates() {
  return request('/tour/templates');
}

export function fetchTourSession(sessionId) {
  return request(`/tour/sessions/${encodeURIComponent(sessionId)}`);
}

export function endTourSession(sessionId, tourName) {
  return request('/tour/end', {
    method: 'POST',
    body: JSON.stringify({ sessionId, tourName }),
  });
}

// RAG Backfill
export function backfillRag({ conversation_id, force, limit } = {}) {
  return request('/admin/rag/backfill', {
    method: 'POST',
    body: JSON.stringify({
      ...(conversation_id ? { conversation_id } : {}),
      ...(force !== undefined ? { force } : {}),
      ...(limit !== undefined ? { limit } : {}),
    }),
  });
}

// Admin
export function resetSampleData() {
  return request('/admin/reset-sample-data', {
    method: 'POST',
  });
}
