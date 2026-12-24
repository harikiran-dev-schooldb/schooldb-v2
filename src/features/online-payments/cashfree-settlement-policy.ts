type ProviderPayment = { cf_payment_id?: string | number; payment_status?: string };

/** A paid order alone, a checkout attempt or a webhook hint is not a payment receipt. */
export function confirmedCashfreePaymentReference(orderStatus: string, payments: readonly ProviderPayment[]) {
  if (orderStatus !== "PAID") return null;
  for (const payment of payments) {
    const reference = payment.cf_payment_id?.toString().trim();
    if (payment.payment_status === "SUCCESS" && reference && reference !== "0") return reference;
  }
  return null;
}

export function canNotifyFeePayment(payment: {
  status: string; paymentMode: string;
  cashfreeOrder?: { status: string; providerPaymentId: string | null } | null;
}) {
  return payment.status === "SUCCESS" && (payment.paymentMode !== "ONLINE" ||
    (payment.cashfreeOrder?.status === "PAID" && Boolean(payment.cashfreeOrder.providerPaymentId)));
}
