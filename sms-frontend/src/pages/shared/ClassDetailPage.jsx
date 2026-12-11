import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, GraduationCap, Pencil, Plus, UserMinus, UserPlus, X } from 'lucide-react';
import { clearClassDetail, fetchClassDetail, selectClassDetail } from '../../features/academics/academicSlice';
import { assignmentApi, enrollmentApi } from '../../services/api/academicApi';
import { useAuth } from '../../shared/hooks/useAuth';
import { useToast } from '../../shared/hooks/useToast';
import { normalizeError } from '../../shared/utils/errors';
import { ROLES } from '../../shared/utils/constants';
import { classLabel, formatNumber, formatUtcDateTime } from '../../shared/utils/format';
import { Card } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';
import { ActiveBadge } from '../../shared/components/ui/Badge';
import Tabs from '../../shared/components/ui/Tabs';
import StatCard from '../../shared/components/ui/StatCard';
import { PageSpinner } from '../../shared/components/ui/Skeleton';
import DataTable from '../../shared/components/ui/DataTable';
import ClassModal from '../../components/modals/ClassModal';
import SubjectModal from '../../components/modals/SubjectModal';
import EnrollModal from '../../components/modals/EnrollModal';
import AssignTeacherModal from '../../components/modals/AssignTeacherModal';
import EditStudentModal from '../../components/modals/EditStudentModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';

/**
 * One class: who is in it and what is taught. Used at /admin/classes/:id and /teacher/classes/:id.
 * Teachers get a read-only view; admins can also edit the class, enroll/remove students,
 * add subjects and assign/unassign teachers.
 */
