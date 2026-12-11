import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Pencil, Plus, PowerOff, UserPlus } from 'lucide-react';
import { fetchClasses, fetchSubjects, selectClasses, selectSubjects } from '../../features/academics/academicSlice';
import { subjectApi } from '../../services/api/academicApi';
import { normalizeError } from '../../shared/utils/errors';
import { classLabel } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import { ActiveBadge } from '../../shared/components/ui/Badge';
import SearchInput, { CheckboxToggle } from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';
import SubjectModal from '../../components/modals/SubjectModal';
import AssignTeacherModal from '../../components/modals/AssignTeacherModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

export default function AdminSubjectsPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const subjects = useSelector(selectSubjects);
  const classes = useSelector(selectClasses);
  const [classId, setClassId] = useState('');
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState({ open: false, subject: null });
  const [assignFor, setAssignFor] = useState(null); // subject id or null
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const request = dispatch(fetchClasses({ includeInactive: true }));
    return () => request.abort();
  }, [dispatch]);

  const load = useCallback(
    () => dispatch(fetchSubjects({ ...(classId ? { classId: Number(classId) } : {}), includeInactive: showInactive })),
    [dispatch, classId, showInactive]
  );
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const classById = useMemo(() => new Map(classes.items.map((c) => [c.id, c])), [classes.items]);
  const labelFor = (s) => classLabel({ ...s, courseName: classById.get(s.classId)?.courseName });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.items.filter((s) => !q || `${s.subjectCode} ${s.subjectName} ${labelFor(s)}`.toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects.items, search, classById]);

  const deactivate = async () => {
    setBusy(true);
    try {
      await subjectApi.deactivate(target.id);
      toast.success(`${target.subjectName} was deactivated.`);
      setTarget(null);
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'subjectName', header: 'Subject', render: (s) => <div><p className="font-medium text-slate-900">{s.subjectName}</p><p className="text-xs text-slate-500">{s.subjectCode}</p></div> },
    { key: 'credits', header: 'Credits', className: 'tabular-nums' },
    { key: 'class', header: 'Class', render: (s) => <span className="text-slate-700">{labelFor(s)}</span> },
    { key: 'isActive', header: 'Status', render: (s) => <ActiveBadge active={s.isActive} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (s) =>
        s.isActive ? (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setAssignFor(s.id)} aria-label={`Assign a teacher to ${s.subjectName}`}>Teacher</Button>
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setForm({ open: true, subject: s })} aria-label={`Edit ${s.subjectName}`}>Edit</Button>
            <Button size="sm" variant="ghost" icon={PowerOff} className="text-red-700 hover:bg-red-50" onClick={() => setTarget(s)} aria-label={`Deactivate ${s.subjectName}`}>Deactivate</Button>
          </div>
        ) : null,
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Subjects"
        description={subjects.status === 'succeeded' ? `${subjects.items.length} subject${subjects.items.length === 1 ? '' : 's'}` : undefined}
        actions={
          <>
            <SearchInput id="subject-search" label="Search subjects" value={search} onChange={setSearch} placeholder="Code, name or class" />
            <div>
              <label htmlFor="subject-class" className="sr-only">Filter by class</label>
              <select id="subject-class" className="field-input sm:max-w-[18rem]" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">All classes</option>
                {classes.items.filter((c) => c.isActive).map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}
              </select>
            </div>
            <CheckboxToggle id="subject-inactive" label="Show inactive" checked={showInactive} onChange={setShowInactive} />
            <Button icon={Plus} onClick={() => setForm({ open: true, subject: null })}>New subject</Button>
          </>
        }
      />
      <DataTable
        caption="Subjects"
        columns={columns}
        rows={rows}
        loading={subjects.status === 'loading'}
        error={subjects.status === 'failed' ? subjects.error : null}
        onRetry={load}
        emptyTitle={subjects.items.length === 0 ? 'No subjects yet' : 'No subjects match your search'}
        emptyDescription={subjects.items.length === 0 ? 'Add subjects to a class, then assign teachers to them.' : undefined}
        emptyAction={subjects.items.length === 0 ? <Button icon={Plus} onClick={() => setForm({ open: true, subject: null })}>New subject</Button> : undefined}
      />
      <SubjectModal open={form.open} subject={form.subject} defaultClassId={classId} onClose={() => setForm({ open: false, subject: null })} onSaved={load} />
      <AssignTeacherModal open={Boolean(assignFor)} defaultSubjectId={assignFor} onClose={() => setAssignFor(null)} onSaved={load} />
      <ConfirmDialog open={Boolean(target)} title="Deactivate this subject?" confirmLabel="Deactivate" loading={busy} onConfirm={deactivate} onCancel={() => setTarget(null)}>
        <p><strong>{target?.subjectName}</strong> ({target?.subjectCode}) will be hidden from students and teachers. An inactive subject can't be edited later.</p>
      </ConfirmDialog>
    </Card>
  );
}
