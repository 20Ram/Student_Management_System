import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import Button from '../common/Button';
import Alert from '../common/Alert';
import SelectField from '../forms/SelectField';
import { changeUserRole } from '../../features/admin/adminSlice';
import { ROLE_VALUES } from '../../utils/constants';
import { useToast } from '../../hooks/useToast';

/** PUT /api/Admin/change-role/{id} with UpdateRoledto { Roll }. */
export default function ChangeRoleModal({ user, onClose }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      setRole(user.roll);
      setError(null);
    }
  }, [user]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await dispatch(changeUserRole({ id: user.id, role })).unwrap();
      toast.success(`${user.name} is now ${role}.`);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      busy={busy}
      size="sm"
      title="Change role"
      description={user ? `${user.name} (${user.email})` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={!user || role === user.roll}>Update role</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value)} options={ROLE_VALUES} />
        <Alert type="warning">
          Changing the role does not create or remove the student or teacher profile. A user switched to a role without a
          matching profile may see "profile not found" pages.
        </Alert>
      </div>
    </Modal>
  );
}
