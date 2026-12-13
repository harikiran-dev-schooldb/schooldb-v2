import { apiHandler } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { ApiResponse } from "@/lib/response";
import { prisma } from "@/lib/prisma";
import { receiptIdentity } from "@/features/fee-payments/receipt-context";

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  _req: Request,
  { params }: Params,
) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.FEE_READ);

    const { id } = await params;

    const payment =
      await prisma.feePayment.findFirst({
        where: {
          id,
          schoolId: tenant.schoolId,
        },

        include: {
          school: true,

          studentEnrollment: {
            include: {
              student: true,
              class: true,
              section: true,
              academicYear: true,
            },
          },

          allocations: {
            include: {
              studentFeeInstallment: {
                include: {
                  studentFeeItem: {
                    include: {
                      feeCategory: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

    if (!payment) {
      return ApiResponse.error(
        "Payment not found.",
        404,
      );
    }

    const e = payment.studentEnrollment;
    const identity = receiptIdentity(payment.receiptContext, { admissionNo: e.student.archivedAdmissionNo ?? e.student.admissionNo, studentName: e.student.fullName, className: e.class.name, sectionName: e.section.name, academicYearName: e.academicYear.name });
    return ApiResponse.success({
      identitySource: identity.source,
      id: payment.id,
      receiptNo: payment.receiptNo,

      paymentDate:
        payment.paymentDate,

      amount: Number(payment.amount),

      paymentMode:
        payment.paymentMode,

      referenceNo:
        payment.referenceNo,

      remarks:
        payment.remarks,

      status:
        payment.status,

      school: {
        id: payment.school.id,
        name: payment.school.name,
      },

      student: {
        id:
          payment.studentEnrollment
            .student.id,

        fullName:
          identity.studentName,

        admissionNo:
          identity.admissionNo,

        class:
          identity.className,

        section:
          identity.sectionName,

        academicYear:
          identity.academicYearName,
      },

      allocations:
        payment.allocations.map(
          (allocation) => ({
            installmentId:
              allocation
                .studentFeeInstallment.id,

            installmentName:
              allocation
                .studentFeeInstallment
                .name,

            feeCategory:
              allocation
                .studentFeeInstallment
                .studentFeeItem
                .feeCategory.name,

            amount:
              Number(
                allocation.amount,
              ),
          }),
        ),
    });
  });
}
