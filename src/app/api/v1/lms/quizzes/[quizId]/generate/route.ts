import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { ApiResponse } from "@/lib/response";
import {
  McqGeneratorError,
  extractStudyTextFromFile,
  generateMcqsWithAi,
} from "@/features/lms/lib/mcq-generator";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ quizId: string }> };

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const optionsSchema = z.object({
  topic: z.string().trim().max(500).optional(),
  lessonId: z.string().trim().optional(),
  sourceText: z.string().trim().max(30_000).optional(),
  count: z.coerce.number().int().min(1).max(30).default(10),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  questionType: z
    .enum(["SINGLE_CHOICE", "TRUE_FALSE", "MIXED"])
    .default("SINGLE_CHOICE"),
  marksPerQuestion: z.coerce.number().int().min(1).max(100).default(1),
  save: z.boolean().default(false),
});

export const runtime = "nodejs";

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

    const limit = await consumeRateLimit(
      "lms-mcq-generate",
      `${tenant.schoolId}:${tenant.userId}`,
      8,
      60_000,
    );
    if (!limit.allowed) {
      throw new ApiError(429, "Please wait a moment before generating more MCQs.");
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES) {
      throw new ApiError(
        413,
        "Upload is too large. Maximum allowed size is 10 MB.",
      );
    }

    const contentType = req.headers.get("content-type") ?? "";
    let rawParams: Record<string, unknown> = {};
    let fileText = "";

    if (contentType.includes("multipart/form-data")) {
      let formData: FormData;
      try {
        formData = await req.formData();
      } catch {
        throw new ApiError(
          413,
          "Could not read upload. Ensure the file is under 10 MB and try again.",
        );
      }
      const file = formData.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_UPLOAD_BYTES) {
          throw new ApiError(400, "File is too large. Maximum allowed size is 10 MB.");
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        try {
          fileText = extractStudyTextFromFile(buffer, file.name, file.type || "");
        } catch (err) {
          if (err instanceof McqGeneratorError) {
            throw new ApiError(err.status, err.message);
          }
          throw err;
        }
        if (!fileText) {
          throw new ApiError(
            400,
            "Could not extract readable text from the uploaded file. Try a DOCX, TXT, or text-based PDF.",
          );
        }
      }
      rawParams = {
        topic: formData.get("topic") ?? undefined,
        lessonId: formData.get("lessonId") ?? undefined,
        sourceText: formData.get("sourceText") ?? undefined,
        count: formData.get("count") ?? 10,
        difficulty: formData.get("difficulty") ?? "MEDIUM",
        questionType: formData.get("questionType") ?? "SINGLE_CHOICE",
        marksPerQuestion: formData.get("marksPerQuestion") ?? 1,
        save: formData.get("save") === "true",
      };
    } else {
      rawParams = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    }

    const parsed = optionsSchema.safeParse(rawParams);
    if (!parsed.success) {
      throw new ApiError(
        400,
        parsed.error.issues[0]?.message ?? "Invalid generation options.",
      );
    }

    const { topic, lessonId, sourceText, count, difficulty, questionType, marksPerQuestion, save } =
      parsed.data;

    let lessonText = "";
    if (lessonId) {
      const lesson = await lmsRepository.findLessonById(tenant.schoolId, lessonId);
      if (!lesson || lesson.module.courseId !== existing.courseId) {
        throw new ApiError(404, "Selected lesson not found in this course.");
      }
      lessonText = [lesson.title, lesson.content]
        .filter(Boolean)
        .join("\n\n");
    }

    const combinedSource = [lessonText, fileText, sourceText]
      .filter(Boolean)
      .join("\n\n");

    try {
      const { questions, provider } = await generateMcqsWithAi({
        topic,
        sourceText: combinedSource,
        count,
        difficulty,
        questionType,
        marksPerQuestion,
      });

      if (save) {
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
          summary: `Generated (${provider}) and imported ${created.length} MCQ(s) into "${existing.title}".`,
        });
        return ApiResponse.success(
          { questions: created, savedCount: created.length, provider },
          `Generated and added ${created.length} question(s).`,
          201,
        );
      }

      return ApiResponse.success(
        { questions, provider },
        `Generated ${questions.length} MCQ(s) for review (${provider === "offline" ? "offline mode" : provider}).`,
      );
    } catch (err) {
      if (err instanceof McqGeneratorError) {
        throw new ApiError(err.status, err.message);
      }
      throw err;
    }
  });
}
