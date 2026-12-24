import { sortRoster } from "@/lib/roster-order";
import { sortStudentDirectory, type StudentSortColumn } from "@/lib/student-directory-sort";
import { Prisma, StudentStatus } from "@/generated/prisma/client";

import { availableForAcademicYear } from "@/features/student-enrollments/enrollment-rules";
import { prisma } from "@/lib/prisma";

export const studentRepository = {
  async list(
    where: Prisma.StudentWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.StudentOrderByWithRelationInput;
      enrollmentWhere?: Prisma.StudentEnrollmentWhereInput;
      sortBy?: StudentSortColumn;
      sortOrder?: "asc" | "desc";
    },
  ) {
    const candidates = options?.orderBy ? null : await prisma.student.findMany({
      where,
      select: { id: true, admissionNo: true, fullName: true, dob: true, gender: true, bloodGroup: true, isRte: true, fatherName: true, status: true, phone: options?.sortBy === "phone", enrollments: {
        where: options?.enrollmentWhere ?? { active: true }, orderBy: { academicYear: { startDate: "desc" } }, take: 1,
        select: { rollNo: true, class: { select: { name: true, displayOrder: true } }, section: { select: { name: true, displayOrder: true } } },
      } },
    });
    const orderedIds = candidates ? sortStudentDirectory(candidates, options?.sortBy, options?.sortOrder).slice(options?.skip ?? 0, options?.take === undefined ? undefined : (options?.skip ?? 0) + options.take).map(row => row.id) : null;
    const rows = await prisma.student.findMany({
      where: orderedIds ? { AND: [where, { id: { in: orderedIds } }] } : where,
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
          where: options?.enrollmentWhere ?? { active: true },
          select: {
            rollNo: true,
            academicYear: { select: { name: true, startDate: true } },
            class: { select: { name: true, displayOrder: true } },
            section: { select: { name: true, displayOrder: true } },
          },
          orderBy: { academicYear: { startDate: "desc" } },
          take: 1,
        },
      },
      skip: orderedIds ? undefined : options?.skip,
      take: orderedIds ? undefined : options?.take,
      orderBy: options?.orderBy ?? { createdAt: "desc" },
    });
    if (!orderedIds) return rows;
    const positions = new Map(orderedIds.map((id, index) => [id, index]));
    return rows.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!);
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
                displayOrder: true,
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
                displayOrder: true,
              },
            },
          },

          take: 1,
        },
      },

      orderBy: {
        fullName: "asc",
      },
    }).then(sortRoster);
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
