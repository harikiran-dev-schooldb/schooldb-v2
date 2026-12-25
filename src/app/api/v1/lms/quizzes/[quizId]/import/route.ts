import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { parseMcqFile } from "@/features/lms/lib/mcq-parser";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { createLmsQuizQuestionSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ quizId: string }> };

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const bulkQuestionsSchema = z.object({
  questions: z.array(createLmsQuizQuestionSchema).min(1).max(250),
});

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;

    const existing = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!existing) throw new ApiError(404, "Online exam not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES) {
      throw new ApiError(413, "File is too large. Maximum allowed size is 10 MB.");
    }

    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      const parsed = bulkQuestionsSchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          parsed.error.issues[0]?.message ?? "Invalid questions payload.",
        );
      }
      const created = await lmsService.importQuizQuestions(
        tenant.schoolId,
        quizId,
        parsed.data.questions,
      );
      await recordAuditLog({
        actor: tenant,
        module: "LMS",
        action: "CREATE",
        entityType: "LMS_QUIZ_QUESTION",
        entityId: quizId,
        summary: `Imported ${created.length} generated MCQ(s) into online exam "${existing.title}".`,
      });
      return ApiResponse.success(
        {
          importedCount: created.length,
          skippedCount: 0,
          warnings: [],
          questions: created,
        },
        `Added ${created.length} question${created.length === 1 ? "" : "s"} to exam.`,
        201,
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new ApiError(400, "Please upload a PDF, DOCX, TXT, CSV, or XLSX file.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ApiError(400, "File is too large. Maximum allowed size is 10 MB.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { questions, warnings } = await parseMcqFile(
      buffer,
      file.name,
      file.type || "",
    );

    if (questions.length === 0) {
      throw new ApiError(
        400,
        warnings[0] ||
          "No valid MCQs were detected in the uploaded file. Format questions as Q1. ... A) ... B) ... Answer: B, or use a CSV/XLSX template.",
      );
    }

    const created = await lmsService.importQuizQuestions(
      tenant.schoolId,
      quizId,
      questions,
    );

    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_QUIZ_QUESTION",
      entityId: quizId,
      summary: `Imported ${created.length} MCQ(s) into online exam "${existing.title}" from "${file.name}".`,
    });

    return ApiResponse.success(
      {
        importedCount: created.length,
        skippedCount: warnings.length,
        warnings: warnings.slice(0, 10),
        questions: created,
      },
      `Imported ${created.length} question${created.length === 1 ? "" : "s"} from ${file.name}.`,
      201,
    );
  });
}
