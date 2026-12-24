import type { Prisma, StudentDocumentType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function findStudentDocumentTypes(schoolId: string, studentId: string) {
  return prisma.studentDocument.findMany({
    where: { schoolId, studentId, visibleToFamily: true },
    distinct: ["type"],
    select: { type: true },
    orderBy: { type: "asc" },
  });
}

export async function countStudentDocuments(params: {
  schoolId: string;
  studentId: string;
  type?: StudentDocumentType;
}) {
  return prisma.studentDocument.count({
    where: {
      schoolId: params.schoolId,
      studentId: params.studentId,
      visibleToFamily: true,
      ...(params.type ? { type: params.type } : {}),
    },
  });
}

export async function findStudentDocumentsPage(params: {
  schoolId: string;
  studentId: string;
  type?: StudentDocumentType;
  skip: number;
  take: number;
}) {
  return prisma.studentDocument.findMany({
    where: {
      schoolId: params.schoolId,
      studentId: params.studentId,
      visibleToFamily: true,
      ...(params.type ? { type: params.type } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: params.skip,
    take: params.take,
    select: {
      id: true,
      name: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      notes: true,
      createdAt: true,
    },
  });
}

export async function findActiveStudentFeeAssignments(params: {
  schoolId: string;
  studentId: string;
  academicYearId: string;
}) {
  return prisma.studentFee.findMany({
    where: {
      schoolId: params.schoolId,
      active: true,
      studentEnrollment: {
        schoolId: params.schoolId,
        studentId: params.studentId,
        academicYearId: params.academicYearId,
        student: { status: "ACTIVE" },
      },
    },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function findCashfreePaymentOrder(params: {
  providerOrderId: string;
  schoolId: string;
  studentEnrollmentId: string;
}) {
  return prisma.cashfreePaymentOrder.findFirst({
    where: {
      providerOrderId: params.providerOrderId,
      schoolId: params.schoolId,
      studentEnrollmentId: params.studentEnrollmentId,
    },
  });
}

export async function findHomeworkSubjects(where: Prisma.HomeworkWhereInput) {
  return prisma.homework.findMany({
    where,
    distinct: ["subjectId"],
    select: {
      subjectId: true,
      subject: { select: { name: true } },
    },
  });
}

export async function countHomework(where: Prisma.HomeworkWhereInput) {
  return prisma.homework.count({ where });
}

export async function findHomeworkPage(params: {
  where: Prisma.HomeworkWhereInput;
  skip: number;
  take: number;
}) {
  return prisma.homework.findMany({
    where: params.where,
    skip: params.skip,
    take: params.take,
    orderBy: [{ assignedDate: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      description: true,
      assignedDate: true,
      dueDate: true,
      attachment: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
}

export async function countStudentLeaveRequests(where: Prisma.LeaveRequestWhereInput) {
  return prisma.leaveRequest.count({ where });
}

export async function findStudentLeaveRequestsPage(params: {
  where: Prisma.LeaveRequestWhereInput;
  skip: number;
  take: number;
}) {
  return prisma.leaveRequest.findMany({
    where: params.where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: params.skip,
    take: params.take,
  });
}

export async function countStudentLibraryLoans(where: Prisma.LibraryLoanWhereInput) {
  return prisma.libraryLoan.count({ where });
}

export async function findStudentLibraryLoansPage(params: {
  where: Prisma.LibraryLoanWhereInput;
  skip: number;
  take: number;
}) {
  return prisma.libraryLoan.findMany({
    where: params.where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: params.skip,
    take: params.take,
    select: {
      id: true,
      issuedAt: true,
      dueAt: true,
      returnedAt: true,
      renewedCount: true,
      fineAmount: true,
      copy: {
        select: {
          barcode: true,
          book: { select: { title: true, author: true, shelf: true } },
        },
      },
    },
  });
}

export async function findActiveStudentTransportAssignment(params: {
  schoolId: string;
  studentEnrollmentId: string;
}) {
  return prisma.studentTransportAssignment.findFirst({
    where: {
      schoolId: params.schoolId,
      studentEnrollmentId: params.studentEnrollmentId,
      active: true,
      route: { active: true },
      stop: { active: true },
    },
    orderBy: { createdAt: "desc" },
    select: {
      pickupEnabled: true,
      dropEnabled: true,
      startDate: true,
      notes: true,
      route: {
        select: {
          code: true,
          name: true,
          pickupStart: true,
          dropStart: true,
          vehicle: {
            select: {
              registrationNo: true,
              name: true,
              type: true,
              driverName: true,
              driverPhone: true,
              attendantName: true,
              attendantPhone: true,
            },
          },
          stops: {
            where: { active: true },
            orderBy: { sequence: "asc" },
            select: {
              id: true,
              name: true,
              sequence: true,
              pickupTime: true,
              dropTime: true,
            },
          },
        },
      },
      stop: {
        select: {
          id: true,
          name: true,
          pickupTime: true,
          dropTime: true,
          monthlyFee: true,
        },
      },
    },
  });
}
