import { ADMISSION_APPROVAL } from "@/features/governance/policy";
import { prisma } from "@/lib/prisma";

export async function findGovernancePageRecords(params: {
  schoolId: string;
  actorUserId: string;
  admin: boolean;
  status: string;
  skip: number;
  take: number;
  now: Date;
}) {
  const { schoolId, actorUserId, admin, status, skip, take, now } = params;
  const scope = {
    schoolId,
    kind: ADMISSION_APPROVAL,
    ...(admin ? {} : { makerUserId: actorUserId }),
  };
  const where = { ...scope, status };

  return Promise.all([
    prisma.governancePolicy.findUnique({
      where: {
        schoolId_kind: { schoolId, kind: ADMISSION_APPROVAL },
      },
    }),
    prisma.governanceRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    prisma.governanceRequest.count({ where }),
    prisma.governanceRequest.count({ where: { ...scope, status: "PENDING" } }),
    prisma.governanceRequest.count({
      where: { ...scope, status: "PENDING", dueAt: { lt: now } },
    }),
    prisma.governanceRequest.count({ where: { ...scope, status: "APPROVED" } }),
    prisma.governanceRequest.count({ where: { ...scope, status: "REJECTED" } }),
    admin
      ? prisma.membership.findMany({
          where: {
            schoolId,
            isActive: true,
            role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
          },
          select: {
            userId: true,
            designation: true,
            user: { select: { firstName: true, lastName: true } },
          },
          orderBy: { userId: "asc" },
        })
      : Promise.resolve([]),
  ]);
}
