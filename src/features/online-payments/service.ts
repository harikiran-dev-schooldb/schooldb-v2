import { hashCashfreePublicToken } from "./services/cashfree-payment.service";
import { findPublicCashfreeOrder } from "./repository";

export async function getPublicCashfreeOrder(params: {
  orderId: string;
  token: string;
}) {
  return findPublicCashfreeOrder({
    providerOrderId: params.orderId,
    publicTokenHash: hashCashfreePublicToken(params.token),
  });
}
