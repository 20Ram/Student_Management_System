import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, FileText, Mail, Pencil, Plus, Search } from 'lucide-react';
import { clearLookup, fetchStudents, lookupStudent, selectStudentList, selectStudentLookup } from '../../features/students/studentSlice';
import { useAuth } from '../../shared/hooks/useAuth';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import DataTable from '../../shared/components/ui/DataTable';
import AssignedStudents from '../../shared/components/ui/AssignedStudents';
import Pagination from '../../shared/components/ui/Pagination';
import CreateStudentModal from '../../components/modals/CreateStudentModal';
import EditStudentModal from '../../components/modals/EditStudentModal';
import StudentDetailModal from '../../components/modals/StudentDetailModal';
import { ROLES } from '../../shared/utils/constants';
import { EMAIL_PATTERN, formatNumber } from '../../shared/utils/format';
 
export default function StudentsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useAuth();
  const isAdmin = role === ROLES.ADMIN;
  const isTeacher = role === ROLES.TEACHER;

  const list = useSelector(selectStudentList);
  const lookup = useSelector(selectStudentLookup);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState({ by: 'name', order: 'asc' });
  const [reloadKey, setReloadKey] = useState(0);
  const [view, setView] = useState('all'); // teachers: 'all' | 'mine'

  const [creating, setCreating] = useState(Boolean(location.state?.openCreate) && isAdmin);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null); // { mode: 'row', row } | { mode: 'lookup', email }
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupFieldError, setLookupFieldError] = useState(null);

  useEffect(() => setPage(1), [debouncedSearch]);

  useEffect(() => {
    // PaginationQueryDto: Search, PageNumber, PageSize, SortBy, SortOrder.
    const params = { PageNumber: page, PageSize: pageSize, SortBy: sort.by, SortOrder: sort.order };
    if (debouncedSearch.trim()) params.Search = debouncedSearch.trim();
    const request = dispatch(fetchStudents(params));
    return () => request.abort();
  }, [dispatch, debouncedSearch, page, pageSize, sort, reloadKey]);

  const onSort = (by) => {
    setSort((s) => (s.by === by ? { by, order: s.order === 'asc' ? 'desc' : 'asc' } : { by, order: 'asc' }));
    setPage(1);
  };

  const runLookup = (email) => {
    setDetail({ mode: 'lookup', email });
    dispatch(lookupStudent(email));
  };

  const submitLookup = (e) => {
    e.preventDefault();
    const email = lookupEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setLookupFieldError('Enter a full email address.');
      return;
    }
    setLookupFieldError(null);
    runLookup(email);
  };

  const closeDetail = () => {
    setDetail(null);
    dispatch(clearLookup());
  };

  const openDocuments = (row) => navigate(`/${role.toLowerCase()}/documents`, { state: { email: row.email } });

  // Normalize what the detail modal shows.
  let detailStudent = null;
  if (detail?.mode === 'row') {
    detailStudent = { ...detail.row, idLabel: 'Student ID' };
  } else if (detail?.mode === 'lookup' && lookup.data) {
    // GET /api/Teacher/student -> { student: { id, name, email, roll }, students: { age, marks } }
    const { student, students } = lookup.data;
    detailStudent = { id: student?.id, idLabel: 'User ID', name: student?.name, email: student?.email, age: students?.age, marks: students?.marks };
  }

  const columns = [
    { key: 'name', header: 'Name', sortKey: 'name', render: (s) => <span className="font-medium text-slate-900">{s.name}</span> },
    { key: 'email', header: 'Email', sortKey: 'email' },
    ...(isAdmin ? [{ key: 'course', header: 'Course', render: (s) => s.course || '-' }] : []),
    { key: 'age', header: 'Age', sortKey: 'age', className: 'tabular-nums' },
    ...((isAdmin || isTeacher) ? [{ key: 'marks', header: 'Marks', sortKey: 'marks', className: 'tabular-nums', render: (s) => formatNumber(s.marks, 1) }] : []),
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="secondary" icon={Eye} aria-label={`View ${s.name}`} onClick={() => (isTeacher ? runLookup(s.email) : setDetail({ mode: 'row', row: s }))}>View</Button>
          {(isAdmin || isTeacher) && <Button size="sm" variant="secondary" icon={Pencil} aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>Edit</Button>}
          <Button size="sm" variant="ghost" icon={FileText} aria-label={`Documents for ${s.name}`} onClick={() => openDocuments(s)}>Documents</Button>
        </div>
      ),
    },
  ];

  const loading = list.status === 'loading';

  return (
    <div className="space-y-4">
      {isTeacher && (
        <div role="tablist" aria-label="Which students" className="inline-flex w-full rounded-lg border border-slate-200 bg-white p-1 shadow-sm sm:w-auto">
          {[['all', 'Assigned students'], ['mine', 'My students']].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
              className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors sm:flex-none ${view === id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {isTeacher && (
        <Card className="p-4">
          <form onSubmit={submitLookup} noValidate className="flex flex-wrap items-start gap-2">
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="lookup-email" className="mb-1 block text-sm font-medium text-slate-700">Look up a student by email</label>
              <input id="lookup-email" type="email" className="field-input" placeholder="student@school.edu" value={lookupEmail} onChange={(e) => setLookupEmail(e.target.value)} aria-invalid={lookupFieldError ? 'true' : 'false'} />
              {lookupFieldError && <p className="mt-1 text-xs text-red-600">{lookupFieldError}</p>}
            </div>
            <Button type="submit" icon={Mail} className="mt-6">Look up</Button>
          </form>
        </Card>
      )}

      {isTeacher && view === 'mine' ? (
        <AssignedStudents reloadKey={reloadKey} onView={runLookup} onEdit={(u) => setEditing(u)} onDocuments={(email) => openDocuments({ email })} />
      ) : (
      <Card>
        <CardHeader
          title="Students"
          description={list.status === 'succeeded' ? `${list.totalRecord} student${list.totalRecord === 1 ? '' : 's'}` : undefined}
          actions={
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                <label htmlFor="student-search" className="sr-only">Search students</label>
                <input id="student-search" className="field-input !pl-8" placeholder={isTeacher ? 'Name or email' : 'Name, email or course'} value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              {isAdmin && <Button icon={Plus} onClick={() => setCreating(true)}>Create student</Button>}
            </>
          }
        />
        {list.status === 'failed' && list.items.length > 0 && <div className="px-5 pt-4"><Alert type="error">{list.error}</Alert></div>}
        <DataTable
          caption="Students"
          columns={columns}
          rows={list.items}
          loading={loading}
          error={list.status === 'failed' ? list.error : null}
          onRetry={() => setReloadKey((k) => k + 1)}
          sort={sort}
          onSort={onSort}
          emptyTitle={debouncedSearch ? 'No students match your search' : 'No students yet'}
          emptyDescription={debouncedSearch ? 'Try a different name, email or course.' : isAdmin ? 'Create the first student.' : 'Students appear here once they register or an admin adds them.'}
          emptyAction={!debouncedSearch && isAdmin ? <Button icon={Plus} onClick={() => setCreating(true)}>Create student</Button> : undefined}
        />
        <Pagination
          pageNumber={list.pageNumber}
          totalPage={list.totalPage}
          totalRecord={list.totalRecord}
          pageSize={pageSize}
          disabled={loading}
          onPage={setPage}
          onPageSize={(n) => { setPageSize(n); setPage(1); }}
        />
      </Card>
      )}

      <CreateStudentModal open={creating} onClose={() => setCreating(false)} onCreated={() => setReloadKey((k) => k + 1)} />
      <EditStudentModal student={editing} onClose={() => setEditing(null)} onSaved={() => setReloadKey((k) => k + 1)} />
      <StudentDetailModal
        open={Boolean(detail)}
        onClose={closeDetail}
        student={detailStudent}
        loading={detail?.mode === 'lookup' && lookup.status === 'loading'}
        error={detail?.mode === 'lookup' && lookup.status === 'failed' ? lookup.error : null}
        onRetry={detail?.mode === 'lookup' ? () => runLookup(detail.email) : undefined}
      />
    </div>
  );
}
