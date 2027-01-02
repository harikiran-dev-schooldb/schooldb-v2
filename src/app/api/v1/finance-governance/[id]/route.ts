import { after } from "next/server";
import { processReportExportJob } from "@/features/reports/report-export.service";
import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { z } from "zod";
import { financeGovernance } from "@/features/finance-governance/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"]);
    const { id } = await params;
    const { decision } = z.object({ decision: z.enum(["APPROVED", "REJECTED", "CANCELLED"]) }).parse(await req.json());
    const result = await financeGovernance.decide(actor, id, decision);
    if (result.kind === "FINANCIAL_EXPORT" && decision === "APPROVED") after(() => processReportExportJob(result.entityId));
    return ApiResponse.success(result);
  });
}
