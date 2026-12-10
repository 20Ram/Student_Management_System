import Modal from './Modal';
import Button from '../common/Button';
import Alert from '../common/Alert';
import { PageSpinner } from '../common/Skeleton';
import { formatNumber } from '../../utils/format';

function Row({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="col-span-2 break-words text-sm font-medium text-slate-800">{value ?? '-'}</dd>
    </div>
  );
}

/**
 * `student` is a normalized { id, name, email, age, course, marks } or null.
 * Teachers get it from GET /api/Teacher/student?email=; admins from the paginated list row.
 */
export default function StudentDetailModal({ open, onClose, student, loading, error, onRetry }) {
  return (
    <Modal open={open} onClose={onClose} title="Student details" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {loading && <PageSpinner label="Loading student..." />}
      {!loading && error && (
        <Alert type="error" action={onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>}>{error}</Alert>
      )}
      {!loading && !error && student && (
        <dl className="divide-y divide-slate-100">
          <Row label="Name" value={student.name} />
          <Row label="Email" value={student.email} />
          <Row label="Course" value={student.course} />
          <Row label="Age" value={student.age} />
          <Row label="Marks" value={formatNumber(student.marks, 2)} />
          {student.id != null && <Row label={student.idLabel ?? 'ID'} value={student.id} />}
        </dl>
      )}
    </Modal>
  );
}
