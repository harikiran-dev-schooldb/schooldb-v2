import { prisma } from "@/lib/prisma";

export async function findPayrollEntryPayslip(schoolId: string, entryId: string) {
  return prisma.payrollEntry.findFirst({
    where: { id: entryId, schoolId },
    include: {
      teacher: true,
      payrollRun: true,
      school: { select: { name: true } },
    },
  });
}
