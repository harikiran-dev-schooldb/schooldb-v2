import { z } from "zod";
import { financeGovernance } from "@/features/finance-governance/service";
import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"]);
    const requests = await financeGovernance.list(actor);
    return ApiResponse.success({ requests });
  });
}

export async function PATCH(req: Request) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SCHOOL_ADMIN"]);
    const input = z.object({ enabled: z.boolean(), threshold: z.number().finite().min(0).max(9999999999.99), kind: z.enum(["CONCESSION", "EXPENSE", "EXPORT"]).default("CONCESSION") }).strict().parse(await req.json());
    return ApiResponse.success(await (input.kind === "EXPORT" ? financeGovernance.saveExportPolicy(actor, input.enabled) : input.kind === "EXPENSE" ? financeGovernance.saveExpensePolicy(actor, { enabled: input.enabled, threshold: input.threshold }) : financeGovernance.savePolicy(actor, { enabled: input.enabled, threshold: input.threshold })));
  });
}
