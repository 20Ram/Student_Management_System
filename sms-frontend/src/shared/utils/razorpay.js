const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptPromise = null;

/** Loads Razorpay's checkout script once, on demand (so it isn't fetched on pages that never pay). */
export function loadRazorpay() {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () =>
        window.Razorpay ? resolve(window.Razorpay) : reject(new Error('The payment window failed to initialise. Refresh and try again.'));
      script.onerror = () => {
        scriptPromise = null; // allow a retry
        script.remove();
        reject(new Error("Couldn't load the payment window. Check your internet connection or ad blocker and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Opens Razorpay Checkout for an order created by POST /api/payments/create-order.
 * Always resolves (never rejects) with one of:
 *   { outcome: 'success',   response: { razorpay_payment_id, razorpay_order_id, razorpay_signature } }
 *   { outcome: 'failed',    message }   // the customer's attempts failed and they closed the window
 *   { outcome: 'dismissed' }            // closed without paying
 *
 * Note: Razorpay fires "payment.failed" for each failed attempt but lets the customer retry in the
 * same window, so a failure only becomes the final result if they then close the window.
 */
export async function openCheckout({ order, description, prefill }) {
  const Razorpay = await loadRazorpay();

  return new Promise((resolve) => {
    let settled = false;
    let lastFailure = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const rzp = new Razorpay({
      key: order.keyId,
      order_id: order.razorpayOrderId,
      amount: order.amountInPaise,
      currency: order.currency,
      name: 'Student Management System',
      description,
      prefill,
      theme: { color: '#4f46e5' },
      modal: {
        confirm_close: true,
        // Small delay: if the success handler is about to fire, let it win.
        ondismiss: () =>
          setTimeout(
            () => finish(lastFailure ? { outcome: 'failed', message: lastFailure } : { outcome: 'dismissed' }),
            300
          ),
      },
      handler: (response) => finish({ outcome: 'success', response }),
    });

    rzp.on('payment.failed', (r) => {
      lastFailure = r?.error?.description || 'The payment failed. Please try again.';
    });

    rzp.open();
  });
}
