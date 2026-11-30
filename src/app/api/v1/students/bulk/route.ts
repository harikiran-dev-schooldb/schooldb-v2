import { after } from "next/server";
import { processAccountProvisioning } from "@/features/auth/account-provision-queue";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { studentBulkService } from "@/features/students/services/student-bulk.service";

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = await req.json();

    if (body.mode === "UPDATE") {
      const result = await studentBulkService.updateFields(
        tenant.schoolId,
        body,
        tenant.userId,
      );

      return ApiResponse.success(result, "Bulk student update processed.");
    }

    const result = await studentBulkService.import(
      tenant.schoolId,
      body,
      tenant.userId,
    );

    if (result.created > 0) after(async () => { await processAccountProvisioning(tenant.schoolId).catch(console.error); });
    return ApiResponse.success(result, "Bulk student import processed; login setup queued.");
  });
}

export const maxDuration = 60;
