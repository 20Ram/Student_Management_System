import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, UserMinus } from 'lucide-react';
import { fetchAssignments, selectAssignments } from '../../features/academics/academicSlice';
import { assignmentApi } from '../../services/api/academicApi';
import { normalizeError } from '../../shared/utils/errors';
import { classLabel } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import SearchInput from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';
import AssignTeacherModal from '../../components/modals/AssignTeacherModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

export default function AdminAssignmentsPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { items, status, error } = useSelector(selectAssignments);
  const [search, setSearch] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => dispatch(fetchAssignments({})), [dispatch]);
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => !q || `${a.teacherName} ${a.subjectCode} ${a.subjectName} ${a.courseName} ${a.academicYear}`.toLowerCase().includes(q));
  }, [items, search]);

  const remove = async () => {
    setBusy(true);
    try {
      await assignmentApi.remove(target.id);
      toast.success('Assignment removed.');
      setTarget(null);
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'teacherName', header: 'Teacher', render: (a) => <span className="font-medium text-slate-900">{a.teacherName ?? `Teacher #${a.teacherId}`}</span> },
    { key: 'subject', header: 'Subject', render: (a) => <div><p className="text-slate-900">{a.subjectName}</p><p className="text-xs text-slate-500">{a.subjectCode}</p></div> },
    { key: 'class', header: 'Class', render: (a) => <span className="text-slate-700">{classLabel(a)}</span> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (a) => (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" icon={UserMinus} className="text-red-700 hover:bg-red-50" onClick={() => setTarget(a)} aria-label={`Remove ${a.teacherName} from ${a.subjectName}`}>Remove</Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Teacher assignments"
        description={status === 'succeeded' ? `${items.length} assignment${items.length === 1 ? '' : 's'}` : 'Which teacher teaches which subject.'}
        actions={
          <>
            <SearchInput id="assign-search" label="Search assignments" value={search} onChange={setSearch} placeholder="Teacher, subject or course" />
            <Button icon={Plus} onClick={() => setAssignOpen(true)}>Assign teacher</Button>
          </>
        }
      />
      <DataTable
        caption="Teacher assignments"
        columns={columns}
        rows={rows}
        loading={status === 'loading'}
        error={status === 'failed' ? error : null}
        onRetry={load}
        emptyTitle={items.length === 0 ? 'No assignments yet' : 'No assignments match your search'}
        emptyDescription={items.length === 0 ? 'Assign a teacher to a subject so they can see that class.' : undefined}
        emptyAction={items.length === 0 ? <Button icon={Plus} onClick={() => setAssignOpen(true)}>Assign teacher</Button> : undefined}
      />
      <AssignTeacherModal open={assignOpen} onClose={() => setAssignOpen(false)} onSaved={load} />
      <ConfirmDialog open={Boolean(target)} title="Remove this assignment?" confirmLabel="Remove" loading={busy} onConfirm={remove} onCancel={() => setTarget(null)}>
        <p><strong>{target?.teacherName}</strong> will no longer teach <strong>{target?.subjectName}</strong>. They lose access to that class unless they teach another subject in it.</p>
      </ConfirmDialog>
    </Card>
  );
}
