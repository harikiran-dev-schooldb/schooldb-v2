import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";
import { accountProvisioningOverview, processAccountProvisioning, queueMissingAccounts, retryAccountProvisioning } from "@/features/auth/account-provision-queue";

export const maxDuration = 60;
async function admin() {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403, "Administrator required.");
  return actor;
}
export async function GET() {
  return apiHandler(async () => {
    const actor = await admin();
    return ApiResponse.success(await accountProvisioningOverview(actor.schoolId));
  });
}
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("PROCESS") }),
  z.object({ action: z.literal("REPAIR") }),
  z.object({ action: z.literal("RETRY"), id: z.string().min(1).max(100) }),
]);
export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await admin();
    const body = input.parse(await request.json());
    if (body.action === "REPAIR") {
      const queued = await queueMissingAccounts(actor.schoolId, actor.userId);
      await recordAuditLog({ actor, module: "SYSTEM", action: "UPDATE", entityType: "ACCOUNT_PROVISIONING", summary: "Queued missing login accounts.", metadata: { count: queued.count } });
    } else if (body.action === "RETRY") {
      const updated = await retryAccountProvisioning(actor.schoolId, body.id, actor.userId);
      if (!updated.count) throw new ApiError(409, "Account is not eligible for retry.");
      await recordAuditLog({ actor, module: "SYSTEM", action: "UPDATE", entityType: "ACCOUNT_PROVISIONING", entityId: body.id, summary: "Requested account provisioning retry." });
    }
    await processAccountProvisioning(actor.schoolId);
    return ApiResponse.success(await accountProvisioningOverview(actor.schoolId));
  });
}
