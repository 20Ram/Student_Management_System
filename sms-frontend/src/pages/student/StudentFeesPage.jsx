import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { TriangleAlert, CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import { fetchMyFees, selectMyFees } from '../../features/fees/feeSlice';
import {
  fetchPaymentHistory, selectCheckout, selectPaymentHistory, startPayment, syncPayment,
} from '../../features/payments/paymentSlice';
import { useToast } from '../../shared/hooks/useToast';
import { formatCurrency, formatDate } from '../../shared/utils/format';
import StatCard from '../../shared/components/ui/StatCard';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import DataTable from '../../shared/components/ui/DataTable';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';
import { FeeStatusBadge } from '../../shared/components/payments/StatusBadges';
import PaymentHistoryTable from '../../shared/components/payments/PaymentHistoryTable';

export default function StudentFeesPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const fees = useSelector(selectMyFees);
  const history = useSelector(selectPaymentHistory);
  const checkout = useSelector(selectCheckout);

  const [confirmFee, setConfirmFee] = useState(null); // the fee the student is about to pay
  const [notice, setNotice] = useState(null);         // { type, text, transactionId? } shown above the table
  const [syncingId, setSyncingId] = useState(null);

  const paying = checkout.status === 'loading';

  const refresh = useCallback(() => {
    dispatch(fetchMyFees());
    dispatch(fetchPaymentHistory());
  }, [dispatch]);

  useEffect(() => {
    const a = dispatch(fetchMyFees());
    const b = dispatch(fetchPaymentHistory());
    return () => {
      a.abort();
      b.abort();
    };
  }, [dispatch]);

  const totals = useMemo(() => {
    const items = fees.items;
    return {
      due: items.reduce((sum, f) => sum + f.dueAmount, 0),
      paid: items.reduce((sum, f) => sum + f.paidAmount, 0),
      overdue: items.filter((f) => f.status === 'Overdue').length,
    };
  }, [fees.items]);

  const feeTitles = useMemo(() => new Map(fees.items.map((f) => [f.id, f.title])), [fees.items]);

  const pay = async () => {
    const fee = confirmFee;
    setConfirmFee(null);
    setNotice(null);
    try {
      const result = await dispatch(startPayment(fee)).unwrap();
      switch (result.outcome) {
        case 'paid':
          toast.success('Payment successful. Thank you!');
          break;
        case 'cancelled':
          toast.info('Payment cancelled. You have not been charged.');
          break;
        case 'failed':
          toast.error(result.message || 'The payment did not go through.');
          break;
        case 'pending':
          setNotice({ type: 'warning', text: result.message, transactionId: result.transactionId });
          break;
        default:
          break;
      }
    } catch (e) {
      // The order could not be created (not your fee, already paid, too many tries, server down...).
      toast.error(e.message);
    } finally {
      refresh();
    }
  };

  const checkStatus = async (transactionId) => {
    setSyncingId(transactionId);
    try {
      const r = await dispatch(syncPayment(transactionId)).unwrap();
      toast.success(r?.message || 'Payment confirmed.');
      setNotice((n) => (n?.transactionId === transactionId ? null : n));
    } catch (e) {
      toast.info(e.message);
    } finally {
      setSyncingId(null);
      refresh();
    }
  };

  const columns = [
    { key: 'title', header: 'Fee', render: (f) => <span className="font-medium text-slate-900">{f.title}</span> },
    { key: 'dueDate', header: 'Due date', className: 'whitespace-nowrap', render: (f) => formatDate(f.dueDate) },
    { key: 'totalAmount', header: 'Total', className: 'whitespace-nowrap tabular-nums', render: (f) => formatCurrency(f.totalAmount) },
    { key: 'paidAmount', header: 'Paid', className: 'whitespace-nowrap tabular-nums', render: (f) => formatCurrency(f.paidAmount) },
    { key: 'dueAmount', header: 'Balance', className: 'whitespace-nowrap font-medium tabular-nums', render: (f) => formatCurrency(f.dueAmount) },
    { key: 'status', header: 'Status', render: (f) => <FeeStatusBadge status={f.status} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (f) =>
        f.dueAmount > 0 ? (
          <Button
            size="sm"
            icon={CreditCard}
            loading={paying && checkout.feeId === f.id}
            disabled={paying}
            onClick={() => setConfirmFee(f)}
            aria-label={`Pay ${formatCurrency(f.dueAmount)} for ${f.title}`}
          >
            Pay {formatCurrency(f.dueAmount)}
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Settled
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Balance to pay" value={formatCurrency(totals.due)} icon={Wallet} loading={fees.status === 'loading' && fees.items.length === 0} />
        <StatCard label="Paid so far" value={formatCurrency(totals.paid)} icon={CheckCircle2} loading={fees.status === 'loading' && fees.items.length === 0} />
        <StatCard label="Overdue fees" value={totals.overdue} icon={TriangleAlert} hint={totals.overdue ? 'Please pay these first' : 'Nothing overdue'} loading={fees.status === 'loading' && fees.items.length === 0} />
      </div>

      {notice && (
        <Alert
          type={notice.type}
          title="Payment not confirmed yet"
          action={notice.transactionId && (
            <Button size="sm" variant="secondary" loading={syncingId === notice.transactionId} onClick={() => checkStatus(notice.transactionId)}>
              Check payment status
            </Button>
          )}
        >
          {notice.text}
        </Alert>
      )}

      <Card>
        <CardHeader title="My fees" description="Pay securely online with UPI, card or net banking." />
        <DataTable
          caption="My fees"
          columns={columns}
          rows={fees.items}
          loading={fees.status === 'loading'}
          error={fees.status === 'failed' ? fees.error : null}
          onRetry={refresh}
          emptyTitle="No fees assigned"
          emptyDescription="When the school assigns you a fee it will show up here."
        />
      </Card>

      <Card>
        <CardHeader title="Payment history" description="Pending payments are confirmed automatically once the bank confirms them. Use Check status to refresh." />
        <PaymentHistoryTable
          rows={history.items}
          loading={history.status === 'loading'}
          error={history.status === 'failed' ? history.error : null}
          onRetry={refresh}
          onSync={(p) => checkStatus(p.id)}
          syncingId={syncingId}
          feeTitles={feeTitles}
        />
      </Card>

      <ConfirmDialog
        open={Boolean(confirmFee)}
        title="Pay this fee?"
        tone="primary"
        confirmLabel={confirmFee ? `Pay ${formatCurrency(confirmFee.dueAmount)}` : 'Pay'}
        onConfirm={pay}
        onCancel={() => setConfirmFee(null)}
      >
        <p>
          You are about to pay <strong>{formatCurrency(confirmFee?.dueAmount)}</strong> for <strong>{confirmFee?.title}</strong>.
          A secure Razorpay window will open. Please keep this page open until it finishes.
        </p>
      </ConfirmDialog>
    </div>
  );
}
