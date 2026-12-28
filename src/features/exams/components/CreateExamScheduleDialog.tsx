"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { FormSelect } from "@/components/common/forms/FormSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ClassSelect, SectionSelect } from "@/components/common/select";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";

import { RemoteCombobox } from "@/components/common/combobox/RemoteCombobox";
import { refreshTable } from "@/lib/table-event";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  academicYearId: string;
  examId: string;
  schoolSlug: string;

  startDate: string | null;
  endDate: string | null;

  onSuccess: () => void;
};

function toDateInputValue(value: string | null) {
  if (!value) return undefined;

  return value.slice(0, 10);
}

export function CreateExamScheduleDialog({
  open,
  onOpenChange,
  examId,
  startDate,
  endDate,
  academicYearId,
  onSuccess,
}: Props) {
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const [examDate, setExamDate] = useState("");

  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [assessmentType, setAssessmentType] = useState<"MARKS" | "GRADE">("MARKS");

  const [maxMarks, setMaxMarks] = useState("");
  const [passMarks, setPassMarks] = useState("");

  const [saving, setSaving] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* Reset form                                                             */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!open) return;

    const frameId = requestAnimationFrame(() => {
      setSyllabusId("");
      setBranchId("");
      setClassId("");
      setSectionId("");
      setSubjectId("");

      setExamDate(toDateInputValue(startDate) ?? "");

      setStartTime("");
      setEndTime("");
      setAssessmentType("MARKS");

      setMaxMarks("");
      setPassMarks("");
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [open, startDate]);

  /* ---------------------------------------------------------------------- */
  /* Class change                                                           */
  /* ---------------------------------------------------------------------- */

  function handleClassChange(value: string) {
    setClassId(value);
    setSectionId("");
    setSubjectId("");
  }

  /* ---------------------------------------------------------------------- */
  /* Submit                                                                 */
  /* ---------------------------------------------------------------------- */

  async function submit() {
    if (!classId) {
      toast.error("Please select a class.");
      return;
    }

    if (!subjectId) {
      toast.error("Please select a subject.");
      return;
    }

    if (!examDate) {
      toast.error("Exam date is required.");
      return;
    }

    const examStartDate = toDateInputValue(startDate);
    const examEndDate = toDateInputValue(endDate);

    if (examStartDate && examDate < examStartDate) {
      toast.error("Exam date cannot be before the exam start date.");
      return;
    }

    if (examEndDate && examDate > examEndDate) {
      toast.error("Exam date cannot be after the exam end date.");
      return;
    }

    if (assessmentType === "MARKS" && (!maxMarks || maxMarks.trim() === "")) {
      toast.error("Maximum marks are required.");
      return;
    }

    const parsedMaxMarks = assessmentType === "GRADE" ? 1 : Number(maxMarks);

    if (assessmentType === "MARKS" && (!Number.isFinite(parsedMaxMarks) || parsedMaxMarks <= 0)) {
      toast.error("Maximum marks must be greater than zero.");
      return;
    }

    let parsedPassMarks: number | null = null;

    if (assessmentType === "MARKS" && passMarks.trim() !== "") {
      parsedPassMarks = Number(passMarks);

      if (!Number.isFinite(parsedPassMarks) || parsedPassMarks < 0) {
        toast.error("Pass marks must be zero or greater.");
        return;
      }

      if (parsedPassMarks > parsedMaxMarks) {
        toast.error("Pass marks cannot be greater than maximum marks.");
        return;
      }
    }

    if (startTime && endTime && endTime <= startTime) {
      toast.error("End time must be after start time.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(`/api/v1/exams/${examId}/schedules`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          classId,

          sectionId: sectionId || null,

          subjectId,

          examDate,

          startTime: startTime || null,

          endTime: endTime || null,

          assessmentType,

          maxMarks: parsedMaxMarks,

          passMarks: parsedPassMarks,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        const message = result.message || "Failed to create exam schedule.";

        if (
          message.includes("Unique constraint") ||
          message.includes("P2002")
        ) {
          toast.error(
            "This subject is already scheduled for the selected class and section.",
          );
        } else {
          toast.error(message);
        }

        return;
      }

      toast.success("Exam schedule created successfully.");
      refreshTable("exams");

      onOpenChange(false);

      onSuccess();
    } catch (error) {
      console.error("Create exam schedule error:", error);

      toast.error("Failed to create exam schedule.");
    } finally {
      setSaving(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* UI                                                                     */
  /* ---------------------------------------------------------------------- */

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Exam Schedule</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium">Syllabus</label>
            <SyllabusSelect
              value={syllabusId}
              disabled={saving}
              onChange={(value) => {
                setSyllabusId(value);
                setBranchId("");
                handleClassChange("");
              }}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Academic Branch</label>
            <AcademicBranchSelect
              syllabusId={syllabusId}
              value={branchId}
              disabled={saving}
              onChange={(value) => {
                setBranchId(value);
                handleClassChange("");
              }}
            />
          </div>

          {/* Class */}

          <div className="space-y-2">
            <label className="text-sm font-medium">Class</label>

            <ClassSelect
              syllabusId={syllabusId}
              branchId={branchId}
              value={classId}
              onChange={handleClassChange}
              disabled={saving || !branchId}
            />
          </div>

          {/* Section */}

          <div className="space-y-2">
            <label className="text-sm font-medium">Section</label>

            <SectionSelect
              value={sectionId}
              onChange={setSectionId}
              classId={classId}
              disabled={saving || !classId}
            />
          </div>

          {/* Subject */}

          <div className="space-y-2">
            <label className="text-sm font-medium">Subject</label>

            <RemoteCombobox
              key={`${academicYearId}-${classId}`}
              url={
                academicYearId && classId
                  ? `/api/v1/class-subjects/options?academicYearId=${encodeURIComponent(
                      academicYearId,
                    )}&classId=${encodeURIComponent(classId)}`
                  : "/api/v1/class-subjects/options"
              }
              value={subjectId}
              onChange={setSubjectId}
              disabled={saving || !academicYearId || !classId}
              placeholder={classId ? "Select Subject" : "Select Class first"}
            />
          </div>

          {/* Exam Date */}

          <div className="space-y-2">
            <label className="text-sm font-medium">Exam Date</label>

            <Input
              type="date"
              value={examDate}
              min={toDateInputValue(startDate)}
              max={toDateInputValue(endDate)}
              onChange={(event) => setExamDate(event.target.value)}
              disabled={saving}
            />

            {(startDate || endDate) && (
              <p className="text-xs text-muted-foreground">
                {startDate && endDate
                  ? `Select a date between ${toDateInputValue(
                      startDate,
                    )} and ${toDateInputValue(endDate)}.`
                  : startDate
                    ? `Exam starts on ${toDateInputValue(startDate)}.`
                    : `Exam ends on ${toDateInputValue(endDate)}.`}
              </p>
            )}
          </div>

          {/* Time */}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Start Time</label>

              <Input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">End Time</label>

              <Input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Result Type</label>
            <FormSelect
              ariaLabel="Result Type"
              value={assessmentType}
              onValueChange={(value) => setAssessmentType(value as "MARKS" | "GRADE")}
              disabled={saving}
              triggerClassName="h-10 text-sm sm:h-10"
              options={[
                { value: "MARKS", label: "Marks" },
                { value: "GRADE", label: "Grades only (A+ to E)" },
              ]}
            />
            <p className="text-xs text-muted-foreground">
              Grade-only subjects are excluded from total marks, percentage, rank, and pass/fail.
            </p>
          </div>

          {/* Marks */}

          {assessmentType === "MARKS" && <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Maximum Marks</label>

              <Input
                type="number"
                min="1"
                step="0.01"
                placeholder="100"
                value={maxMarks}
                onChange={(event) => setMaxMarks(event.target.value)}
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Pass Marks</label>

              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="35"
                value={passMarks}
                onChange={(event) => setPassMarks(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>}

          {/* Actions */}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>

            <Button
              type="button"
              disabled={saving}
              onClick={() => void submit()}
            >
              {saving ? "Saving..." : "Add Schedule"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
