import { RefreshCw } from 'lucide-react';
import DataTable from '../tables/DataTable';
import Button from '../common/Button';
import { PaymentStatusBadge } from './StatusBadges';
import { formatCurrency, formatUtcDateTime } from '../../utils/format';

/**
 * Payment history (PaymentHistoryDto rows).
 * feeTitles: optional Map(feeItemId -> title) so rows can show a name instead of "Fee #3".
 * onSync(row): shown for Pending rows - re-reads the transaction from the server.
 */
export default function PaymentHistoryTable({ rows, loading, error, onRetry, onSync, syncingId, feeTitles }) {
  const columns = [
    { key: 'createdAtUtc', header: 'Date', className: 'whitespace-nowrap', render: (p) => formatUtcDateTime(p.createdAtUtc) },
    { key: 'feeItemId', header: 'Fee', render: (p) => feeTitles?.get(p.feeItemId) ?? `Fee #${p.feeItemId}` },
    { key: 'amount', header: 'Amount', className: 'whitespace-nowrap tabular-nums', render: (p) => formatCurrency(p.amount, p.currency) },
    { key: 'status', header: 'Status', render: (p) => <PaymentStatusBadge status={p.status} /> },
    {
      key: 'reference', header: 'Reference',
      render: (p) => (
        <span className="block max-w-[11rem] truncate font-mono text-xs text-slate-500" title={p.razorpayPaymentId || p.razorpayOrderId}>
          {p.razorpayPaymentId || p.razorpayOrderId}
        </span>
      ),
    },
    {
      key: 'failureReason', header: 'Note',
      render: (p) => {
        if (!p.failureReason) return '-';
        const refund = /refund/i.test(p.failureReason);
        return <span className={`text-xs ${refund ? 'font-medium text-amber-800' : 'text-slate-500'}`}>{p.failureReason}</span>;
      },
    },
    ...(onSync
      ? [{
          key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
          render: (p) =>
            p.status === 'Pending' ? (
              <Button size="sm" variant="secondary" icon={RefreshCw} loading={syncingId === p.id} onClick={() => onSync(p)}>
                Check status
              </Button>
            ) : null,
        }]
      : []),
  ];

  return (
    <DataTable
      caption="Payment history"
      columns={columns}
      rows={rows}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyTitle="No payments yet"
      emptyDescription="Payments you make will appear here."
    />
  );
}
