"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RefreshCw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ClassSelect, SectionSelect } from "@/components/common/select";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { refreshTable } from "@/lib/table-event";
import { EXAM_GRADES } from "@/features/exams/assessment";

type Status = "PRESENT" | "ABSENT" | "EXEMPTED";

type Schedule = {
  id: string;
  classId: string;
  sectionId: string | null;
  subjectId: string;
  examDate: string;
  maxMarks: string | number;
  assessmentType: "MARKS" | "GRADE";
  subject: { id: string; name: string; code: string | null };
};

type MarkValue = {
  marksObtained: string;
  grade: string;
  status: Status;
  remarks: string;
};

type Student = {
  studentEnrollmentId: string;
  rollNo: string | number | null;
  student: { id: string; admissionNo: string; fullName: string | null };
  marks: Record<string, MarkValue>;
};

type Props = { schoolSlug: string; examId: string };

export function BulkExamMarksPage({ schoolSlug, examId }: Props) {
  const router = useRouter();
  const [examName, setExamName] = useState("");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [loading, setLoading] = useState(false);
  const [examLoading, setExamLoading] = useState(true);
  const [examError, setExamError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const marksRequest = useRef(0);
  const [marksError, setMarksError] = useState(false);

  const loadExam = useCallback(async () => {
    try {
      setExamLoading(true);
      setExamError(false);
      const [examResponse, schedulesResponse] = await Promise.all([
        fetch(`/api/v1/exams/${examId}`, { cache: "no-store" }),
        fetch(`/api/v1/exams/${examId}/schedules`, { cache: "no-store" }),
      ]);
      const examResult = await examResponse.json();
      const schedulesResult = await schedulesResponse.json();
      if (!examResponse.ok || !examResult.success) {
        throw new Error(examResult.message || "Failed to load exam.");
      }
      if (!schedulesResponse.ok || !schedulesResult.success) {
        throw new Error(schedulesResult.message || "Failed to load exam schedules.");
      }
      setExamName(examResult.data.name);
      setSchedules(Array.isArray(schedulesResult.data) ? schedulesResult.data : []);
    } catch (error) {
      setExamError(true);
      toast.error(error instanceof Error ? error.message : "Failed to load exam.");
    } finally {
      setExamLoading(false);
    }
  }, [examId]);

  const subjects = useMemo(() => {
    if (!classId) return [];
    const matching = schedules.filter((schedule) => schedule.classId === classId);
    if (!sectionId) return matching;
    const sectionSpecific = matching.filter((schedule) => schedule.sectionId === sectionId);
    const allSections = matching.filter((schedule) => schedule.sectionId === null);
    const specificSubjects = new Set(sectionSpecific.map((schedule) => schedule.subjectId));
    return [...sectionSpecific, ...allSections.filter((schedule) => !specificSubjects.has(schedule.subjectId))]
      .sort((a, b) => a.subject.name.localeCompare(b.subject.name));
  }, [classId, schedules, sectionId]);

  const incomplete = (student: Student) => subjects.some(schedule => { const mark = student.marks[schedule.id]; return !mark || (mark.status === "PRESENT" && (schedule.assessmentType === "GRADE" ? !mark.grade : mark.marksObtained === "")); });
  const visibleStudents = students.filter(student => (!incompleteOnly || incomplete(student)) && [student.student.fullName, student.student.admissionNo, student.rollNo].some(value => String(value ?? "").toLowerCase().includes(studentSearch.trim().toLowerCase())));

  const loadStudents = useCallback(async () => {
    const version = ++marksRequest.current;
    setMarksError(false);
    if (!classId || !sectionId || subjects.length === 0) {
      setStudents([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const responses = await Promise.all(
        subjects.map(async (schedule) => {
          const response = await fetch(
            `/api/v1/exams/schedules/${schedule.id}/marks?sectionId=${encodeURIComponent(sectionId)}`,
            { cache: "no-store" },
          );
          const result = await response.json();
          if (!response.ok || !result.success) {
            throw new Error(result.message || `Failed to load ${schedule.subject.name}.`);
          }
          return { schedule, data: result.data };
        }),
      );

      if (version !== marksRequest.current) return;
      const studentMap = new Map<string, Student>();
      for (const { schedule, data } of responses) {
        for (const row of data.students ?? []) {
          const student: Student = studentMap.get(row.studentEnrollmentId) ?? {
            studentEnrollmentId: row.studentEnrollmentId,
            rollNo: row.rollNo,
            student: row.student,
            marks: {},
          };
          student.marks[schedule.id] = {
            marksObtained: row.mark?.marksObtained == null ? "" : String(row.mark.marksObtained),
            grade: row.mark?.grade ?? "",
            status: row.mark?.status ?? "PRESENT",
            remarks: row.mark?.remarks ?? "",
          };
          studentMap.set(row.studentEnrollmentId, student);
        }
      }
      setStudents(
        [...studentMap.values()].sort((a, b) => {
          const aRoll = a.rollNo == null ? Number.MAX_SAFE_INTEGER : Number(a.rollNo);
          const bRoll = b.rollNo == null ? Number.MAX_SAFE_INTEGER : Number(b.rollNo);
          return aRoll - bRoll || a.student.admissionNo.localeCompare(b.student.admissionNo);
        }),
      );
    } catch (error) {
      if (version === marksRequest.current) { setStudents([]); setMarksError(true); toast.error(error instanceof Error ? error.message : "Failed to load students."); }
    } finally {
      if (version === marksRequest.current) setLoading(false);
    }
  }, [classId, sectionId, subjects]);

  useEffect(() => {
    // Initial exam metadata fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadExam();
  }, [loadExam]);
  useEffect(() => {
    // Reload marks whenever the selected class/section schedules change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStudents();
    return () => { marksRequest.current += 1; };
  }, [loadStudents]);

  function updateMark(studentEnrollmentId: string, scheduleId: string, value: string) {
    setStudents((current) => current.map((student) =>
      student.studentEnrollmentId === studentEnrollmentId
        ? { ...student, marks: { ...student.marks, [scheduleId]: { ...student.marks[scheduleId], marksObtained: value } } }
        : student,
    ));
  }

  function updateGrade(studentEnrollmentId: string, scheduleId: string, value: string) {
    setStudents((current) => current.map((student) => student.studentEnrollmentId === studentEnrollmentId
      ? { ...student, marks: { ...student.marks, [scheduleId]: { ...student.marks[scheduleId], grade: value } } }
      : student));
  }

  function updateStatus(studentEnrollmentId: string, scheduleId: string, status: Status) {
    setStudents((current) => current.map((student) =>
      student.studentEnrollmentId === studentEnrollmentId
        ? {
            ...student,
            marks: {
              ...student.marks,
              [scheduleId]: {
                ...(student.marks[scheduleId] ?? { marksObtained: "", remarks: "" }),
                status,
                marksObtained: status !== "PRESENT" ? "" : student.marks[scheduleId]?.marksObtained ?? "",
              },
            },
          }
        : student,
    ));
  }

  async function saveResults() {
    if (saving || loading || marksError || !students.length || !subjects.length) return;
    for (const schedule of subjects) {
      if (schedule.assessmentType === "GRADE") continue;
      const maxMarks = Number(schedule.maxMarks);
      for (const student of students) {
        const mark = student.marks[schedule.id];
        if (!mark || mark.status !== "PRESENT" || mark.marksObtained === "") continue;
        const value = Number(mark.marksObtained);
        if (!Number.isFinite(value) || value < 0 || value > maxMarks) {
          toast.error(`${student.student.admissionNo} · ${schedule.subject.name}: marks must be between 0 and ${maxMarks}.`);
          return;
        }
      }
    }

    try {
      setSaving(true);
      const outcomes = await Promise.allSettled(subjects.map(async (schedule) => {
        const response = await fetch(
          `/api/v1/exams/schedules/${schedule.id}/marks?sectionId=${encodeURIComponent(sectionId)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              marks: students.map((student) => {
                const mark = student.marks[schedule.id];
                return {
                  studentEnrollmentId: student.studentEnrollmentId,
                  marksObtained: schedule.assessmentType === "GRADE" || !mark || mark.status !== "PRESENT" || mark.marksObtained === "" ? null : Number(mark.marksObtained),
                  grade: schedule.assessmentType === "GRADE" && mark?.status === "PRESENT" ? mark.grade || null : null,
                  status: mark?.status ?? "PRESENT",
                  remarks: mark?.remarks || null,
                };
              }),
            }),
          },
        );
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || `Failed to save ${schedule.subject.name}.`);
        }
      }));
      const failures = outcomes.filter(result => result.status === "rejected").length;
      if (failures) { toast.error(`${failures} of ${subjects.length} subject saves failed. Other subjects may have saved; review or retry before leaving.`); return; }
      toast.success("Bulk exam results saved successfully.");
      refreshTable("exams");
      await loadStudents();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save results.");
    } finally {
      setSaving(false);
    }
  }

  if (examLoading && !examName) return <div className="p-6">Loading exam...</div>;

  if (examError && !examName) return <Card><CardContent className="space-y-3 p-5 text-center"><p role="alert">Exam details could not be loaded.</p><Button type="button" variant="outline" onClick={() => void loadExam()}>Retry</Button></CardContent></Card>;

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="workspace-page-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" onClick={() => router.push(`/${schoolSlug}/exams/${examId}`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold">Bulk Results Entry</h1>
            <p className="text-sm text-muted-foreground">{examName || "Exam"} · Select class and section to enter all subject marks.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={loading || saving || !sectionId} onClick={() => void loadStudents()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button disabled={loading || saving || students.length === 0} onClick={() => void saveResults()}>
            <Save className="mr-2 h-4 w-4" /> {saving ? "Saving..." : "Save All Results"}
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl">
        <CardContent className="p-4 sm:p-5">
          <fieldset disabled={saving} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <div><div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Exam</div><div className="flex h-10 items-center rounded-md border bg-muted/30 px-3 text-sm font-medium">{examName || "—"}</div></div>
            <div><div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Syllabus</div><SyllabusSelect value={syllabusId} onChange={(value) => { if (saving || value === syllabusId) return; ++marksRequest.current; setSyllabusId(value); setBranchId(""); setClassId(""); setSectionId(""); setStudents([]); }} /></div>
            <div><div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Academic branch</div><AcademicBranchSelect syllabusId={syllabusId} value={branchId} onChange={(value) => { if (saving || value === branchId) return; ++marksRequest.current; setBranchId(value); setClassId(""); setSectionId(""); setStudents([]); }} /></div>
            <div><div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Class</div><ClassSelect syllabusId={syllabusId} branchId={branchId} value={classId} disabled={!branchId} onChange={(value) => { if (saving || value === classId) return; ++marksRequest.current; setClassId(value); setSectionId(""); setStudents([]); }} /></div>
            <div><div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Section</div><SectionSelect classId={classId} value={sectionId} disabled={!classId} onChange={(value) => { if (saving || value === sectionId) return; ++marksRequest.current; setSectionId(value); setStudents([]); }} /></div>
          </fieldset>
        </CardContent>
      </Card>

      {!classId || !sectionId ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Select a class and section. Admission numbers, students and scheduled subjects will load automatically.</CardContent></Card>
      ) : subjects.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No exam subjects are scheduled for this class and section.</CardContent></Card>
      ) : loading ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Loading students and existing marks...</CardContent></Card>
      ) : marksError ? (<Card><CardContent className="space-y-3 p-5 text-center"><p role="alert">Unable to load the marks grid.</p><Button type="button" variant="outline" onClick={() => void loadStudents()}>Retry</Button></CardContent></Card>) : students.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No active students found for this class and section.</CardContent></Card>
      ) : (
        <Card className="overflow-hidden rounded-2xl">
          <CardHeader className="border-b py-3"><CardTitle className="text-base">{examName} · {students.length} Students · {subjects.length} Subjects</CardTitle><div className="flex flex-wrap items-center gap-2"><Input aria-label="Search students in marks grid" placeholder="Name, roll or admission no." value={studentSearch} onChange={event => setStudentSearch(event.target.value)} className="w-full sm:max-w-xs"/><Button type="button" size="sm" variant={incompleteOnly ? "secondary" : "outline"} aria-pressed={incompleteOnly} onClick={() => setIncompleteOnly(value => !value)}>Incomplete only</Button><span className="text-xs text-muted-foreground" aria-live="polite">{visibleStudents.length} shown · {students.filter(incomplete).length} incomplete · Save applies to all students</span></div></CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[65dvh] overflow-auto">
              <table className="w-full min-w-max text-sm">
                <thead className="sticky top-0 z-30 bg-card"><tr className="bg-card">
                  <th className="sticky left-0 z-20 w-[70px] border-b border-r bg-card p-3 text-left">R.No</th>
                  <th className="sticky left-[70px] z-20 min-w-[130px] border-b border-r bg-card p-3 text-left">Adm No.</th>
                  <th className="sticky left-[200px] z-20 min-w-[210px] border-b border-r bg-card p-3 text-left">Student Name</th>
                  {subjects.map((schedule) => <th key={schedule.id} className="min-w-[145px] border-b border-r p-3 text-center"><div className="font-semibold">{schedule.subject.name}</div><div className="mt-1 text-xs text-muted-foreground">{schedule.assessmentType === "GRADE" ? "Grades" : `Max ${Number(schedule.maxMarks)}`}</div></th>)}
                </tr></thead>
                <tbody>{visibleStudents.length === 0 && <tr><td colSpan={subjects.length + 3} className="p-4 text-center text-muted-foreground">No students match these filters.</td></tr>}{visibleStudents.map((student) => <tr key={student.studentEnrollmentId} className="border-b hover:bg-muted/20">
                  <td className="sticky left-0 z-10 border-r bg-background p-3 font-semibold">{student.rollNo ?? "—"}</td>
                  <td className="sticky left-[70px] z-10 border-r bg-background p-3 font-medium">{student.student.admissionNo}</td>
                  <td className="sticky left-[200px] z-10 border-r bg-background p-3">{student.student.fullName || "—"}</td>
                  {subjects.map((schedule) => {
                    const mark = student.marks[schedule.id] ?? { marksObtained: "", status: "PRESENT" as Status, remarks: "", grade: "" };
                    return <td key={schedule.id} className="border-r p-2"><div className="flex min-w-[125px] gap-2">
                      {schedule.assessmentType === "GRADE" ? <select aria-label={`${student.student.admissionNo} ${schedule.subject.name} grade`} value={mark.grade ?? ""} disabled={saving || mark.status !== "PRESENT"} onChange={(event) => updateGrade(student.studentEnrollmentId, schedule.id, event.target.value)} className="h-9 w-20 rounded-md border bg-background px-2 text-xs"><option value="">Grade</option>{EXAM_GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select> : <Input aria-label={`${student.student.admissionNo} ${schedule.subject.name} marks`} type="number" min="0" max={Number(schedule.maxMarks)} step="0.01" value={mark.marksObtained} disabled={saving || mark.status !== "PRESENT"} onChange={(event) => updateMark(student.studentEnrollmentId, schedule.id, event.target.value)} placeholder="Marks" className="w-20" />}
                      <Button
                      type="button"
                      variant={mark.status === "ABSENT" ? "destructive" : mark.status === "EXEMPTED" ? "secondary" : "outline"}
                      size="sm"
                      disabled={saving}
                      onClick={() => {
                        const nextStatus: Status =
                          mark.status === "PRESENT"
                            ? "ABSENT"
                            : mark.status === "ABSENT"
                              ? "EXEMPTED"
                              : "PRESENT";
                        updateStatus(student.studentEnrollmentId, schedule.id, nextStatus);
                      }}
                      aria-label={`${student.student.admissionNo} ${schedule.subject.name}: ${mark.status}. Change status`} title="Cycle Present / Absent / Exempted"
                    >
                      {mark.status === "ABSENT" ? "AB" : mark.status === "EXEMPTED" ? "EX" : "P"}
                    </Button>
                    </div></td>;
                  })}
                </tr>)}</tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
