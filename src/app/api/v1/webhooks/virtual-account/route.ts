import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { virtualAccountService } from "@/features/online-payments/services/virtual-account.service";

const webhookSchema = z
  .object({
    schoolSlug: z.string().trim().min(1).optional(),
    accountNumber: z.string().trim().min(3).optional(),
    virtualUpiId: z.string().trim().min(3).optional(),
    utr: z.string().trim().min(6).max(80),
    amount: z.coerce.number().positive(),
    paymentMode: z.enum(["UPI", "NEFT", "IMPS", "RTGS"]).default("UPI"),
    payerName: z.string().trim().max(120).optional(),
    payerVpa: z.string().trim().max(120).optional(),
  })
  .refine(
    (d) => Boolean(d.accountNumber || d.virtualUpiId),
    "Provide accountNumber or virtualUpiId.",
  );

export async function POST(req: Request) {
  return apiHandler(async () => {
    const secret = process.env.VIRTUAL_ACCOUNT_WEBHOOK_SECRET;
    const provided = req.headers.get("x-virtual-account-secret");
    if (!secret || provided !== secret) {
      throw new ApiError(401, "Invalid virtual account webhook signature.");
    }

    const body = await req.json().catch(() => ({}));
    const parsed = webhookSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid webhook payload.");
    }

    const result = await virtualAccountService.reconcileIncomingCredit({
      ...parsed.data,
      rawPayload: body as Record<string, unknown>,
    });

    return ApiResponse.success(
      result,
      result.alreadyProcessed
        ? "Credit already processed."
        : "Virtual account credit recorded.",
    );
  });
}
