import { admissionReviewWhere } from "@/features/admissions/review-queue";
import { PIPELINE_STAGES } from "@/features/admissions/pipeline-policy";
import { prisma } from "@/lib/prisma";

export async function findPublicEnquirySchool(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: {
      name: true,
      academicYears: {
        where: {
          admissionsEnabled: true,
          admissionPublicEnquiriesEnabled: true,
        },
        orderBy: { startDate: "desc" },
        select: { id: true, name: true },
      },
      classes: {
        where: { active: true },
        orderBy: { displayOrder: "asc" },
        select: { id: true, name: true },
      },
    },
  });
}

export async function findPublicTrackSchool(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true },
  });
}

export async function groupAdmissionApplicationsByStatus(schoolId: string) {
  return prisma.admissionApplication.groupBy({
    by: ["academicYearId", "applyingClassId", "status"],
    where: { schoolId },
    _count: { _all: true },
  });
}

export async function findAdmissionsEnabledYears(schoolId: string) {
  return prisma.academicYear.findMany({
    where: { schoolId, admissionsEnabled: true },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true },
  });
}

export async function findAllSchoolAcademicYears(schoolId: string) {
  return prisma.academicYear.findMany({
    where: { schoolId },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true, active: true, admissionsEnabled: true },
  });
}

export async function findSchoolAdmissionSetting(schoolId: string) {
  return prisma.schoolAdmissionSetting.findUnique({
    where: { schoolId },
  });
}

export async function findAdmissionsDashboardMetrics(
  schoolId: string,
  academicYearId: string,
  now: Date,
  weekAgo: Date,
) {
  const scope = { schoolId, academicYearId };
  return Promise.all([
    prisma.admissionEnquiry.count({
      where: { ...scope, state: { in: ["OPEN", "LINKED"] } },
    }),
    prisma.admissionApplication.count({ where: scope }),
    prisma.admissionApplication.count({ where: { ...scope, status: "CONVERTED" } }),
    prisma.admissionApplication.count({
      where: { ...scope, status: { in: ["SUBMITTED", "UNDER_REVIEW", "WAITLISTED"] } },
    }),
    prisma.admissionContactTask.count({
      where: {
        schoolId,
        completedAt: null,
        dueAt: { lte: now },
        OR: [
          { application: { academicYearId } },
          { enquiry: { academicYearId } },
        ],
      },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("documents", now) },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("stalled", now) },
    }),
    prisma.admissionEnquiry.count({
      where: { ...scope, createdAt: { gte: weekAgo } },
    }),
    prisma.admissionApplication.findMany({
      where: scope,
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        applicationNo: true,
        studentName: true,
        status: true,
        updatedAt: true,
        applyingClass: { select: { name: true } },
      },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("entrance-today", now) },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("interview-today", now) },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("approved", now) },
    }),
    prisma.admissionApplication.count({
      where: { ...scope, ...admissionReviewWhere("waitlisted", now) },
    }),
  ]);
}

export async function findAdmissionsAnalyticsCounts(
  schoolId: string,
  academicYearId: string,
) {
  const scope = { schoolId, academicYearId };
  return Promise.all([
    prisma.admissionEnquiry.groupBy({
      by: ["state"],
      where: scope,
      _count: { _all: true },
    }),
    prisma.admissionApplication.groupBy({
      by: ["status", "applyingClassId"],
      where: scope,
      _count: { _all: true },
    }),
    prisma.class.findMany({
      where: { schoolId },
      select: { id: true, name: true },
      orderBy: { displayOrder: "asc" },
    }),
    prisma.admissionEnquiry.groupBy({
      by: ["source"],
      where: { ...scope, state: { in: ["OPEN", "LINKED", "CLOSED"] } },
      _count: { _all: true },
    }),
    prisma.admissionEnquiry.groupBy({
      by: ["closeReason"],
      where: { ...scope, state: "CLOSED" },
      _count: { _all: true },
    }),
  ]);
}

