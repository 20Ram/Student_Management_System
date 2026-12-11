import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, GraduationCap, Layers, Users } from 'lucide-react';
import { fetchMyAcademics, selectMyAcademics } from '../../features/academics/academicSlice';
import { formatUtcDateTime } from '../../shared/utils/format';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';
import EmptyState from '../../shared/components/ui/EmptyState';
import StatCard from '../../shared/components/ui/StatCard';
import { PageSpinner } from '../../shared/components/ui/Skeleton';
import DataTable from '../../shared/components/ui/DataTable';

/** GET /api/my/academics: the student's current class and its subjects. */
export default function StudentAcademicsPage() {
  const dispatch = useDispatch();
  const { data, status, error } = useSelector(selectMyAcademics);

  useEffect(() => {
    const request = dispatch(fetchMyAcademics());
    return () => request.abort();
  }, [dispatch]);

  if (status === 'loading' && !data) return <PageSpinner label="Loading your class..." />;
  if (status === 'failed' && !data) {
    return <Alert type="error" title="Couldn't load your academics" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchMyAcademics())}>Retry</Button>}>{error}</Alert>;
  }
  if (!data) return null;

  if (!data.enrolled) {
    return (
      <Card>
        <EmptyState
          icon={GraduationCap}
          title="You're not in a class yet"
          description={data.message || 'Please contact your administrator to be enrolled.'}
          action={<Button as={Link} to="/student/profile" variant="secondary">View my profile</Button>}
        />
      </Card>
    );
  }

  const c = data.class;
  const columns = [
    { key: 'name', header: 'Subject', render: (s) => <div><p className="font-medium text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.code}</p></div> },
    { key: 'credits', header: 'Credits', className: 'tabular-nums' },
    {
      key: 'teachers', header: 'Taught by',
      render: (s) => (s.teachers?.length ? s.teachers.join(', ') : <span className="text-slate-400">Not assigned yet</span>),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="bg-navy-900 p-5 text-white sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-300">My class</p>
        <p className="mt-1 font-serif text-xl font-semibold text-white sm:text-2xl">{c.courseName}</p>
        <p className="mt-1 text-sm text-navy-200">{c.courseCode} · Enrolled {formatUtcDateTime(c.enrolledAt)}</p>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Semester" value={c.semester} icon={Layers} />
        <StatCard label="Section" value={c.section} icon={BookOpen} />
        <StatCard label="Academic year" value={c.academicYear} icon={CalendarDays} />
        <StatCard label="Classmates" value={Math.max(0, (c.classmates ?? 1) - 1)} icon={Users} hint="Other students in your class" />
      </div>

      <Card>
        <CardHeader title="My subjects" description={`${data.subjects.length} subject${data.subjects.length === 1 ? '' : 's'} this semester`} />
        <DataTable
          caption="My subjects"
          columns={columns}
          rows={data.subjects}
          emptyTitle="No subjects yet"
          emptyDescription="Subjects appear here once your administrator adds them to your class."
        />
      </Card>
    </div>
  );
}
