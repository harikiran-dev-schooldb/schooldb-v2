import { queueScheduledStudioReports } from "@/features/reports/studio-schedule";
import { cleanupExpiredReportExports, processPendingReportExports } from "@/features/reports/report-export.service";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const queued = await queueScheduledStudioReports();
  const processed = await processPendingReportExports(10);
  const expired = await cleanupExpiredReportExports();
  return Response.json({ ok: true, queued, processed, expired });
}
