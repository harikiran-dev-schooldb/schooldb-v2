export type OutstandingStatusFilter = "ALL" | "OVERDUE" | "PARTIAL" | "PENDING";

export type OutstandingRow = {
  id: string;

  installmentName: string;
  dueDate: string;

  status: "PENDING" | "PARTIAL";

  amount: number;
  concession: number;
  payableAmount: number;
  paidAmount: number;
  outstanding: number;

  feeCategory: {
    id: string;
    name: string;
    code: string;
  };

  student: {
    id: string;
    admissionNo: string;
    fullName: string | null;
  };

  class: {
    id: string;
    name: string;
  };

  section: {
    id: string;
    name: string;
  };

  rollNo: number | null;

  studentFeeId: string;
  studentEnrollmentId: string;

  feePlan: {
    id: string;
    name: string;

    academicYear: {
      id: string;
      name: string;
    };
  };
};

export type OutstandingTermItem = {
  id: string;
  name: string;
  sequence: number;
  dueDate: string;
  amount: number;
  concession: number;
  payableAmount: number;
  paidAmount: number;
  outstanding: number;
  status: "PENDING" | "PARTIAL";
  feePlanId: string;
  feePlanName: string;
  feeCategoryId: string;
  feeCategoryName: string;
};

export type OutstandingTermRow = {
  id: string;
  studentEnrollmentId: string;
  termName: string;
  dueDate: string;
  overdueDays: number;
  status: "PENDING" | "PARTIAL";
  amount: number;
  concession: number;
  payableAmount: number;
  paidAmount: number;
  outstanding: number;
  itemCount: number;
  categoryCount: number;
  feePlanNames: string[];
  academicYearName: string;
  student: {
    id: string;
    admissionNo: string;
    fullName: string | null;
  };
  class: {
    id: string;
    name: string;
  };
  section: {
    id: string;
    name: string;
  };
  rollNo: number | null;
  items: OutstandingTermItem[];
};

export type OutstandingFeesPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type OutstandingTermSummary = {
  studentCount: number;
  termCount: number;
  overdueTermCount: number;
  overdueStudentCount: number;
  overdueAmount: number;
  partialTermCount: number;
  pendingTermCount: number;
  installmentCount: number;
  totalPayable: number;
  totalConcession: number;
  totalPaid: number;
  outstanding: number;
};

export type OutstandingTermFeesData = {
  rows: OutstandingTermRow[];
  summary: OutstandingTermSummary;
  pagination: OutstandingFeesPagination;
};

export type OutstandingFeesData = {
  rows: OutstandingRow[];

  summary: {
    installmentCount: number;
    totalPayable: number;
    totalConcession: number;
    totalPaid: number;
    outstanding: number;
  };

  pagination: OutstandingFeesPagination;
};
