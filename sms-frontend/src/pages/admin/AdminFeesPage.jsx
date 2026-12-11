import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { deleteFee, fetchAdminFees, selectAdminFees } from '../../features/fees/feeSlice';
import { fetchPaymentHistory, selectPaymentHistory, syncPayment } from '../../features/payments/paymentSlice';
import { fetchStudentOptions, selectStudentOptions } from '../../features/students/studentSlice';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { useToast } from '../../shared/hooks/useToast';
import { formatCurrency, formatDate } from '../../shared/utils/format';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import DataTable from '../../shared/components/ui/DataTable';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';
import CreateFeeModal from '../../components/modals/CreateFeeModal';
import { FeeStatusBadge } from '../../shared/components/payments/StatusBadges';
import PaymentHistoryTable from '../../shared/components/payments/PaymentHistoryTable';

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partial', label: 'Partially paid' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
];

export default function AdminFeesPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const fees = useSelector(selectAdminFees);
  const history = useSelector(selectPaymentHistory);
  const studentOptions = useSelector(selectStudentOptions);

  const [status, setStatus] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const dStudentSearch = useDebounce(studentSearch);
  const [pageNumber, setPageNumber] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [syncingId, setSyncingId] = useState(null);

  // GET /api/fees returns a plain array (no totals), so "next page" exists while a full page came back.
  useEffect(() => {
    const params = { pageNumber, pageSize: PAGE_SIZE };
    if (status) params.status = status;
    if (studentId) params.studentId = Number(studentId);
    const request = dispatch(fetchAdminFees(params));
    return () => request.abort();
  }, [dispatch, status, studentId, pageNumber, reloadKey]);

  useEffect(() => {
    const request = dispatch(fetchPaymentHistory());
    return () => request.abort();
  }, [dispatch, reloadKey]);

  useEffect(() => {
    const request = dispatch(fetchStudentOptions(dStudentSearch.trim()));
    return () => request.abort();
  }, [dispatch, dStudentSearch]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const hasNext = fees.items.length === PAGE_SIZE;
  const filtered = Boolean(status || studentId);

  const feeTitles = useMemo(() => new Map(fees.items.map((f) => [f.id, f.title])), [fees.items]);
  const refundsNeeded = useMemo(() => history.items.filter((p) => /refund/i.test(p.failureReason ?? '')).length, [history.items]);

  const onFilter = (setter) => (e) => {
    setter(e.target.value);
    setPageNumber(1);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await dispatch(deleteFee(deleteTarget.id)).unwrap();
      toast.success(`Deleted fee "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e.message); // e.g. "This fee already has payment activity and cannot be deleted."
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const checkStatus = async (payment) => {
    setSyncingId(payment.id);
    try {
      const r = await dispatch(syncPayment(payment.id)).unwrap();
      toast.success(r?.message || 'Payment confirmed.');
    } catch (e) {
      toast.info(e.message);
    } finally {
      setSyncingId(null);
      reload();
    }
  };

  const columns = [
    { key: 'studentName', header: 'Student', render: (f) => <span className="font-medium text-slate-900">{f.studentName || `Student #${f.studentId}`}</span> },
    { key: 'title', header: 'Fee' },
    { key: 'totalAmount', header: 'Total', className: 'whitespace-nowrap tabular-nums', render: (f) => formatCurrency(f.totalAmount) },
    { key: 'paidAmount', header: 'Paid', className: 'whitespace-nowrap tabular-nums', render: (f) => formatCurrency(f.paidAmount) },
    { key: 'dueAmount', header: 'Balance', className: 'whitespace-nowrap tabular-nums', render: (f) => formatCurrency(f.dueAmount) },
    { key: 'dueDate', header: 'Due date', className: 'whitespace-nowrap', render: (f) => formatDate(f.dueDate) },
    { key: 'status', header: 'Status', render: (f) => <FeeStatusBadge status={f.status} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (f) =>
        f.paidAmount === 0 ? (
          <Button size="sm" variant="ghost" icon={Trash2} className="text-red-700 hover:bg-red-50" onClick={() => setDeleteTarget(f)} aria-label={`Delete fee ${f.title} for ${f.studentName}`} />
        ) : null,
    },
  ];

  return (
    <div className="space-y-2">
      <Card>
        <CardHeader
          title="Student fees"
          description="Assign fees to students and track what has been paid."
          actions={
            <>
              <div>
                <label htmlFor="fee-status" className="sr-only">Filter by status</label>
                <select id="fee-status" className="field-input" value={status} onChange={onFilter(setStatus)}>
                  {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="fee-student-search" className="sr-only">Search students</label>
                <input id="fee-student-search" className="field-input" placeholder="Find student" value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
              </div>
              <div>
                <label htmlFor="fee-student" className="sr-only">Filter by student</label>
                <select id="fee-student" className="field-input max-w-[14rem]" value={studentId} onChange={onFilter(setStudentId)}>
                  <option value="">All students</option>
                  {studentOptions.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <Button icon={Plus} onClick={() => setCreateOpen(true)}>Assign fee</Button>
            </>
          }
        />
        <DataTable
          caption="Student fees"
          columns={columns}
          rows={fees.items}
          loading={fees.status === 'loading'}
          error={fees.status === 'failed' ? fees.error : null}
          onRetry={reload}
          emptyTitle={filtered ? 'No fees match your filters' : 'No fees yet'}
          emptyDescription={filtered ? 'Clear a filter to see more.' : 'Use "Assign fee" to create the first one.'}
          emptyAction={!filtered && <Button icon={Plus} onClick={() => setCreateOpen(true)}>Assign fee</Button>}
        />
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
          <p>Page {pageNumber}</p>
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={pageNumber <= 1 || fees.status === 'loading'} onClick={() => setPageNumber((p) => p - 1)} aria-label="Previous page" />
            <Button variant="secondary" size="sm" icon={ChevronRight} disabled={!hasNext || fees.status === 'loading'} onClick={() => setPageNumber((p) => p + 1)} aria-label="Next page" />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="All payments" description="Latest 200 payments across all students." />
        {refundsNeeded > 0 && (
          <div className="px-5 pt-4">
            <Alert type="warning" title={`${refundsNeeded} payment${refundsNeeded === 1 ? '' : 's'} need a refund`}>
              A student paid more than was due. The fee was credited only up to the balance; refund the extra amount from the Razorpay dashboard.
            </Alert>
          </div>
        )}
        <PaymentHistoryTable
          rows={history.items}
          loading={history.status === 'loading'}
          error={history.status === 'failed' ? history.error : null}
          onRetry={reload}
          onSync={checkStatus}
          syncingId={syncingId}
          feeTitles={feeTitles}
        />
      </Card>

      <CreateFeeModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setPageNumber(1); reload(); }} />

      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete this fee?" confirmLabel="Delete fee" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)}>
        <p>
          <strong>{deleteTarget?.title}</strong> ({formatCurrency(deleteTarget?.totalAmount)}) for <strong>{deleteTarget?.studentName}</strong> will be removed.
          Fees that already have payment activity can't be deleted.
        </p>
      </ConfirmDialog>
    </div>
  );
}
