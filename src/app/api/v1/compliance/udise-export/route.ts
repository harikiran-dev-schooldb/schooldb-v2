import { buildUdiseExport } from "@/features/compliance/service";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
  const csv = await buildUdiseExport(actor.schoolId);
  await recordAuditLog({
    actor,
    module: "STUDENT_RECORDS",
    action: "EXPORT",
    entityType: "UDISE_READINESS_EXPORT",
    entityId: actor.schoolId,
    summary: "Exported the UDISE and APAAR readiness register.",
  });
  const date = new Date().toISOString().slice(0, 10);
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="udise-readiness-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
