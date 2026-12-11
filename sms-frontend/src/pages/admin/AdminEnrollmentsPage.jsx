import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, UserMinus } from 'lucide-react';
import { fetchClasses, fetchEnrollments, selectClasses, selectEnrollments } from '../../features/academics/academicSlice';
import { enrollmentApi } from '../../services/api/academicApi';
import { registrationApi } from '../../services/api/registrationApi';
import { normalizeError } from '../../shared/utils/errors';
import { classLabel, formatUtcDateTime } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Badge from '../../shared/components/ui/Badge';
import SearchInput, { CheckboxToggle } from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';
import EnrollModal from '../../components/modals/EnrollModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

export default function AdminEnrollmentsPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const enrollments = useSelector(selectEnrollments);
  const classes = useSelector(selectClasses);
  const [classId, setClassId] = useState('');
  const [history, setHistory] = useState(false);
  const [search, setSearch] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState([]);
  const [pendingStatus, setPendingStatus] = useState('loading');
  const [pendingClass, setPendingClass] = useState({});

  const loadPending = useCallback(async (signal) => {
    setPendingStatus('loading');
    try {
      setPending(await registrationApi.pending(signal));
      setPendingStatus('succeeded');
    } catch (e) {
      if (e?.code !== 'ERR_CANCELED') setPendingStatus('failed');
    }
  }, []);

  useEffect(() => {
    const request = dispatch(fetchClasses({}));
    return () => request.abort();
  }, [dispatch]);

  const load = useCallback(
    () => dispatch(fetchEnrollments({ ...(classId ? { classId: Number(classId) } : {}), includeHistory: history })),
    [dispatch, classId, history]
  );
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);
  useEffect(() => {
    const controller = new AbortController();
    loadPending(controller.signal);
    return () => controller.abort();
  }, [loadPending]);

  const placePending = async (application) => {
    const selectedClass = Number(pendingClass[application.id]);
    if (!selectedClass) return;
    setBusy(true);
    try {
      await registrationApi.place(application.id, selectedClass);
      toast.success(`${application.name} was placed successfully.`);
      await loadPending();
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments.items.filter((e) => !q || `${e.studentName} ${e.studentEmail}`.toLowerCase().includes(q));
  }, [enrollments.items, search]);

  const unenroll = async () => {
    setBusy(true);
    try {
      await enrollmentApi.remove(target.id);
      toast.success(`${target.studentName} was removed from the class.`);
      setTarget(null);
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'studentName', header: 'Student', render: (e) => <div><p className="font-medium text-slate-900">{e.studentName}</p><p className="text-xs text-slate-500 break-all">{e.studentEmail}</p></div> },
    { key: 'class', header: 'Class', render: (e) => <span className="text-slate-700">{classLabel(e)}</span> },
    { key: 'enrolledAt', header: 'Enrolled', className: 'whitespace-nowrap', render: (e) => formatUtcDateTime(e.enrolledAt) },
    { key: 'isCurrent', header: 'Status', render: (e) => <Badge tone={e.isCurrent ? 'green' : 'slate'}>{e.isCurrent ? 'Current' : 'Past'}</Badge> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (e) =>
        e.isCurrent ? (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" icon={UserMinus} className="text-red-700 hover:bg-red-50" onClick={() => setTarget(e)} aria-label={`Remove ${e.studentName} from class`}>Remove</Button>
          </div>
        ) : null,
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Enrollments"
        description={enrollments.status === 'succeeded' ? `${enrollments.items.length} ${history ? 'record' : 'current enrollment'}${enrollments.items.length === 1 ? '' : 's'}` : undefined}
        actions={
          <>
            <SearchInput id="enroll-search" label="Search students" value={search} onChange={setSearch} placeholder="Student name or email" />
            <div>
              <label htmlFor="enroll-class" className="sr-only">Filter by class</label>
              <select id="enroll-class" className="field-input sm:max-w-[18rem]" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">All classes</option>
                {classes.items.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}
              </select>
            </div>
            <CheckboxToggle id="enroll-history" label="Include history" checked={history} onChange={setHistory} />
            <Button icon={Plus} onClick={() => setEnrollOpen(true)}>Enroll student</Button>
          </>
        }
      />
      <div className="border-b border-slate-200 bg-amber-50 px-6 py-4">
        <div className="mb-3">
          <h3 className="font-semibold text-slate-900">Pending class placement</h3>
          <p className="text-sm text-slate-600">Verified students without a unique available class require an administrator decision.</p>
        </div>
        {pendingStatus === 'loading' ? <p className="text-sm text-slate-600">Loading pending registrations…</p> : null}
        {pendingStatus === 'failed' ? <Button size="sm" variant="secondary" onClick={() => loadPending()}>Retry</Button> : null}
        {pendingStatus === 'succeeded' && pending.length === 0 ? <p className="text-sm text-slate-600">No pending placements.</p> : null}
        {pending.map((application) => (
          <div key={application.id} className="mt-3 flex flex-col gap-2 rounded-lg border border-amber-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-medium text-slate-900">{application.name}</p><p className="text-xs text-slate-500">{application.email} · {application.courseName}</p></div>
            <div className="flex gap-2">
              <select className="field-input" aria-label={`Class for ${application.name}`} value={pendingClass[application.id] || ''} onChange={(e) => setPendingClass((current) => ({ ...current, [application.id]: e.target.value }))}>
                <option value="">Select class</option>
                {classes.items.filter((c) => c.courseId === application.courseId && c.isActive !== false).map((c) => <option key={c.id} value={c.id}>{classLabel(c)}{c.capacity ? ` (${c.capacity} seats)` : ''}</option>)}
              </select>
              <Button size="sm" disabled={busy || !pendingClass[application.id]} onClick={() => placePending(application)}>Place</Button>
            </div>
          </div>
        ))}
      </div>
      <DataTable
        caption="Enrollments"
        columns={columns}
        rows={rows}
        loading={enrollments.status === 'loading'}
        error={enrollments.status === 'failed' ? enrollments.error : null}
        onRetry={load}
        emptyTitle={enrollments.items.length === 0 ? 'No enrollments' : 'No students match your search'}
        emptyDescription={enrollments.items.length === 0 ? 'Enroll students so they can see their class and subjects.' : undefined}
        emptyAction={enrollments.items.length === 0 ? <Button icon={Plus} onClick={() => setEnrollOpen(true)}>Enroll student</Button> : undefined}
      />
      <EnrollModal open={enrollOpen} defaultClassId={classId} onClose={() => setEnrollOpen(false)} onSaved={load} />
      <ConfirmDialog open={Boolean(target)} title="Remove from class?" confirmLabel="Remove" loading={busy} onConfirm={unenroll} onCancel={() => setTarget(null)}>
        <p><strong>{target?.studentName}</strong> will no longer be in <strong>{target && classLabel(target)}</strong>. The enrollment stays in the history.</p>
      </ConfirmDialog>
    </Card>
  );
}
