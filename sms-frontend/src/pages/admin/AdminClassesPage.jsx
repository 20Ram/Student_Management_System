import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Pencil, Plus, PowerOff } from 'lucide-react';
import { fetchClasses, fetchCourses, selectClasses, selectCourses } from '../../features/academics/academicSlice';
import { classApi } from '../../services/api/academicApi';
import { normalizeError } from '../../shared/utils/errors';
import { classLabel } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import { ActiveBadge } from '../../shared/components/ui/Badge';
import SearchInput, { CheckboxToggle } from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';
import ClassModal from '../../components/modals/ClassModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

export default function AdminClassesPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const courseId = params.get('courseId') ?? '';
  const classes = useSelector(selectClasses);
  const courses = useSelector(selectCourses);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState({ open: false, cls: null });
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const request = dispatch(fetchCourses({}));
    return () => request.abort();
  }, [dispatch]);

  const load = useCallback(
    () => dispatch(fetchClasses({ ...(courseId ? { courseId: Number(courseId) } : {}), includeInactive: showInactive })),
    [dispatch, courseId, showInactive]
  );
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.items.filter((c) => !q || `${c.courseName} ${c.courseCode} ${c.section} ${c.academicYear} sem ${c.semester}`.toLowerCase().includes(q));
  }, [classes.items, search]);

  const onCourse = (e) => {
    const next = new URLSearchParams(params);
    if (e.target.value) next.set('courseId', e.target.value);
    else next.delete('courseId');
    setParams(next, { replace: true });
  };

  const deactivate = async () => {
    setBusy(true);
    try {
      await classApi.deactivate(target.id);
      toast.success('Class deactivated.');
      setTarget(null);
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'courseName', header: 'Course', render: (c) => <div><p className="font-medium text-slate-900">{c.courseName}</p><p className="text-xs text-slate-500">{c.courseCode}</p></div> },
    { key: 'semester', header: 'Semester', className: 'tabular-nums' },
    { key: 'section', header: 'Section' },
    { key: 'academicYear', header: 'Academic year', className: 'whitespace-nowrap' },
    { key: 'studentCount', header: 'Students', className: 'tabular-nums' },
    { key: 'capacity', header: 'Capacity', render: (c) => c.capacity ?? 'Unlimited' },
    { key: 'isActive', header: 'Status', render: (c) => <ActiveBadge active={c.isActive} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1.5">
          <Button as={Link} to={`/admin/classes/${c.id}`} size="sm" variant="secondary" icon={ExternalLink} aria-label={`Open ${classLabel(c)}`}>Open</Button>
          {c.isActive && (
            <>
              <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setForm({ open: true, cls: c })} aria-label={`Edit ${classLabel(c)}`}>Edit</Button>
              <Button size="sm" variant="ghost" icon={PowerOff} className="text-red-700 hover:bg-red-50" onClick={() => setTarget(c)} aria-label={`Deactivate ${classLabel(c)}`}>Deactivate</Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Classes"
        description={classes.status === 'succeeded' ? `${classes.items.length} class${classes.items.length === 1 ? '' : 'es'}` : undefined}
        actions={
          <>
            <SearchInput id="class-search" label="Search classes" value={search} onChange={setSearch} placeholder="Course, section, year" />
            <div>
              <label htmlFor="class-course" className="sr-only">Filter by course</label>
              <select id="class-course" className="field-input" value={courseId} onChange={onCourse}>
                <option value="">All courses</option>
                {courses.items.map((c) => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
              </select>
            </div>
            <CheckboxToggle id="class-inactive" label="Show inactive" checked={showInactive} onChange={setShowInactive} />
            <Button icon={Plus} onClick={() => setForm({ open: true, cls: null })}>New class</Button>
          </>
        }
      />
      <DataTable
        caption="Classes"
        columns={columns}
        rows={rows}
        loading={classes.status === 'loading'}
        error={classes.status === 'failed' ? classes.error : null}
        onRetry={load}
        emptyTitle={classes.items.length === 0 ? 'No classes yet' : 'No classes match your search'}
        emptyDescription={classes.items.length === 0 ? 'Create a course first, then add classes to it.' : undefined}
        emptyAction={classes.items.length === 0 ? <Button icon={Plus} onClick={() => setForm({ open: true, cls: null })}>New class</Button> : undefined}
      />
      <ClassModal open={form.open} cls={form.cls} defaultCourseId={courseId} onClose={() => setForm({ open: false, cls: null })} onSaved={load} />
      <ConfirmDialog open={Boolean(target)} title="Deactivate this class?" confirmLabel="Deactivate" loading={busy} onConfirm={deactivate} onCancel={() => setTarget(null)}>
        <p><strong>{target && classLabel(target)}</strong> will be hidden from the default lists. Enrollment history is kept, and students can no longer see it as their current class.</p>
      </ConfirmDialog>
    </Card>
  );
}
