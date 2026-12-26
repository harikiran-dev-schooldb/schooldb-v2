import { ApiError } from "@/lib/errors";
import { buildBunnyHlsUrl } from "../lib/bunny-stream";
import {
  deterministicShuffle,
  getShuffledOptions,
  gradeQuizSubmission,
} from "../lib/quiz-integrity";
import { extractBunnyStreamVideo } from "../lib/video-embed";
import { lmsRepository, type LmsCourseListFilters } from "../repositories/lms.repository";
import type {
  CreateLmsAssignmentInput,
  CreateLmsCourseInput,
  CreateLmsLessonInput,
  CreateLmsModuleInput,
  CreateLmsQuizInput,
  CreateLmsQuizQuestionInput,
  GradeLmsSubmissionInput,
  SubmitLmsAssignmentInput,
  SubmitLmsQuizAttemptInput,
  UpdateLmsAssignmentInput,
  UpdateLmsCourseInput,
  UpdateLmsLessonInput,
  UpdateLmsModuleInput,
  UpdateLmsQuizInput,
} from "../schemas/lms.schema";
import type {
  LmsAssignmentItem,
  LmsCourseDetail,
  LmsCourseSummary,
  LmsQuizAttemptItem,
  LmsQuizItem,
  LmsSubmissionItem,
  StudentCourseCard,
  StudentCourseContentLock,
  StudentQuizAttemptResult,
  StudentQuizItem,
  StudentQuizReviewItem,
} from "../types";

function getQuizScheduleState(
  quiz: { scheduledStartAt: Date | null; scheduledEndAt: Date | null },
  now: Date,
): "OPEN" | "UPCOMING" | "ENDED" {
  if (quiz.scheduledStartAt && now.getTime() < quiz.scheduledStartAt.getTime()) {
    return "UPCOMING";
  }
  if (quiz.scheduledEndAt && now.getTime() > quiz.scheduledEndAt.getTime()) {
    return "ENDED";
  }
  return "OPEN";
}

function isQuizLockingCourseContent(
  quiz: {
    published: boolean;
    lockCourseContent: boolean;
    scheduledStartAt: Date | null;
    scheduledEndAt: Date | null;
  },
  now: Date,
): boolean {
  if (!quiz.published || !quiz.lockCourseContent || !quiz.scheduledStartAt) {
    return false;
  }
  if (now.getTime() < quiz.scheduledStartAt.getTime()) return false;
  if (quiz.scheduledEndAt && now.getTime() > quiz.scheduledEndAt.getTime()) {
    return false;
  }
  return true;
}

function resolveLessonHlsUrl(videoUrl: string | null): string | null {
  if (!videoUrl) return null;
  if (/\.m3u8(?:\?.*)?$/i.test(videoUrl)) return videoUrl;
  const bunny = extractBunnyStreamVideo(videoUrl);
  if (bunny) return buildBunnyHlsUrl(bunny.videoId);
  return null;
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item));
}

function parseAnswersMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const num = Number(v);
    if (Number.isInteger(num) && num >= 0) out[k] = num;
  }
  return out;
}

function mapCourseSummary(
  row: Awaited<ReturnType<typeof lmsRepository.listCourses>>[number],
): LmsCourseSummary {
  const moduleCount = row.modules.length;
  const lessonCount = row.modules.reduce((sum, m) => sum + m._count.lessons, 0);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    academicYear: row.academicYear,
    class: row.class,
    section: row.section,
    subject: row.subject,
    teacher: row.teacher,
    moduleCount,
    lessonCount,
  };
}