export async function findAdmissionsPipelineData(params: {
  schoolId: string;
  academicYearId: string;
  classId?: string;
  admin: boolean;
  actorMemberId: string;
  now: Date;
}) {
  const { schoolId, academicYearId, classId, admin, actorMemberId, now } = params;
  const scope = {
    schoolId,
    academicYearId,
    ...(classId ? { applyingClassId: classId } : {}),
  };

  return Promise.all([
    Promise.all(
      PIPELINE_STAGES.map(async (stage) => {
        const where = { ...scope, status: stage.status };
        const [count, items] = await Promise.all([
          admin
            ? prisma.admissionApplication.count({ where })
            : Promise.resolve(null),
          prisma.admissionApplication.findMany({
            where,
            orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
            take: 10,
            select: {
              id: true,
              applicationNo: true,
              studentName: true,
              applyingClass: { select: { name: true } },
              entranceStage: true,
              interviewStage: true,
              submittedAt: true,
              contactTasks: {
                where: { schoolId, completedAt: null },
                orderBy: { dueAt: "asc" },
                take: 1,
                select: { dueAt: true, assignedName: true },
              },
            },
          }),
        ]);
        return { ...stage, count, items };
      }),
    ),
    admin
      ? prisma.admissionEnquiry.count({
          where: {
            schoolId,
            academicYearId,
            ...(classId ? { classId } : {}),
            state: "OPEN",
          },
        })
      : Promise.resolve(null),
    admin
      ? prisma.admissionApplication.groupBy({
          by: ["applyingClassId", "status"],
          where: scope,
          _count: { _all: true },
        })
      : Promise.resolve([]),
    prisma.admissionContactTask.findMany({
      where: {
        schoolId,
        completedAt: null,
        dueAt: { lte: now },
        ...(!admin ? { assignedMemberId: actorMemberId } : {}),
        OR: [
          {
            application: {
              ...scope,
              status: {
                in: [
                  "DRAFT",
                  "SUBMITTED",
                  "UNDER_REVIEW",
                  "WAITLISTED",
                  "APPROVED",
                ],
              },
            },
          },
          {
            enquiry: {
              schoolId,
              academicYearId,
              ...(classId ? { classId } : {}),
              state: { in: ["OPEN", "LINKED"] },
            },
          },
        ],
      },
      orderBy: [{ dueAt: "asc" }, { id: "asc" }],
      take: 10,
      select: {
        id: true,
        assignedName: true,
        dueAt: true,
        application: { select: { studentName: true, applicationNo: true } },
        enquiry: { select: { studentName: true } },
      },
    }),
  ]);
}

export async function findAdmissionsSetupCounts(schoolId: string) {
  const scope = { schoolId };
  return Promise.all([
    prisma.syllabus.count({ where: { ...scope, active: true } }),
    prisma.academicBranch.count({
      where: { ...scope, active: true, syllabus: { active: true, schoolId } },
    }),
    prisma.section.findMany({
      where: { active: true, class: { ...scope, active: true } },
      select: { classId: true },
      distinct: ["classId"],
    }),
    prisma.membership.count({
      where: {
        ...scope,
        isActive: true,
        role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"] },
      },
    }),
    prisma.schoolAdmissionSetting.findUnique({ where: scope }),
  ]);
}

export async function findAdmissionPrintApplication(
  schoolId: string,
  id: string,
) {
  return prisma.admissionApplication.findFirst({
    where: { id, schoolId },
    include: {
      school: { select: { name: true } },
      academicYear: { select: { name: true } },
      applyingClass: { select: { name: true } },
      preferredSection: { select: { name: true } },
      documents: { orderBy: { createdAt: "asc" } },
      history: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function findOpenAdmissionEnquiryForUndertaking(
  schoolId: string,
  id: string,
) {
  return prisma.admissionEnquiry.findFirst({
    where: { id, schoolId, state: "OPEN" },
    include: {
      school: { select: { name: true } },
      academicYear: { select: { name: true, admissionAgePolicy: true } },
      applyingClass: { select: { name: true } },
    },
  });
}

export async function findActiveClassesByIds(schoolId: string, ids: string[]) {
  return prisma.class.findMany({
    where: { schoolId, active: true, id: { in: ids } },
    select: { name: true },
    orderBy: { displayOrder: "asc" },
  });
}
