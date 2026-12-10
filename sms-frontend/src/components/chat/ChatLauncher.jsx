import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, X } from 'lucide-react';
import ChatPanel from './ChatPanel';

/** Floating launcher available on every page except the dedicated /chat page. */
export default function ChatLauncher() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  if (pathname === '/chat') return null;

  return (
    <>
      {open && (
        <section aria-label="AI assistant" className="fixed inset-x-3 bottom-20 z-30 flex h-[min(34rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[24rem]">
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <p className="flex items-center gap-2 font-semibold"><Bot className="h-5 w-5" aria-hidden="true" /> Assistant</p>
            <button type="button" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-white/10" aria-label="Close assistant">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <ChatPanel className="flex-1" />
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-indigo-700"
      >
        <Bot className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Ask the assistant</span>
        <span className="sr-only sm:hidden">Open assistant</span>
      </button>
    </>
  );
}
