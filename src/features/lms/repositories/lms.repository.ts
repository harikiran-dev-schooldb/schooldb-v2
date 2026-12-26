import type {
  LmsCourseStatus,
  LmsSubmissionStatus,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type LmsCourseListFilters = {
  academicYearId?: string | null;
  classId?: string;
  subjectId?: string;
  status?: LmsCourseStatus;
  search?: string;
  teacherClassIds?: string[];
};

const courseSummaryInclude = {
  academicYear: { select: { id: true, name: true } },
  class: { select: { id: true, name: true } },
  section: { select: { id: true, name: true } },
  subject: { select: { id: true, name: true } },
  teacher: { select: { id: true, fullName: true } },
  modules: {
    select: {
      id: true,
      _count: { select: { lessons: true } },
    },
  },
} satisfies Prisma.LmsCourseInclude;

export const lmsRepository = {
  async listCourses(schoolId: string, filters: LmsCourseListFilters) {
    const where: Prisma.LmsCourseWhereInput = { schoolId };
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.classId) where.classId = filters.classId;
    if (filters.subjectId) where.subjectId = filters.subjectId;
    if (filters.status) where.status = filters.status;
    if (filters.teacherClassIds) {
      where.classId = filters.classId
        ? filters.teacherClassIds.includes(filters.classId)
          ? filters.classId
          : "__none__"
        : { in: filters.teacherClassIds };
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { subject: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    return prisma.lmsCourse.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      include: courseSummaryInclude,
    });
  },

  async findCourseById(schoolId: string, courseId: string) {
    return prisma.lmsCourse.findFirst({
      where: { id: courseId, schoolId },
      include: {
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        modules: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
          include: {
            lessons: {
              orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
              include: {
                _count: {
                  select: {
                    progress: { where: { completed: true } },
                  },
                },
              },
            },
          },
        },
        assignments: {
          orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
          include: {
            submissions: {
              select: { id: true, status: true },
            },
          },
        },
        quizzes: {
          orderBy: [{ createdAt: "desc" }],
          include: {
            questions: {
              orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
            },
            attempts: {
              where: { status: "SUBMITTED" },
              select: { id: true, passed: true },
            },
          },
        },
      },
    });
  },

  async countEnrolledStudents(
    schoolId: string,
    academicYearId: string | null,
    classId: string,
    sectionId: string | null,
  ) {
    const where: Prisma.StudentEnrollmentWhereInput = {
      schoolId,
      classId,
      active: true,
    };
    if (academicYearId) where.academicYearId = academicYearId;
    if (sectionId) where.sectionId = sectionId;
    return prisma.studentEnrollment.count({ where });
  },

  async createCourse(data: Prisma.LmsCourseUncheckedCreateInput) {
    return prisma.lmsCourse.create({
      data,
      include: courseSummaryInclude,
    });
  },

  async updateCourse(
    schoolId: string,
    courseId: string,
    data: Prisma.LmsCourseUncheckedUpdateInput,
  ) {
    const existing = await prisma.lmsCourse.findFirst({
      where: { id: courseId, schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsCourse.update({
      where: { id: existing.id },
      data,
      include: courseSummaryInclude,
    });
  },

  async deleteCourse(schoolId: string, courseId: string) {
    const result = await prisma.lmsCourse.deleteMany({
      where: { id: courseId, schoolId },
    });
    return result.count > 0;
  },

  async findModuleById(schoolId: string, moduleId: string) {
    return prisma.lmsModule.findFirst({
      where: { id: moduleId, schoolId },
      include: { course: { select: { id: true, classId: true, sectionId: true } } },
    });
  },

  async createModule(data: Prisma.LmsModuleUncheckedCreateInput) {
    return prisma.lmsModule.create({ data });
  },

  async nextModuleOrder(courseId: string) {
    const agg = await prisma.lmsModule.aggregate({
      where: { courseId },
      _max: { displayOrder: true },
    });
    return (agg._max.displayOrder ?? -1) + 1;
  },

  async updateModule(
    schoolId: string,
    moduleId: string,
    data: Prisma.LmsModuleUncheckedUpdateInput,
  ) {
    const existing = await prisma.lmsModule.findFirst({
      where: { id: moduleId, schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsModule.update({ where: { id: existing.id }, data });
  },

  async deleteModule(schoolId: string, moduleId: string) {
    const result = await prisma.lmsModule.deleteMany({
      where: { id: moduleId, schoolId },
    });
    return result.count > 0;
  },

  async findLessonById(schoolId: string, lessonId: string) {
    return prisma.lmsLesson.findFirst({
      where: { id: lessonId, schoolId },
      include: {
        module: {
          select: {
            id: true,
            courseId: true,
            course: {
              select: {
                id: true,
                classId: true,
                sectionId: true,
                academicYearId: true,
                status: true,
              },
            },
          },
        },
      },
    });
  },

  async nextLessonOrder(moduleId: string) {
    const agg = await prisma.lmsLesson.aggregate({
      where: { moduleId },
      _max: { displayOrder: true },
    });
    return (agg._max.displayOrder ?? -1) + 1;
  },

  async createLesson(data: Prisma.LmsLessonUncheckedCreateInput) {
    return prisma.lmsLesson.create({ data });
  },

  async updateLesson(
    schoolId: string,
    lessonId: string,
    data: Prisma.LmsLessonUncheckedUpdateInput,
  ) {
    const existing = await prisma.lmsLesson.findFirst({
      where: { id: lessonId, schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsLesson.update({ where: { id: existing.id }, data });
  },

  async deleteLesson(schoolId: string, lessonId: string) {
    const result = await prisma.lmsLesson.deleteMany({
      where: { id: lessonId, schoolId },
    });
    return result.count > 0;
  },

  async listOptions(schoolId: string) {
    const [academicYears, classes, subjects, teachers] = await Promise.all([
      prisma.academicYear.findMany({
        where: { schoolId },
        orderBy: [{ active: "desc" }, { startDate: "desc" }],
        select: { id: true, name: true, active: true },
      }),
      prisma.class.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          sections: {
            where: { active: true },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true },
          },
        },
      }),
      prisma.subject.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
      prisma.teacher.findMany({
        where: { schoolId, active: true },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true },
      }),
    ]);

    return { academicYears, classes, subjects, teachers };
  },

  async listStudentPublishedCourses(params: {
    schoolId: string;
    studentId: string;
    academicYearId?: string | null;
    classId: string;
    sectionId: string;
    subjectId?: string;
  }) {
    const where: Prisma.LmsCourseWhereInput = {
      schoolId: params.schoolId,
      status: "PUBLISHED",
      classId: params.classId,
      AND: [
        { OR: [{ sectionId: null }, { sectionId: params.sectionId }] },
        ...(params.academicYearId
          ? [{ OR: [{ academicYearId: null }, { academicYearId: params.academicYearId }] }]
          : []),
      ],
    };
    if (params.subjectId) where.subjectId = params.subjectId;

    return prisma.lmsCourse.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
      include: {
        subject: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        modules: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
          include: {
            lessons: {
              where: { published: true },
              select: {
                id: true,
                progress: {
                  where: { studentId: params.studentId, completed: true },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });
  },

  async findStudentCourseDetail(params: {
    schoolId: string;
    studentId: string;
    courseId: string;
    classId: string;
    sectionId: string;
  }) {
    return prisma.lmsCourse.findFirst({
      where: {
        id: params.courseId,
        schoolId: params.schoolId,
        status: "PUBLISHED",
        classId: params.classId,
        OR: [{ sectionId: null }, { sectionId: params.sectionId }],
      },
      include: {
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        modules: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
          include: {
            lessons: {
              where: { published: true },
              orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
              include: {
                progress: {
                  where: { studentId: params.studentId },
                  select: { completed: true, completedAt: true },
                },
              },
            },
          },
        },
        assignments: {
          where: { published: true },
          orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
          include: {
            submissions: {
              where: { studentId: params.studentId },
              take: 1,
            },
          },
        },
        quizzes: {
          where: { published: true },
          orderBy: [{ createdAt: "asc" }],
          include: {
            questions: {
              orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
            },
            attempts: {
              where: { studentId: params.studentId },
              orderBy: [{ submittedAt: "desc" }],
            },
          },
        },
      },
    });
  },

  async upsertLessonProgress(params: {
    schoolId: string;
    lessonId: string;
    studentId: string;
    completed?: boolean;
    watchPercent?: number;
    watchedSeconds?: number;
  }) {
    const now = new Date();
    const existing = await prisma.lmsLessonProgress.findUnique({
      where: {
        lessonId_studentId: {
          lessonId: params.lessonId,
          studentId: params.studentId,
        },
      },
    });

    const nextWatchPercent = Math.max(
      existing?.watchPercent ?? 0,
      params.watchPercent ?? (params.completed ? 100 : 0),
    );
    const nextWatchedSeconds = Math.max(
      existing?.watchedSeconds ?? 0,
      params.watchedSeconds ?? 0,
    );
    const nextCompleted =
      params.completed !== undefined
        ? params.completed
        : (existing?.completed ?? false) || nextWatchPercent >= 90;

    return prisma.lmsLessonProgress.upsert({
      where: {
        lessonId_studentId: {
          lessonId: params.lessonId,
          studentId: params.studentId,
        },
      },
      create: {
        schoolId: params.schoolId,
        lessonId: params.lessonId,
        studentId: params.studentId,
        completed: nextCompleted,
        watchPercent: nextWatchPercent,
        watchedSeconds: nextWatchedSeconds,
        startedAt: now,
        lastWatchedAt:
          params.watchPercent !== undefined || params.watchedSeconds !== undefined
            ? now
            : null,
        completedAt: nextCompleted ? now : null,
      },
      update: {
        completed: nextCompleted,
        watchPercent: nextWatchPercent,
        watchedSeconds: nextWatchedSeconds,
        startedAt: existing?.startedAt ?? now,
        lastWatchedAt:
          params.watchPercent !== undefined || params.watchedSeconds !== undefined
            ? now
            : existing?.lastWatchedAt ?? null,
        completedAt: nextCompleted ? (existing?.completedAt ?? now) : null,
      },
    });
  },

  async findAssignmentById(schoolId: string, assignmentId: string) {
    return prisma.lmsAssignment.findFirst({
      where: { id: assignmentId, schoolId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            classId: true,
            sectionId: true,
            status: true,
          },
        },
      },
    });
  },

  async createAssignment(data: Prisma.LmsAssignmentUncheckedCreateInput) {
    return prisma.lmsAssignment.create({ data });
  },

  async updateAssignment(
    schoolId: string,
    assignmentId: string,
    data: Prisma.LmsAssignmentUncheckedUpdateInput,
  ) {
    const existing = await prisma.lmsAssignment.findFirst({
      where: { id: assignmentId, schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsAssignment.update({ where: { id: existing.id }, data });
  },

  async deleteAssignment(schoolId: string, assignmentId: string) {
    const result = await prisma.lmsAssignment.deleteMany({
      where: { id: assignmentId, schoolId },
    });
    return result.count > 0;
  },

  async listAssignmentSubmissions(schoolId: string, assignmentId: string) {
    return prisma.lmsAssignmentSubmission.findMany({
      where: { schoolId, assignmentId },
      orderBy: [{ submittedAt: "desc" }],
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            admissionNo: true,
          },
        },
      },
    });
  },

  async findSubmissionById(schoolId: string, submissionId: string) {
    return prisma.lmsAssignmentSubmission.findFirst({
      where: { id: submissionId, schoolId },
      include: {
        assignment: {
          select: {
            id: true,
            title: true,
            maxScore: true,
            course: {
              select: {
                id: true,
                classId: true,
                sectionId: true,
              },
            },
          },
        },
      },
    });
  },

  async upsertAssignmentSubmission(params: {
    schoolId: string;
    assignmentId: string;
    studentId: string;
    content: string | null;
    attachmentUrl: string | null;
    attachmentName: string | null;
    isLate: boolean;
    submittedAt: Date;
  }) {
    return prisma.lmsAssignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: params.assignmentId,
          studentId: params.studentId,
        },
      },
      create: {
        schoolId: params.schoolId,
        assignmentId: params.assignmentId,
        studentId: params.studentId,
        content: params.content,
        attachmentUrl: params.attachmentUrl,
        attachmentName: params.attachmentName,
        isLate: params.isLate,
        submittedAt: params.submittedAt,
        status: "SUBMITTED",
      },
      update: {
        content: params.content,
        attachmentUrl: params.attachmentUrl,
        attachmentName: params.attachmentName,
        isLate: params.isLate,
        submittedAt: params.submittedAt,
        status: "SUBMITTED",
      },
    });
  },

  async gradeAssignmentSubmission(params: {
    schoolId: string;
    submissionId: string;
    score: number | null;
    feedback: string | null;
    status: LmsSubmissionStatus;
    gradedByUserId: string;
    gradedByName: string;
  }) {
    const existing = await prisma.lmsAssignmentSubmission.findFirst({
      where: { id: params.submissionId, schoolId: params.schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsAssignmentSubmission.update({
      where: { id: existing.id },
      data: {
        score: params.score,
        feedback: params.feedback,
        status: params.status,
        gradedAt: params.status === "SUBMITTED" ? null : new Date(),
        gradedByUserId: params.gradedByUserId,
        gradedByName: params.gradedByName,
      },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            admissionNo: true,
          },
        },
      },
    });
  },

  async findQuizById(schoolId: string, quizId: string) {
    return prisma.lmsQuiz.findFirst({
      where: { id: quizId, schoolId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            classId: true,
            sectionId: true,
            status: true,
          },
        },
        questions: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });
  },

  async createQuiz(data: Prisma.LmsQuizUncheckedCreateInput) {
    return prisma.lmsQuiz.create({ data });
  },

  async updateQuiz(
    schoolId: string,
    quizId: string,
    data: Prisma.LmsQuizUncheckedUpdateInput,
  ) {
    const existing = await prisma.lmsQuiz.findFirst({
      where: { id: quizId, schoolId },
      select: { id: true },
    });
    if (!existing) return null;
    return prisma.lmsQuiz.update({ where: { id: existing.id }, data });
  },

  async deleteQuiz(schoolId: string, quizId: string) {
    const result = await prisma.lmsQuiz.deleteMany({
      where: { id: quizId, schoolId },
    });
    return result.count > 0;
  },

  async nextQuizQuestionOrder(quizId: string) {
    const agg = await prisma.lmsQuizQuestion.aggregate({
      where: { quizId },
      _max: { displayOrder: true },
    });
    return (agg._max.displayOrder ?? -1) + 1;
  },

  async createQuizQuestion(data: Prisma.LmsQuizQuestionUncheckedCreateInput) {
    return prisma.lmsQuizQuestion.create({ data });
  },

  async createQuizQuestionsMany(
    items: Prisma.LmsQuizQuestionUncheckedCreateInput[],
  ) {
    return prisma.$transaction(
      items.map((data) => prisma.lmsQuizQuestion.create({ data })),
    );
  },

  async findActiveLockingQuizForCourse(
    schoolId: string,
    courseId: string,
    now: Date = new Date(),
  ) {
    return prisma.lmsQuiz.findFirst({
      where: {
        schoolId,
        courseId,
        published: true,
        lockCourseContent: true,
        scheduledStartAt: { lte: now },
        OR: [{ scheduledEndAt: null }, { scheduledEndAt: { gte: now } }],
      },
      orderBy: [{ scheduledStartAt: "asc" }],
      select: {
        id: true,
        title: true,
        scheduledStartAt: true,
        scheduledEndAt: true,
      },
    });
  },

  async findQuizQuestionById(schoolId: string, questionId: string) {
    return prisma.lmsQuizQuestion.findFirst({
      where: { id: questionId, schoolId },
      include: {
        quiz: {
          select: {
            id: true,
            course: {
              select: {
                id: true,
                classId: true,
                sectionId: true,
              },
            },
          },
        },
      },
    });
  },

  async deleteQuizQuestion(schoolId: string, questionId: string) {
    const result = await prisma.lmsQuizQuestion.deleteMany({
      where: { id: questionId, schoolId },
    });
    return result.count > 0;
  },

  async listQuizAttempts(schoolId: string, quizId: string) {
    return prisma.lmsQuizAttempt.findMany({
      where: { schoolId, quizId, status: "SUBMITTED" },
      orderBy: [{ submittedAt: "desc" }],
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            admissionNo: true,
          },
        },
      },
    });
  },

  async countStudentQuizAttempts(
    schoolId: string,
    quizId: string,
    studentId: string,
  ) {
    return prisma.lmsQuizAttempt.count({
      where: { schoolId, quizId, studentId, status: "SUBMITTED" },
    });
  },

  async findInProgressQuizAttempt(
    schoolId: string,
    quizId: string,
    studentId: string,
  ) {
    return prisma.lmsQuizAttempt.findFirst({
      where: { schoolId, quizId, studentId, status: "IN_PROGRESS" },
      orderBy: [{ startedAt: "desc" }],
    });
  },

  async createQuizAttempt(data: Prisma.LmsQuizAttemptUncheckedCreateInput) {
    return prisma.lmsQuizAttempt.create({ data });
  },

  async updateQuizAttempt(
    id: string,
    data: Prisma.LmsQuizAttemptUncheckedUpdateInput,
  ) {
    return prisma.lmsQuizAttempt.update({ where: { id }, data });
  },
};
