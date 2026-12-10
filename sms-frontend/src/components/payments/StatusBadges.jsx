import Badge from '../common/Badge';

const FEE_TONES = { Paid: 'green', Partial: 'amber', Unpaid: 'slate', Overdue: 'red' };
const PAYMENT_TONES = { Paid: 'green', Pending: 'amber', Failed: 'red', Cancelled: 'slate' };

export const FeeStatusBadge = ({ status }) => <Badge tone={FEE_TONES[status] ?? 'slate'}>{status}</Badge>;
export const PaymentStatusBadge = ({ status }) => <Badge tone={PAYMENT_TONES[status] ?? 'slate'}>{status}</Badge>;
