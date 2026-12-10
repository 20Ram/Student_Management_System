import api from './axiosInstance';

/** Payments (PaymentsController). The webhook endpoint is for Razorpay's servers, not the browser. */
export const paymentApi = {
  // -> { paymentTransactionId, razorpayOrderId, amountInPaise, currency, keyId }
  createOrder: (feeItemId) =>
    api.post('/api/payments/create-order', { feeItemId }).then((r) => r.data),

  // Called right after Razorpay Checkout succeeds. Server checks the signature AND asks Razorpay.
  verify: (dto) => api.post('/api/payments/verify', dto).then((r) => r.data),

  // Student: own payments. Admin: everyone's (latest 200).
  history: (signal) => api.get('/api/payments/history', { signal }).then((r) => r.data),

  get: (id, signal) => api.get(`/api/payments/${id}`, { signal }).then((r) => r.data),

  /**
   * The API has no "sync" route; Razorpay's webhook marks pending payments as Paid on the server.
   * "Check status" therefore just re-reads the transaction and reports what the server now says.
   * -> { status, paid, message }
   */
  checkStatus: async (id) => {
    const p = await api.get(`/api/payments/${id}`).then((r) => r.data);
    if (p.status === 'Paid') return { status: p.status, paid: true, message: 'Payment confirmed.' };
    if (p.status === 'Failed' || p.status === 'Cancelled') {
      return { status: p.status, paid: false, message: p.failureReason || `Payment ${p.status.toLowerCase()}.` };
    }
    return { status: p.status, paid: false, message: 'Still waiting for the bank to confirm. This usually takes a minute.' };
  },
};
