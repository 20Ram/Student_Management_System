import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarCheck, FileText, GraduationCap, Layers, Percent, UserRound } from 'lucide-react';
import { fetchTeacherDashboard, selectTeacherDashboard } from '../../features/teachers/teacherSlice';
import { fetchMyTeaching, selectMyTeaching } from '../../features/academics/academicSlice';
import { useCurrentUser } from '../../shared/hooks/useCurrentUser';
import { formatNumber } from '../../shared/utils/format';
import StatCard from '../../shared/components/ui/StatCard';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';

const LINK = 'flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50';

export default function TeacherDashboardPage() {
  const dispatch = useDispatch();
  const user = useCurrentUser();
  const dash = useSelector(selectTeacherDashboard);
  const teaching = useSelector(selectMyTeaching);

  useEffect(() => {
    dispatch(fetchTeacherDashboard()); // de-duplicated while loading, so not aborted on unmount
    const request = dispatch(fetchMyTeaching());
    return () => request.abort();
  }, [dispatch]);

  const d = dash.data;
  const loading = dash.status === 'loading' && !d;
  const mine = useMemo(() => ({ subjects: teaching.items.length, classes: new Set(teaching.items.map((a) => a.classId)).size }), [teaching.items]);
  const teachingLoading = teaching.status === 'loading' && teaching.items.length === 0;

  return (
    <div className="space-y-6">
      <p className="text-slate-600">{d?.message ?? `Welcome, ${user?.name}.`}</p>
      {dash.status === 'failed' && !d && (
        <Alert type="error" title="Couldn't load the summary" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchTeacherDashboard())}>Retry</Button>}>{dash.error}</Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Subjects I teach" value={teaching.status === 'succeeded' ? mine.subjects : '-'} icon={BookOpen} loading={teachingLoading} />
        <StatCard label="My classes" value={teaching.status === 'succeeded' ? mine.classes : '-'} icon={Layers} loading={teachingLoading} />
        <StatCard label="My students" value={d?.totalStudent ?? '-'} icon={GraduationCap} loading={loading} hint="In your assigned classes" />
        <StatCard label="Average marks" value={d?.average_Marks != null ? formatNumber(d.average_Marks, 1) : '-'} icon={Percent} loading={loading} hint="In your assigned classes" />
      </div>
      <Card>
        <CardHeader title="Where to next" />
        <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <Link to="/teacher/classes" className={LINK}><CalendarCheck className="h-4 w-4" aria-hidden="true" /> My classes</Link>
          <Link to="/teacher/students" className={LINK}><GraduationCap className="h-4 w-4" aria-hidden="true" /> Find or edit students</Link>
          <Link to="/teacher/documents" className={LINK}><FileText className="h-4 w-4" aria-hidden="true" /> Student documents</Link>
          <Link to="/teacher/profile" className={LINK}><UserRound className="h-4 w-4" aria-hidden="true" /> My profile</Link>
        </div>
      </Card>
    </div>
  );
}
