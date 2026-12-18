import { feePaymentAcademicYearFilter, getFeeCollectionTotals } from "@/features/fees/services/fee-dashboard.service";
import type { Prisma } from "@/generated/prisma/client";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

const PAGE_SIZE = 25;
const VALID_PERIODS = new Set(["TODAY", "WEEK", "MONTH", "ALL"]);
const VALID_MODES = new Set(["UPI", "CASH", "BANK_TRANSFER", "CARD", "CHEQUE", "ONLINE", "DD"]);

const MODE_LABELS: Record<string, string> = {
  UPI: "UPI",
  CASH: "Cash",
  BANK_TRANSFER: "Bank",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
  DD: "DD",
};

function formatModeLabel(mode: string) {
  return MODE_LABELS[mode] ?? mode.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function indiaNowParts() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  return {
    year: Number(parts.find((p) => p.type === "year")?.value),
    month: Number(parts.find((p) => p.type === "month")?.value),
    day: Number(parts.find((p) => p.type === "day")?.value),
  };
}

function periodDateFilter(period: string): Prisma.DateTimeFilter | undefined {
  if (period === "ALL") return undefined;
  const { year, month, day } = indiaNowParts();
  // IST is UTC+05:30 (330 minutes)
  const IST_OFFSET_MS = 330 * 60_000;
  const todayStartIst = new Date(Date.UTC(year, month - 1, day) - IST_OFFSET_MS);
  const tomorrowStartIst = new Date(todayStartIst.getTime() + 86_400_000);

  if (period === "TODAY") {
    return { gte: todayStartIst, lt: tomorrowStartIst };
  }
  if (period === "WEEK") {
    return { gte: new Date(todayStartIst.getTime() - 6 * 86_400_000), lt: tomorrowStartIst };
  }
  if (period === "MONTH") {
    const monthStartIst = new Date(Date.UTC(year, month - 1, 1) - IST_OFFSET_MS);
    return { gte: monthStartIst, lt: tomorrowStartIst };
  }
  return undefined;
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const membership = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "RECEPTIONIST",
    ]);
    if (!hasModuleAccess(membership, "FEES", "VIEW")) {
      return ApiResponse.error("You do not have permission to view payments.", 403);
    }

    const schoolId = membership.schoolId;
    const { searchParams } = new URL(request.url);
    const requestedYearId = searchParams.get("academicYearId")?.trim() || null;
    const rawPeriod = (searchParams.get("period") ?? "TODAY").toUpperCase();
    const period = VALID_PERIODS.has(rawPeriod) ? rawPeriod : "TODAY";
    const rawMode = (searchParams.get("mode") ?? "ALL").toUpperCase();
    const mode = VALID_MODES.has(rawMode) ? rawMode : "ALL";
    const query = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(1000, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1));
    const skip = (page - 1) * PAGE_SIZE;

    const academicYears = await prisma.academicYear.findMany({
      where: { schoolId },
      orderBy: [{ active: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true, active: true },
    });

    const selectedYear =
      (requestedYearId ? academicYears.find((y) => y.id === requestedYearId) : null) ??
      academicYears.find((y) => y.active) ??
      academicYears[0] ??
      null;

    const feeYearId = selectedYear?.id;
    const dateFilter = periodDateFilter(period);
    const text = query ? { contains: query, mode: "insensitive" as const } : undefined;

    const baseWhere: Prisma.FeePaymentWhereInput = {
      schoolId,
      status: "SUCCESS",
      ...feePaymentAcademicYearFilter(feeYearId),
      ...(dateFilter ? { paymentDate: dateFilter } : {}),
      ...(text
        ? {
            OR: [
              { receiptNo: text },
              {
                studentEnrollment: {
                  student: { OR: [{ fullName: text }, { admissionNo: text }] },
                },
              },
            ],
          }
        : {}),
    };

    const where: Prisma.FeePaymentWhereInput = {
      ...baseWhere,
      ...(mode !== "ALL" ? { paymentMode: mode as Prisma.EnumFeePaymentModeFilter["equals"] } : {}),
    };

    const [total, filteredAgg, modeGroups, payments, collectionTotals] = await Promise.all([
      prisma.feePayment.count({ where }),
      prisma.feePayment.aggregate({
        where,
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.feePayment.groupBy({
        by: ["paymentMode"],
        where: baseWhere,
        _count: { id: true },
        _sum: { amount: true },
      }),
      prisma.feePayment.findMany({
        where,
        orderBy: { paymentDate: "desc" },
        skip,
        take: PAGE_SIZE,
        select: {
          id: true,
          receiptNo: true,
          amount: true,
          paymentDate: true,
          paymentMode: true,
          studentEnrollment: {
            select: {
              student: { select: { id: true, fullName: true, admissionNo: true } },
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
      }),
      feeYearId ? getFeeCollectionTotals(schoolId, feeYearId) : null,
    ]);

    const availableModes = modeGroups
      .map((g) => ({
        mode: g.paymentMode,
        label: formatModeLabel(g.paymentMode),
        count: g._count.id,
        amount: Number(g._sum.amount ?? 0),
      }))
      .sort((a, b) => b.amount - a.amount);

    return ApiResponse.success({
      academicYearId: feeYearId ?? null,
      academicYearName: selectedYear?.name ?? null,
      academicYears,
      period,
      mode,
      page,
      pageSize: PAGE_SIZE,
      total,
      summary: {
        filteredAmount: Number(filteredAgg._sum.amount ?? 0),
        filteredCount: filteredAgg._count.id,
        todayAmount: collectionTotals?.today ?? 0,
        todayCount: collectionTotals?.todayPaymentCount ?? 0,
        monthAmount: collectionTotals?.thisMonth ?? 0,
        monthCount: collectionTotals?.thisMonthPaymentCount ?? 0,
      },
      availableModes,
      payments: payments.map((p) => ({
        id: p.id,
        receiptNo: p.receiptNo,
        amount: Number(p.amount ?? 0),
        paymentDate: p.paymentDate.toISOString(),
        paymentMode: p.paymentMode,
        paymentModeLabel: formatModeLabel(p.paymentMode),
        studentId: p.studentEnrollment?.student?.id ?? null,
        studentName:
          p.studentEnrollment?.student?.fullName ||
          p.studentEnrollment?.student?.admissionNo ||
          "Student",
        admissionNo: p.studentEnrollment?.student?.admissionNo ?? "",
        className: p.studentEnrollment?.class?.name ?? "",
        sectionName: p.studentEnrollment?.section?.name ?? "",
      })),
    });
  });
}
