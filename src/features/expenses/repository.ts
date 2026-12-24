import { prisma } from "@/lib/prisma";

export async function findExpensesPageData(params: {
  schoolId: string;
  skip: number;
  take: number;
  monthStart: Date;
}) {
  return Promise.all([
    prisma.expense.findMany({
      where: { schoolId: params.schoolId },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      skip: params.skip,
      take: params.take,
    }),
    prisma.expense.count({ where: { schoolId: params.schoolId } }),
    prisma.expense.aggregate({
      where: { schoolId: params.schoolId, status: "POSTED" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.expense.aggregate({
      where: {
        schoolId: params.schoolId,
        status: "POSTED",
        expenseDate: { gte: params.monthStart },
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.expense.groupBy({
      by: ["category"],
      where: { schoolId: params.schoolId, status: "POSTED" },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 5,
    }),
  ]);
}
