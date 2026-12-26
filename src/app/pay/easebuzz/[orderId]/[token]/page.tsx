import { notFound, redirect } from "next/navigation";

import { easebuzzPayUrl } from "@/features/online-payments/easebuzz";
import { hashEasebuzzPublicToken } from "@/features/online-payments/services/easebuzz-payment.service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PublicEasebuzzCheckoutPage({
  params,
}: {
  params: Promise<{ orderId: string; token: string }>;
}) {
  const { orderId, token } = await params;
  const order = await prisma.cashfreePaymentOrder.findUnique({
    where: { providerOrderId: orderId },
    select: {
      gateway: true,
      status: true,
      paymentSessionId: true,
      publicTokenHash: true,
    },
  });

  if (
    !order ||
    order.gateway !== "EASEBUZZ" ||
    !order.publicTokenHash ||
    order.publicTokenHash !== hashEasebuzzPublicToken(token)
  ) {
    notFound();
  }

  if (order.status === "ACTIVE" && order.paymentSessionId) {
    redirect(easebuzzPayUrl(order.paymentSessionId));
  }

  redirect(`/pay/easebuzz/${encodeURIComponent(orderId)}/${encodeURIComponent(token)}/complete`);
}
