import assert from "node:assert/strict";
import test from "node:test";

import {
  buildPtmTalkingPoints,
  computeSubjectHighlights,
  formatPtmWhatsAppSummary,
  type PtmSubjectSnapshot,
} from "../src/features/ptm/briefing-summary.ts";

test("computeSubjectHighlights separates strengths and focus areas without inventing scores", () => {
  const subjects: PtmSubjectSnapshot[] = [
    {
      subjectName: "Mathematics",
      examName: "Unit Test 2",
      marksObtained: 92,
      maxMarks: 100,
      passMarks: 35,
      status: "PRESENT",
      grade: null,
      percentage: 92,
      isFailed: false,
    },
    {
      subjectName: "Physics",
      examName: "Unit Test 2",
      marksObtained: 44,
      maxMarks: 100,
      passMarks: 35,
      status: "PRESENT",
      grade: null,
      percentage: 44,
      isFailed: false,
    },
    {
      subjectName: "Chemistry",
      examName: "Unit Test 2",
      marksObtained: null,
      maxMarks: 100,
      passMarks: 35,
      status: "ABSENT",
      grade: null,
      percentage: null,
      isFailed: true,
    },
    {
      subjectName: "Art",
      examName: "Unit Test 2",
      marksObtained: null,
      maxMarks: 100,
      passMarks: null,
      status: "EXEMPTED",
      grade: "A",
      percentage: null,
      isFailed: false,
    },
  ];

  const { strengths, focusAreas } = computeSubjectHighlights(subjects);
  assert.deepEqual(
    strengths.map((s) => s.subjectName),
    ["Mathematics"],
  );
  assert.deepEqual(
    focusAreas.map((s) => s.subjectName),
    ["Chemistry", "Physics"],
  );
});

test("buildPtmTalkingPoints generates actionable attendance, trend, focus and follow-up points", () => {
  const points = buildPtmTalkingPoints({
    attendance: {
      total: 40,
      present: 28,
      absent: 10,
      late: 2,
      attendancePercentage: 70,
    },
    scoreDelta: -6.5,
    latestExam: {
      name: "Mid Term",
      date: "2026-10-12",
      score: 62.5,
      failed: 1,
      pending: 0,
    },
    strengths: [
      {
        subjectName: "English",
        examName: "Mid Term",
        marksObtained: 85,
        maxMarks: 100,
        passMarks: 35,
        status: "PRESENT",
        grade: null,
        percentage: 85,
        isFailed: false,
      },
    ],
    focusAreas: [
      {
        subjectName: "Mathematics",
        examName: "Mid Term",
        marksObtained: 29,
        maxMarks: 100,
        passMarks: 35,
        status: "PRESENT",
        grade: null,
        percentage: 29,
        isFailed: true,
      },
    ],
    openFollowUps: [
      { source: "EXAM_FAILURE", status: "OPEN", dueDate: "2026-12-30" },
    ],
    remedialPlanCount: 1,
  });

  assert.equal(points.length, 5);
  assert.equal(points[0]?.category, "attendance");
  assert.match(points[0]?.title ?? "", /70\.0%/);
  assert.equal(points[1]?.category, "strength");
  assert.equal(points[2]?.category, "trend");
  assert.match(points[2]?.title ?? "", /-6\.5 pts/);
  assert.equal(points[3]?.category, "focus");
  assert.equal(points[4]?.category, "followup");
});

test("buildPtmTalkingPoints falls back to a general check-in when evidence is empty", () => {
  const points = buildPtmTalkingPoints({
    attendance: null,
    scoreDelta: null,
    latestExam: null,
    strengths: [],
    focusAreas: [],
    openFollowUps: [],
    remedialPlanCount: 0,
  });
  assert.equal(points.length, 1);
  assert.equal(points[0]?.title, "General check-in");
});

test("formatPtmWhatsAppSummary formats concise parent-ready text", () => {
  const summary = formatPtmWhatsAppSummary({
    schoolName: "ABC Public School",
    studentName: "Sanjana Kumar",
    admissionNo: "DEMO26-0065",
    classSection: "X - B",
    academicYear: "2026-27",
    attendance: {
      total: 50,
      present: 46,
      absent: 3,
      late: 1,
      attendancePercentage: 92,
    },
    latestExam: {
      name: "Unit Test 2",
      date: "2026-11-15",
      score: 84.5,
      failed: 0,
      pending: 0,
    },
    scoreDelta: 4.2,
    strengths: [
      {
        subjectName: "Physics",
        examName: "Unit Test 2",
        marksObtained: 90,
        maxMarks: 100,
        passMarks: 35,
        status: "PRESENT",
        grade: null,
        percentage: 90,
        isFailed: false,
      },
    ],
    focusAreas: [],
    talkingPoints: [],
  });

  assert.match(summary, /\*ABC Public School — PTM Briefing\*/);
  assert.match(summary, /Sanjana Kumar \(DEMO26-0065\)/);
  assert.match(summary, /Attendance: 92\.0%/);
  assert.match(summary, /Exam Trend: \+4\.2 pts/);
  assert.match(summary, /Strengths: Physics \(90%\)/);
});
