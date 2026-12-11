import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Check, Plus, Search } from 'lucide-react';
import { fetchTeachers, selectTeacherList } from '../../features/teachers/teacherSlice';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import DataTable from '../../shared/components/ui/DataTable';
import CreateTeacherModal from '../../components/modals/CreateTeacherModal';
import { adminApi } from '../../services/api/adminApi';
import { useToast } from '../../shared/hooks/useToast';
import { normalizeError } from '../../shared/utils/errors';

export default function AdminTeachersPage() {
  const dispatch = useDispatch();
  const location = useLocation();
  const toast = useToast();
  const { items, status, error } = useSelector(selectTeacherList);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(Boolean(location.state?.openCreate));
  const [busyId, setBusyId] = useState(null);
 
  useEffect(() => { dispatch(fetchTeachers()); }, [dispatch]);
 
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => !q || t.name?.toLowerCase().includes(q) || t.email?.toLowerCase().includes(q));
  }, [items, search]);

  const approve = async (t) => {
    setBusyId(t.id);
    try {
      await adminApi.approveTeacher(t.id);
      toast.success(`${t.name} was approved.`);
      dispatch(fetchTeachers());
    } catch (e) {
      toast.error(normalizeError(e).message);
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    { key: 'name', header: 'Name', render: (t) => <span className="font-medium text-slate-900">{t.name}</span> },
    { key: 'email', header: 'Email' },
    { key: 'id', header: 'User ID', className: 'tabular-nums text-slate-500' },
    { key: 'isApproved', header: 'Approval', render: (t) => t.isApproved ? <span className="text-emerald-700">Approved</span> : <Button size="sm" icon={Check} loading={busyId === t.id} onClick={() => approve(t)}>Approve</Button> },
  ];

  return (
    <div className="space-y-2">
      <Card>
        <CardHeader
          title="Teachers"
          description={`${items.length} verified teacher${items.length === 1 ? '' : 's'}`}
          actions={
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                <label htmlFor="teacher-search" className="sr-only">Search teachers</label>
                <input id="teacher-search" className="field-input !pl-8" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Button icon={Plus} onClick={() => setCreating(true)}>Create teacher</Button>
            </>
          }
        />
        <DataTable
          caption="Teachers"
          columns={columns}
          rows={rows}
          loading={status === 'loading'}
          error={status === 'failed' ? error : null}
          onRetry={() => dispatch(fetchTeachers())}
          emptyTitle={items.length === 0 ? 'No teachers yet' : 'No teachers match your search'}
          emptyDescription={items.length === 0 ? 'Create the first teacher account.' : undefined}
          emptyAction={items.length === 0 ? <Button icon={Plus} onClick={() => setCreating(true)}>Create teacher</Button> : undefined}
        />
      </Card>
      <CreateTeacherModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
