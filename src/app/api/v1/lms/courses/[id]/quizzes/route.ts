import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { createLmsQuizSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    const body = await validateBody(req, createLmsQuizSchema);

    if (tenant.role === "TEACHER") {
      const course = await lmsService.getCourseDetail(tenant.schoolId, id);
      await requireTeacherClassSection(
        course.class.id,
        course.section?.id || undefined,
      );
    }

    const quiz = await lmsService.createQuiz(tenant.schoolId, id, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_QUIZ",
      entityId: quiz.id,
      summary: `Created LMS online exam "${quiz.title}".`,
    });
    return ApiResponse.success(quiz, "Online exam created.", 201);
  });
}
