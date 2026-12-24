import { prisma } from "@/lib/prisma";

export async function findActiveWorkflowAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
}

export async function findStrategicWorkflows(params: {
  schoolId: string;
  isAdmin: boolean;
  userId: string;
}) {
  const visibility = params.isAdmin
    ? {}
    : {
        OR: [
          { confidential: false },
          { ownerUserId: params.userId },
          { createdByUserId: params.userId },
        ],
      };

  return prisma.strategicWorkflow.findMany({
    where: { schoolId: params.schoolId, ...visibility },
    include: {
      owner: { select: { firstName: true, lastName: true, email: true } },
      teacher: { select: { fullName: true } },
      studentEnrollment: {
        select: {
          student: { select: { fullName: true, admissionNo: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 3,
        include: {
          actor: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
    orderBy: [
      { status: "asc" },
      { priority: "desc" },
      { dueAt: "asc" },
      { updatedAt: "desc" },
    ],
    take: 300,
  });
}

export async function findStrategicWorkflowStaff(params: {
  schoolId: string;
  roles: string[];
}) {
  return prisma.membership.findMany({
    where: {
      schoolId: params.schoolId,
      isActive: true,
      role: { in: params.roles as never[] },
    },
    select: {
      userId: true,
      role: true,
      user: { select: { firstName: true, lastName: true, email: true } },
    },
    orderBy: { role: "asc" },
  });
}

export async function findStrategicWorkflowStudents(params: {
  schoolId: string;
  academicYearId: string;
}) {
  return prisma.studentEnrollment.findMany({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      active: true,
      student: { status: "ACTIVE" },
    },
    select: {
      id: true,
      rollNo: true,
      student: { select: { fullName: true, admissionNo: true } },
      class: { select: { name: true } },
      section: { select: { name: true } },
    },
    orderBy: [
      { class: { displayOrder: "asc" } },
      { section: { displayOrder: "asc" } },
      { rollNo: "asc" },
    ],
    take: 2000,
  });
}

export async function findStrategicWorkflowTeachers(schoolId: string) {
  return prisma.teacher.findMany({
    where: { schoolId, active: true },
    select: { id: true, employeeId: true, fullName: true },
    orderBy: { fullName: "asc" },
  });
}
