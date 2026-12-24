import { prisma } from "@/lib/prisma";

export async function findActiveGradingPolicyExams(schoolId: string) {
  return prisma.exam.findMany({
    where: { schoolId, active: true, academicYear: { active: true } },
    orderBy: [{ startDate: "asc" }, { name: "asc" }],
    select: { id: true, name: true, annualWeight: true },
  });
}
