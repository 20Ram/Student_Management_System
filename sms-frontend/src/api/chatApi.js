import api from './axiosInstance';

// POST /api/Chat/ask { Message, ConversationId? } -> { reply, conversationId }
// The server keeps the last 12 turns per conversationId, so we send the id back on every call.
export const chatApi = {
  ask: ({ message, conversationId }, signal) =>
    api
      .post('/api/Chat/ask', { Message: message, ...(conversationId ? { ConversationId: conversationId } : {}) }, { signal, timeout: 60000 })
      .then((r) => r.data),
};
