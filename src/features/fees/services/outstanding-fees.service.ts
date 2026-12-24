import { outstandingFeesRepository } from "../repositories/outstanding-fees.repository";
import type { ColumnSort } from "@/lib/column-sort";


type OutstandingFeesInput = {
  sort?: ColumnSort;
  schoolId: string;
  search?: string;
  classId?: string;
  sectionId?: string;
  academicYearId?: string;
  installmentName?: string;
  dueBefore?: Date;
  searchInstallmentNames?: boolean;
  page: number;
  pageSize: number;
  allowedClassSections?: Array<{
    academicYearId: string;
    classId: string;
    sectionId: string;
  }>;
};

export const outstandingFeesService = {
  async summary(input: Omit<OutstandingFeesInput, "page" | "pageSize">) {
    const filters = {
      schoolId: input.schoolId,
      search: input.search,
      classId: input.classId,
      sectionId: input.sectionId,
      academicYearId: input.academicYearId,
      installmentName: input.installmentName,
      dueBefore: input.dueBefore,
      searchInstallmentNames: input.searchInstallmentNames,
      allowedClassSections: input.allowedClassSections,
    };

    const [total, aggregate] = await Promise.all([
      outstandingFeesRepository.count(filters),
      outstandingFeesRepository.aggregate(filters),
    ]);

    const totalPayable = Number(aggregate._sum.payableAmount ?? 0);
    const totalConcession = Number(aggregate._sum.concession ?? 0);
    const totalPaid = Number(aggregate._sum.paidAmount ?? 0);

    return {
      installmentCount: total,
      totalPayable,
      totalConcession,
      totalPaid,
      outstanding: Math.max(0, totalPayable - totalPaid),
    };
  },


  async list(input: OutstandingFeesInput) {
    const {
      schoolId,
      search,
      classId,
      sectionId,
      academicYearId,
      installmentName,
      dueBefore,
      searchInstallmentNames,
      page,
      pageSize,
      allowedClassSections,
    } = input;

    const filters = {
      schoolId,
      search,
      classId,
      sectionId,
      academicYearId,
      installmentName,
      dueBefore,
      searchInstallmentNames,
      allowedClassSections,
    };

    const [rows, total, aggregate] =
      await Promise.all([
        outstandingFeesRepository.list(
          filters,
          page,
          pageSize,
          input.sort,
        ),

        outstandingFeesRepository.count(
          filters,
        ),

        outstandingFeesRepository.aggregate(
          filters,
        ),
      ]);

    const mappedRows = rows.map(
      (installment) => {
        const amount =
          Number(installment.amount);

        const concession =
          Number(installment.concession);

        const payableAmount =
          Number(
            installment.payableAmount,
          );

        const paidAmount =
          Number(installment.paidAmount);

        const outstanding =
          Math.max(
            0,
            payableAmount - paidAmount,
          );

        const enrollment =
          installment.studentFeeItem
            .studentFee.studentEnrollment;

        return {
          id: installment.id,

          installmentName:
            installment.name,

          dueDate:
            installment.dueDate,

          status:
            installment.status,

          amount,
          concession,
          payableAmount,
          paidAmount,
          outstanding,

          feeCategory:
            installment.studentFeeItem
              .feeCategory,

          student: {
            id: enrollment.student.id,
            admissionNo:
              enrollment.student.admissionNo,
            fullName:
              enrollment.student.fullName,
          },

          class: enrollment.class,

          section:
            enrollment.section,

          rollNo:
            enrollment.rollNo,

          studentFeeId:
            installment.studentFeeItem
              .studentFee.id,

          studentEnrollmentId:
            enrollment.id,

          feePlan:
            installment.studentFeeItem
              .studentFee.feePlan,
        };
      },
    );

    const totalPayable =
      Number(
        aggregate._sum.payableAmount ?? 0,
      );

    const totalConcession =
      Number(
        aggregate._sum.concession ?? 0,
      );

    const totalPaid =
      Number(
        aggregate._sum.paidAmount ?? 0,
      );

    const outstanding =
      Math.max(
        0,
        totalPayable - totalPaid,
      );

    return {
      rows: mappedRows,

      summary: {
        installmentCount: total,
        totalPayable,
        totalConcession,
        totalPaid,
        outstanding,
      },

      pagination: {
        page,
        pageSize,
        total,
        totalPages:
          Math.ceil(total / pageSize),
      },
    };
  },
};
