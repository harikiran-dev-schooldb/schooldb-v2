import type { Prisma, StudentDocumentType } from "@/generated/prisma/client";
import { selectWorkspaceOption, workspacePage } from "@/lib/workspace-filter-policy";
import { studentFeeLedgerService } from "@/features/student-fees/services/student-fee-ledger.service";
import { directUpiPaymentService } from "@/features/online-payments/services/direct-upi-payment.service";
import {
  countHomework,
  countStudentDocuments,
  countStudentLeaveRequests,
  countStudentLibraryLoans,
  findActiveStudentFeeAssignments,
  findActiveStudentTransportAssignment,
  findCashfreePaymentOrder,
  findHomeworkPage,
  findHomeworkSubjects,
  findStudentDocumentsPage,
  findStudentDocumentTypes,
  findStudentLeaveRequestsPage,
  findStudentLibraryLoansPage,
} from "./repository";

export async function getStudentDocumentsPageData(params: {
  schoolId: string;
  studentId: string;
  type?: string;
  page?: string;
}) {
  const types = await findStudentDocumentTypes(params.schoolId, params.studentId);
  const options = [
    { value: "ALL", label: "All documents" },
    ...types.map((item) => ({
      value: item.type,
      label: item.type
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/^./, (value) => value.toUpperCase()),
    })),
  ];
  const type = selectWorkspaceOption(
    options.map((option) => option.value),
    params.type,
  );
  const typedFilter = type !== "ALL" ? (type as StudentDocumentType) : undefined;
  const total = await countStudentDocuments({
    schoolId: params.schoolId,
    studentId: params.studentId,
    type: typedFilter,
  });
  const pagination = workspacePage(params.page, total, 12);
  const documents = await findStudentDocumentsPage({
    schoolId: params.schoolId,
    studentId: params.studentId,
    type: typedFilter,
    skip: pagination.skip,
    take: pagination.take,
  });

  return { options, type, total, pagination, documents };
}

export async function getStudentFeesPageData(params: {
  schoolId: string;
  studentId: string;
  enrollmentId?: string;
  academicYearId?: string;
  isCurrentYear: boolean;
}) {
  const assignments = params.academicYearId
    ? await findActiveStudentFeeAssignments({
        schoolId: params.schoolId,
        studentId: params.studentId,
        academicYearId: params.academicYearId,
      })
    : [];

  const [ledgersRaw, directUpiSubmissions] = await Promise.all([
    Promise.all(
      assignments.map((assignment) =>
        studentFeeLedgerService.get(assignment.id, params.schoolId),
      ),
    ),
    params.isCurrentYear && params.enrollmentId
      ? directUpiPaymentService.listForStudent(params.schoolId, params.enrollmentId)
      : Promise.resolve([]),
  ]);

  const ledgers = ledgersRaw.filter((ledger) => ledger !== null);
  const summary = ledgers.reduce(
    (total, ledger) => ({
      payable: total.payable + ledger.summary.total - ledger.summary.concession,
      paid: total.paid + ledger.summary.paid,
      outstanding: total.outstanding + ledger.summary.outstanding,
    }),
    { payable: 0, paid: 0, outstanding: 0 },
  );

  const outstandingInstallments = ledgers.flatMap((ledger) =>
    ledger.installments
      .filter((installment) => installment.outstanding > 0)
      .map((installment) => ({
        id: installment.id,
        name: installment.name,
        category: installment.feeCategory.name,
        dueDate: new Date(installment.dueDate).toISOString(),
        outstanding: installment.outstanding,
        studentFeeId: ledger.studentFee.id,
        sequence: installment.sequence,
      })),
  );

  const pendingDirectUpiInstallmentIds = new Set(
    directUpiSubmissions
      .filter((submission) => submission.status === "PENDING")
      .flatMap((submission) => submission.installmentIds),
  );

  const payableInstallments = outstandingInstallments.filter(
    (installment) => !pendingDirectUpiInstallmentIds.has(installment.id),
  );

  const paidPercentage =
    summary.payable > 0
      ? Math.min(100, Math.round((summary.paid / summary.payable) * 100))
      : 0;

  return {
    ledgers,
    summary,
    paidPercentage,
    directUpiSubmissions,
    payableInstallments,
  };
}

export async function getStudentPaymentOrder(params: {
  providerOrderId: string;
  schoolId: string;
  studentEnrollmentId: string;
}) {
  return findCashfreePaymentOrder(params);
}

