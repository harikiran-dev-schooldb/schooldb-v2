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

function readProfileField(profile: unknown, key: string): string | null {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return null;
  }
  const value = (profile as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function GET(_req: Request, { params }: Params) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.FEE_READ);

    const { id } = await params;

    const payment = await prisma.feePayment.findFirst({
      where: {
        id,
        schoolId: tenant.schoolId,
      },

      include: {
        school: {
          include: {
            administrationProfile: true,
          },
        },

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
                    studentFee: {
                      include: {
                        feePlan: {
                          select: { name: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: [
            { studentFeeInstallment: { sequence: "asc" } },
            { studentFeeInstallment: { name: "asc" } },
            { createdAt: "asc" },
          ],
        },
      },
    });

    if (!payment) {
      return ApiResponse.error("Payment not found.", 404);
    }

    const e = payment.studentEnrollment;
    const identity = receiptIdentity(payment.receiptContext, {
      admissionNo: e.student.archivedAdmissionNo ?? e.student.admissionNo,
      studentName: e.student.fullName,
      className: e.class.name,
      sectionName: e.section.name,
      academicYearName: e.academicYear.name,
    });

    const profile = payment.school.administrationProfile?.profile;
    const addressParts = [
      readProfileField(profile, "addressLine1"),
      readProfileField(profile, "addressLine2"),
      readProfileField(profile, "city"),
      readProfileField(profile, "district"),
      readProfileField(profile, "state"),
      readProfileField(profile, "postalCode"),
    ].filter(Boolean);

    const allocations = payment.allocations.map((allocation) => {
      const inst = allocation.studentFeeInstallment;
      const payableAmount = Number(inst.payableAmount);
      const paidAmount = Number(inst.paidAmount);
      return {
        installmentId: inst.id,
        installmentName: inst.name,
        sequence: inst.sequence,
        dueDate: inst.dueDate,
        feeCategory: inst.studentFeeItem.feeCategory.name,
        feePlanName: inst.studentFeeItem.studentFee.feePlan.name,
        amount: Number(allocation.amount),
        termPayable: payableAmount,
        termPaid: paidAmount,
        termBalance: Math.max(0, payableAmount - paidAmount),
        termStatus: inst.status,
      };
    });

    const remainingOnAllocatedItems = allocations.reduce(
      (sum, item) => sum + item.termBalance,
      0,
    );

    const schoolLogoUrl = payment.school.logo
      ? `/api/v1/public/schools/${encodeURIComponent(payment.school.slug)}/logo?v=${payment.school.updatedAt.getTime()}`
      : null;

    return ApiResponse.success({
      identitySource: identity.source,
      id: payment.id,
      receiptNo: payment.receiptNo,
      paymentDate: payment.paymentDate,
      recordedAt: payment.createdAt,
      amount: Number(payment.amount),
      paymentMode: payment.paymentMode,
      referenceNo: payment.referenceNo,
      remarks: payment.remarks,
      status: payment.status,
      voidReason: payment.voidReason,
      voidedAt: payment.voidedAt,
      remainingOnAllocatedItems,

      school: {
        id: payment.school.id,
        name: payment.school.name,
        slug: payment.school.slug,
        logoUrl: schoolLogoUrl,
        address: addressParts.length ? addressParts.join(", ") : null,
        phone: readProfileField(profile, "phone"),
        email: readProfileField(profile, "email"),
        website: readProfileField(profile, "website"),
        affiliationNumber: readProfileField(profile, "affiliationNumber"),
        udiseCode: readProfileField(profile, "udiseCode"),
        motto: readProfileField(profile, "motto"),
        signatoryName: readProfileField(profile, "signatoryName"),
        signatoryTitle: readProfileField(profile, "signatoryTitle"),
      },

      student: {
        id: e.student.id,
        fullName: identity.studentName,
        admissionNo: identity.admissionNo,
        class: identity.className,
        section: identity.sectionName,
        rollNo: e.rollNo,
        academicYear: identity.academicYearName,
      },

      allocations,
    });
  });
}
