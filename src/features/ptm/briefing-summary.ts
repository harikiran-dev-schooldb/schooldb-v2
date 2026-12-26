export type PtmAttendanceSnapshot = {
  total: number;
  present: number;
  absent: number;
  late: number;
  attendancePercentage: number;
};

export type PtmExamSnapshot = {
  name: string;
  date: string;
  score: number | null;
  failed: number;
  pending: number;
};

export type PtmSubjectSnapshot = {
  subjectName: string;
  examName: string;
  marksObtained: number | null;
  maxMarks: number;
  passMarks: number | null;
  status: "PRESENT" | "ABSENT" | "EXEMPTED" | string;
  grade: string | null;
  percentage: number | null;
  isFailed: boolean;
};

export type PtmFollowUpSummary = {
  source: string;
  status: string;
  dueDate: string;
};

export type PtmTalkingPoint = {
  category: "strength" | "focus" | "attendance" | "trend" | "followup";
  title: string;
  detail: string;
};

export type PtmBriefingWhatsAppInput = {
  schoolName: string;
  studentName: string;
  admissionNo: string;
  classSection: string;
  academicYear: string;
  attendance: PtmAttendanceSnapshot | null;
  latestExam: PtmExamSnapshot | null;
  scoreDelta: number | null;
  strengths: PtmSubjectSnapshot[];
  focusAreas: PtmSubjectSnapshot[];
  talkingPoints: PtmTalkingPoint[];
};

export function computeSubjectHighlights(subjects: PtmSubjectSnapshot[]): {
  strengths: PtmSubjectSnapshot[];
  focusAreas: PtmSubjectSnapshot[];
} {
  const validNumeric = subjects.filter(
    (s) =>
      s.status === "PRESENT" &&
      typeof s.percentage === "number" &&
      Number.isFinite(s.percentage),
  );

  const strengths = [...validNumeric]
    .filter((s) => !s.isFailed && (s.percentage ?? 0) >= 75)
    .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0))
    .slice(0, 3);

  const strengthNames = new Set(strengths.map((s) => s.subjectName));

  const focusAreas = [...subjects]
    .filter(
      (s) =>
        s.isFailed ||
        (s.status === "PRESENT" &&
          typeof s.percentage === "number" &&
          Number.isFinite(s.percentage) &&
          s.percentage < 60 &&
          !strengthNames.has(s.subjectName)),
    )
    .sort((a, b) => {
      if (a.isFailed !== b.isFailed) return a.isFailed ? -1 : 1;
      return (a.percentage ?? 0) - (b.percentage ?? 0);
    })
    .slice(0, 3);

  return { strengths, focusAreas };
}

