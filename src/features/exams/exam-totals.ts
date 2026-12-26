export const ABSENT_MARKS_POLICY_NOTE =
  "Absent subjects count as 0 toward total marks and result in Fail; exempted subjects are excluded from total marks.";

export type ExamSubjectTotalInput = {
  assessmentType: "MARKS" | "GRADE" | string;
  status: "PENDING" | "PASS" | "FAIL" | "ABSENT" | "EXEMPTED" | string;
  maxMarks: number;
  marksObtained?: number | null;
};

export function summarizeExamSubjectTotals(
  subjects: readonly ExamSubjectTotalInput[],
  options: { includePendingInMaxMarks?: boolean } = {},
) {
  const { includePendingInMaxMarks = true } = options;

  let totalObtained = 0;
  let totalMaxMarks = 0;
  let gradedSubjects = 0;
  let passedSubjects = 0;
  let failedSubjects = 0;
  let absentSubjects = 0;
  let pendingSubjects = 0;
  let exemptedSubjects = 0;

  for (const subject of subjects) {
    switch (subject.status) {
      case "PENDING":
        pendingSubjects += 1;
        if (includePendingInMaxMarks && subject.assessmentType === "MARKS") {
          totalMaxMarks += Number(subject.maxMarks);
        }
        continue;
      case "EXEMPTED":
        exemptedSubjects += 1;
        continue;
      case "ABSENT":
        absentSubjects += 1;
        break;
      case "PASS":
        passedSubjects += 1;
        break;
      case "FAIL":
        failedSubjects += 1;
        break;
    }

    if (subject.assessmentType === "MARKS") {
      gradedSubjects += 1;
      totalMaxMarks += Number(subject.maxMarks);
      if (subject.status === "PASS" || subject.status === "FAIL") {
        totalObtained += Number(subject.marksObtained ?? 0);
      }
    }
  }

  const percentage =
    totalMaxMarks > 0
      ? Number(((totalObtained / totalMaxMarks) * 100).toFixed(2))
      : 0;

  return {
    totalObtained,
    totalMaxMarks,
    percentage,
    gradedSubjects,
    passedSubjects,
    failedSubjects,
    absentSubjects,
    pendingSubjects,
    exemptedSubjects,
  };
}
