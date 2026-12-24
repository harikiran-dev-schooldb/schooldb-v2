import { prisma } from "@/lib/prisma";

export async function findAutomaticWhatsappCampaigns(schoolId: string) {
  return prisma.whatsappCampaign.findMany({
    where: { schoolId, automatic: true },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      recipients: {
        where: { status: "FAILED" },
        orderBy: { updatedAt: "desc" },
        take: 3,
        select: {
          id: true,
          recipientName: true,
          phone: true,
          attempts: true,
          errorMessage: true,
        },
      },
    },
  });
}