export function buildPtmTalkingPoints(input: {
  attendance: PtmAttendanceSnapshot | null;
  scoreDelta: number | null;
  latestExam: PtmExamSnapshot | null;
  strengths: PtmSubjectSnapshot[];
  focusAreas: PtmSubjectSnapshot[];
  openFollowUps: PtmFollowUpSummary[];
  remedialPlanCount: number;
}): PtmTalkingPoint[] {
  const points: PtmTalkingPoint[] = [];

  if (input.attendance && input.attendance.total > 0) {
    const pct = input.attendance.attendancePercentage;
    if (pct >= 90) {
      points.push({
        category: "attendance",
        title: `Excellent attendance (${pct.toFixed(1)}%)`,
        detail: `Appreciation for consistent presence (${input.attendance.present}/${input.attendance.total} marked opportunities).`,
      });
    } else if (pct >= 75) {
      points.push({
        category: "attendance",
        title: `Steady attendance (${pct.toFixed(1)}%)`,
        detail: `${input.attendance.absent} absent and ${input.attendance.late} late so far. Encourage maintaining regularity.`,
      });
    } else {
      points.push({
        category: "attendance",
        title: `Attendance needs attention (${pct.toFixed(1)}%)`,
        detail: `${input.attendance.absent} absences and ${input.attendance.late} late arrivals out of ${input.attendance.total}. Discuss any barriers and agree on a weekly target.`,
      });
    }
  }

  if (input.strengths.length > 0) {
    const list = input.strengths
      .map((s) => `${s.subjectName} (${(s.percentage ?? 0).toFixed(0)}%)`)
      .join(", ");
    points.push({
      category: "strength",
      title: "Strongest subjects to celebrate",
      detail: `${list}. Acknowledge effort and encourage peer-level confidence or enrichment.`,
    });
  }

  if (input.scoreDelta !== null) {
    if (input.scoreDelta >= 3) {
      points.push({
        category: "trend",
        title: `Upward exam trend (+${input.scoreDelta.toFixed(1)} pts)`,
        detail: "Scores improved compared to the first comparable completed exam this year.",
      });
    } else if (input.scoreDelta <= -3) {
      points.push({
        category: "trend",
        title: `Score dip to review (${input.scoreDelta.toFixed(1)} pts)`,
        detail:
          "Scores dipped compared to the first comparable exam. Check study routine and recent chapter difficulty.",
      });
    }
  } else if (input.latestExam && input.latestExam.score !== null) {
    points.push({
      category: "trend",
      title: `Latest exam average: ${input.latestExam.score.toFixed(1)}%`,
      detail: `Based on ${input.latestExam.name}. A second comparable exam will establish a trend.`,
    });
  }

  if (input.focusAreas.length > 0) {
    const list = input.focusAreas
      .map((s) =>
        s.status === "ABSENT"
          ? `${s.subjectName} (Absent)`
          : `${s.subjectName} (${(s.percentage ?? 0).toFixed(0)}%)`,
      )
      .join(", ");
    points.push({
      category: "focus",
      title: "Priority subjects for support",
      detail: `${list}. Agree on a focused revision schedule between school and home.`,
    });
  }

  if (input.openFollowUps.length > 0 || input.remedialPlanCount > 0) {
    const parts: string[] = [];
    if (input.openFollowUps.length > 0) {
      parts.push(
        `${input.openFollowUps.length} open follow-up${input.openFollowUps.length === 1 ? "" : "s"}`,
      );
    }
    if (input.remedialPlanCount > 0) {
      parts.push(
        `${input.remedialPlanCount} remedial learning plan${input.remedialPlanCount === 1 ? "" : "s"}`,
      );
    }
    points.push({
      category: "followup",
      title: "Active support in progress",
      detail: `${parts.join(" and ")}. Confirm home support steps and the next check-in date.`,
    });
  }

  if (points.length === 0) {
    points.push({
      category: "followup",
      title: "General check-in",
      detail:
        "No exam or attendance alerts recorded yet. Discuss learning habits, goals, and any parent questions.",
    });
  }

  return points;
}

export function formatPtmWhatsAppSummary(
  input: PtmBriefingWhatsAppInput,
): string {
  const lines: string[] = [
    `*${input.schoolName} — PTM Briefing*`,
    `Student: ${input.studentName} (${input.admissionNo})`,
    `Class: ${input.classSection} · ${input.academicYear}`,
    "",
  ];

  if (input.attendance && input.attendance.total > 0) {
    lines.push(
      `• Attendance: ${input.attendance.attendancePercentage.toFixed(1)}% (${input.attendance.absent} absent, ${input.attendance.late} late)`,
    );
  }

  if (input.latestExam && input.latestExam.score !== null) {
    lines.push(
      `• Latest Exam (${input.latestExam.name}): ${input.latestExam.score.toFixed(1)}%`,
    );
  }

  if (input.scoreDelta !== null) {
    lines.push(
      `• Exam Trend: ${input.scoreDelta > 0 ? "+" : ""}${input.scoreDelta.toFixed(1)} pts`,
    );
  }

  if (input.strengths.length > 0) {
    lines.push(
      `• Strengths: ${input.strengths.map((s) => `${s.subjectName} (${(s.percentage ?? 0).toFixed(0)}%)`).join(", ")}`,
    );
  }

  if (input.focusAreas.length > 0) {
    lines.push(
      `• Focus Areas: ${input.focusAreas
        .map((s) =>
          s.status === "ABSENT"
            ? `${s.subjectName} (Absent)`
            : `${s.subjectName} (${(s.percentage ?? 0).toFixed(0)}%)`,
        )
        .join(", ")}`,
    );
  }

  lines.push("");
  lines.push("Looking forward to discussing progress together at the PTM.");
  return lines.join("\n");
}
