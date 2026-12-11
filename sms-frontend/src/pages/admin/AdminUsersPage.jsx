import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Search, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { deleteUser, fetchUsers, selectUsers } from '../../features/admin/adminSlice';
import { useCurrentUser } from '../../shared/hooks/useCurrentUser';
import { useToast } from '../../shared/hooks/useToast';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Badge, { roleTone } from '../../shared/components/ui/Badge';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import DataTable from '../../shared/components/ui/DataTable';
import ChangeRoleModal from '../../components/modals/ChangeRoleModal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';
import { ROLE_VALUES } from '../../shared/utils/constants';

export default function AdminUsersPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const me = useCurrentUser();
  const { items, status, error } = useSelector(selectUsers);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [roleTarget, setRoleTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
 
  useEffect(() => { dispatch(fetchUsers()); }, [dispatch]);
 
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (u) => (!roleFilter || u.roll === roleFilter) && (!q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))
    );
  }, [items, search, roleFilter]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await dispatch(deleteUser(deleteTarget.id)).unwrap();
      toast.success(`${deleteTarget.name} was removed.`);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Name', render: (u) => <span className="font-medium text-slate-900">{u.name}</span> },
    { key: 'email', header: 'Email' },
    { key: 'roll', header: 'Role', render: (u) => <Badge tone={roleTone(u.roll)}>{u.roll}</Badge> },
    {
      key: 'verified', header: 'Email verified',
      render: (u) => (u.isEmailVerified ? <span className="inline-flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Verified</span> : <span className="text-slate-500">Not verified</span>),
    },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (u) => {
        const isMe = u.id === me?.id;
        return (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="secondary" icon={UserCog} onClick={() => setRoleTarget(u)} disabled={isMe} title={isMe ? "You can't change your own role" : undefined} aria-label={`Change role for ${u.name}`}>Role</Button>
            <Button size="sm" variant="ghost" icon={Trash2} className="text-red-700 hover:bg-red-50" onClick={() => setDeleteTarget(u)} disabled={isMe} title={isMe ? "You can't remove yourself" : undefined} aria-label={`Remove ${u.name}`}>Remove</Button>
          </div>
        );
      },
    },
  ];

  return (
    <Card>
      <CardHeader
        title="User accounts"
        description={`${items.length} verified user${items.length === 1 ? '' : 's'}`}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
              <label htmlFor="user-search" className="sr-only">Search users</label>
              <input id="user-search" className="field-input !pl-8" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <label className="sr-only" htmlFor="role-filter">Filter by role</label>
            <select id="role-filter" className="field-input !w-auto" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              {ROLE_VALUES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </>
        }
      />
      {status === 'failed' && items.length > 0 && <div className="px-5 pt-4"><Alert type="error">{error}</Alert></div>}
      <DataTable
        caption="User accounts"
        columns={columns}
        rows={rows}
        loading={status === 'loading'}
        error={status === 'failed' ? error : null}
        onRetry={() => dispatch(fetchUsers())}
        emptyTitle={items.length === 0 ? 'No verified users' : 'No users match your filters'}
        emptyDescription={items.length === 0 ? 'Users appear here once they verify their email.' : 'Try a different search or role.'}
      />

      <ChangeRoleModal user={roleTarget} onClose={() => setRoleTarget(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this user?"
        confirmLabel="Remove user"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        <p><strong>{deleteTarget?.name}</strong> ({deleteTarget?.email}) will lose access: the account is marked as not verified and disappears from this list. Their records are kept on the server.</p>
      </ConfirmDialog>
    </Card>
  );
}
