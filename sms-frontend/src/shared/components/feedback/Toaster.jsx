import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { dismissToast, selectToasts } from '../../../features/notifications/notificationsSlice';

const ICONS = {
  success: { icon: CheckCircle2, cls: 'text-emerald-600' },
  error: { icon: AlertCircle, cls: 'text-red-600' },
  info: { icon: Info, cls: 'text-indigo-600' },
};

function Toast({ toast }) {
  const dispatch = useDispatch();
  const { icon: Icon, cls } = ICONS[toast.type] ?? ICONS.info;
  useEffect(() => {
    const id = setTimeout(() => dispatch(dismissToast(toast.id)), toast.type === 'error' ? 8000 : 4500);
    return () => clearTimeout(id);
  }, [dispatch, toast.id, toast.type]);

  return (
    <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-lg">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cls}`} aria-hidden="true" />
      <p className="flex-1 text-sm text-slate-700">{toast.message}</p>
      <button type="button" onClick={() => dispatch(dismissToast(toast.id))} className="rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="Dismiss notification">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Toaster() {
  const toasts = useSelector(selectToasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
      {toasts.map((t) => <Toast key={t.id} toast={t} />)}
    </div>
  );
}
