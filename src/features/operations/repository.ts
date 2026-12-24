import { prisma } from "@/lib/prisma";

export async function findPayrollEntryPayslip(
  schoolId: string,
  entryId: string,
  teacherId?: string,
) {
  return prisma.payrollEntry.findFirst({
    where: {
      id: entryId,
      schoolId,
      ...(teacherId ? { teacherId } : {}),
    },
    include: {
      teacher: true,
      payrollRun: true,
      school: { select: { name: true } },
    },
  });
}
