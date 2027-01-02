import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { z } from "zod";
import { financeGovernance } from "@/features/finance-governance/service";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"]);
    const { id } = await params;
    const { concession } = z.object({ concession: z.coerce.number().finite().min(0) }).parse(await req.json());
    const result = await financeGovernance.submitConcession(actor, id, concession);
    return result.pending
      ? ApiResponse.success({ approvalRequired: true, requestId: result.request.id }, "Concession submitted for independent approval.", 202)
      : ApiResponse.success(result.installment, "Concession updated successfully.");
  });
}