export const lmsService = {
  async listCourses(schoolId: string, filters: LmsCourseListFilters) {
    const rows = await lmsRepository.listCourses(schoolId, filters);
    const items = rows.map(mapCourseSummary);
    return {
      items,
      stats: {
        totalCourses: items.length,
        publishedCourses: items.filter((c) => c.status === "PUBLISHED").length,
        totalModules: items.reduce((s, c) => s + c.moduleCount, 0),
        totalLessons: items.reduce((s, c) => s + c.lessonCount, 0),
      },
    };
  },

  async getCourseDetail(schoolId: string, courseId: string): Promise<LmsCourseDetail> {
    const row = await lmsRepository.findCourseById(schoolId, courseId);
    if (!row) throw new ApiError(404, "Course not found.");

    const enrolledStudentCount = await lmsRepository.countEnrolledStudents(
      schoolId,
      row.academicYearId,
      row.classId,
      row.sectionId,
    );

    const moduleCount = row.modules.length;
    const lessonCount = row.modules.reduce((s, m) => s + m.lessons.length, 0);

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      academicYear: row.academicYear,
      class: row.class,
      section: row.section,
      subject: row.subject,
      teacher: row.teacher,
      moduleCount,
      lessonCount,
      enrolledStudentCount,
      modules: row.modules.map((mod) => ({
        id: mod.id,
        courseId: mod.courseId,
        title: mod.title,
        description: mod.description,
        displayOrder: mod.displayOrder,
        lessons: mod.lessons.map((lesson) => ({
          id: lesson.id,
          moduleId: lesson.moduleId,
          title: lesson.title,
          type: lesson.type,
          content: lesson.content,
          videoUrl: lesson.videoUrl,
          hlsUrl: resolveLessonHlsUrl(lesson.videoUrl),
          allowExternalVideoLink: lesson.allowExternalVideoLink,
          resourceUrl: lesson.resourceUrl,
          resourceLabel: lesson.resourceLabel,
          durationMinutes: lesson.durationMinutes,
          displayOrder: lesson.displayOrder,
          published: lesson.published,
          completedCount: lesson._count.progress,
        })),
      })),
      assignments: row.assignments.map(
        (a): LmsAssignmentItem => ({
          id: a.id,
          courseId: a.courseId,
          title: a.title,
          instructions: a.instructions,
          dueAt: a.dueAt ? a.dueAt.toISOString() : null,
          maxScore: a.maxScore,
          allowLateSubmissions: a.allowLateSubmissions,
          published: a.published,
          createdAt: a.createdAt.toISOString(),
          submissionCount: a.submissions.length,
          gradedCount: a.submissions.filter(
            (s) => s.status === "GRADED" || s.status === "RETURNED",
          ).length,
        }),
      ),
      quizzes: row.quizzes.map((q): LmsQuizItem => ({
          id: q.id,
          courseId: q.courseId,
          title: q.title,
          instructions: q.instructions,
          timeLimitMinutes: q.timeLimitMinutes,
          passingScorePercent: q.passingScorePercent,
          maxAttempts: q.maxAttempts,
          scheduledStartAt: q.scheduledStartAt ? q.scheduledStartAt.toISOString() : null,
          scheduledEndAt: q.scheduledEndAt ? q.scheduledEndAt.toISOString() : null,
          lockCourseContent: q.lockCourseContent,
          shuffleQuestions: q.shuffleQuestions,
          shuffleOptions: q.shuffleOptions,
          negativeMarksPerWrong: q.negativeMarksPerWrong,
          showAnswersAfterSubmit: q.showAnswersAfterSubmit,
          published: q.published,
          createdAt: q.createdAt.toISOString(),
          questionCount: q.questions.length,
          totalMarks: q.questions.reduce((sum, item) => sum + item.marks, 0),
          attemptCount: q.attempts.length,
          passCount: q.attempts.filter((a) => a.passed).length,
          questions: q.questions.map((question) => ({
            id: question.id,
            quizId: question.quizId,
            prompt: question.prompt,
            type: question.type,
            options: parseStringArray(question.options),
            correctOptionIndex: question.correctOptionIndex,
            marks: question.marks,
            explanation: question.explanation,
            displayOrder: question.displayOrder,
          })),
        })),
    };
  },

  async createCourse(
    schoolId: string,
    input: CreateLmsCourseInput,
    fallbackTeacherId?: string | null,
  ) {
    const created = await lmsRepository.createCourse({
      schoolId,
      title: input.title,
      description: input.description || null,
      academicYearId: input.academicYearId || null,
      classId: input.classId,
      sectionId: input.sectionId || null,
      subjectId: input.subjectId || null,
      teacherId: input.teacherId || fallbackTeacherId || null,
      status: input.status,
      publishedAt: input.status === "PUBLISHED" ? new Date() : null,
    });
    return mapCourseSummary(created);
  },

  async updateCourse(
    schoolId: string,
    courseId: string,
    input: UpdateLmsCourseInput,
  ) {
    const existing = await lmsRepository.findCourseById(schoolId, courseId);
    if (!existing) throw new ApiError(404, "Course not found.");

    const nextStatus = input.status ?? existing.status;
    const publishedAt =
      nextStatus === "PUBLISHED"
        ? existing.publishedAt ?? new Date()
        : existing.publishedAt;

    const updated = await lmsRepository.updateCourse(schoolId, courseId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.academicYearId !== undefined
        ? { academicYearId: input.academicYearId || null }
        : {}),
      ...(input.classId !== undefined ? { classId: input.classId } : {}),
      ...(input.sectionId !== undefined ? { sectionId: input.sectionId || null } : {}),
      ...(input.subjectId !== undefined ? { subjectId: input.subjectId || null } : {}),
      ...(input.teacherId !== undefined ? { teacherId: input.teacherId || null } : {}),
      ...(input.status !== undefined ? { status: input.status, publishedAt } : {}),
    });

    if (!updated) throw new ApiError(404, "Course not found.");
    return mapCourseSummary(updated);
  },

  async deleteCourse(schoolId: string, courseId: string) {
    const deleted = await lmsRepository.deleteCourse(schoolId, courseId);
    if (!deleted) throw new ApiError(404, "Course not found.");
    return { id: courseId };
  },

  async createModule(
    schoolId: string,
    courseId: string,
    input: CreateLmsModuleInput,
  ) {
    const course = await lmsRepository.findCourseById(schoolId, courseId);
    if (!course) throw new ApiError(404, "Course not found.");
    const displayOrder =
      input.displayOrder ?? (await lmsRepository.nextModuleOrder(courseId));
    return lmsRepository.createModule({
      schoolId,
      courseId,
      title: input.title,
      description: input.description || null,
      displayOrder,
    });
  },

  async updateModule(
    schoolId: string,
    moduleId: string,
    input: UpdateLmsModuleInput,
  ) {
    const updated = await lmsRepository.updateModule(schoolId, moduleId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
    });
    if (!updated) throw new ApiError(404, "Module not found.");
    return updated;
  },

  async deleteModule(schoolId: string, moduleId: string) {
    const deleted = await lmsRepository.deleteModule(schoolId, moduleId);
    if (!deleted) throw new ApiError(404, "Module not found.");
    return { id: moduleId };
  },

  async createLesson(
    schoolId: string,
    moduleId: string,
    input: CreateLmsLessonInput,
  ) {
    const mod = await lmsRepository.findModuleById(schoolId, moduleId);
    if (!mod) throw new ApiError(404, "Module not found.");
    const displayOrder =
      input.displayOrder ?? (await lmsRepository.nextLessonOrder(moduleId));
    return lmsRepository.createLesson({
      schoolId,
      moduleId,
      title: input.title,
      type: input.type,
      content: input.content || null,
      videoUrl: input.videoUrl || null,
      allowExternalVideoLink: input.allowExternalVideoLink ?? false,
      resourceUrl: input.resourceUrl || null,
      resourceLabel: input.resourceLabel || null,
      durationMinutes: input.durationMinutes ?? null,
      displayOrder,
      published: input.published,
    });
  },

  async updateLesson(
    schoolId: string,
    lessonId: string,
    input: UpdateLmsLessonInput,
  ) {
    const updated = await lmsRepository.updateLesson(schoolId, lessonId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.content !== undefined ? { content: input.content || null } : {}),
      ...(input.videoUrl !== undefined ? { videoUrl: input.videoUrl || null } : {}),
      ...(input.allowExternalVideoLink !== undefined
        ? { allowExternalVideoLink: input.allowExternalVideoLink }
        : {}),
      ...(input.resourceUrl !== undefined ? { resourceUrl: input.resourceUrl || null } : {}),
      ...(input.resourceLabel !== undefined
        ? { resourceLabel: input.resourceLabel || null }
        : {}),
      ...(input.durationMinutes !== undefined
        ? { durationMinutes: input.durationMinutes ?? null }
        : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
    });
    if (!updated) throw new ApiError(404, "Lesson not found.");
    return updated;
  },

  async deleteLesson(schoolId: string, lessonId: string) {
    const deleted = await lmsRepository.deleteLesson(schoolId, lessonId);
    if (!deleted) throw new ApiError(404, "Lesson not found.");
    return { id: lessonId };
  },

  async createAssignment(
    schoolId: string,
    courseId: string,
    input: CreateLmsAssignmentInput,
  ) {
    const course = await lmsRepository.findCourseById(schoolId, courseId);
    if (!course) throw new ApiError(404, "Course not found.");
    return lmsRepository.createAssignment({
      schoolId,
      courseId,
      title: input.title,
      instructions: input.instructions || null,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      maxScore: input.maxScore,
      allowLateSubmissions: input.allowLateSubmissions,
      published: input.published,
    });
  },

  async updateAssignment(
    schoolId: string,
    assignmentId: string,
    input: UpdateLmsAssignmentInput,
  ) {
    const updated = await lmsRepository.updateAssignment(schoolId, assignmentId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.instructions !== undefined
        ? { instructions: input.instructions || null }
        : {}),
      ...(input.dueAt !== undefined
        ? { dueAt: input.dueAt ? new Date(input.dueAt) : null }
        : {}),
      ...(input.maxScore !== undefined ? { maxScore: input.maxScore } : {}),
      ...(input.allowLateSubmissions !== undefined
        ? { allowLateSubmissions: input.allowLateSubmissions }
        : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
    });
    if (!updated) throw new ApiError(404, "Assignment not found.");
    return updated;
  },

  async deleteAssignment(schoolId: string, assignmentId: string) {
    const deleted = await lmsRepository.deleteAssignment(schoolId, assignmentId);
    if (!deleted) throw new ApiError(404, "Assignment not found.");
    return { id: assignmentId };
  },

  async listAssignmentSubmissions(
    schoolId: string,
    assignmentId: string,
  ): Promise<{
    assignment: { id: string; title: string; maxScore: number; dueAt: string | null };
    submissions: LmsSubmissionItem[];
  }> {
    const assignment = await lmsRepository.findAssignmentById(schoolId, assignmentId);
    if (!assignment) throw new ApiError(404, "Assignment not found.");

    const rows = await lmsRepository.listAssignmentSubmissions(schoolId, assignmentId);
    return {
      assignment: {
        id: assignment.id,
        title: assignment.title,
        maxScore: assignment.maxScore,
        dueAt: assignment.dueAt ? assignment.dueAt.toISOString() : null,
      },
      submissions: rows.map((row) => ({
        id: row.id,
        assignmentId: row.assignmentId,
        studentId: row.studentId,
        studentName: row.student.fullName ?? "Learner",
        admissionNo: row.student.admissionNo,
        content: row.content,
        attachmentUrl: row.attachmentUrl,
        attachmentName: row.attachmentName,
        status: row.status,
        isLate: row.isLate,
        score: row.score,
        feedback: row.feedback,
        submittedAt: row.submittedAt.toISOString(),
        gradedAt: row.gradedAt ? row.gradedAt.toISOString() : null,
        gradedByName: row.gradedByName,
      })),
    };
  },

  async gradeSubmission(params: {
    schoolId: string;
    submissionId: string;
    input: GradeLmsSubmissionInput;
    gradedByUserId: string;
    gradedByName: string;
  }): Promise<LmsSubmissionItem> {
    const existing = await lmsRepository.findSubmissionById(
      params.schoolId,
      params.submissionId,
    );
    if (!existing) throw new ApiError(404, "Submission not found.");

    if (
      params.input.score !== null &&
      params.input.score > existing.assignment.maxScore
    ) {
      throw new ApiError(
        400,
        `Score cannot exceed the maximum score of ${existing.assignment.maxScore}.`,
      );
    }

    const updated = await lmsRepository.gradeAssignmentSubmission({
      schoolId: params.schoolId,
      submissionId: params.submissionId,
      score: params.input.score,
      feedback: params.input.feedback || null,
      status: params.input.status,
      gradedByUserId: params.gradedByUserId,
      gradedByName: params.gradedByName,
    });
    if (!updated) throw new ApiError(404, "Submission not found.");

    return {
      id: updated.id,
      assignmentId: updated.assignmentId,
      studentId: updated.studentId,
      studentName: updated.student.fullName ?? "Learner",
      admissionNo: updated.student.admissionNo,
      content: updated.content,
      attachmentUrl: updated.attachmentUrl,
      attachmentName: updated.attachmentName,
      status: updated.status,
      isLate: updated.isLate,
      score: updated.score,
      feedback: updated.feedback,
      submittedAt: updated.submittedAt.toISOString(),
      gradedAt: updated.gradedAt ? updated.gradedAt.toISOString() : null,
      gradedByName: updated.gradedByName,
    };
  },

  async getOptions(schoolId: string) {
    return lmsRepository.listOptions(schoolId);
  },

  async getStudentCourses(params: {
    schoolId: string;
    studentId: string;
    academicYearId?: string | null;
    classId: string;
    sectionId: string;
    subjectId?: string;
  }): Promise<StudentCourseCard[]> {
    const rows = await lmsRepository.listStudentPublishedCourses(params);
    return rows.map((course) => {
      const lessonCount = course.modules.reduce((s, m) => s + m.lessons.length, 0);
      const completedCount = course.modules.reduce(
        (s, m) => s + m.lessons.filter((l) => l.progress.length > 0).length,
        0,
      );
      const progressPercent =
        lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;

      return {
        id: course.id,
        title: course.title,
        description: course.description,
        publishedAt: course.publishedAt ? course.publishedAt.toISOString() : null,
        subjectName: course.subject?.name ?? "General",
        teacherName: course.teacher?.fullName ?? null,
        moduleCount: course.modules.length,
        lessonCount,
        completedCount,
        progressPercent,
      };
    });
  },

  async getStudentCourseDetail(params: {
    schoolId: string;
    studentId: string;
    courseId: string;
    classId: string;
    sectionId: string;
  }) {
    const course = await lmsRepository.findStudentCourseDetail(params);
    if (!course) return null;

    const now = new Date();
    const activeLockQuiz =
      course.quizzes.find((q) => isQuizLockingCourseContent(q, now)) ?? null;
    const contentLockedByExam: StudentCourseContentLock | null = activeLockQuiz
      ? {
          quizId: activeLockQuiz.id,
          quizTitle: activeLockQuiz.title,
          scheduledStartAt: activeLockQuiz.scheduledStartAt
            ? activeLockQuiz.scheduledStartAt.toISOString()
            : null,
          scheduledEndAt: activeLockQuiz.scheduledEndAt
            ? activeLockQuiz.scheduledEndAt.toISOString()
            : null,
        }
      : null;
    const isContentLocked = Boolean(contentLockedByExam);

    const lessonCount = course.modules.reduce((s, m) => s + m.lessons.length, 0);
    const completedCount = course.modules.reduce(
      (s, m) => s + m.lessons.filter((l) => l.progress[0]?.completed).length,
      0,
    );

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      publishedAt: course.publishedAt ? course.publishedAt.toISOString() : null,
      academicYear: course.academicYear,
      class: course.class,
      section: course.section,
      subject: course.subject,
      teacher: course.teacher,
      lessonCount,
      completedCount,
      progressPercent:
        lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0,
      contentLockedByExam,
      modules: course.modules.map((mod) => ({
        id: mod.id,
        courseId: mod.courseId,
        title: mod.title,
        description: mod.description,
        displayOrder: mod.displayOrder,
        lessons: mod.lessons.map((lesson) => ({
          id: lesson.id,
          moduleId: lesson.moduleId,
          title: lesson.title,
          type: lesson.type,
          content: isContentLocked ? null : lesson.content,
          videoUrl: isContentLocked ? null : lesson.videoUrl,
          hlsUrl: isContentLocked ? null : resolveLessonHlsUrl(lesson.videoUrl),
          allowExternalVideoLink: isContentLocked
            ? false
            : lesson.allowExternalVideoLink,
          resourceUrl: isContentLocked ? null : lesson.resourceUrl,
          resourceLabel: isContentLocked ? null : lesson.resourceLabel,
          durationMinutes: lesson.durationMinutes,
          displayOrder: lesson.displayOrder,
          published: lesson.published,
          completed: Boolean(lesson.progress[0]?.completed),
          completedAt: lesson.progress[0]?.completedAt
            ? lesson.progress[0].completedAt.toISOString()
            : null,
        })),
      })),
      assignments: course.assignments.map((a) => {
        const sub = a.submissions[0] ?? null;
        return {
          id: a.id,
          courseId: a.courseId,
          title: a.title,
          instructions: a.instructions,
          dueAt: a.dueAt ? a.dueAt.toISOString() : null,
          maxScore: a.maxScore,
          allowLateSubmissions: a.allowLateSubmissions,
          submission: sub
            ? {
                id: sub.id,
                content: sub.content,
                attachmentUrl: sub.attachmentUrl,
                attachmentName: sub.attachmentName,
                status: sub.status,
                isLate: sub.isLate,
                score: sub.score,
                feedback: sub.feedback,
                submittedAt: sub.submittedAt.toISOString(),
                gradedAt: sub.gradedAt ? sub.gradedAt.toISOString() : null,
                gradedByName: sub.gradedByName,
              }
            : null,
        };
      }),
      quizzes: course.quizzes.map((q): StudentQuizItem => {
        const totalMarks = q.questions.reduce((sum, item) => sum + item.marks, 0);
        const submittedAttempts = q.attempts.filter((a) => a.status === "SUBMITTED");
        const inProgress = q.attempts.find((a) => a.status === "IN_PROGRESS") ?? null;
        const bestAttempt = submittedAttempts.reduce<(typeof submittedAttempts)[number] | null>(
          (best, current) => {
            if (!best) return current;
            if (current.percentage > best.percentage) return current;
            if (current.percentage === best.percentage && current.score > best.score) {
              return current;
            }
            return best;
          },
          null,
        );
        const latestAttempt = submittedAttempts[0] ?? null;
        const latestAnswers = latestAttempt ? parseAnswersMap(latestAttempt.answers) : null;
        const latestReview: StudentQuizReviewItem[] | null = latestAnswers
          ? gradeQuizSubmission({
              questions: q.questions.map((question) => ({
                id: question.id,
                prompt: question.prompt,
                options: parseStringArray(question.options),
                correctOptionIndex: question.correctOptionIndex,
                marks: question.marks,
                explanation: question.explanation,
              })),
              answers: latestAnswers,
              negativeMarksPerWrong: q.negativeMarksPerWrong,
              passingScorePercent: q.passingScorePercent,
              showAnswersAfterSubmit: q.showAnswersAfterSubmit,
            }).review
          : null;

        const nextAttemptNumber = submittedAttempts.length + 1;
        const seedBase = `${params.studentId}:${q.id}:${nextAttemptNumber}`;
        const orderedQuestions = q.shuffleQuestions
          ? deterministicShuffle(q.questions, `${seedBase}:q`)
          : q.questions;

        const scheduleState = getQuizScheduleState(q, now);
        return {
          id: q.id,
          courseId: q.courseId,
          title: q.title,
          instructions: q.instructions,
          timeLimitMinutes: q.timeLimitMinutes,
          passingScorePercent: q.passingScorePercent,
          maxAttempts: q.maxAttempts,
          scheduledStartAt: q.scheduledStartAt ? q.scheduledStartAt.toISOString() : null,
          scheduledEndAt: q.scheduledEndAt ? q.scheduledEndAt.toISOString() : null,
          lockCourseContent: q.lockCourseContent,
          shuffleQuestions: q.shuffleQuestions,
          shuffleOptions: q.shuffleOptions,
          negativeMarksPerWrong: q.negativeMarksPerWrong,
          showAnswersAfterSubmit: q.showAnswersAfterSubmit,
          scheduleState,
          questionCount: q.questions.length,
          totalMarks,
          attemptsUsed: submittedAttempts.length,
          inProgressAttempt: inProgress
            ? {
                id: inProgress.id,
                startedAt: inProgress.startedAt.toISOString(),
                expiresAt: inProgress.expiresAt ? inProgress.expiresAt.toISOString() : null,
              }
            : null,
          bestAttempt: bestAttempt
            ? {
                id: bestAttempt.id,
                score: bestAttempt.score,
                maxScore: bestAttempt.maxScore,
                percentage: bestAttempt.percentage,
                passed: bestAttempt.passed,
                submittedAt: bestAttempt.submittedAt.toISOString(),
              }
            : null,
          latestReview,
          questions: orderedQuestions.map((question, idx) => ({
            id: question.id,
            prompt: question.prompt,
            type: question.type,
            options: getShuffledOptions(
              parseStringArray(question.options),
              `${seedBase}:o:${question.id}`,
              q.shuffleOptions,
            ).options,
            marks: question.marks,
            displayOrder: idx,
          })),
        };
      }),
    };
  },

  async toggleStudentLessonProgress(params: {
    schoolId: string;
    studentId: string;
    classId: string;
    sectionId: string;
    lessonId: string;
    completed?: boolean;
    watchPercent?: number;
    watchedSeconds?: number;
  }) {
    const lesson = await lmsRepository.findLessonById(
      params.schoolId,
      params.lessonId,
    );
    if (!lesson || !lesson.published || lesson.module.course.status !== "PUBLISHED") {
      throw new ApiError(404, "Lesson not found.");
    }
    const course = lesson.module.course;
    if (
      course.classId !== params.classId ||
      (course.sectionId && course.sectionId !== params.sectionId)
    ) {
      throw new ApiError(403, "You do not have access to this course lesson.");
    }

    const lockingQuiz = await lmsRepository.findActiveLockingQuizForCourse(
      params.schoolId,
      course.id,
    );
    if (lockingQuiz) {
      throw new ApiError(
        403,
        `Course videos, files, and lessons are locked while the online exam "${lockingQuiz.title}" is active.`,
      );
    }

    const record = await lmsRepository.upsertLessonProgress({
      schoolId: params.schoolId,
      lessonId: params.lessonId,
      studentId: params.studentId,
      completed: params.completed,
      watchPercent: params.watchPercent,
      watchedSeconds: params.watchedSeconds,
    });

    return {
      lessonId: record.lessonId,
      completed: record.completed,
      completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    };
  },

  async submitStudentAssignment(params: {
    schoolId: string;
    studentId: string;
    classId: string;
    sectionId: string;
    assignmentId: string;
    input: SubmitLmsAssignmentInput;
  }) {
    const assignment = await lmsRepository.findAssignmentById(
      params.schoolId,
      params.assignmentId,
    );
    if (
      !assignment ||
      !assignment.published ||
      assignment.course.status !== "PUBLISHED"
    ) {
      throw new ApiError(404, "Assignment not found.");
    }
    const course = assignment.course;
    if (
      course.classId !== params.classId ||
      (course.sectionId && course.sectionId !== params.sectionId)
    ) {
      throw new ApiError(403, "You do not have access to this assignment.");
    }

    const now = new Date();
    const isLate = Boolean(assignment.dueAt && now.getTime() > assignment.dueAt.getTime());
    if (isLate && !assignment.allowLateSubmissions) {
      throw new ApiError(
        400,
        "The deadline for this assignment has passed and late submissions are disabled.",
      );
    }

    const record = await lmsRepository.upsertAssignmentSubmission({
      schoolId: params.schoolId,
      assignmentId: params.assignmentId,
      studentId: params.studentId,
      content: params.input.content || null,
      attachmentUrl: params.input.attachmentUrl || null,
      attachmentName: params.input.attachmentName || null,
      isLate,
      submittedAt: now,
    });

    return {
      id: record.id,
      content: record.content,
      attachmentUrl: record.attachmentUrl,
      attachmentName: record.attachmentName,
      status: record.status,
      isLate: record.isLate,
      score: record.score,
      feedback: record.feedback,
      submittedAt: record.submittedAt.toISOString(),
      gradedAt: record.gradedAt ? record.gradedAt.toISOString() : null,
      gradedByName: record.gradedByName,
    };
  },

  async createQuiz(schoolId: string, courseId: string, input: CreateLmsQuizInput) {
    const course = await lmsRepository.findCourseById(schoolId, courseId);
    if (!course) throw new ApiError(404, "Course not found.");
    return lmsRepository.createQuiz({
      schoolId,
      courseId,
      title: input.title,
      instructions: input.instructions || null,
      timeLimitMinutes: input.timeLimitMinutes ?? null,
      passingScorePercent: input.passingScorePercent,
      maxAttempts: input.maxAttempts,
      scheduledStartAt: input.scheduledStartAt ? new Date(input.scheduledStartAt) : null,
      scheduledEndAt: input.scheduledEndAt ? new Date(input.scheduledEndAt) : null,
      lockCourseContent: input.lockCourseContent ?? true,
      shuffleQuestions: input.shuffleQuestions ?? false,
      shuffleOptions: input.shuffleOptions ?? false,
      negativeMarksPerWrong: input.negativeMarksPerWrong ?? 0,
      showAnswersAfterSubmit: input.showAnswersAfterSubmit ?? true,
      published: input.published,
    });
  },

  async updateQuiz(schoolId: string, quizId: string, input: UpdateLmsQuizInput) {
    const updated = await lmsRepository.updateQuiz(schoolId, quizId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.instructions !== undefined
        ? { instructions: input.instructions || null }
        : {}),
      ...(input.timeLimitMinutes !== undefined
        ? { timeLimitMinutes: input.timeLimitMinutes ?? null }
        : {}),
      ...(input.passingScorePercent !== undefined
        ? { passingScorePercent: input.passingScorePercent }
        : {}),
      ...(input.maxAttempts !== undefined ? { maxAttempts: input.maxAttempts } : {}),
      ...(input.scheduledStartAt !== undefined
        ? { scheduledStartAt: input.scheduledStartAt ? new Date(input.scheduledStartAt) : null }
        : {}),
      ...(input.scheduledEndAt !== undefined
        ? { scheduledEndAt: input.scheduledEndAt ? new Date(input.scheduledEndAt) : null }
        : {}),
      ...(input.lockCourseContent !== undefined
        ? { lockCourseContent: input.lockCourseContent }
        : {}),
      ...(input.shuffleQuestions !== undefined
        ? { shuffleQuestions: input.shuffleQuestions }
        : {}),
      ...(input.shuffleOptions !== undefined
        ? { shuffleOptions: input.shuffleOptions }
        : {}),
      ...(input.negativeMarksPerWrong !== undefined
        ? { negativeMarksPerWrong: input.negativeMarksPerWrong }
        : {}),
      ...(input.showAnswersAfterSubmit !== undefined
        ? { showAnswersAfterSubmit: input.showAnswersAfterSubmit }
        : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
    });
    if (!updated) throw new ApiError(404, "Online exam not found.");
    return updated;
  },

  async deleteQuiz(schoolId: string, quizId: string) {
    const deleted = await lmsRepository.deleteQuiz(schoolId, quizId);
    if (!deleted) throw new ApiError(404, "Online exam not found.");
    return { id: quizId };
  },

  async createQuizQuestion(
    schoolId: string,
    quizId: string,
    input: CreateLmsQuizQuestionInput,
  ) {
    const quiz = await lmsRepository.findQuizById(schoolId, quizId);
    if (!quiz) throw new ApiError(404, "Online exam not found.");
    const displayOrder =
      input.displayOrder ?? (await lmsRepository.nextQuizQuestionOrder(quizId));
    return lmsRepository.createQuizQuestion({
      schoolId,
      quizId,
      prompt: input.prompt,
      type: input.type,
      options: input.options,
      correctOptionIndex: input.correctOptionIndex,
      marks: input.marks,
      explanation: input.explanation || null,
      displayOrder,
    });
  },

  async importQuizQuestions(
    schoolId: string,
    quizId: string,
    inputs: CreateLmsQuizQuestionInput[],
  ) {
    const stripNulls = (val: string) => val.replace(/\u0000/g, "");
    const quiz = await lmsRepository.findQuizById(schoolId, quizId);
    if (!quiz) throw new ApiError(404, "Online exam not found.");
    const startOrder = await lmsRepository.nextQuizQuestionOrder(quizId);
    return lmsRepository.createQuizQuestionsMany(
      inputs.map((input, idx) => ({
        schoolId,
        quizId,
        prompt: stripNulls(input.prompt),
        type: input.type,
        options: input.options.map(stripNulls),
        correctOptionIndex: input.correctOptionIndex,
        marks: input.marks,
        explanation: input.explanation ? stripNulls(input.explanation) : null,
        displayOrder: startOrder + idx,
      })),
    );
  },

  async deleteQuizQuestion(schoolId: string, questionId: string) {
    const deleted = await lmsRepository.deleteQuizQuestion(schoolId, questionId);
    if (!deleted) throw new ApiError(404, "Exam question not found.");
    return { id: questionId };
  },

  async listQuizAttempts(
    schoolId: string,
    quizId: string,
  ): Promise<{
    quiz: { id: string; title: string; passingScorePercent: number; totalMarks: number };
    attempts: LmsQuizAttemptItem[];
  }> {
    const quiz = await lmsRepository.findQuizById(schoolId, quizId);
    if (!quiz) throw new ApiError(404, "Online exam not found.");
    const rows = await lmsRepository.listQuizAttempts(schoolId, quizId);
    const totalMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0);
    return {
      quiz: {
        id: quiz.id,
        title: quiz.title,
        passingScorePercent: quiz.passingScorePercent,
        totalMarks,
      },
      attempts: rows.map((row) => ({
        id: row.id,
        quizId: row.quizId,
        studentId: row.studentId,
        studentName: row.student.fullName ?? "Learner",
        admissionNo: row.student.admissionNo,
        score: row.score,
        maxScore: row.maxScore,
        percentage: row.percentage,
        passed: row.passed,
        startedAt: row.startedAt.toISOString(),
        submittedAt: row.submittedAt.toISOString(),
      })),
    };
  },

  async startStudentQuizAttempt(params: {
    schoolId: string;
    studentId: string;
    classId: string;
    sectionId: string;
    quizId: string;
  }) {
    const quiz = await lmsRepository.findQuizById(params.schoolId, params.quizId);
    if (!quiz || !quiz.published || quiz.course.status !== "PUBLISHED") {
      throw new ApiError(404, "Online exam not found.");
    }
    if (
      quiz.course.classId !== params.classId ||
      (quiz.course.sectionId && quiz.course.sectionId !== params.sectionId)
    ) {
      throw new ApiError(403, "You do not have access to this online exam.");
    }
    if (quiz.questions.length === 0) {
      throw new ApiError(400, "This online exam does not have any questions yet.");
    }

    const now = new Date();
    const scheduleState = getQuizScheduleState(quiz, now);
    if (scheduleState === "UPCOMING") {
      throw new ApiError(400, "This online exam has not started yet.");
    }
    if (scheduleState === "ENDED") {
      throw new ApiError(400, "The scheduled window for this online exam has ended.");
    }

    const existingCount = await lmsRepository.countStudentQuizAttempts(
      params.schoolId,
      params.quizId,
      params.studentId,
    );
    if (existingCount >= quiz.maxAttempts) {
      throw new ApiError(
        400,
        `You have already used all ${quiz.maxAttempts} allowed attempt(s) for this exam.`,
      );
    }

    const inProgress = await lmsRepository.findInProgressQuizAttempt(
      params.schoolId,
      params.quizId,
      params.studentId,
    );
    if (inProgress) {
      return {
        id: inProgress.id,
        quizId: inProgress.quizId,
        startedAt: inProgress.startedAt.toISOString(),
        expiresAt: inProgress.expiresAt ? inProgress.expiresAt.toISOString() : null,
      };
    }

    let expiresAt: Date | null = null;
    if (quiz.timeLimitMinutes) {
      expiresAt = new Date(now.getTime() + quiz.timeLimitMinutes * 60_000);
    }
    if (quiz.scheduledEndAt) {
      expiresAt = expiresAt && expiresAt < quiz.scheduledEndAt ? expiresAt : quiz.scheduledEndAt;
    }

    const created = await lmsRepository.createQuizAttempt({
      schoolId: params.schoolId,
      quizId: params.quizId,
      studentId: params.studentId,
      status: "IN_PROGRESS",
      answers: {},
      score: 0,
      maxScore: 0,
      percentage: 0,
      passed: false,
      startedAt: now,
      expiresAt,
      submittedAt: now,
    });

    return {
      id: created.id,
      quizId: created.quizId,
      startedAt: created.startedAt.toISOString(),
      expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
    };
  },

  async submitStudentQuizAttempt(params: {
    schoolId: string;
    studentId: string;
    classId: string;
    sectionId: string;
    quizId: string;
    input: SubmitLmsQuizAttemptInput;
  }): Promise<StudentQuizAttemptResult> {
    const quiz = await lmsRepository.findQuizById(params.schoolId, params.quizId);
    if (!quiz || !quiz.published || quiz.course.status !== "PUBLISHED") {
      throw new ApiError(404, "Online exam not found.");
    }
    if (
      quiz.course.classId !== params.classId ||
      (quiz.course.sectionId && quiz.course.sectionId !== params.sectionId)
    ) {
      throw new ApiError(403, "You do not have access to this online exam.");
    }
    if (quiz.questions.length === 0) {
      throw new ApiError(400, "This online exam does not have any questions yet.");
    }

    const now = new Date();
    const inProgress = await lmsRepository.findInProgressQuizAttempt(
      params.schoolId,
      params.quizId,
      params.studentId,
    );
    const scheduleState = getQuizScheduleState(quiz, now);
    if (scheduleState === "UPCOMING") {
      throw new ApiError(400, "This online exam has not started yet.");
    }
    if (scheduleState === "ENDED") {
      const graceEnd = quiz.scheduledEndAt ? quiz.scheduledEndAt.getTime() + 30_000 : 0;
      if (!inProgress || now.getTime() > graceEnd) {
        throw new ApiError(400, "The scheduled window for this online exam has ended.");
      }
    }

    const existingCount = await lmsRepository.countStudentQuizAttempts(
      params.schoolId,
      params.quizId,
      params.studentId,
    );
    if (existingCount >= quiz.maxAttempts) {
      throw new ApiError(
        400,
        `You have already used all ${quiz.maxAttempts} allowed attempt(s) for this exam.`,
      );
    }

    if (inProgress?.expiresAt && now.getTime() > inProgress.expiresAt.getTime() + 30_000) {
      throw new ApiError(400, "The time limit for this exam attempt has expired.");
    }

    const nextAttemptNumber = existingCount + 1;
    const seedBase = `${params.studentId}:${quiz.id}:${nextAttemptNumber}`;
    const originalAnswers: Record<string, number> = {};
    const parsedQuestions = quiz.questions.map((question) => {
      const rawOptions = parseStringArray(question.options);
      const { toOriginalIndex } = getShuffledOptions(
        rawOptions,
        `${seedBase}:o:${question.id}`,
        quiz.shuffleOptions,
      );
      const selectedDisplayed = params.input.answers[question.id];
      if (typeof selectedDisplayed === "number") {
        const mapped = quiz.shuffleOptions
          ? toOriginalIndex[selectedDisplayed]
          : selectedDisplayed;
        if (typeof mapped === "number") {
          originalAnswers[question.id] = mapped;
        }
      }
      return {
        id: question.id,
        prompt: question.prompt,
        options: rawOptions,
        correctOptionIndex: question.correctOptionIndex,
        marks: question.marks,
        explanation: question.explanation,
      };
    });

    const graded = gradeQuizSubmission({
      questions: parsedQuestions,
      answers: originalAnswers,
      negativeMarksPerWrong: quiz.negativeMarksPerWrong,
      passingScorePercent: quiz.passingScorePercent,
      showAnswersAfterSubmit: quiz.showAnswersAfterSubmit,
    });

    const submittedAt = now;
    const startedAt =
      inProgress?.startedAt ??
      (params.input.startedAt ? new Date(params.input.startedAt) : submittedAt);

    const attempt = inProgress
      ? await lmsRepository.updateQuizAttempt(inProgress.id, {
          status: "SUBMITTED",
          answers: originalAnswers,
          score: graded.score,
          maxScore: graded.maxScore,
          percentage: graded.percentage,
          passed: graded.passed,
          submittedAt,
        })
      : await lmsRepository.createQuizAttempt({
          schoolId: params.schoolId,
          quizId: params.quizId,
          studentId: params.studentId,
          status: "SUBMITTED",
          answers: originalAnswers,
          score: graded.score,
          maxScore: graded.maxScore,
          percentage: graded.percentage,
          passed: graded.passed,
          startedAt,
          submittedAt,
        });

    return {
      id: attempt.id,
      quizId: attempt.quizId,
      score: attempt.score,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      passed: attempt.passed,
      submittedAt: attempt.submittedAt.toISOString(),
      review: graded.review,
    };
  },
};
