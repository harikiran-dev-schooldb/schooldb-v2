import { Prisma, StudentStatus } from "@/generated/prisma/client";

import { availableForAcademicYear } from "@/features/student-enrollments/enrollment-rules";
import { prisma } from "@/lib/prisma";

export const studentRepository = {
  list(
    where: Prisma.StudentWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.StudentOrderByWithRelationInput;
    },
  ) {
    return prisma.student.findMany({
      where,
      select: {
        id: true,
        admissionNo: true,
        fullName: true,
        imageUrl: true,
        gender: true,
        dob: true,
        bloodGroup: true,
        isRte: true,
        phone: true,
        fatherName: true,
        status: true,
        enrollments: {
          where: { active: true },
          select: {
            rollNo: true,
            academicYear: { select: { name: true, startDate: true } },
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
          orderBy: { academicYear: { startDate: "desc" } },
          take: 1,
        },
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy ?? { createdAt: "desc" },
    });
  },

  count(where: Prisma.StudentWhereInput) {
    return prisma.student.count({ where });
  },

  findByAdmissionNo(schoolId: string, admissionNo: string) {
    return prisma.student.findFirst({ where: { schoolId, admissionNo } });
  },

  findById(id: string, schoolId: string) {
    return prisma.student.findFirst({ where: { id, schoolId } });
  },

  findFirst(where: Prisma.StudentWhereInput) {
    return prisma.student.findFirst({ where });
  },

  create(data: Prisma.StudentCreateInput) {
    return prisma.student.create({ data });
  },

  update(id: string, schoolId: string, data: Prisma.StudentUpdateInput) {
    return prisma.student.update({ where: { id, schoolId }, data });
  },

  changeStatus(
    id: string,
    schoolId: string,
    status: StudentStatus,
    remarks?: string,
  ) {
    return prisma.student.update({
      where: { id, schoolId },
      data: {
        status,
        statusRemarks: remarks,
        statusChangedAt: new Date(),
      },
    });
  },

  options(
    schoolId: string,
    academicYearId: string,
    excludeEnrollmentId?: string,
    mode: "AVAILABLE" | "ENROLLED" = "AVAILABLE",
    classId?: string,
    sectionId?: string,
    syllabusId?: string,
    branchId?: string,
    allowedClassSections?: Array<{ classId: string; sectionId: string }>,
  ) {
    return prisma.student.findMany({
      where: {
        schoolId,
        status: "ACTIVE",

        enrollments:
          mode === "ENROLLED"
            ? {
                some: {
                  academicYearId,
                  active: true,
                  ...(classId ? { classId } : {}),
                  ...(sectionId ? { sectionId } : {}),
                  ...(branchId
                    ? { class: { branchId } }
                    : syllabusId
                      ? { class: { branch: { syllabusId } } }
                      : {}),
                  ...(allowedClassSections
                    ? { OR: allowedClassSections.map((scope) => ({ classId: scope.classId, sectionId: scope.sectionId })) }
                    : {}),
                },
              }
            : availableForAcademicYear(
                academicYearId,
                excludeEnrollmentId,
              ),
      },

      select: {
        id: true,
        admissionNo: true,
        fullName: true,
        imageUrl: true,

        enrollments: {
          where: {
            active: true,
            ...(mode === "ENROLLED" ? { academicYearId } : {}),
            ...(classId ? { classId } : {}),
            ...(sectionId ? { sectionId } : {}),
            ...(branchId
              ? { class: { branchId } }
              : syllabusId
                ? { class: { branch: { syllabusId } } }
                : {}),
            ...(allowedClassSections
              ? { OR: allowedClassSections.map((scope) => ({ classId: scope.classId, sectionId: scope.sectionId })) }
              : {}),
          },

          orderBy: {
            admissionDate: "desc",
          },

          select: {
            rollNo: true,
            class: {
              select: {
                id: true,
                name: true,
                branch: {
                  select: {
                    id: true,
                    name: true,
                    syllabus: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },

            section: {
              select: {
                id: true,
                name: true,
              },
            },
          },

          take: 1,
        },
      },

      orderBy: {
        fullName: "asc",
      },
    });
  },

  profile(id: string, schoolId: string) {
    return prisma.student.findFirst({
      where: { id, schoolId },
      include: {
        enrollments: {
          include: {
            academicYear: true,
            class: true,
            section: true,
            houseAssignment: {
              include: { house: true },
            },
          },
          orderBy: { academicYear: { startDate: "desc" } },
        },
      },
    });
  },
};
