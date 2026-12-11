import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RefreshCw } from 'lucide-react';
import { fetchAuditLogs, selectAuditLogs } from '../../features/academics/academicSlice';
import { formatUtcDateTime } from '../../shared/utils/format';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Badge from '../../shared/components/ui/Badge';
import SearchInput from '../../shared/components/ui/SearchInput';
import DataTable from '../../shared/components/ui/DataTable';

const LIMITS = [50, 100, 200, 500];

const actionTone = (action = '') => {
  if (/delete|remove|unenroll/i.test(action)) return 'red';
  if (/create|enroll|assign/i.test(action)) return 'green';
  if (/update/i.test(action)) return 'indigo';
  return 'slate';
};
const prettyAction = (a = '') => a.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function AdminAuditLogsPage() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector(selectAuditLogs);
  const [limit, setLimit] = useState(100);
  const [action, setAction] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(() => dispatch(fetchAuditLogs({ limit })), [dispatch, limit]);
  useEffect(() => {
    const request = load();
    return () => request.abort();
  }, [load]);

  const actions = useMemo(() => [...new Set(items.map((l) => l.action))].sort(), [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((l) => (!action || l.action === action) && (!q || `${l.userEmail} ${l.details}`.toLowerCase().includes(q)));
  }, [items, action, search]);

  const columns = [
    { key: 'timestamp', header: 'When', className: 'whitespace-nowrap', render: (l) => formatUtcDateTime(l.timestamp) },
    { key: 'userEmail', header: 'Who', render: (l) => <span className="break-all">{l.userEmail}</span> },
    { key: 'action', header: 'Action', render: (l) => <Badge tone={actionTone(l.action)}>{prettyAction(l.action)}</Badge> },
    { key: 'details', header: 'Details', render: (l) => <span className="text-slate-700">{l.details}</span> },
  ];

  return (
    <Card>
      <CardHeader
        title="Audit logs"
        description={status === 'succeeded' ? `Showing ${rows.length} of the latest ${items.length} entries, newest first.` : 'Who changed what, newest first.'}
        actions={
          <>
            <SearchInput id="audit-search" label="Search logs" value={search} onChange={setSearch} placeholder="User or details" />
            <div>
              <label htmlFor="audit-action" className="sr-only">Filter by action</label>
              <select id="audit-action" className="field-input" value={action} onChange={(e) => setAction(e.target.value)}>
                <option value="">All actions</option>
                {actions.map((a) => <option key={a} value={a}>{prettyAction(a)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="audit-limit" className="sr-only">How many entries to load</label>
              <select id="audit-limit" className="field-input" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {LIMITS.map((n) => <option key={n} value={n}>Latest {n}</option>)}
              </select>
            </div>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={status === 'loading'}>Refresh</Button>
          </>
        }
      />
      <DataTable
        caption="Audit logs"
        columns={columns}
        rows={rows}
        loading={status === 'loading'}
        error={status === 'failed' ? error : null}
        onRetry={load}
        emptyTitle={items.length === 0 ? 'No activity recorded yet' : 'No entries match your filters'}
        emptyDescription={items.length === 0 ? 'Role changes, enrollments, fees and similar actions are logged here.' : undefined}
      />
    </Card>
  );
}
