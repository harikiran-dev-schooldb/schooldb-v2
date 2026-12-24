import { prisma } from "@/lib/prisma";

export async function findSystemHealthMetrics(schoolId: string) {
  return Promise.all([
    prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { name: true },
    }),
    prisma.membership.count({
      where: { schoolId, isActive: true },
    }),
    prisma.student.count({
      where: { schoolId, status: "ACTIVE" },
    }),
    prisma.whatsappRecipient.groupBy({
      by: ["status"],
      where: {
        schoolId,
        status: { in: ["QUEUED", "SENDING", "FAILED", "SENT", "DELIVERED", "READ"] },
      },
      _count: { _all: true },
    }),
    Promise.all([
      prisma.studentDocument.count({ where: { schoolId } }),
      prisma.admissionDocument.count({ where: { schoolId } }),
    ]),
    prisma.pushDeliveryJob.groupBy({
      by: ["status"],
      where: { schoolId },
      _count: { _all: true },
    }),
    prisma.accountProvisionJob.groupBy({
      by: ["status"],
      where: { schoolId },
      _count: { _all: true },
    }),
    prisma.student.count({
      where: { schoolId, status: "ACTIVE", clerkId: null },
    }),
    prisma.teacher.count({
      where: { schoolId, active: true, clerkId: null },
    }),
    prisma.reportExportJob.groupBy({
      by: ["status"],
      where: { schoolId },
      _count: { _all: true },
    }),
  ]);
}
