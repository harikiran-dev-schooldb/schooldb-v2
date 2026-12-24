import { notFound } from "next/navigation";

import { PublicPaymentStatus } from "@/features/online-payments/components/PublicPaymentStatus";
import { getPublicCashfreeOrder } from "@/features/online-payments/service";

export const dynamic = "force-dynamic";

export default async function PublicCashfreeCompletePage({
  params,
}: {
  params: Promise<{ orderId: string; token: string }>;
}) {
  const { orderId, token } = await params;
  const order = await getPublicCashfreeOrder({ orderId, token });
  if (!order) notFound();

  return (
    <PublicPaymentStatus
      orderId={orderId}
      token={token}
      amount={Number(order.amount)}
      initialStatus={order.status}
    />
  );
}
