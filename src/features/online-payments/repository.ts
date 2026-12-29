import { prisma } from "@/lib/prisma";

export async function findPublicCashfreeOrder(params: {
  providerOrderId: string;
  publicTokenHash: string;
}) {
  return prisma.cashfreePaymentOrder.findFirst({
    where: {
      providerOrderId: params.providerOrderId,
      publicTokenHash: params.publicTokenHash,
    },
    select: {
      amount: true,
      status: true,
      paymentSessionId: true,
      school: { select: { name: true, slug: true, logo: true, updatedAt: true, administrationProfile: { select: { profile: true } } } },
    },
  });
}
