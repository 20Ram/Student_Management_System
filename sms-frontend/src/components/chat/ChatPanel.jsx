import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Bot, RotateCcw, SendHorizontal, Trash2 } from 'lucide-react';
import { clearConversation, selectChat, sendChatMessage } from '../../features/chatbot/chatSlice';
import { CHAT_MAX_LENGTH } from '../../utils/constants';
import Button from '../common/Button';

const SUGGESTIONS = [
  'How do I upload a document?',
  'What can my role do in this system?',
  'Where can I see my class and subjects?',
  'How do I pay a fee?',
];

function Bubble({ message, onRetry, canRetry }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-sm text-white">{message.content}</p>
      </div>
    );
  }
  if (message.role === 'error') {
    return (
      <div className="flex justify-start" role="alert">
        <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-800">
          <p>{message.content}</p>
          {canRetry && (
            <button type="button" onClick={onRetry} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline">
              <RotateCcw className="h-3 w-3" aria-hidden="true" /> Retry
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800">{message.content}</p>
    </div>
  );
}

export default function ChatPanel({ className = '' }) {
  const dispatch = useDispatch();
  const { messages, status, failedText } = useSelector(selectChat);
  const [draft, setDraft] = useState('');
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sending = status === 'loading';

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const send = (text) => {
    const value = text.trim();
    if (!value || sending || value.length > CHAT_MAX_LENGTH) return;
    dispatch(sendChatMessage(value));
  };

  const submit = () => {
    send(draft);
    setDraft('');
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const lastIndex = messages.length - 1;

  return (
    <div className={`flex min-h-0 flex-col bg-slate-50 ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
        <p className="text-xs text-slate-500">
          The assistant remembers the last few messages of this chat. Clear starts a fresh conversation.
        </p>
        <Button variant="ghost" size="sm" icon={Trash2} onClick={() => dispatch(clearConversation())} disabled={messages.length === 0 || sending}>
          Clear
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="rounded-full bg-indigo-100 p-3 text-indigo-600"><Bot className="h-6 w-6" aria-hidden="true" /></span>
            <p className="mt-3 text-sm font-semibold text-slate-700">Ask about the Student Management System</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">Answers use only the records your account is allowed to see.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-700 hover:border-indigo-400 hover:text-indigo-700">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <Bubble key={m.id} message={m} canRetry={i === lastIndex && !!failedText && !sending} onRetry={() => send(failedText)} />
        ))}
        {sending && (
          <div className="flex justify-start" role="status" aria-label="Assistant is typing">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3">
              {[0, 150, 300].map((d) => (
                <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3">
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={CHAT_MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type a message. Enter sends, Shift+Enter adds a line."
            className="field-input max-h-32 min-h-[2.5rem] resize-none"
            style={{ fieldSizing: 'content' }}
          />
          <Button onClick={submit} disabled={!draft.trim() || sending} icon={SendHorizontal} aria-label="Send message">
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
        <p className="mt-1 text-right text-[11px] text-slate-400">{draft.length}/{CHAT_MAX_LENGTH}</p>
      </div>
    </div>
  );
}
