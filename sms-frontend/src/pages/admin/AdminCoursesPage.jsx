import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Layers, Pencil, Plus, PowerOff } from 'lucide-react';
import { fetchCourses, selectCourses } from '../../features/academics/academicSlice';
import { courseApi } from '../../services/api/academicApi';
import { normalizeError } from '../../shared/utils/errors';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import { ActiveBadge } from '../../shared/components/ui/Badge';
import SearchInput, { CheckboxToggle } from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';
import CourseModal from '../../components/modals/CourseModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

export default function AdminCoursesPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { items, status, error } = useSelector(selectCourses);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState({ open: false, course: null });
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => dispatch(fetchCourses({ includeInactive: showInactive })), [dispatch, showInactive]);
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((c) => !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  }, [items, search]);

  const deactivate = async () => {
    setBusy(true);
    try {
      await courseApi.deactivate(target.id);
      toast.success(`${target.name} was deactivated.`);
      setTarget(null);
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Course', render: (c) => <div><p className="font-medium text-slate-900">{c.name}</p><p className="text-xs text-slate-500">{c.code}</p></div> },
    { key: 'durationYears', header: 'Duration', className: 'whitespace-nowrap', render: (c) => `${c.durationYears} year${c.durationYears === 1 ? '' : 's'}` },
    { key: 'classCount', header: 'Classes', className: 'tabular-nums' },
    { key: 'isActive', header: 'Status', render: (c) => <ActiveBadge active={c.isActive} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1.5">
          <Button as={Link} to={`/admin/classes?courseId=${c.id}`} size="sm" variant="secondary" icon={Layers} aria-label={`Classes of ${c.name}`}>Classes</Button>
          {c.isActive && (
            <>
              <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setForm({ open: true, course: c })} aria-label={`Edit ${c.name}`}>Edit</Button>
              <Button size="sm" variant="ghost" icon={PowerOff} className="text-red-700 hover:bg-red-50" onClick={() => setTarget(c)} aria-label={`Deactivate ${c.name}`}>Deactivate</Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Courses"
        description={status === 'succeeded' ? `${items.length} course${items.length === 1 ? '' : 's'}` : undefined}
        actions={
          <>
            <SearchInput id="course-search" label="Search courses" value={search} onChange={setSearch} placeholder="Code or name" />
            <CheckboxToggle id="course-inactive" label="Show inactive" checked={showInactive} onChange={setShowInactive} />
            <Button icon={Plus} onClick={() => setForm({ open: true, course: null })}>New course</Button>
          </>
        }
      />
      <DataTable
        caption="Courses"
        columns={columns}
        rows={rows}
        loading={status === 'loading'}
        error={status === 'failed' ? error : null}
        onRetry={load}
        emptyTitle={items.length === 0 ? 'No courses yet' : 'No courses match your search'}
        emptyDescription={items.length === 0 ? 'Create a course, then add classes to it.' : undefined}
        emptyAction={items.length === 0 ? <Button icon={Plus} onClick={() => setForm({ open: true, course: null })}>New course</Button> : undefined}
      />
      <CourseModal open={form.open} course={form.course} onClose={() => setForm({ open: false, course: null })} onSaved={load} />
      <ConfirmDialog open={Boolean(target)} title="Deactivate this course?" confirmLabel="Deactivate" loading={busy} onConfirm={deactivate} onCancel={() => setTarget(null)}>
        <p><strong>{target?.name}</strong> ({target?.code}) will be hidden from the default lists. Its classes and students are kept.</p>
      </ConfirmDialog>
    </Card>
  );
}
