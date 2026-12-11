import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { BookOpen, Cake, FileText, GraduationCap, MessageSquare, Percent, UserRound, Wallet } from 'lucide-react';
import { fetchStudentProfile, selectStudentProfile } from '../../features/students/studentSlice';
import { fetchMyAcademics, selectMyAcademics } from '../../features/academics/academicSlice';
import { useCurrentUser } from '../../shared/hooks/useCurrentUser';
import StatCard from '../../shared/components/ui/StatCard';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';
import { classLabel, formatNumber } from '../../shared/utils/format';

export default function StudentDashboardPage() {
  const dispatch = useDispatch();
  const user = useCurrentUser();
  const profile = useSelector(selectStudentProfile);
  const academics = useSelector(selectMyAcademics);

  useEffect(() => {
    const p = dispatch(fetchStudentProfile());
    const a = dispatch(fetchMyAcademics());
    return () => {
      p.abort?.();
      a.abort?.();
    };
  }, [dispatch]);

  const d = profile.data;
  const loading = profile.status === 'loading' && !d;

  return (
    <div className="space-y-6">
      <Card className="bg-navy-900 p-6 text-white">
        <p className="font-serif text-2xl font-semibold text-white">Welcome back, {d?.name ?? user?.name}</p>
        <p className="mt-1 text-sm text-navy-200">{d?.email ?? user?.email}</p>
      </Card>

      {profile.status === 'failed' && !d && (
        <Alert type="error" title="Couldn't load your profile" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchStudentProfile())}>Retry</Button>}>{profile.error}</Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Course" value={d?.course || '-'} icon={BookOpen} loading={loading} />
        <StatCard label="Age" value={d?.age ?? '-'} icon={Cake} loading={loading} />
        <StatCard label="Marks" value={formatNumber(d?.marks, 1)} icon={Percent} loading={loading} />
      </div>

      <Card>
        <CardHeader title="My class" actions={<Link to="/student/academics" className="text-sm font-medium text-indigo-700 hover:underline">View subjects</Link>} />
        <div className="flex items-start gap-3 p-4 sm:p-5">
          <span className="rounded-md bg-indigo-50 p-2 text-indigo-600"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
          {academics.status === 'loading' && !academics.data ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : academics.data?.enrolled ? (
            <div>
              <p className="text-sm font-semibold text-slate-900">{classLabel(academics.data.class)}</p>
              <p className="mt-0.5 text-sm text-slate-500">{academics.data.subjects.length} subject{academics.data.subjects.length === 1 ? '' : 's'}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600">{academics.data?.message ?? "You're not enrolled in a class yet."}</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Your account" />
        <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <Link to="/student/profile" className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50"><UserRound className="h-4 w-4" aria-hidden="true" /> Update my profile</Link>
          <Link to="/student/documents" className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50"><FileText className="h-4 w-4" aria-hidden="true" /> My documents</Link>
          <Link to="/student/fees" className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50"><Wallet className="h-4 w-4" aria-hidden="true" /> Pay my fees</Link>
          <Link to="/chat" className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50"><MessageSquare className="h-4 w-4" aria-hidden="true" /> Ask the assistant</Link>
        </div>
      </Card>
    </div>
  );
}
