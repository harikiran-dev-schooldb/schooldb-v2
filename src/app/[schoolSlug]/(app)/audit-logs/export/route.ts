import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { contactAccessPreviewEnabled } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { auditWhere, type AuditFilters } from "@/lib/audit-filters";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import { auditChange } from "@/lib/audit-review";
import { createSchoolReportWorkbook, reportDateRange } from "@/lib/reports/excel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ schoolSlug: string }> }) {
  return apiHandler(async () => {
    const { schoolSlug } = await params;
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403, "Administrator required.");
    if (contactAccessPreviewEnabled(actor.schoolId)) throw new ApiError(403, "Historical audit exports are unavailable during the contact privacy preview.");
    const query = new URL(request.url).searchParams;
    const filters: AuditFilters = {};
    for (const key of ["q", "actor", "actorId", "role", "module", "action", "from", "to", "sensitive"] as const) {
      filters[key] = query.get(key) ?? undefined;
    }
    const rows = await prisma.auditLog.findMany({
      where: auditWhere(actor.schoolId, filters),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5001,
      select: { actorName: true, actorRole: true, module: true, action: true, summary: true, entityType: true, entityId: true, metadata: true, createdAt: true },
    });
    if (rows.length > 5000) throw new ApiError(400, "Narrow the date range or staff filters to export at most 5,000 records.");
    const workbook = await createSchoolReportWorkbook({
      schoolName: actor.school.name,
      reportName: "Staff activity and audit",
      periodLabel: reportDateRange(filters.from, filters.to) + " · IST",
      sheetName: "Audit history", rows, auditActor: actor,
      columns: [
        { header: "Date / time (IST)", key: "date", width: 26, value: row => formatSchoolDateTimeMedium(row.createdAt) },
        { header: "Actor", key: "actor", width: 28, value: row => row.actorName },
        { header: "Role", key: "role", value: row => row.actorRole },
        { header: "Module", key: "module", value: row => row.module },
        { header: "Action", key: "action", width: 25, value: row => row.action },
        { header: "Summary", key: "summary", width: 70, value: row => row.summary },
        { header: "Record type", key: "entity", width: 28, value: row => row.entityType },
        { header: "Reference", key: "reference", width: 32, value: row => row.entityId },
        { header: "Before", key: "before", value: row => auditChange(row.entityType, row.metadata)?.before },
        { header: "After", key: "after", value: row => auditChange(row.entityType, row.metadata)?.after },
      ],
    });
    const buffer = await workbook.xlsx.writeBuffer();
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="schooldb-staff-audit.xlsx"',
        "Cache-Control": "private, no-store",
      },
    });
  });
}
