import { findExpensesPageData } from "./repository";

export async function getExpensesPageData(params: {
  schoolId: string;
  page: number;
  pageSize: number;
}) {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [expenses, totalExpensesCount, allTime, thisMonth, categoryTotals] =
    await findExpensesPageData({
      schoolId: params.schoolId,
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
      monthStart,
    });

  return {
    now,
    expenses,
    totalExpensesCount,
    allTimeTotal: Number(allTime._sum.amount ?? 0),
    allTimeCount: allTime._count._all,
    thisMonthTotal: Number(thisMonth._sum.amount ?? 0),
    thisMonthCount: thisMonth._count._all,
    categories: categoryTotals.map((item) => ({
      category: item.category,
      amount: Number(item._sum.amount ?? 0),
    })),
  };
}
