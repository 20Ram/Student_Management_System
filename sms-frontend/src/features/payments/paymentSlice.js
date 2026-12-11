import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases } from '../../app/asyncHelpers';
import { paymentApi } from '../../services/api/paymentApi';
import { normalizeError } from '../../shared/utils/errors';
import { openCheckout } from '../../shared/utils/razorpay';

export const fetchPaymentHistory = apiThunk('payments/fetchHistory', (_a, { signal }) => paymentApi.history(signal));

// "Check status": re-reads the transaction. The server (via Razorpay's webhook) is what marks it Paid.
// Rejects with a readable message while the payment is still pending / failed, so callers can toast it.
export const syncPayment = apiThunk('payments/sync', async (transactionId) => {
  const r = await paymentApi.checkStatus(transactionId);
  if (!r.paid) throw new Error(r.message);
  return r;
});

/**
 * The whole "pay this fee" flow:
 *   1. server creates an order (the server decides the amount, never the browser)
 *   2. Razorpay Checkout opens
 *   3. on success the server verifies the signature and confirms with Razorpay
 *
 * Resolves with { outcome, message?, transactionId } where outcome is one of:
 *   'paid'      - verified and the fee was credited
 *   'cancelled' - the window was closed without paying (nothing charged)
 *   'failed'    - the payment failed or the server rejected it
 *   'pending'   - the customer paid but the server could not confirm yet (temporary problem);
 *                 the UI offers "Check payment status", which calls sync
 * Rejects (normalized error) only if the order could not even be created.
 */
export const startPayment = apiThunk('payments/start', async (fee, { getState }) => {
  const order = await paymentApi.createOrder(fee.id);
  const transactionId = order.paymentTransactionId;

  const user = getState().auth.user;
  const result = await openCheckout({
    order,
    description: fee.title,
    prefill: { name: user?.name, email: user?.email },
  });

  if (result.outcome === 'dismissed') return { outcome: 'cancelled', transactionId };
  if (result.outcome === 'failed') return { outcome: 'failed', message: result.message, transactionId };

  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = result.response;
  try {
    const verified = await paymentApi.verify({
      paymentTransactionId: transactionId,
      razorpayPaymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
      razorpaySignature: razorpay_signature,
    });
    return { outcome: 'paid', message: verified?.message, transactionId };
  } catch (e) {
    const err = normalizeError(e);
    // The server looked and said no: that is a real rejection, not a hiccup.
    // "Authorized but not captured" is not a failure: the bank will confirm shortly.
    const stillConfirming = /authorized but not captured/i.test(err.message);
    if (err.status === 400 && !stillConfirming) return { outcome: 'failed', message: err.message, transactionId };

    // Temporary problem (network, 502/504, capture delay...). The money may already be captured and
    // the webhook may have credited the fee, so re-read the transaction before giving up.
    try {
      const status = await paymentApi.checkStatus(transactionId);
      if (status.paid) return { outcome: 'paid', message: status.message, transactionId };
    } catch {
      /* fall through to "pending" */
    }
    return {
      outcome: 'pending',
      message:
        "Your payment went through but we couldn't confirm it yet. Don't pay again - use \"Check payment status\" in a moment.",
      transactionId,
    };
  }
});

const slice = createSlice({
  name: 'payments',
  initialState: {
    history: { items: [], status: 'idle', error: null },
    sync: { status: 'idle', error: null },
    checkout: { status: 'idle', feeId: null },
  },
  reducers: {},
  extraReducers: (builder) => {
    addAsyncCases(builder, fetchPaymentHistory, 'history', (s, a) => {
      s.history.items = Array.isArray(a.payload) ? a.payload : [];
    });
    addAsyncCases(builder, syncPayment, 'sync');

    builder
      .addCase(startPayment.pending, (s, a) => {
        s.checkout = { status: 'loading', feeId: a.meta.arg.id };
      })
      .addCase(startPayment.fulfilled, (s) => {
        s.checkout = { status: 'idle', feeId: null };
      })
      .addCase(startPayment.rejected, (s) => {
        s.checkout = { status: 'idle', feeId: null };
      });
  },
});

export const selectPaymentHistory = (s) => s.payments.history;
export const selectCheckout = (s) => s.payments.checkout;
export default slice.reducer;
