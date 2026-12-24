import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function findActiveStudentAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
}

export async function findSchoolIdCardSettings(schoolId: string) {
  return prisma.school.findUniqueOrThrow({
    where: { id: schoolId },
    select: {
      name: true,
      logo: true,
      idCardSetting: {
        select: {
          orientation: true,
          widthMm: true,
          heightMm: true,
          showBack: true,
          backImageUrl: true,
          backContent: true,
          updatedAt: true,
        },
      },
    },
  });
}

export async function findIdCardEnrollments(params: {
  schoolId: string;
  academicYearId: string;
  studentId?: string;
  classId?: string;
  sectionId?: string;
}) {
  return prisma.studentEnrollment.findMany({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      active: true,
      student: { status: "ACTIVE" },
      ...(params.studentId
        ? { studentId: params.studentId }
        : {
            classId: params.classId,
            ...(params.sectionId ? { sectionId: params.sectionId } : {}),
          }),
    },
    orderBy: [
      { class: { displayOrder: "asc" } },
      { section: { displayOrder: "asc" } },
      { rollNo: "asc" },
      { student: { fullName: "asc" } },
    ],
    take: 200,
    select: {
      rollNo: true,
      academicYear: { select: { name: true } },
      class: { select: { displayOrder: true, name: true } },
      section: { select: { displayOrder: true, name: true } },
      student: {
        select: {
          admissionNo: true,
          fullName: true,
          imageUrl: true,
          fatherName: true,
          motherName: true,
          guardianName: true,
          guardianPhone: true,
          fatherPhone: true,
          motherPhone: true,
          alternatePhone: true,
          phone: true,
          address: true,
          bloodGroup: true,
        },
      },
    },
  });
}

export async function countCertificateRegisterStats(params: {
  schoolId: string;
  where: Prisma.CertificateIssueWhereInput;
}) {
  return Promise.all([
    prisma.certificateIssue.count({ where: params.where }),
    prisma.certificateIssue.count({ where: { schoolId: params.schoolId } }),
    prisma.certificateIssue.count({
      where: { schoolId: params.schoolId, status: "ISSUED" },
    }),
    prisma.certificateIssue.count({
      where: { schoolId: params.schoolId, status: "CANCELLED" },
    }),
  ]);
}

export async function findCertificateIssuesPage(params: {
  where: Prisma.CertificateIssueWhereInput;
  skip: number;
  take: number;
}) {
  return prisma.certificateIssue.findMany({
    where: params.where,
    orderBy: { issuedAt: "desc" },
    skip: params.skip,
    take: params.take,
    select: {
      id: true,
      certificateNo: true,
      type: true,
      status: true,
      purpose: true,
      issuedAt: true,
      issuedByName: true,
      printCount: true,
      cancellationNote: true,
      student: { select: { id: true, fullName: true, admissionNo: true } },
    },
  });
}

export async function findSchoolCertificateSetting(schoolId: string) {
  return prisma.schoolCertificateSetting.findUnique({
    where: { schoolId },
    select: {
      headerSubtitle: true,
      bonafideContent: true,
      studyContent: true,
      transferContent: true,
      footerNote: true,
      signatoryLabel: true,
    },
  });
}

export async function findStudentForCertificate(params: {
  id: string;
  schoolId: string;
}) {
  return prisma.student.findFirst({
    where: { id: params.id, schoolId: params.schoolId },
    select: {
      admissionNo: true,
      fullName: true,
      dob: true,
      joinedDate: true,
      imageUrl: true,
      fatherName: true,
      motherName: true,
      guardianName: true,
      guardianPhone: true,
      fatherPhone: true,
      motherPhone: true,
      alternatePhone: true,
      phone: true,
      address: true,
      bloodGroup: true,
      status: true,
      statusChangedAt: true,
      statusRemarks: true,
      parentLinks: {
        where: { active: true },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { parentUser: { select: { firstName: true, lastName: true } } },
      },
      school: {
        select: {
          name: true,
          logo: true,
          idCardSetting: {
            select: {
              orientation: true,
              widthMm: true,
              heightMm: true,
              showBack: true,
              backImageUrl: true,
              backContent: true,
              updatedAt: true,
            },
          },
          certificateSetting: {
            select: {
              headerSubtitle: true,
              bonafideContent: true,
              studyContent: true,
              transferContent: true,
              footerNote: true,
              signatoryLabel: true,
            },
          },
        },
      },
      enrollments: {
        orderBy: [{ active: "desc" }, { updatedAt: "desc" }],
        take: 1,
        select: {
          rollNo: true,
          academicYear: { select: { name: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
    },
  });
}

export async function findStudentCertificateIssue(params: {
  id: string;
  schoolId: string;
  studentId: string;
  type: "BONAFIDE" | "STUDY" | "TRANSFER";
}) {
  return prisma.certificateIssue.findFirst({
    where: {
      id: params.id,
      schoolId: params.schoolId,
      studentId: params.studentId,
      type: params.type,
    },
    select: { id: true, certificateNo: true, status: true, issuedAt: true },
  });
}

export async function loadConfidentialCareQueue(params: {
  schoolId: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  today: Date;
  page: number;
}) {
  const { runSerializableTransaction } = await import("@/lib/prisma-transaction");
  return runSerializableTransaction(async (tx) => {
    const where = {
      schoolId: params.schoolId,
      status: { in: ["OPEN", "FOLLOW_UP"] },
    };
    const [open, followUp, resolved, overdue, students, rows] = await Promise.all([
      tx.confidentialStudentConcern.count({
        where: { schoolId: params.schoolId, status: "OPEN" },
      }),
      tx.confidentialStudentConcern.count({
        where: { schoolId: params.schoolId, status: "FOLLOW_UP" },
      }),
      tx.confidentialStudentConcern.count({
        where: { schoolId: params.schoolId, status: "RESOLVED" },
      }),
      tx.confidentialStudentConcern.count({
        where: { ...where, followUpDate: { lte: params.today } },
      }),
      tx.student.count({
        where: {
          schoolId: params.schoolId,
          confidentialConcerns: { some: where },
        },
      }),
      tx.confidentialStudentConcern.findMany({
        where,
        orderBy: [
          { followUpDate: { sort: "asc", nulls: "last" } },
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (params.page - 1) * 20,
        take: 20,
        select: {
          id: true,
          category: true,
          status: true,
          followUpDate: true,
          student: { select: { id: true, fullName: true, admissionNo: true } },
        },
      }),
    ]);
    await tx.confidentialStudentCareAudit.create({
      data: {
        schoolId: params.schoolId,
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: "VIEW_QUEUE",
      },
    });
    return { open, followUp, resolved, overdue, students, rows };
  });
}
