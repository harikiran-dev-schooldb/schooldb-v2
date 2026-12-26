import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";

type Context = { params: Promise<{ quizId: string }> };

const syncSchema = z.object({
  examScheduleId: z.string().min(1, "Select an exam schedule."),
});

export async function GET(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;
    const quiz = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!quiz) throw new ApiError(404, "Online exam not found.");

    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        quiz.course.classId,
        quiz.course.sectionId || undefined,
      );
    }

    const schedules = await prisma.examSchedule.findMany({
      where: {
        schoolId: tenant.schoolId,
        classId: quiz.course.classId,
        ...(quiz.course.sectionId ? { OR: [{ sectionId: null }, { sectionId: quiz.course.sectionId }] } : {}),
      },
      orderBy: [{ examDate: "desc" }],
      take: 40,
      select: {
        id: true,
        examDate: true,
        maxMarks: true,
        exam: { select: { name: true } },
        subject: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    return ApiResponse.success(
      schedules.map((s) => ({
        id: s.id,
        label: `${s.exam.name} · ${s.subject.name}${s.section ? ` (${s.section.name})` : ""} · Max ${Number(s.maxMarks)}`,
        maxMarks: Number(s.maxMarks),
      })),
    );
  });
}

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid exam schedule.");
    }

    const quiz = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!quiz) throw new ApiError(404, "Online exam not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        quiz.course.classId,
        quiz.course.sectionId || undefined,
      );
    }

    const schedule = await prisma.examSchedule.findFirst({
      where: { id: parsed.data.examScheduleId, schoolId: tenant.schoolId },
      select: {
        id: true,
        classId: true,
        sectionId: true,
        maxMarks: true,
        exam: { select: { academicYearId: true, name: true } },
        subject: { select: { name: true } },
      },
    });
    if (!schedule || schedule.classId !== quiz.course.classId) {
      throw new ApiError(404, "Matching exam schedule not found for this class.");
    }

    const attempts = await prisma.lmsQuizAttempt.findMany({
      where: { schoolId: tenant.schoolId, quizId, status: "SUBMITTED" },
      select: { studentId: true, percentage: true },
    });

    const bestByStudent = new Map<string, number>();
    for (const a of attempts) {
      const prev = bestByStudent.get(a.studentId);
      if (prev === undefined || a.percentage > prev) {
        bestByStudent.set(a.studentId, a.percentage);
      }
    }

    const enrollments = await prisma.studentEnrollment.findMany({
      where: {
        schoolId: tenant.schoolId,
        academicYearId: schedule.exam.academicYearId,
        classId: schedule.classId,
        ...(schedule.sectionId ? { sectionId: schedule.sectionId } : {}),
        studentId: { in: [...bestByStudent.keys()] },
        active: true,
      },
      select: { id: true, studentId: true },
    });

    const maxMarks = Number(schedule.maxMarks);
    let syncedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const enr of enrollments) {
        const pct = bestByStudent.get(enr.studentId);
        if (pct === undefined) continue;
        const scaled = Math.round((pct / 100) * maxMarks * 100) / 100;
        await tx.studentExamMark.upsert({
          where: {
            examScheduleId_studentEnrollmentId: {
              examScheduleId: schedule.id,
              studentEnrollmentId: enr.id,
            },
          },
          create: {
            schoolId: tenant.schoolId,
            examScheduleId: schedule.id,
            studentEnrollmentId: enr.id,
            marksObtained: scaled,
            status: "PRESENT",
            remarks: `Synced from LMS exam: ${quiz.title}`,
          },
          update: {
            marksObtained: scaled,
            status: "PRESENT",
            remarks: `Synced from LMS exam: ${quiz.title}`,
          },
        });
        syncedCount++;
      }
    });

    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_QUIZ_GRADEBOOK_SYNC",
      entityId: quizId,
      summary: `Synced ${syncedCount} student mark(s) from "${quiz.title}" to ${schedule.exam.name} (${schedule.subject.name}).`,
    });

    return ApiResponse.success(
      { syncedCount },
      `Synced ${syncedCount} student mark${syncedCount === 1 ? "" : "s"} to ${schedule.exam.name}.`,
    );
  });
}
