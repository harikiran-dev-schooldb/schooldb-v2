export type StudentFeeHealthStatus = "PAID" | "PARTIAL" | "PENDING" | "WAIVED";

export type StudentFeeHealthBucket = {
  key: string;
  label: string;
  totalStudents: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
  waivedCount: number;
  totalPayable: number;
  totalPaid: number;
  outstanding: number;
  collectionEfficiency: number;
};

export type FeeStudentHealthSummary = {
  all: StudentFeeHealthBucket;
  terms: StudentFeeHealthBucket[];
};

/**
 * Classifies one student's aggregated fee position for a scope (all terms or a single term).
 * Every student is counted exactly once so Paid + Partial + Pending + Waived == totalStudents.
 */
export function classifyStudentFeeStatus(input: {
  totalPayable: number;
  totalPaid: number;
  allWaived: boolean;
  hasNonWaived: boolean;
}): StudentFeeHealthStatus {
  const payable = Number.isFinite(input.totalPayable) ? Math.max(0, input.totalPayable) : 0;
  const paid = Number.isFinite(input.totalPaid) ? Math.max(0, input.totalPaid) : 0;

  if (input.allWaived || (payable <= 0 && !input.hasNonWaived)) {
    return "WAIVED";
  }
  if (paid >= payable - 0.005) {
    return "PAID";
  }
  if (paid > 0.005) {
    return "PARTIAL";
  }
  return "PENDING";
}

export function buildStudentFeeHealthBucket(
  key: string,
  label: string,
  rows: ReadonlyArray<{
    totalPayable: number;
    totalPaid: number;
    allWaived: boolean;
    hasNonWaived: boolean;
  }>,
): StudentFeeHealthBucket {
  let paidCount = 0;
  let partialCount = 0;
  let pendingCount = 0;
  let waivedCount = 0;
  let totalPayable = 0;
  let totalPaid = 0;

  for (const row of rows) {
    const payable = Number.isFinite(row.totalPayable) ? Math.max(0, row.totalPayable) : 0;
    const paid = Number.isFinite(row.totalPaid) ? Math.max(0, row.totalPaid) : 0;
    totalPayable += payable;
    totalPaid += paid;

    const status = classifyStudentFeeStatus({
      totalPayable: payable,
      totalPaid: paid,
      allWaived: row.allWaived,
      hasNonWaived: row.hasNonWaived,
    });
    if (status === "PAID") paidCount += 1;
    else if (status === "PARTIAL") partialCount += 1;
    else if (status === "PENDING") pendingCount += 1;
    else waivedCount += 1;
  }

  const outstanding = Math.max(0, totalPayable - totalPaid);
  const collectionEfficiency =
    totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 1000) / 10 : 0;

  return {
    key,
    label,
    totalStudents: rows.length,
    paidCount,
    partialCount,
    pendingCount,
    waivedCount,
    totalPayable,
    totalPaid,
    outstanding,
    collectionEfficiency,
  };
}
