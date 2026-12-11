import { createSlice, nanoid } from '@reduxjs/toolkit';
import { apiThunk } from '../../app/asyncHelpers';
import { chatApi } from '../../services/api/chatApi';

// POST /api/Chat/ask { Message, ConversationId? } -> { reply, conversationId }
// The first reply returns a conversationId; sending it back gives the assistant the last turns as context.
export const sendChatMessage = apiThunk('chat/send', async (text, { signal, getState }) => {
  const data = await chatApi.ask({ message: text, conversationId: getState().chat.conversationId }, signal);
  return { reply: data?.reply ?? '', conversationId: data?.conversationId ?? null };
});

const slice = createSlice({
  name: 'chat',
  initialState: { messages: [], conversationId: null, status: 'idle', failedText: null },
  reducers: {
    // "Clear" also starts a brand-new server-side conversation.
    clearConversation(state) {
      state.messages = [];
      state.conversationId = null;
      state.status = 'idle';
      state.failedText = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendChatMessage.pending, (state, action) => {
        state.status = 'loading';
        state.failedText = null;
        // A retry re-sends the same text; don't duplicate the user bubble.
        const last = state.messages[state.messages.length - 1];
        if (!(last && last.role === 'error')) {
          state.messages.push({ id: nanoid(), role: 'user', content: action.meta.arg, at: Date.now() });
        } else {
          state.messages.pop(); // remove the error bubble; the user bubble before it stays
        }
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.status = 'idle';
        if (action.payload.conversationId) state.conversationId = action.payload.conversationId;
        state.messages.push({
          id: nanoid(),
          role: 'assistant',
          content: action.payload.reply || 'The assistant returned an empty reply.',
          at: Date.now(),
        });
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.status = 'idle';
        if (action.meta.aborted) return;
        state.failedText = action.meta.arg;
        state.messages.push({
          id: nanoid(),
          role: 'error',
          content: action.payload?.message ?? 'The assistant could not answer.',
          at: Date.now(),
        });
      });
  },
});

export const { clearConversation } = slice.actions;
export const selectChat = (s) => s.chat;
export default slice.reducer;
