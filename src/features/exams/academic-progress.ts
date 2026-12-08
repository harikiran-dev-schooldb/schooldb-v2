export type ProgressResult = {
  examId: string;
  examName: string;
  assessmentType: "MARKS" | "GRADE";
  marksObtained: number | null;
  maxMarks: number;
  status: "PASS" | "FAIL" | "PENDING" | "ABSENT" | "EXEMPTED";
};
export type ProgressSubject = { id: string; name: string; results: ProgressResult[] };
export type ExamDate = { id: string; startDate: Date | string | null; endDate: Date | string | null };

const CHANGE_THRESHOLD = 10;
function round(n: number) { return Math.round(n * 10) / 10; }
function examDay(date: Date | string | null) {
  if (date === null) return null;
  const value = new Date(date);
  if (!Number.isFinite(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}

export function buildAcademicProgress(subjects: ProgressSubject[], exams: ExamDate[]) {
  const dates = new Map(exams.map(e => [e.id, examDay(e.endDate ?? e.startDate)]));
  return subjects.map(subject => {
    const dated = subject.results.flatMap(result => {
      const date = dates.get(result.examId);
      return date ? [{ ...result, date }] : [];
    });
    const buckets = new Map<string, { total: number; count: number }>();
    for (const result of dated) {
      const marks = result.marksObtained;
      if (result.assessmentType !== "MARKS" || !["PASS", "FAIL"].includes(result.status) ||
        marks === null || !Number.isFinite(marks) || !Number.isFinite(result.maxMarks) ||
        result.maxMarks <= 0 || marks < 0 || marks > result.maxMarks) continue;
      const bucket = buckets.get(result.date) ?? { total: 0, count: 0 };
      bucket.total += marks / result.maxMarks * 100;
      bucket.count++;
      buckets.set(result.date, bucket);
    }
    const points = [...buckets].sort(([a], [b]) => a.localeCompare(b)).map(([date, bucket]) => ({
      date, percentage: round(bucket.total / bucket.count), assessments: bucket.count,
    }));
    const latest = points.at(-1) ?? null;
    const previous = points.at(-2) ?? null;
    const delta = latest && previous ? round(latest.percentage - previous.percentage) : null;
    const trend = delta === null ? "INSUFFICIENT" : delta >= CHANGE_THRESHOLD ? "IMPROVING" : delta <= -CHANGE_THRESHOLD ? "DECLINING" : "STABLE";
    const assessed = dated.filter(r => r.status === "PASS" || r.status === "FAIL" || r.status === "ABSENT");
    const latestDate = assessed.map(r => r.date).sort().at(-1);
    const latestResults = assessed.filter(r => r.date === latestDate);
    const failedLatest = latestResults.some(r => r.status === "FAIL");
    const absentLatest = latestResults.some(r => r.status === "ABSENT");
    const pending = subject.results.filter(r => r.status === "PENDING").length;
    const recommendation = absentLatest
      ? "Review the missed assessment and arrange a suitable opportunity to catch up."
      : failedLatest
        ? "Review recent errors with the student, agree focused practice and reassess understanding."
        : trend === "DECLINING"
          ? "Check assessment difficulty and recent learning gaps; plan targeted practice and review progress."
          : trend === "IMPROVING"
            ? "Recognize improvement and reinforce the study approaches that are working."
            : trend === "STABLE"
              ? "Continue regular feedback and monitor the next comparable assessment."
              : "Gather more comparable marked assessments before interpreting a trend.";
    return {
      id: subject.id, name: subject.name, points, latest, previous, delta, trend,
      failedLatest, absentLatest, pending,
      needsReview: failedLatest || absentLatest || trend === "DECLINING",
      recommendation,
    };
  });
}
