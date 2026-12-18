import type { Prisma } from "@/generated/prisma/client";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

const PAGE_SIZE = 25;
const VALID_FILTERS = new Set(["ALL", "OVERDUE", "PARTIAL"]);
const VALID_VIEWS = new Set(["STUDENT", "INSTALLMENT"]);

function indiaTodayUtcStart() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return new Date(Date.UTC(year, month - 1, day));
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
      return ApiResponse.error("You do not have permission to view outstanding fees.", 403);
    }

    const schoolId = membership.schoolId;
    const { searchParams } = new URL(request.url);
    const requestedYearId = searchParams.get("academicYearId")?.trim() || null;
    const rawFilter = (searchParams.get("filter") ?? "ALL").toUpperCase();
    const filter = VALID_FILTERS.has(rawFilter) ? rawFilter : "ALL";
    const rawView = (searchParams.get("view") ?? "STUDENT").toUpperCase();
    const view = VALID_VIEWS.has(rawView) ? rawView : "STUDENT";
    const classId = (searchParams.get("classId") ?? "").trim();
    const query = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(1000, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1));

    const [academicYears, classes] = await Promise.all([
      prisma.academicYear.findMany({
        where: { schoolId },
        orderBy: [{ active: "desc" }, { startDate: "desc" }],
        select: { id: true, name: true, active: true },
      }),
      prisma.class.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
    ]);

    const selectedYear =
      (requestedYearId ? academicYears.find((y) => y.id === requestedYearId) : null) ??
      academicYears.find((y) => y.active) ??
      academicYears[0] ??
      null;

    const feeYearId = selectedYear?.id;
    const today = indiaTodayUtcStart();
    const text = query ? { contains: query, mode: "insensitive" as const } : undefined;

    const studentFeeWhere: Prisma.StudentFeeWhereInput = {
      schoolId,
      active: true,
      ...(feeYearId ? { feePlan: { academicYearId: feeYearId } } : {}),
      studentEnrollment: {
        ...(classId ? { classId } : {}),
        student: { status: { in: ["ACTIVE", "ALUMNI"] } },
      },
    };

    const where: Prisma.StudentFeeInstallmentWhereInput = {
      status: filter === "PARTIAL" ? "PARTIAL" : { in: ["PENDING", "PARTIAL"] },
      ...(filter === "OVERDUE" ? { dueDate: { lt: today } } : {}),
      studentFeeItem: { studentFee: studentFeeWhere },
      ...(text
        ? {
            OR: [
              { name: text },
              {
                studentFeeItem: {
                  studentFee: {
                    studentEnrollment: {
                      student: { OR: [{ fullName: text }, { admissionNo: text }] },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const installments = await prisma.studentFeeInstallment.findMany({
      where,
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        dueDate: true,
        status: true,
        payableAmount: true,
        paidAmount: true,
        studentFeeItem: {
          select: {
            feeCategory: { select: { name: true } },
            studentFee: {
              select: {
                studentEnrollment: {
                  select: {
                    student: { select: { id: true, fullName: true, admissionNo: true } },
                    class: { select: { id: true, name: true } },
                    section: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    let totalOutstanding = 0;
    let overdueOutstanding = 0;
    let overdueCount = 0;

    type StudentGroup = {
      studentId: string;
      studentName: string;
      admissionNo: string;
      className: string;
      sectionName: string;
      totalOutstanding: number;
      overdueAmount: number;
      installmentCount: number;
      overdueCount: number;
      earliestDueDate: string;
      maxOverdueDays: number;
      hasPartial: boolean;
      installments: Array<{
        id: string;
        name: string;
        categoryName: string;
        dueDate: string;
        outstanding: number;
        status: string;
        overdueDays: number;
      }>;
    };

    const studentMap = new Map<string, StudentGroup>();
    const flatInstallments: Array<{
      id: string;
      studentId: string;
      studentName: string;
      admissionNo: string;
      className: string;
      sectionName: string;
      installmentName: string;
      categoryName: string;
      dueDate: string;
      payableAmount: number;
      paidAmount: number;
      outstanding: number;
      status: string;
      overdueDays: number;
    }> = [];

    for (const inst of installments) {
      const payableAmount = Number(inst.payableAmount ?? 0);
      const paidAmount = Number(inst.paidAmount ?? 0);
      const outstanding = Math.max(0, payableAmount - paidAmount);
      if (outstanding <= 0) continue;

      const overdueDays =
        inst.dueDate < today
          ? Math.max(1, Math.floor((today.getTime() - inst.dueDate.getTime()) / 86_400_000))
          : 0;

      totalOutstanding += outstanding;
      if (overdueDays > 0) {
        overdueOutstanding += outstanding;
        overdueCount += 1;
      }

      const enrollment = inst.studentFeeItem.studentFee.studentEnrollment;
      const studentId = enrollment.student.id;
      const studentName = enrollment.student.fullName || enrollment.student.admissionNo;
      const admissionNo = enrollment.student.admissionNo;
      const className = enrollment.class.name;
      const sectionName = enrollment.section.name;
      const categoryName = inst.studentFeeItem.feeCategory?.name ?? "";
      const dueDateIso = inst.dueDate.toISOString().slice(0, 10);

      flatInstallments.push({
        id: inst.id,
        studentId,
        studentName,
        admissionNo,
        className,
        sectionName,
        installmentName: inst.name,
        categoryName,
        dueDate: dueDateIso,
        payableAmount,
        paidAmount,
        outstanding,
        status: inst.status,
        overdueDays,
      });

      const existing = studentMap.get(studentId);
      if (existing) {
        existing.totalOutstanding += outstanding;
        existing.installmentCount += 1;
        if (overdueDays > 0) {
          existing.overdueAmount += outstanding;
          existing.overdueCount += 1;
          if (overdueDays > existing.maxOverdueDays) existing.maxOverdueDays = overdueDays;
        }
        if (dueDateIso < existing.earliestDueDate) existing.earliestDueDate = dueDateIso;
        if (inst.status === "PARTIAL") existing.hasPartial = true;
        existing.installments.push({
          id: inst.id,
          name: inst.name,
          categoryName,
          dueDate: dueDateIso,
          outstanding,
          status: inst.status,
          overdueDays,
        });
      } else {
        studentMap.set(studentId, {
          studentId,
          studentName,
          admissionNo,
          className,
          sectionName,
          totalOutstanding: outstanding,
          overdueAmount: overdueDays > 0 ? outstanding : 0,
          installmentCount: 1,
          overdueCount: overdueDays > 0 ? 1 : 0,
          earliestDueDate: dueDateIso,
          maxOverdueDays: overdueDays,
          hasPartial: inst.status === "PARTIAL",
          installments: [
            {
              id: inst.id,
              name: inst.name,
              categoryName,
              dueDate: dueDateIso,
              outstanding,
              status: inst.status,
              overdueDays,
            },
          ],
        });
      }
    }

    const groupedStudents = Array.from(studentMap.values()).sort(
      (a, b) =>
        b.overdueAmount - a.overdueAmount ||
        b.totalOutstanding - a.totalOutstanding ||
        a.studentName.localeCompare(b.studentName),
    );

    const skip = (page - 1) * PAGE_SIZE;
    const total = view === "STUDENT" ? groupedStudents.length : flatInstallments.length;

    return ApiResponse.success({
      academicYearId: feeYearId ?? null,
      academicYearName: selectedYear?.name ?? null,
      academicYears,
      classes,
      filter,
      view,
      page,
      pageSize: PAGE_SIZE,
      total,
      summary: {
        totalOutstanding,
        overdueOutstanding,
        installmentCount: flatInstallments.length,
        overdueCount,
        studentCount: groupedStudents.length,
      },
      students:
        view === "STUDENT"
          ? groupedStudents.slice(skip, skip + PAGE_SIZE).map((s) => ({
              ...s,
              installments: s.installments.slice(0, 3),
            }))
          : [],
      installments: view === "INSTALLMENT" ? flatInstallments.slice(skip, skip + PAGE_SIZE) : [],
    });
  });
}