export default function ClassDetailPage() {
  const { id } = useParams();
  const classId = Number(id);
  const dispatch = useDispatch();
  const toast = useToast();
  const { role } = useAuth();
  const isAdmin = role === ROLES.ADMIN;
  const back = isAdmin ? '/admin/classes' : '/teacher/classes';

  const { data, status, error } = useSelector(selectClassDetail);
  const [tab, setTab] = useState('students');
  const [editOpen, setEditOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [assignFor, setAssignFor] = useState(null);
  const [removeStudent, setRemoveStudent] = useState(null);
  const [removeAssignment, setRemoveAssignment] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => dispatch(fetchClassDetail({ id: classId, isAdmin })), [dispatch, classId, isAdmin]);

  useEffect(() => {
    if (!Number.isInteger(classId) || classId <= 0) return undefined;
    const request = load();
    return () => {
      request.abort();
      dispatch(clearClassDetail());
    };
  }, [load, dispatch, classId]);

  // Enrollment ids are needed to remove a student; the roster only has student ids.
  const enrollmentByStudent = useMemo(() => new Map((data?.enrollments ?? []).filter((e) => e.isCurrent).map((e) => [e.studentId, e])), [data]);
  const assignmentsBySubject = useMemo(() => {
    const m = new Map();
    (data?.assignments ?? []).forEach((a) => m.set(a.subjectId, [...(m.get(a.subjectId) ?? []), a]));
    return m;
  }, [data]);

  const run = async (fn, okMessage, done) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMessage);
      done();
      load();
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusy(false);
    }
  };

  if (!Number.isInteger(classId) || classId <= 0) {
    return <Alert type="error" title="Invalid class">That class address isn't valid.</Alert>;
  }
  if (status === 'loading' && !data) return <PageSpinner label="Loading class..." />;
  if (status === 'failed' && !data) {
    return (
      <div className="space-y-4">
        <Button as={Link} to={back} variant="secondary" icon={ArrowLeft}>Back to classes</Button>
        <Alert type="error" title="Couldn't load this class" action={<Button size="sm" variant="secondary" onClick={load}>Retry</Button>}>{error}</Alert>
      </div>
    );
  }
  if (!data) return null;

  const { cls, students, subjects } = data;

  const studentColumns = [
    { key: 'name', header: 'Student', render: (s) => <div><p className="font-medium text-slate-900">{s.name}</p><p className="break-all text-xs text-slate-500">{s.email}</p></div> },
    { key: 'age', header: 'Age', className: 'tabular-nums' },
    { key: 'marks', header: 'Marks', className: 'tabular-nums', render: (s) => formatNumber(s.marks, 1) },
    { key: 'enrolledAt', header: 'Enrolled', className: 'whitespace-nowrap', render: (s) => formatUtcDateTime(s.enrolledAt) },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditingStudent({ id: s.studentId, name: s.name, email: s.email, age: s.age, marks: s.marks })} aria-label={`Edit ${s.name}`}>Edit</Button>
          {isAdmin && (
            <Button size="sm" variant="ghost" icon={UserMinus} className="text-red-700 hover:bg-red-50" disabled={!enrollmentByStudent.has(s.studentId)} onClick={() => setRemoveStudent(s)} aria-label={`Remove ${s.name} from this class`}>Remove</Button>
          )}
        </div>
      ),
    },
  ];

  const subjectColumns = [
    { key: 'name', header: 'Subject', render: (s) => <div><p className="font-medium text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.code}</p></div> },
    { key: 'credits', header: 'Credits', className: 'tabular-nums' },
    {
      key: 'teachers', header: 'Teachers',
      render: (s) => {
        const assigned = isAdmin ? assignmentsBySubject.get(s.id) ?? [] : null;
        const names = isAdmin ? null : s.teachers;
        if (isAdmin ? assigned.length === 0 : names.length === 0) return <span className="text-slate-400">Not assigned</span>;
        return (
          <ul className="flex flex-wrap justify-end gap-1.5 md:justify-start">
            {isAdmin
              ? assigned.map((a) => (
                  <li key={a.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    {a.teacherName}
                    <button type="button" onClick={() => setRemoveAssignment(a)} className="rounded-full p-0.5 hover:bg-indigo-100" aria-label={`Remove ${a.teacherName} from ${s.name}`}>
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))
              : names.map((t) => <li key={t.teacherId} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">{t.name}</li>)}
          </ul>
        );
      },
    },
    ...(isAdmin
      ? [{
          key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
          render: (s) => (
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setAssignFor(s.id)} aria-label={`Assign a teacher to ${s.name}`}>Teacher</Button>
            </div>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-5">
      <Button as={Link} to={back} variant="ghost" size="sm" icon={ArrowLeft} className="-ml-2">All classes</Button>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold sm:text-2xl">
                {isAdmin && cls.courseName ? cls.courseName : `Semester ${cls.semester} · Section ${cls.section}`}
              </h2>
              <ActiveBadge active={cls.isActive} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {isAdmin && cls.courseName ? `Semester ${cls.semester} · Section ${cls.section} · ` : ''}{cls.academicYear}
              {isAdmin && cls.courseCode && <span className="text-slate-400"> · {cls.courseCode}</span>}
            </p>
          </div>
          {isAdmin && cls.isActive && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit class</Button>
              <Button icon={Plus} onClick={() => setEnrollOpen(true)}>Enroll student</Button>
            </div>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <StatCard label="Students" value={students.length} icon={GraduationCap} />
          <StatCard label="Subjects" value={subjects.length} icon={BookOpen} />
        </div>
      </Card>

      {status === 'failed' && <Alert type="error">{error}</Alert>}

      <Card>
        <Tabs
          value={tab}
          onChange={setTab}
          label="Class sections"
          tabs={[
            { id: 'students', label: 'Students', count: students.length },
            { id: 'subjects', label: 'Subjects & teachers', count: subjects.length },
          ]}
        />
        {tab === 'students' ? (
          <DataTable
            caption={`Students in ${classLabel(cls)}`}
            columns={studentColumns}
            rows={students}
            rowKey="studentId"
            loading={status === 'loading'}
            emptyTitle="No students in this class"
            emptyDescription={isAdmin ? 'Enroll students to see them here.' : 'Students appear here once an admin enrolls them.'}
            emptyAction={isAdmin && cls.isActive ? <Button icon={Plus} onClick={() => setEnrollOpen(true)}>Enroll student</Button> : undefined}
          />
        ) : (
          <>
            {isAdmin && cls.isActive && (
              <div className="flex justify-end border-b border-slate-100 px-4 py-3 sm:px-5">
                <Button size="sm" icon={Plus} onClick={() => setSubjectOpen(true)}>Add subject</Button>
              </div>
            )}
            <DataTable
              caption={`Subjects in ${classLabel(cls)}`}
              columns={subjectColumns}
              rows={subjects}
              loading={status === 'loading'}
              emptyTitle="No subjects yet"
              emptyDescription={isAdmin ? 'Add the subjects taught in this class.' : undefined}
              emptyAction={isAdmin && cls.isActive ? <Button icon={Plus} onClick={() => setSubjectOpen(true)}>Add subject</Button> : undefined}
            />
          </>
        )}
      </Card>

      {isAdmin && (
        <>
          <ClassModal open={editOpen} cls={cls} onClose={() => setEditOpen(false)} onSaved={load} />
          <EnrollModal open={enrollOpen} defaultClassId={classId} onClose={() => setEnrollOpen(false)} onSaved={load} />
          <SubjectModal open={subjectOpen} defaultClassId={classId} onClose={() => setSubjectOpen(false)} onSaved={load} />
          <AssignTeacherModal open={Boolean(assignFor)} defaultSubjectId={assignFor} onClose={() => setAssignFor(null)} onSaved={load} />
          <ConfirmDialog
            open={Boolean(removeStudent)}
            title="Remove from class?"
            confirmLabel="Remove"
            loading={busy}
            onConfirm={() => run(() => enrollmentApi.remove(enrollmentByStudent.get(removeStudent.studentId).id), `${removeStudent.name} was removed.`, () => setRemoveStudent(null))}
            onCancel={() => setRemoveStudent(null)}
          >
            <p><strong>{removeStudent?.name}</strong> will no longer be in this class. The enrollment stays in the history.</p>
          </ConfirmDialog>
          <ConfirmDialog
            open={Boolean(removeAssignment)}
            title="Remove this teacher?"
            confirmLabel="Remove"
            loading={busy}
            onConfirm={() => run(() => assignmentApi.remove(removeAssignment.id), 'Assignment removed.', () => setRemoveAssignment(null))}
            onCancel={() => setRemoveAssignment(null)}
          >
            <p><strong>{removeAssignment?.teacherName}</strong> will no longer teach <strong>{removeAssignment?.subjectName}</strong>.</p>
          </ConfirmDialog>
        </>
      )}
      <EditStudentModal student={editingStudent} onClose={() => setEditingStudent(null)} onSaved={load} />
    </div>
  );
}
