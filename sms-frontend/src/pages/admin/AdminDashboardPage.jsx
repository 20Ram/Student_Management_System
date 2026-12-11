import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  BarChart3, BookOpen, ClipboardList, FileText, GraduationCap, History, Layers, Library, Plus, School, UserCheck, Users, Wallet,
} from 'lucide-react';
import { fetchAdminDashboard, fetchUsers, selectAdminDashboard, selectUsers } from '../../features/admin/adminSlice';
import {
  fetchAuditLogs, fetchClasses, fetchCourses, fetchSubjects, selectAuditLogs, selectClasses, selectCourses, selectSubjects,
} from '../../features/academics/academicSlice';
import StatCard from '../../shared/components/ui/StatCard';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';
import Badge from '../../shared/components/ui/Badge';
import { formatNumber, formatUtcDateTime } from '../../shared/utils/format';
import { ROLE_VALUES } from '../../shared/utils/constants';

const QUICK_LINKS = [
  { to: '/admin/users', label: 'Manage users and roles', icon: Users },
  { to: '/admin/classes', label: 'Classes and rosters', icon: Layers },
  { to: '/admin/enrollments', label: 'Enrollments', icon: UserCheck },
  { to: '/admin/assignments', label: 'Teacher assignments', icon: ClipboardList },
  { to: '/admin/fees', label: 'Fees and payments', icon: Wallet },
  { to: '/admin/documents', label: 'Browse documents', icon: FileText },
];

export default function AdminDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const dash = useSelector(selectAdminDashboard);
  const users = useSelector(selectUsers);
  const courses = useSelector(selectCourses);
  const classes = useSelector(selectClasses);
  const subjects = useSelector(selectSubjects);
  const logs = useSelector(selectAuditLogs);

  useEffect(() => {
    dispatch(fetchAdminDashboard());
    dispatch(fetchUsers());
    const requests = [dispatch(fetchCourses({})), dispatch(fetchClasses({})), dispatch(fetchSubjects({})), dispatch(fetchAuditLogs({ limit: 8 }))];
    return () => requests.forEach((r) => r.abort());
  }, [dispatch]);

  const byRole = useMemo(
    () => ROLE_VALUES.map((r) => ({ role: r, count: users.items.filter((u) => u.roll === r).length })),
    [users.items]
  );

  const d = dash.data;
  const loading = dash.status === 'loading' && !d;
  const count = (slice) => (slice.status === 'succeeded' ? slice.items.length : '-');
  const countLoading = (slice) => slice.status === 'loading' && slice.items.length === 0;

  return (
    <div className="space-y-6">
      {dash.status === 'failed' && !d && (
        <Alert type="error" title="Couldn't load the dashboard summary" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchAdminDashboard())}>Retry</Button>}>
          {dash.error}
        </Alert>
      )}
      {d?.message && <p className="text-slate-600">{d.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={d?.totalStudent ?? '-'} icon={GraduationCap} loading={loading} hint="Student accounts, verified or not" />
        <StatCard label="Teachers" value={d?.totalTeacher ?? '-'} icon={School} loading={loading} hint="Teacher accounts, verified or not" />
        <StatCard label="Verified users" value={users.status === 'succeeded' ? users.items.length : '-'} icon={UserCheck} loading={users.status === 'loading' && users.items.length === 0} />
        <StatCard label="Average marks" value={formatNumber(d?.reportAverage, 1)} icon={BarChart3} loading={loading} hint="Across students with marks" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active courses" value={count(courses)} icon={Library} loading={countLoading(courses)} />
        <StatCard label="Active classes" value={count(classes)} icon={Layers} loading={countLoading(classes)} />
        <StatCard label="Active subjects" value={count(subjects)} icon={BookOpen} loading={countLoading(subjects)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Verified users by role" description="Counted from the user list." />
          <div className="p-4 sm:p-5">
            {users.status === 'failed' ? (
              <Alert type="error">{users.error}</Alert>
            ) : users.items.length === 0 && users.status !== 'loading' ? (
              <p className="py-10 text-center text-sm text-slate-500">No verified users yet.</p>
            ) : (
              <div className="h-56 sm:h-64" role="img" aria-label={`Verified users by role: ${byRole.map((r) => `${r.role} ${r.count}`).join(', ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byRole} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="role" tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: '#eef1f8' }} />
                    <Bar dataKey="count" name="Users" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={64} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="flex flex-col gap-2 p-4 sm:p-5">
            <Button icon={Plus} onClick={() => navigate('/admin/students', { state: { openCreate: true } })}>Create student</Button>
            <Button icon={Plus} variant="secondary" onClick={() => navigate('/admin/teachers', { state: { openCreate: true } })}>Create teacher</Button>
            <div className="mt-1 grid gap-0.5">
              {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} className="inline-flex items-center gap-2 rounded-md px-1 py-2 text-sm font-medium text-indigo-700 hover:underline">
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                </Link>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent activity"
          description="The latest recorded changes."
          actions={<Button as={Link} to="/admin/audit-logs" variant="secondary" size="sm" icon={History}>All audit logs</Button>}
        />
        {logs.status === 'failed' && logs.items.length === 0 ? (
          <div className="p-4 sm:p-5"><Alert type="error">{logs.error}</Alert></div>
        ) : logs.items.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">{logs.status === 'loading' ? 'Loading...' : 'No activity recorded yet.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.items.slice(0, 8).map((l) => (
              <li key={l.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <span className="shrink-0 text-xs text-slate-500 sm:w-40">{formatUtcDateTime(l.timestamp)}</span>
                <Badge tone="slate">{l.action.replace(/_/g, ' ').toLowerCase()}</Badge>
                <span className="min-w-0 break-words text-slate-700">{l.details}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
