import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, UserMinus } from 'lucide-react';
import { fetchClasses, fetchEnrollments, selectClasses, selectEnrollments } from '../../features/academic/academicSlice';
import { enrollmentApi } from '../../api/academicApi';
import { normalizeError } from '../../utils/errors';
import { classLabel, formatUtcDateTime } from '../../utils/format';
import { useToast } from '../../hooks/useToast';
import { Card, CardHeader } from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import SearchInput, { CheckboxToggle } from '../../components/common/SearchInput';
import DataTable from '../../components/tables/DataTable';
import EnrollModal from '../../components/modals/EnrollModal';
import ConfirmDialog from '../../components/modals/ConfirmDialog';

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
