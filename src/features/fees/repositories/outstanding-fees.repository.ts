import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sortColumnRows, type ColumnSort } from "@/lib/column-sort";
import { outstandingSortColumns } from "../fee-table-sort";

type OutstandingFeesFilters = {
  schoolId: string;
  search?: string;
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
  academicYearId?: string;
  installmentName?: string;
  dueBefore?: Date;
  searchInstallmentNames?: boolean;
  allowedClassSections?: Array<{
    academicYearId: string;
    classId: string;
    sectionId: string;
  }>;
};

const whereClause = ({
  schoolId,
  search,
  syllabusId,
  branchId,
  classId,
  sectionId,
  academicYearId,
  installmentName,
  dueBefore,
  searchInstallmentNames,
  allowedClassSections,
}: OutstandingFeesFilters): Prisma.StudentFeeInstallmentWhereInput => ({
  ...(installmentName ? { name: installmentName } : {}),
  ...(dueBefore ? { dueDate: { lt: dueBefore } } : {}),
  ...(search && searchInstallmentNames ? { OR: [
    { name: { contains: search, mode: "insensitive" } },
    { studentFeeItem: { studentFee: { studentEnrollment: { student: {
      OR: [
        { fullName: { contains: search, mode: "insensitive" } },
        { admissionNo: { contains: search, mode: "insensitive" } },
      ],
    } } } } },
  ] } : {}),
  status: {
    in: ["PENDING", "PARTIAL"],
  },

  studentFeeItem: {
    studentFee: {
      schoolId,
      active: true,

      ...(academicYearId
        ? {
            feePlan: {
              academicYearId,
            },
          }
        : {}),

      studentEnrollment: {
        student: {
          status: { in: ["ACTIVE", "ALUMNI"] },
          ...(search && !searchInstallmentNames
            ? {
                OR: [
                  { fullName: { contains: search, mode: "insensitive" as const } },
                  { admissionNo: { contains: search, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        ...(allowedClassSections
          ? allowedClassSections.length > 0
            ? {
              OR: allowedClassSections.map((scope) => ({
                academicYearId: scope.academicYearId,
                classId: scope.classId,
                sectionId: scope.sectionId,
              })),
            }
            : { id: { in: [] } }
          : {}),
        ...(branchId || syllabusId
          ? {
              class: {
                ...(branchId ? { branchId } : {}),
                ...(syllabusId ? { branch: { syllabusId } } : {}),
              },
            }
          : {}),
        ...(classId
          ? {
              classId,
            }
          : {}),

        ...(sectionId
          ? {
              sectionId,
            }
          : {}),

      },
    },
  },
});

export const outstandingFeesRepository = {
  count(filters: OutstandingFeesFilters) {
    return prisma.studentFeeInstallment.count({
      where: whereClause(filters),
    });
  },

  aggregate(filters: OutstandingFeesFilters) {
    return prisma.studentFeeInstallment.aggregate({
      where: whereClause(filters),

      _sum: {
        payableAmount: true,
        concession: true,
        paidAmount: true,
      },
    });
  },

  list(
    filters: OutstandingFeesFilters,
    page: number,
    pageSize: number,
    sort?: ColumnSort,
  ) {
    return prisma.studentFeeInstallment.findMany({
      where: whereClause(filters),

      orderBy: [
        {
          dueDate: "asc",
        },
        {
          id: "asc",
        },
      ],

      skip: sort ? undefined : (page - 1) * pageSize,
      take: sort ? undefined : pageSize,

      select: {
        id: true,
        name: true,
        amount: true,
        concession: true,
        payableAmount: true,
        paidAmount: true,
        dueDate: true,
        status: true,

        studentFeeItem: {
          select: {
            feeCategory: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },

            studentFee: {
              select: {
                id: true,

                studentEnrollment: {
                  select: {
                    id: true,
                    rollNo: true,

                    student: {
                      select: {
                        id: true,
                        admissionNo: true,
                        fullName: true,
                      },
                    },

                    class: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },

                    section: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },

                feePlan: {
                  select: {
                    id: true,
                    name: true,

                    academicYear: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }).then(rows => sort ? sortColumnRows(rows, sort, outstandingSortColumns).slice((page - 1) * pageSize, page * pageSize) : rows);
  },
};
