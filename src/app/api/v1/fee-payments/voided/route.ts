import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { apiHandler } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { ApiResponse } from "@/lib/response";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.FEE_READ);

    const { searchParams } = new URL(req.url);

    const search =
      searchParams.get("search")?.trim() || undefined;
    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      searchParams.get("academicYearId"),
    );

    const payments =
      await prisma.feePayment.findMany({
        where: {
          schoolId: tenant.schoolId,

          status: "VOID",

          ...(academicYearId
            ? { studentEnrollment: { academicYearId } }
            : {}),

          ...(search
            ? {
                OR: [
                  {
                    receiptNo: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },

                  {
                    studentEnrollment: {
                      student: {
                        fullName: {
                          contains: search,
                          mode: "insensitive",
                        },
                      },
                    },
                  },

                  {
                    studentEnrollment: {
                      student: {
                        admissionNo: {
                          contains: search,
                          mode: "insensitive",
                        },
                      },
                    },
                  },
                ],
              }
            : {}),
        },

        orderBy: {
          voidedAt: "desc",
        },

        take: 500,

        select: {
          id: true,
          receiptNo: true,
          paymentDate: true,
          voidedAt: true,
          voidReason: true,
          amount: true,
          paymentMode: true,
          referenceNo: true,
          studentEnrollment: {
            select: {
              student: {
                select: { id: true, fullName: true, admissionNo: true },
              },
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
          _count: {
            select: { allocations: true },
          },
        },
      });

    const rows = payments.map((payment) => ({
      id: payment.id,

      receiptNo: payment.receiptNo,

      paymentDate: payment.paymentDate,

      voidedAt: payment.voidedAt,

      voidReason: payment.voidReason,

      amount: Number(payment.amount),

      paymentMode: payment.paymentMode,

      referenceNo: payment.referenceNo,

      student: {
        id: payment.studentEnrollment.student.id,

        fullName:
          payment.studentEnrollment.student.fullName,

        admissionNo:
          payment.studentEnrollment.student.admissionNo,

        class:
          payment.studentEnrollment.class.name,

        section:
          payment.studentEnrollment.section.name,
      },

      allocationCount:
        payment._count.allocations,
    }));

    const totalVoidedAmount =
      rows.reduce(
        (sum, payment) => sum + payment.amount,
        0,
      );

    return ApiResponse.success({
      rows,

      summary: {
        paymentCount: rows.length,
        totalVoidedAmount,
      },
    });
  });
}
