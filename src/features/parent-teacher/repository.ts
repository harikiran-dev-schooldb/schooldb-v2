import { prisma } from "@/lib/prisma";

export async function findParentTeacherThreadsForParent(params: {
  schoolId: string;
  parentUserId: string;
}) {
  return prisma.parentTeacherThread.findMany({
    where: { schoolId: params.schoolId, parentUserId: params.parentUserId },
    include: {
      student: { select: { fullName: true, admissionNo: true } },
      parent: { select: { firstName: true, lastName: true } },
      teacher: { select: { firstName: true, lastName: true } },
      messages: {
        include: { sender: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "asc" },
        take: 100,
      },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });
}

export async function findActiveParentStudentLinks(params: {
  schoolId: string;
  parentUserId: string;
}) {
  return prisma.parentStudentLink.findMany({
    where: {
      schoolId: params.schoolId,
      parentUserId: params.parentUserId,
      active: true,
    },
    include: { student: { select: { fullName: true } } },
  });
}

export async function findActiveParentStudentEnrollments(params: {
  schoolId: string;
  parentUserId: string;
}) {
  return prisma.studentEnrollment.findMany({
    where: {
      schoolId: params.schoolId,
      active: true,
      student: {
        parentLinks: {
          some: { parentUserId: params.parentUserId, active: true },
        },
      },
    },
    select: {
      studentId: true,
      academicYearId: true,
      classId: true,
      sectionId: true,
    },
  });
}

export async function findClassTeacherAssignmentsByScopes(params: {
  schoolId: string;
  scopes: Array<{
    academicYearId: string;
    classId: string;
    sectionId: string;
  }>;
}) {
  return prisma.classTeacherAssignment.findMany({
    where: {
      schoolId: params.schoolId,
      active: true,
      OR: params.scopes,
    },
    include: { teacher: { select: { clerkId: true, fullName: true } } },
  });
}

export async function findUsersByClerkIds(clerkUserIds: string[]) {
  if (clerkUserIds.length === 0) return [];
  return prisma.user.findMany({
    where: { clerkUserId: { in: clerkUserIds } },
    select: { id: true, clerkUserId: true },
  });
}

export async function findParentTeacherThreadsForStaff(params: {
  schoolId: string;
  teacherUserId?: string;
}) {
  return prisma.parentTeacherThread.findMany({
    where: {
      schoolId: params.schoolId,
      ...(params.teacherUserId ? { teacherUserId: params.teacherUserId } : {}),
    },
    include: {
      student: { select: { fullName: true, admissionNo: true } },
      parent: { select: { firstName: true, lastName: true } },
      teacher: { select: { firstName: true, lastName: true } },
      messages: {
        include: { sender: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "asc" },
        take: 100,
      },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });
}
