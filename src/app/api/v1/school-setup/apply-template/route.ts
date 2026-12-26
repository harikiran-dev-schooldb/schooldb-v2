import { z } from "zod";

import { applyBoardTemplate } from "@/features/school-setup/apply-board-template";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  schoolSlug: z.string().trim().min(1).max(120),
  templateKey: z.enum(["CBSE", "ICSE", "STATE_BOARD"]),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const input = schema.parse(await request.json());
    const membership = await requireRole(
      ["SUPER_ADMIN", "SCHOOL_ADMIN"],
      input.schoolSlug,
    );

    const result = await applyBoardTemplate(membership.schoolId, input.templateKey);

    await recordAuditLog({
      actor: membership,
      module: "ACADEMICS",
      action: "CREATE",
      entityType: "BOARD_STARTER_TEMPLATE",
      entityId: input.templateKey,
      summary: `Applied ${result.templateName} starter template (${result.classesCreated} classes, ${result.sectionsCreated} sections, ${result.subjectsCreated} subjects, ${result.periodsCreated} periods, ${result.feeCategoriesCreated} fee categories created).`,
    });

    return ApiResponse.success(
      result,
      `${result.templateName} starter template applied.`,
      200,
    );
  });
}
