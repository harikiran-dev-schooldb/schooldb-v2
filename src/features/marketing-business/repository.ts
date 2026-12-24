import { prisma } from "@/lib/prisma";

export async function findMarketingBusinessDashboardData(params: {
  q: string;
  now: Date;
}) {
  const todayStart = new Date(params.now.toISOString().slice(0, 10) + "T00:00:00Z");
  return Promise.all([
    prisma.school.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
    prisma.businessLead.findMany({
      where: params.q
        ? {
            OR: [
              { schoolName: { contains: params.q, mode: "insensitive" } },
              { contactName: { contains: params.q, mode: "insensitive" } },
              { email: { contains: params.q, mode: "insensitive" } },
            ],
          }
        : {},
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.businessSubscription.findMany({
      include: { school: { select: { slug: true } } },
      orderBy: { endsAt: "asc" },
    }),
    prisma.businessDocument.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.businessLead.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.businessSubscription.count({
      where: {
        status: "ACTIVE",
        startsAt: { lte: params.now },
        endsAt: { gte: todayStart },
        schoolId: { not: null },
      },
    }),
    prisma.businessSubscription.aggregate({
      where: {
        status: "ACTIVE",
        schoolId: { not: null },
        startsAt: { lte: params.now },
        endsAt: { gte: todayStart },
      },
      _sum: { annualPaise: true },
    }),
    prisma.businessDocument.aggregate({
      where: { kind: "INVOICE", status: "ISSUED" },
      _sum: { totalPaise: true },
    }),
    prisma.businessEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.businessRenewalAlert.findMany({
      where: { acknowledgedAt: null },
      include: {
        subscription: {
          select: { schoolName: true, endsAt: true, status: true, schoolId: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
}

export async function findBusinessDocumentById(id: string) {
  return prisma.businessDocument.findUnique({ where: { id } });
}
