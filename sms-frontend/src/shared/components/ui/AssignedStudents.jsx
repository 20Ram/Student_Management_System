import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, FileText, Pencil } from 'lucide-react';
import { teacherApi } from '../../../services/api/teacherApi';
import { normalizeError } from '../../utils/errors';
import { formatNumber } from '../../utils/format';
import { Card, CardHeader } from './Card';
import Button from './Button';
import SearchInput from './SearchInput';
import DataTable from './DataTable';

/**
 * GET /api/Teacher/students: only students enrolled in classes where this teacher is assigned a subject.
 */
export default function AssignedStudents({ onView, onEdit, onDocuments, reloadKey = 0 }) {
  const [state, setState] = useState({ items: [], status: 'loading', error: null });
  const [search, setSearch] = useState('');

  const load = useCallback((signal) => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    teacherApi
      .myStudents(signal)
      .then((data) => setState({ items: Array.isArray(data) ? data : [], status: 'succeeded', error: null }))
      .catch((e) => {
        const err = normalizeError(e);
        if (err.kind !== 'canceled') setState((s) => ({ ...s, status: 'failed', error: err.message }));
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.items.filter((u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q));
  }, [state.items, search]);

  const columns = [
    { key: 'name', header: 'Student', render: (u) => <span className="font-medium text-slate-900">{u.name}</span> },
    { key: 'email', header: 'Email', render: (u) => <span className="break-all">{u.email}</span> },
    { key: 'marks', header: 'Marks', className: 'tabular-nums', render: (u) => formatNumber(u.marks, 1) },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (u) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="secondary" icon={Eye} onClick={() => onView(u.email)} aria-label={`View ${u.name}`}>View</Button>
          {onEdit && <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onEdit(u)} aria-label={`Edit ${u.name}`}>Edit</Button>}
          <Button size="sm" variant="ghost" icon={FileText} onClick={() => onDocuments(u.email)} aria-label={`Documents for ${u.name}`}>Documents</Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="My students"
        description={state.status === 'succeeded' ? `${state.items.length} student${state.items.length === 1 ? '' : 's'} in the classes you teach` : 'Students in the classes you teach.'}
        actions={<SearchInput id="mine-search" label="Search my students" value={search} onChange={setSearch} placeholder="Name or email" />}
      />
      <DataTable
        caption="My students"
        columns={columns}
        rows={rows}
        loading={state.status === 'loading'}
        error={state.status === 'failed' ? state.error : null}
        onRetry={() => load()}
        emptyTitle={state.items.length === 0 ? 'No students yet' : 'No students match your search'}
        emptyDescription={state.items.length === 0 ? 'Students show up here once you are assigned a subject in a class that has enrolled students.' : undefined}
      />
    </Card>
  );
}
