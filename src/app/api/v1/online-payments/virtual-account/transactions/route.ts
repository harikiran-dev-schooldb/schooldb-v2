import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { virtualAccountService } from "@/features/online-payments/services/virtual-account.service";

const manualCreditSchema = z.object({
  studentId: z.string().min(1),
  utr: z.string().trim().min(6).max(80),
  amount: z.coerce.number().positive(),
  paymentMode: z.enum(["UPI", "NEFT", "IMPS", "RTGS"]).default("NEFT"),
  payerName: z.string().trim().max(120).optional(),
});

export async function GET() {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const transactions = await prisma.virtualAccountTransaction.findMany({
      where: { schoolId: tenant.schoolId },
      orderBy: [{ receivedAt: "desc" }],
      take: 40,
      include: {
        virtualAccount: {
          select: {
            accountNumber: true,
            virtualUpiId: true,
            student: { select: { fullName: true, admissionNo: true } },
          },
        },
        feePayment: { select: { id: true, receiptNo: true } },
      },
    });
    return ApiResponse.success(transactions);
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = await req.json().catch(() => ({}));
    const parsed = manualCreditSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid credit entry.");
    }

    const account = await virtualAccountService.getOrProvisionStudentVirtualAccount(
      tenant.schoolId,
      parsed.data.studentId,
    );
    if (!account) {
      throw new ApiError(409, "Enable Virtual Accounts in Settings first.");
    }

    const result = await virtualAccountService.reconcileIncomingCredit({
      schoolId: tenant.schoolId,
      accountNumber: account.accountNumber,
      utr: parsed.data.utr,
      amount: parsed.data.amount,
      paymentMode: parsed.data.paymentMode,
      payerName: parsed.data.payerName,
    });

    await recordAuditLog({
      actor: tenant,
      module: "FEES",
      action: "CREATE",
      entityType: "VIRTUAL_ACCOUNT_CREDIT",
      entityId: result.transaction.id,
      summary: `Reconciled ${parsed.data.paymentMode} ₹${parsed.data.amount} (UTR ${parsed.data.utr}) for ${account.accountNumber}.`,
    });

    return ApiResponse.success(result, "Virtual account credit reconciled.", 201);
  });
}