export async function getStudentHomeworkPageData(params: {
  schoolId: string;
  enrollment: {
    classId: string;
    sectionId: string;
    academicYearId: string;
    academicYear: { startDate: Date; endDate: Date };
  } | null;
  status?: string;
  subject?: string;
  page?: string;
}) {
  const now = new Date();
  const statusOptions = [
    { value: "ALL", label: "All assignments" },
    { value: "CURRENT", label: "Current / no due date" },
    { value: "PAST", label: "Past due date" },
  ];
  const status = selectWorkspaceOption(
    statusOptions.map((option) => option.value),
    params.status,
  );
  const scope: Prisma.HomeworkWhereInput = params.enrollment
    ? {
        schoolId: params.schoolId,
        active: true,
        classId: params.enrollment.classId,
        AND: [
          { OR: [{ sectionId: params.enrollment.sectionId }, { sectionId: null }] },
          {
            OR: [
              { academicYearId: params.enrollment.academicYearId },
              {
                academicYearId: null,
                assignedDate: {
                  gte: params.enrollment.academicYear.startDate,
                  lte: params.enrollment.academicYear.endDate,
                },
              },
            ],
          },
        ],
      }
    : { id: { in: [] } };

  const subjects = await findHomeworkSubjects(scope);
  const subjectOptions = [
    { value: "ALL", label: "All subjects" },
    ...subjects
      .map((item) => ({
        value: item.subjectId ?? "GENERAL",
        label: item.subject?.name ?? "General",
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
  const subject = selectWorkspaceOption(
    subjectOptions.map((option) => option.value),
    params.subject,
  );
  const where: Prisma.HomeworkWhereInput = {
    AND: [
      scope,
      ...(subject !== "ALL"
        ? [{ subjectId: subject === "GENERAL" ? null : subject }]
        : []),
      ...(status === "CURRENT"
        ? [{ OR: [{ dueDate: null }, { dueDate: { gte: now } }] }]
        : status === "PAST"
          ? [{ dueDate: { lt: now } }]
          : []),
    ],
  };

  const total = await countHomework(where);
  const pagination = workspacePage(params.page, total, 12);
  const homework = await findHomeworkPage({
    where,
    skip: pagination.skip,
    take: pagination.take,
  });

  return {
    now,
    statusOptions,
    status,
    subjectOptions,
    subject,
    total,
    pagination,
    homework,
  };
}

export async function getStudentLeaveRequestsPageData(params: {
  schoolId: string;
  studentId: string;
  academicYearId?: string;
  status?: string;
  page?: string;
}) {
  const options = ["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map(
    (value) => ({
      value,
      label:
        value === "ALL"
          ? "All statuses"
          : value.charAt(0) + value.slice(1).toLowerCase(),
    }),
  );
  const status = selectWorkspaceOption(
    options.map((option) => option.value),
    params.status,
  );
  const where: Prisma.LeaveRequestWhereInput = {
    schoolId: params.schoolId,
    studentId: params.studentId,
    enrollment: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId ?? "__none__",
    },
    ...(status !== "ALL" ? { status } : {}),
  };

  const total = await countStudentLeaveRequests(where);
  const pagination = workspacePage(params.page, total, 12);
  const requests = await findStudentLeaveRequestsPage({
    where,
    skip: pagination.skip,
    take: pagination.take,
  });

  return { options, status, total, pagination, requests };
}

export async function getStudentLibraryPageData(params: {
  schoolId: string;
  studentId: string;
  status?: string;
  page?: string;
}) {
  const options = [
    { value: "BORROWED", label: "Currently borrowed" },
    { value: "RETURNED", label: "Return history" },
    { value: "ALL", label: "All loans" },
  ];
  const status = selectWorkspaceOption(
    options.map((option) => option.value),
    params.status,
  );
  const scope: Prisma.LibraryLoanWhereInput = {
    schoolId: params.schoolId,
    studentEnrollment: { schoolId: params.schoolId, studentId: params.studentId },
  };
  const where: Prisma.LibraryLoanWhereInput = {
    ...scope,
    ...(status === "BORROWED"
      ? { returnedAt: null }
      : status === "RETURNED"
        ? { returnedAt: { not: null } }
        : {}),
  };

  const [total, activeCount] = await Promise.all([
    countStudentLibraryLoans(where),
    countStudentLibraryLoans({ ...scope, returnedAt: null }),
  ]);
  const pagination = workspacePage(params.page, total, 12);
  const loans = await findStudentLibraryLoansPage({
    where,
    skip: pagination.skip,
    take: pagination.take,
  });

  return {
    options,
    status,
    total,
    activeCount,
    pagination,
    loans,
    active: loans.filter((loan) => !loan.returnedAt),
    history: loans.filter((loan) => loan.returnedAt),
  };
}

export async function getStudentTransportAssignment(params: {
  schoolId: string;
  studentEnrollmentId?: string;
}) {
  if (!params.studentEnrollmentId) return null;
  return findActiveStudentTransportAssignment({
    schoolId: params.schoolId,
    studentEnrollmentId: params.studentEnrollmentId,
  });
}
