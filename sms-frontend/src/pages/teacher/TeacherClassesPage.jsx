import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink, GraduationCap, Layers } from 'lucide-react';
import { fetchMyTeaching, selectMyTeaching } from '../../features/academic/academicSlice';
import { Card, CardHeader } from '../../components/common/Card';
import Button from '../../components/common/Button';
import StatCard from '../../components/common/StatCard';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/tables/DataTable';

/** GET /api/my/teaching: the subjects this teacher is assigned to, with the class each belongs to. */
export default function TeacherClassesPage() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector(selectMyTeaching);
  const [search, setSearch] = useState('');

  const load = useCallback(() => dispatch(fetchMyTeaching()), [dispatch]);
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const stats = useMemo(() => {
    const byClass = new Map(items.map((a) => [a.classId, a.studentCount]));
    return { subjects: items.length, classes: byClass.size, students: [...byClass.values()].reduce((a, b) => a + b, 0) };
  }, [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => !q || `${a.subjectCode} ${a.subjectName} ${a.courseName} ${a.academicYear}`.toLowerCase().includes(q));
  }, [items, search]);

  const columns = [
    { key: 'subjectName', header: 'Subject', render: (a) => <div><p className="font-medium text-slate-900">{a.subjectName}</p><p className="text-xs text-slate-500">{a.subjectCode} · {a.credits} credit{a.credits === 1 ? '' : 's'}</p></div> },
    { key: 'courseName', header: 'Course' },
    { key: 'semester', header: 'Semester', className: 'tabular-nums' },
    { key: 'section', header: 'Section' },
    { key: 'academicYear', header: 'Academic year', className: 'whitespace-nowrap' },
    { key: 'studentCount', header: 'Students', className: 'tabular-nums' },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (a) => (
        <div className="flex justify-end">
          <Button as={Link} to={`/teacher/classes/${a.classId}`} size="sm" variant="secondary" icon={ExternalLink} aria-label={`Open class for ${a.subjectName}`}>Open class</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Subjects I teach" value={stats.subjects} icon={BookOpen} loading={status === 'loading' && items.length === 0} />
        <StatCard label="Classes" value={stats.classes} icon={Layers} loading={status === 'loading' && items.length === 0} />
        <StatCard label="Students reached" value={stats.students} icon={GraduationCap} hint="Across your classes" loading={status === 'loading' && items.length === 0} />
      </div>
      <Card>
        <CardHeader
          title="Subjects I teach"
          description="Open a class to see its students and the other teachers in it."
          actions={<SearchInput id="teach-search" label="Search subjects" value={search} onChange={setSearch} placeholder="Subject, course or year" />}
        />
        <DataTable
          caption="Subjects I teach"
          columns={columns}
          rows={rows}
          rowKey="assignmentId"
          loading={status === 'loading'}
          error={status === 'failed' ? error : null}
          onRetry={load}
          emptyTitle={items.length === 0 ? 'No subjects assigned yet' : 'No subjects match your search'}
          emptyDescription={items.length === 0 ? 'An administrator assigns you to subjects. They will appear here.' : undefined}
        />
      </Card>
    </div>
  );
}
