import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { z } from "zod";
import { financeGovernance } from "@/features/finance-governance/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"]);
    const { id } = await params;
    const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(await req.json());
    const request = await financeGovernance.submitPayment(actor, id, reason);
    return ApiResponse.success({ approvalRequired: true, requestId: request.id }, "Payment adjustment submitted for independent approval.", 202);
  });
}
