import { useCallback, useEffect, useMemo, useState } from 'react';
import { attendanceApi } from '../../services/api/attendanceApi';
import { classApi, myApi } from '../../services/api/academicApi';
import { useAuth } from '../../shared/hooks/useAuth';
import { ROLES } from '../../shared/utils/constants';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import EmptyState from '../../shared/components/ui/EmptyState';
import Button from '../../shared/components/ui/Button';
import StatCard from '../../shared/components/ui/StatCard';
import { CalendarCheck, Check, X } from 'lucide-react';

// The API validates attendance against the institution timezone, not the
// browser timezone. Keep the date input on that same calendar.
const institutionToday = () => {
  const timeZone = import.meta.env.VITE_INSTITUTION_TIMEZONE || 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const classLabel = (cls) =>
  [cls.courseName, `Semester ${cls.semester}, ${cls.section}`, cls.academicYear].filter(Boolean).join(' · ');

export default function AttendancePage() {
  const { role } = useAuth();
  const isStudent = role === ROLES.STUDENT;
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(institutionToday);
  const [rows, setRows] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadClasses = useCallback(async (signal) => {
    if (role === ROLES.ADMIN) {
      const result = await classApi.list({ includeInactive: false }, signal);
      return result;
    }
    const teaching = await myApi.teaching(signal);
    const byId = new Map();
    teaching.forEach((item) => byId.set(item.classId, {
      id: item.classId,
      courseName: item.courseName,
      semester: item.semester,
      section: item.section,
      academicYear: item.academicYear,
    }));
    return [...byId.values()];
  }, [role]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (isStudent) {
          setReport(await attendanceApi.mine({}, controller.signal));
        } else {
          const result = await loadClasses(controller.signal);
          setClasses(result);
          setClassId((current) => current && result.some((item) => String(item.id) === current)
            ? current
            : String(result[0]?.id ?? ''));
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.response?.data?.message || e.message || 'Could not load attendance.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [isStudent, loadClasses]);

  useEffect(() => {
    if (isStudent || !classId || !date) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    attendanceApi.classDay(classId, date, controller.signal)
      .then(setRows)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.response?.data?.message || e.message || 'Could not load this class attendance.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [classId, date, isStudent]);

  const presentCount = useMemo(() => rows.filter((row) => row.isPresent === true).length, [rows]);

  const save = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await attendanceApi.saveClassDay(Number(classId), date, rows.map((row) => ({
        studentId: row.studentId,
        isPresent: row.isPresent,
      })));
      setSuccess(`Attendance saved for ${rows.length} students.`);
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Could not save attendance.');
    } finally {
      setSaving(false);
    }
  };

  if (isStudent) {
    const records = report?.records ?? [];
    return (
      <div className="space-y-5">
        {error && <Alert type="error" title="Attendance unavailable">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Attendance" value={`${report?.percentage ?? 0}%`} icon={CalendarCheck} loading={loading} />
          <StatCard label="Present" value={report?.present ?? 0} icon={Check} loading={loading} />
          <StatCard label="Recorded days" value={report?.total ?? 0} icon={CalendarCheck} loading={loading} />
        </div>
        <Card>
          <CardHeader title="My attendance" description="Your personal attendance records, newest first." />
          {records.length === 0 && !loading ? (
            <EmptyState title="No attendance recorded" description="Attendance appears here after it is submitted for one of your classes." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Class</th><th className="px-5 py-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((record, index) => (
                    <tr key={`${record.attendanceDate}-${record.classId}-${index}`}>
                      <td className="px-5 py-3">{record.attendanceDate}</td>
                      <td className="px-5 py-3">{record.courseName} · Semester {record.semester}, {record.section}</td>
                      <td className={`px-5 py-3 font-medium ${record.isPresent ? 'text-emerald-700' : 'text-red-700'}`}>{record.isPresent ? 'Present' : 'Absent'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <Alert type="error" title="Attendance request failed">{error}</Alert>}
      {success && <Alert type="success">{success}</Alert>}
      <Card>
        <CardHeader title="Record class attendance" description="Choose a class and date. Only current enrolled students are available to mark." />
        <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:p-5">
          <label className="text-sm font-medium text-slate-700">
            Class
            <select className="field-input mt-1" value={classId} onChange={(e) => setClassId(e.target.value)} disabled={loading || classes.length === 0}>
              {classes.map((cls) => <option key={cls.id} value={cls.id}>{classLabel(cls)}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Attendance date
            <input type="date" className="field-input mt-1" value={date} max={institutionToday()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
      </Card>
      <Card>
        <CardHeader
          title="Class roster"
          description={rows.length ? `${presentCount} of ${rows.length} marked present` : 'Set each student to present or absent before saving.'}
          actions={<Button onClick={save} loading={saving} disabled={loading || rows.length === 0 || rows.some((row) => row.isPresent == null)}>Save attendance</Button>}
        />
        {rows.length === 0 && !loading ? (
          <EmptyState title={classes.length ? 'No current students in this class' : 'No classes available'} description={classes.length ? 'Enrollments appear here once they are current.' : 'An administrator must create a class and assign it to you.'} />
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((row) => (
              <div key={row.studentId} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0"><p className="font-medium text-slate-900">{row.name}</p><p className="truncate text-sm text-slate-500">{row.email}</p></div>
                <div className="flex gap-2">
                  <Button size="sm" variant={row.isPresent === true ? 'primary' : 'secondary'} icon={Check}
                    aria-pressed={row.isPresent === true}
                    onClick={() => setRows((current) => current.map((item) => item.studentId === row.studentId ? { ...item, isPresent: true } : item))}>Present</Button>
                  <Button size="sm" variant={row.isPresent === false ? 'danger' : 'secondary'} icon={X}
                    aria-pressed={row.isPresent === false}
                    onClick={() => setRows((current) => current.map((item) => item.studentId === row.studentId ? { ...item, isPresent: false } : item))}>Absent</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
