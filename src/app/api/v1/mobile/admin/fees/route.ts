import { getFeeDashboard } from "@/features/fees/services/fee-dashboard.service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

const MODE_LABELS: Record<string, string> = {
  UPI: "UPI",
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
  DD: "Demand Draft",
};

function formatModeLabel(mode: string) {
  return MODE_LABELS[mode] ?? mode.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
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
      return ApiResponse.error("You do not have permission to view fees.", 403);
    }

    const schoolId = membership.schoolId;
    const { searchParams } = new URL(request.url);
    const requestedYearId = searchParams.get("academicYearId")?.trim() || null;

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

    if (!selectedYear) {
      return ApiResponse.success({
        academicYearId: null,
        academicYearName: null,
        academicYears: [],
        summary: null,
        studentHealth: null,
        collection: null,
        ageing: null,
        paymentModes: [],
        recentPayments: [],
      });
    }

    const feeData = await getFeeDashboard(schoolId, selectedYear.id);

    const totalModeAmount = Object.values(feeData.paymentModes).reduce(
      (acc, entry) => acc + entry.amount,
      0,
    );

    const paymentModes = Object.entries(feeData.paymentModes)
      .filter(([, entry]) => entry.amount > 0 || entry.count > 0)
      .map(([mode, entry]) => ({
        mode,
        label: formatModeLabel(mode),
        amount: entry.amount,
        count: entry.count,
        share: totalModeAmount > 0 ? Math.round((entry.amount / totalModeAmount) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const ageingBuckets = [
      feeData.ageing.current,
      feeData.ageing.days31To60,
      feeData.ageing.days61To90,
      feeData.ageing.over90,
    ];
    const totalOverdueAmount = ageingBuckets.reduce((sum, b) => sum + b.amount, 0);
    const totalOverdueCount = ageingBuckets.reduce((sum, b) => sum + b.count, 0);

    const recentPayments = feeData.recentPayments.slice(0, 5).map((payment) => ({
      id: payment.id,
      receiptNo: payment.receiptNo,
      paymentDate: payment.paymentDate.toISOString(),
      amount: Number(payment.amount ?? 0),
      paymentMode: payment.paymentMode,
      paymentModeLabel: formatModeLabel(payment.paymentMode),
      studentName: payment.studentEnrollment?.student?.fullName ?? "Student",
      admissionNo: payment.studentEnrollment?.student?.admissionNo ?? "",
      className: payment.studentEnrollment?.class?.name ?? "",
      sectionName: payment.studentEnrollment?.section?.name ?? "",
    }));

    return ApiResponse.success({
      academicYearId: selectedYear.id,
      academicYearName: selectedYear.name,
      academicYears,
      summary: feeData.summary,
      studentHealth: feeData.studentHealth,
      collection: feeData.collection,
      ageing: {
        ...feeData.ageing,
        totalOverdueAmount,
        totalOverdueCount,
      },
      paymentModes,
      recentPayments,
    });
  });
}
