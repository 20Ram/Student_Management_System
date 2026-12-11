import { useId } from 'react';

/** Simple accessible tab bar. `tabs` = [{ id, label, count? }]. Scrolls sideways on narrow screens. */
export default function Tabs({ tabs, value, onChange, label = 'Sections' }) {
  const base = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2 sm:px-4">
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            id={`${base}-${t.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
              active ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
            {t.count != null && (
              <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
