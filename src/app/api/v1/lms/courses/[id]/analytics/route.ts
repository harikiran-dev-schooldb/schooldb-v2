import { apiHandler } from "@/lib/api";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    const course = await lmsService.getCourseDetail(tenant.schoolId, id);

    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        course.class.id,
        course.section?.id || undefined,
      );
    }

    const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const assignmentIds = course.assignments.map((a) => a.id);
    const quizIds = course.quizzes.map((q) => q.id);

    const enrollments = await prisma.studentEnrollment.findMany({
      where: {
        schoolId: tenant.schoolId,
        classId: course.class.id,
        ...(course.section?.id ? { sectionId: course.section.id } : {}),
        ...(course.academicYear?.id ? { academicYearId: course.academicYear.id } : {}),
        active: true,
      },
      orderBy: [{ rollNo: "asc" }],
      select: {
        rollNo: true,
        student: {
          select: { id: true, admissionNo: true, fullName: true },
        },
      },
      take: 250,
    });

    const studentIds = enrollments.map((e) => e.student.id);

    const [progressRows, submissionRows, attemptRows] = await Promise.all([
      lessonIds.length && studentIds.length
        ? prisma.lmsLessonProgress.findMany({
            where: {
              schoolId: tenant.schoolId,
              lessonId: { in: lessonIds },
              studentId: { in: studentIds },
            },
            select: {
              studentId: true,
              lessonId: true,
              completed: true,
              watchPercent: true,
            },
          })
        : Promise.resolve([]),
      assignmentIds.length && studentIds.length
        ? prisma.lmsAssignmentSubmission.findMany({
            where: {
              schoolId: tenant.schoolId,
              assignmentId: { in: assignmentIds },
              studentId: { in: studentIds },
            },
            select: { studentId: true, assignmentId: true },
          })
        : Promise.resolve([]),
      quizIds.length && studentIds.length
        ? prisma.lmsQuizAttempt.findMany({
            where: {
              schoolId: tenant.schoolId,
              quizId: { in: quizIds },
              studentId: { in: studentIds },
              status: "SUBMITTED",
            },
            select: { studentId: true, quizId: true, percentage: true, passed: true },
          })
        : Promise.resolve([]),
    ]);

    const lessonsByStudent = new Map<string, Set<string>>();
    const startedByStudent = new Map<string, Set<string>>();
    const watchSumByStudent = new Map<string, number>();
    const lessonStats = new Map<
      string,
      { startedCount: number; completedCount: number; watchPercentSum: number }
    >();

    for (const r of progressRows) {
      if (r.completed) {
        const set = lessonsByStudent.get(r.studentId) ?? new Set<string>();
        set.add(r.lessonId);
        lessonsByStudent.set(r.studentId, set);
      }
      if (r.completed || r.watchPercent > 0) {
        const started = startedByStudent.get(r.studentId) ?? new Set<string>();
        started.add(r.lessonId);
        startedByStudent.set(r.studentId, started);
        watchSumByStudent.set(
          r.studentId,
          (watchSumByStudent.get(r.studentId) ?? 0) + r.watchPercent,
        );
      }
      const stat = lessonStats.get(r.lessonId) ?? {
        startedCount: 0,
        completedCount: 0,
        watchPercentSum: 0,
      };
      if (r.completed || r.watchPercent > 0) {
        stat.startedCount += 1;
        stat.watchPercentSum += r.watchPercent;
      }
      if (r.completed) stat.completedCount += 1;
      lessonStats.set(r.lessonId, stat);
    }

    const assignmentsByStudent = new Map<string, Set<string>>();
    for (const r of submissionRows) {
      const set = assignmentsByStudent.get(r.studentId) ?? new Set<string>();
      set.add(r.assignmentId);
      assignmentsByStudent.set(r.studentId, set);
    }

    const quizBestByStudent = new Map<string, Map<string, { pct: number; passed: boolean }>>();
    for (const r of attemptRows) {
      const map = quizBestByStudent.get(r.studentId) ?? new Map();
      const prev = map.get(r.quizId);
      if (!prev || r.percentage > prev.pct) {
        map.set(r.quizId, { pct: r.percentage, passed: r.passed });
      }
      quizBestByStudent.set(r.studentId, map);
    }

    const totalLessons = lessonIds.length;
    const totalAssignments = assignmentIds.length;
    const totalQuizzes = quizIds.length;

    const students = enrollments.map((e) => {
      const s = e.student;
      const completedLessons = lessonsByStudent.get(s.id)?.size ?? 0;
      const lessonPercent =
        totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      const submittedAssignments = assignmentsByStudent.get(s.id)?.size ?? 0;
      const quizMap = quizBestByStudent.get(s.id);
      const quizAttempts = quizMap?.size ?? 0;
      const quizzesPassed = quizMap
        ? [...quizMap.values()].filter((v) => v.passed).length
        : 0;
      const averageQuizPercent =
        quizAttempts > 0
          ? Math.round(
              [...quizMap!.values()].reduce((sum, v) => sum + v.pct, 0) / quizAttempts,
            )
          : null;

      const atRisk =
        (totalLessons > 0 && lessonPercent < 40) ||
        (averageQuizPercent !== null && averageQuizPercent < 40) ||
        (totalAssignments > 0 && submittedAssignments === 0);

      return {
        studentId: s.id,
        admissionNo: s.admissionNo,
        fullName: s.fullName ?? s.admissionNo,
        rollNo: e.rollNo,
        completedLessons,
        lessonPercent,
        submittedAssignments,
        quizAttempts,
        quizzesPassed,
        averageQuizPercent,
        atRisk,
      };
    });

    const lessonEngagement = course.modules.flatMap((m) =>
      m.lessons.map((l) => {
        const stat = lessonStats.get(l.id) ?? {
          startedCount: 0,
          completedCount: 0,
          watchPercentSum: 0,
        };
        return {
          lessonId: l.id,
          title: l.title,
          type: l.type,
          startedCount: stat.startedCount,
          completedCount: stat.completedCount,
          avgWatchPercent:
            stat.startedCount > 0
              ? Math.round(stat.watchPercentSum / stat.startedCount)
              : 0,
        };
      }),
    );

    return ApiResponse.success({
      totalLessons,
      totalAssignments,
      totalQuizzes,
      atRiskCount: students.filter((s) => s.atRisk).length,
      lessonEngagement,
      students,
    });
  });
}
