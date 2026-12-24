import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { requireMembership, teacherClassScope } from "@/lib/auth";
import { isSelfServiceRole } from "@/lib/access-control";
import { listAccessibleStudents } from "@/lib/student-access";
import { notificationVisibility } from "./visibility";

export async function notificationContext(schoolSlug: string) {
  const membership = await requireMembership(schoolSlug);

  if (!isSelfServiceRole(membership.role)) {
    const audience: Prisma.AnnouncementWhereInput[] = [{ targetType: "SCHOOL" }];
    audience.push({ targetType: "MEMBERSHIP", targetId: membership.id });
    if (process.env.ADMISSION_STAFF_REMINDERS_ENABLED === "true" && hasModuleAccess(membership,"ADMISSIONS","VIEW") && isRouteAllowed(membership.school,"admissions")) audience.push({targetType:"ADMISSION_STAFF",targetId:membership.id});

    if (["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      audience.push({ targetType: "ADMIN" });
    }

    if (membership.role === "TEACHER") {
      const ownTeacher = await prisma.teacher.findFirst({
        where: {
          schoolId: membership.schoolId,
          active: true,
          clerkId: membership.user.clerkUserId,
        },
        select: { id: true },
      });
      if (ownTeacher) audience.push({ targetType: "TEACHER", targetId: ownTeacher.id });
      const allocations = await teacherClassScope(membership.schoolId);
      const classIds = Array.from(
        new Set(allocations.map((allocation) => allocation.classId)),
      );
      const sectionIds = Array.from(
        new Set(allocations.map((allocation) => allocation.sectionId)),
      );
      const classScopes = classIds.length
        ? await prisma.class.findMany({
            where: { schoolId: membership.schoolId, id: { in: classIds } },
            select: {
              branchId: true,
              branch: { select: { syllabusId: true } },
            },
          })
        : [];
      const branchIds = Array.from(new Set(classScopes.map((item) => item.branchId)));
      const syllabusIds = Array.from(
        new Set(classScopes.map((item) => item.branch.syllabusId)),
      );
      if (syllabusIds.length > 0) {
        audience.push({ targetType: "SYLLABUS", targetId: { in: syllabusIds } });
      }
      if (branchIds.length > 0) {
        audience.push({ targetType: "BRANCH", targetId: { in: branchIds } });
      }
      if (classIds.length > 0) {
        audience.push({ targetType: "CLASS", targetId: { in: classIds } });
      }
      if (sectionIds.length > 0) {
        audience.push({ targetType: "SECTION", targetId: { in: sectionIds } });
      }
    }

    const now = new Date();
    return {
      membership,
      where: {
        schoolId: membership.schoolId,
        archived: false,
        publishedAt: { lte: now },
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          { OR: audience },
          { OR: [{ sourceType: null }, { sourceType: { not: "BIRTHDAY_SUMMARY" } }] },
        ],
      },
    };
  }

  const { students } = await listAccessibleStudents(schoolSlug);
  const visibility = notificationVisibility(membership.schoolId, students);
  return {
    membership,
    where: visibility,
  };
}

export async function unreadNotificationCount(schoolSlug: string) {
  const { membership, where } = await notificationContext(schoolSlug);
  return prisma.announcement.count({
    where: { ...where, reads: { none: { userId: membership.userId } } },
  });
}

export async function getNotificationsManagementPageData(params: {
  schoolId: string;
  teacherId?: string;
  userId?: string;
  page: number;
  pageSize: number;
}) {
  const {
    findActiveNotificationsAcademicYear,
    findActiveTeacherClassAssignments,
    findAnnouncementsPage,
  } = await import("./repository");

  const [academicYear, [announcements, totalCount], classAssignments] =
    await Promise.all([
      findActiveNotificationsAcademicYear(params.schoolId),
      findAnnouncementsPage({
        schoolId: params.schoolId,
        createdByUserId: params.teacherId ? params.userId : undefined,
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      params.teacherId
        ? findActiveTeacherClassAssignments(params.schoolId, params.teacherId)
        : Promise.resolve([]),
    ]);

  return {
    academicYearId: academicYear?.id ?? null,
    announcements,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / params.pageSize)),
    classAssignments,
  };
}
