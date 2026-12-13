export const STUDENT_TERM_STATUSES = ["ALL", "OUTSTANDING", "PENDING", "PARTIAL", "PAID", "WAIVED"] as const;
export type StudentTermStatus = typeof STUDENT_TERM_STATUSES[number];

type Allocation = { studentId: string; admissionNo: string; student: string | null; className: string; sectionName: string; term: string; payable: number; paid: number; outstanding: number };

export function studentTermBalances(rows: Allocation[]) {
  const groups = new Map<string, Allocation & { payablePaise: number; paidPaise: number; outstandingPaise: number }>();
  for (const row of rows) {
    const key = JSON.stringify([row.studentId, row.term]);
    const group = groups.get(key) ?? { ...row, payablePaise: 0, paidPaise: 0, outstandingPaise: 0 };
    group.payablePaise += Math.round(row.payable * 100);
    group.paidPaise += Math.round(row.paid * 100);
    group.outstandingPaise += Math.max(0, Math.round(row.outstanding * 100));
    groups.set(key, group);
  }
  return [...groups.entries()].map(([key, group]) => {
    const status = group.outstandingPaise > 0 ? (group.paidPaise > 0 ? "PARTIAL" : "PENDING") : group.payablePaise === 0 ? "WAIVED" : "PAID";
    return { key, studentId: group.studentId, admissionNo: group.admissionNo, student: group.student, className: group.className, sectionName: group.sectionName, term: group.term, payable: group.payablePaise / 100, paid: group.paidPaise / 100, outstanding: group.outstandingPaise / 100, status };
  });
}
export function matchesStudentTermStatus(row: { status: string; outstanding: number }, status: StudentTermStatus) {
  return status === "ALL" || (status === "OUTSTANDING" ? row.outstanding > 0 : row.status === status);
}
