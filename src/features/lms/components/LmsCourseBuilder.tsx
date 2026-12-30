"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileQuestion,
  FileText,
  FolderPlus,
  Link2,
  Lock,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  LmsAssignmentItem,
  LmsCourseDetail,
  LmsLessonItem,
  LmsQuizAttemptItem,
  LmsQuizItem,
  LmsSubmissionItem,
} from "../types";
import {
  isNativeVideoUrl,
  isUploadedVideoUrl,
} from "../lib/video-embed";
import { LmsVideoPlayer } from "./LmsVideoPlayer";

function LessonIcon({ type }: { type: LmsLessonItem["type"] }) {
  if (type === "VIDEO") return <Video className="size-4 text-primary" />;
  if (type === "RESOURCE") return <Link2 className="size-4 text-primary" />;
  return <FileText className="size-4 text-primary" />;
}

function formatDateTime(iso: string | null) {
  if (!iso) return "No due date";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function LmsCourseBuilder({ courseId }: { courseId: string }) {
  const params = useParams<{ schoolSlug: string }>();
  const router = useRouter();
  const schoolSlug = params.schoolSlug;

  const [course, setCourse] = useState<LmsCourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);

  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);
  const [moduleTitle, setModuleTitle] = useState("");
  const [moduleDescription, setModuleDescription] = useState("");
  const [savingModule, setSavingModule] = useState(false);

  const [lessonDialogModuleId, setLessonDialogModuleId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonType, setLessonType] = useState<"ARTICLE" | "VIDEO" | "RESOURCE">("VIDEO");
  const [lessonContent, setLessonContent] = useState("");
  const [lessonVideoUrl, setLessonVideoUrl] = useState("");
  const [lessonAllowExternalVideo, setLessonAllowExternalVideo] = useState(false);
  const [uploadedVideoName, setUploadedVideoName] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [lessonResourceUrl, setLessonResourceUrl] = useState("");
  const [lessonResourceLabel, setLessonResourceLabel] = useState("");
  const [lessonDuration, setLessonDuration] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);
  const [togglingLessonId, setTogglingLessonId] = useState<string | null>(null);

  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false);
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [assignmentDueAt, setAssignmentDueAt] = useState("");
  const [assignmentMaxScore, setAssignmentMaxScore] = useState("100");
  const [assignmentAllowLate, setAssignmentAllowLate] = useState(true);
  const [savingAssignment, setSavingAssignment] = useState(false);

  const [gradingAssignment, setGradingAssignment] = useState<LmsAssignmentItem | null>(
    null,
  );
  const [submissions, setSubmissions] = useState<LmsSubmissionItem[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { score: string; feedback: string; status: "GRADED" | "RETURNED" }>
  >({});
  const [savingSubmissionId, setSavingSubmissionId] = useState<string | null>(null);

  // Online Exam (Quiz) states
  const [quizDialogOpen, setQuizDialogOpen] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizInstructions, setQuizInstructions] = useState("");
  const [quizTimeLimit, setQuizTimeLimit] = useState("30");
  const [quizPassingPercent, setQuizPassingPercent] = useState("40");
  const [quizMaxAttempts, setQuizMaxAttempts] = useState("1");
  const [quizScheduledStartAt, setQuizScheduledStartAt] = useState("");
  const [quizScheduledEndAt, setQuizScheduledEndAt] = useState("");
  const [quizLockCourseContent, setQuizLockCourseContent] = useState(true);
  const [quizShuffleQuestions, setQuizShuffleQuestions] = useState(false);
  const [quizShuffleOptions, setQuizShuffleOptions] = useState(false);
  const [quizNegativeMarks, setQuizNegativeMarks] = useState("0");
  const [quizShowAnswersAfterSubmit, setQuizShowAnswersAfterSubmit] = useState(true);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [importingQuizId, setImportingQuizId] = useState<string | null>(null);
  const [aiQuizId, setAiQuizId] = useState<string | null>(null);
  const [aiTopic, setAiTopic] = useState("");
  const [aiLessonId, setAiLessonId] = useState("");
  const [aiSourceText, setAiSourceText] = useState("");
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiCount, setAiCount] = useState("10");
  const [aiDifficulty, setAiDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [aiQuestionType, setAiQuestionType] = useState<"SINGLE_CHOICE" | "TRUE_FALSE" | "MIXED">("SINGLE_CHOICE");
  const [aiMarks, setAiMarks] = useState("1");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<{
    totalLessons: number;
    totalAssignments: number;
    totalQuizzes: number;
    atRiskCount: number;
    lessonEngagement?: Array<{
      lessonId: string;
      title: string;
      type: string;
      startedCount: number;
      completedCount: number;
      avgWatchPercent: number;
    }>;
    students: Array<{
      studentId: string;
      admissionNo: string;
      fullName: string;
      rollNo: number | null;
      completedLessons: number;
      lessonPercent: number;
      submittedAssignments: number;
      quizAttempts: number;
      quizzesPassed: number;
      averageQuizPercent: number | null;
      atRisk: boolean;
    }>;
  } | null>(null);
  const [syncQuizId, setSyncQuizId] = useState<string | null>(null);
  const [syncSchedules, setSyncSchedules] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState("");
  const [syncingGradebook, setSyncingGradebook] = useState(false);
  const [aiPreviewQuestions, setAiPreviewQuestions] = useState<
    Array<{
      prompt: string;
      type: "SINGLE_CHOICE" | "TRUE_FALSE";
      options: string[];
      correctOptionIndex: number;
      marks: number;
      explanation: string | null;
    }>
  >([]);

  const [questionDialogQuizId, setQuestionDialogQuizId] = useState<string | null>(null);
  const [questionPrompt, setQuestionPrompt] = useState("");
  const [questionType, setQuestionType] = useState<"SINGLE_CHOICE" | "TRUE_FALSE">(
    "SINGLE_CHOICE",
  );
  const [questionOptions, setQuestionOptions] = useState<string[]>(["", "", "", ""]);
  const [questionCorrectIndex, setQuestionCorrectIndex] = useState(0);
  const [questionMarks, setQuestionMarks] = useState("1");
  const [questionExplanation, setQuestionExplanation] = useState("");
  const [savingQuestion, setSavingQuestion] = useState(false);

  const [resultsQuiz, setResultsQuiz] = useState<LmsQuizItem | null>(null);
  const [quizAttempts, setQuizAttempts] = useState<LmsQuizAttemptItem[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<LmsLessonItem | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const loadCourse = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    void fetch(`/api/v1/lms/courses/${courseId}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Course not found.");
        if (active) setCourse(json.data);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Could not load course.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courseId, reloadKey]);

  async function handleVideoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (lessonTitle.trim()) {
        formData.append("title", lessonTitle.trim());
      }
      const res = await fetch("/api/v1/lms/media/videos", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Video upload failed.");
      setLessonVideoUrl(json.data.url);
      setUploadedVideoName(json.data.fileName);
      setLessonType("VIDEO");
      if (!lessonTitle.trim()) {
        setLessonTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      toast.success(
        json.data.provider === "bunny"
          ? "Lesson video uploaded to Bunny Stream."
          : "Lesson video uploaded.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload video.");
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  }

  async function openGradingDialog(assignment: LmsAssignmentItem) {
    setGradingAssignment(assignment);
    setSubmissions([]);
    setLoadingSubmissions(true);
    try {
      const res = await fetch(
        `/api/v1/lms/assignments/${assignment.id}/submissions`,
        { cache: "no-store" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not load submissions.");
      const list: LmsSubmissionItem[] = json.data?.submissions ?? [];
      setSubmissions(list);
      setGradeDrafts(
        Object.fromEntries(
          list.map((s) => [
            s.id,
            {
              score: s.score !== null ? String(s.score) : "",
              feedback: s.feedback ?? "",
              status: s.status === "RETURNED" ? "RETURNED" : "GRADED",
            },
          ]),
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load submissions.",
      );
    } finally {
      setLoadingSubmissions(false);
    }
  }

  async function openResultsDialog(quiz: LmsQuizItem) {
    setResultsQuiz(quiz);
    setQuizAttempts([]);
    setLoadingAttempts(true);
    try {
      const res = await fetch(`/api/v1/lms/quizzes/${quiz.id}/attempts`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not load exam results.");
      setQuizAttempts(json.data?.attempts ?? []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load exam results.",
      );
    } finally {
      setLoadingAttempts(false);
    }
  }

  async function handleSaveGrade(submissionId: string) {
    const draft = gradeDrafts[submissionId];
    if (!draft) return;
    setSavingSubmissionId(submissionId);
    try {
      const res = await fetch(`/api/v1/lms/submissions/${submissionId}/grade`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score: draft.score.trim() === "" ? null : Number(draft.score),
          feedback: draft.feedback.trim() || null,
          status: draft.status,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not save grade.");
      const updated: LmsSubmissionItem = json.data;
      setSubmissions((prev) =>
        prev.map((item) => (item.id === submissionId ? updated : item)),
      );
      toast.success("Grade saved.");
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save grade.");
    } finally {
      setSavingSubmissionId(null);
    }
  }

  async function handleStatusChange(nextStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    setSavingStatus(true);
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not update status.");
      toast.success(
        nextStatus === "PUBLISHED"
          ? "Course published to learners."
          : `Course moved to ${nextStatus.toLowerCase()}.`,
      );
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    if (!moduleTitle.trim()) return;
    setSavingModule(true);
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: moduleTitle.trim(),
          description: moduleDescription.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not add module.");
      toast.success("Module added.");
      setModuleTitle("");
      setModuleDescription("");
      setModuleDialogOpen(false);
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add module.");
    } finally {
      setSavingModule(false);
    }
  }

  async function handleDeleteModule(moduleId: string, title: string) {
    if (!window.confirm(`Delete module "${title}" and all its lessons?`)) return;
    try {
      const res = await fetch(`/api/v1/lms/modules/${moduleId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete module.");
      toast.success("Module deleted.");
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete module.");
    }
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonDialogModuleId || !lessonTitle.trim()) return;
    setSavingLesson(true);
    try {
      const res = await fetch(
        `/api/v1/lms/modules/${lessonDialogModuleId}/lessons`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: lessonTitle.trim(),
            type: lessonType,
            content: lessonContent.trim() || null,
            videoUrl: lessonVideoUrl.trim() || null,
            allowExternalVideoLink: lessonAllowExternalVideo,
            resourceUrl: lessonResourceUrl.trim() || null,
            resourceLabel: lessonResourceLabel.trim() || null,
            durationMinutes: lessonDuration ? Number(lessonDuration) : null,
            published: true,
          }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not add lesson.");
      toast.success("Lesson added.");
      setLessonDialogModuleId(null);
      setLessonTitle("");
      setLessonType("VIDEO");
      setLessonContent("");
      setLessonVideoUrl("");
      setLessonAllowExternalVideo(false);
      setUploadedVideoName(null);
      setLessonResourceUrl("");
      setLessonResourceLabel("");
      setLessonDuration("");
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add lesson.");
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleToggleExternalVideoLink(lesson: LmsLessonItem) {
    const nextAllowed = !lesson.allowExternalVideoLink;
    setTogglingLessonId(lesson.id);
    try {
      const res = await fetch(`/api/v1/lms/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowExternalVideoLink: nextAllowed }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Could not update YouTube access.");
      }
      toast.success(
        nextAllowed
          ? "Watch on YouTube link enabled for this lesson."
          : "Watch on YouTube link hidden for this lesson.",
      );
      void loadCourse();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update YouTube access.",
      );
    } finally {
      setTogglingLessonId(null);
    }
  }

  async function handleDeleteLesson(lessonId: string, title: string) {
    if (!window.confirm(`Delete lesson "${title}"?`)) return;
    try {
      const res = await fetch(`/api/v1/lms/lessons/${lessonId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete lesson.");
      toast.success("Lesson deleted.");
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete lesson.");
    }
  }

  async function handleAddQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!quizTitle.trim()) return;
    setSavingQuiz(true);
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}/quizzes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quizTitle.trim(),
          instructions: quizInstructions.trim() || null,
          timeLimitMinutes: quizTimeLimit ? Number(quizTimeLimit) : null,
          passingScorePercent: quizPassingPercent ? Number(quizPassingPercent) : 40,
          maxAttempts: quizMaxAttempts ? Number(quizMaxAttempts) : 1,
          scheduledStartAt: quizScheduledStartAt
            ? new Date(quizScheduledStartAt).toISOString()
            : null,
          scheduledEndAt: quizScheduledEndAt
            ? new Date(quizScheduledEndAt).toISOString()
            : null,
          lockCourseContent: quizLockCourseContent,
          shuffleQuestions: quizShuffleQuestions,
          shuffleOptions: quizShuffleOptions,
          negativeMarksPerWrong: quizNegativeMarks ? Number(quizNegativeMarks) : 0,
          showAnswersAfterSubmit: quizShowAnswersAfterSubmit,
          published: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create online exam.");
      toast.success("Online exam created. Add or import MCQs next.");
      setQuizTitle("");
      setQuizInstructions("");
      setQuizTimeLimit("30");
      setQuizPassingPercent("40");
      setQuizMaxAttempts("1");
      setQuizScheduledStartAt("");
      setQuizScheduledEndAt("");
      setQuizLockCourseContent(true);
      setQuizShuffleQuestions(false);
      setQuizShuffleOptions(false);
      setQuizNegativeMarks("0");
      setQuizShowAnswersAfterSubmit(true);
      setQuizDialogOpen(false);
      void loadCourse();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create online exam.",
      );
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleImportMcqsFile(
    quizId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingQuizId(quizId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/v1/lms/quizzes/${quizId}/import`, {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not import MCQs.");
      const importedCount: number = json.data?.importedCount ?? 0;
      const skippedCount: number = json.data?.skippedCount ?? 0;
      toast.success(
        skippedCount > 0
          ? `Imported ${importedCount} MCQs (${skippedCount} skipped).`
          : `Imported ${importedCount} MCQ${importedCount === 1 ? "" : "s"} from ${file.name}.`,
      );
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not import MCQs.");
    } finally {
      setImportingQuizId(null);
      e.target.value = "";
    }
  }

  async function handleDeleteQuiz(quizId: string, title: string) {
    if (
      !window.confirm(
        `Delete online exam "${title}" along with all its questions and learner attempts?`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/lms/quizzes/${quizId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete online exam.");
      toast.success("Online exam deleted.");
      void loadCourse();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete online exam.",
      );
    }
  }

  function openAddQuestionDialog(quizId: string) {
    setQuestionDialogQuizId(quizId);
    setQuestionPrompt("");
    setQuestionType("SINGLE_CHOICE");
    setQuestionOptions(["", "", "", ""]);
    setQuestionCorrectIndex(0);
    setQuestionMarks("1");
    setQuestionExplanation("");
  }

  function handleQuestionTypeChange(nextType: "SINGLE_CHOICE" | "TRUE_FALSE") {
    setQuestionType(nextType);
    if (nextType === "TRUE_FALSE") {
      setQuestionOptions(["True", "False"]);
      setQuestionCorrectIndex(0);
    } else {
      setQuestionOptions(["", "", "", ""]);
      setQuestionCorrectIndex(0);
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!questionDialogQuizId || !questionPrompt.trim()) return;
    const cleanedOptions = questionOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanedOptions.length < 2) {
      toast.error("Enter at least 2 answer options.");
      return;
    }
    if (questionCorrectIndex >= cleanedOptions.length) {
      toast.error("Select a valid correct answer option.");
      return;
    }

    setSavingQuestion(true);
    try {
      const res = await fetch(
        `/api/v1/lms/quizzes/${questionDialogQuizId}/questions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: questionPrompt.trim(),
            type: questionType,
            options: cleanedOptions,
            correctOptionIndex: questionCorrectIndex,
            marks: questionMarks ? Number(questionMarks) : 1,
            explanation: questionExplanation.trim() || null,
          }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not add question.");
      toast.success("Question added to exam.");
      setQuestionDialogQuizId(null);
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add question.");
    } finally {
      setSavingQuestion(false);
    }
  }

  async function handleDeleteQuestion(questionId: string) {
    if (!window.confirm("Remove this question from the exam?")) return;
    try {
      const res = await fetch(`/api/v1/lms/quiz-questions/${questionId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete question.");
      toast.success("Question removed.");
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete question.");
    }
  }

  async function handleAddAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!assignmentTitle.trim()) return;
    setSavingAssignment(true);
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: assignmentTitle.trim(),
          instructions: assignmentInstructions.trim() || null,
          dueAt: assignmentDueAt ? new Date(assignmentDueAt).toISOString() : null,
          maxScore: assignmentMaxScore ? Number(assignmentMaxScore) : 100,
          allowLateSubmissions: assignmentAllowLate,
          published: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not add assignment.");
      toast.success("Assignment created.");
      setAssignmentTitle("");
      setAssignmentInstructions("");
      setAssignmentDueAt("");
      setAssignmentMaxScore("100");
      setAssignmentAllowLate(true);
      setAssignmentDialogOpen(false);
      void loadCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add assignment.");
    } finally {
      setSavingAssignment(false);
    }
  }

  async function handleDeleteAssignment(assignmentId: string, title: string) {
    if (
      !window.confirm(
        `Delete assignment "${title}" and all learner submissions for it?`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/lms/assignments/${assignmentId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not delete assignment.");
      toast.success("Assignment deleted.");
      void loadCourse();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete assignment.",
      );
    }
  }

  async function handleDeleteCourse() {
    if (!course) return;
    if (!window.confirm(`Delete "${course.title}" permanently?`)) return;
    try {
      const res = await fetch(`/api/v1/lms/courses/${courseId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete course.");
      toast.success("Course deleted.");
      router.push(`/${schoolSlug}/lms`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete course.");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl border border-border/60 bg-muted/40" />
        <div className="h-64 animate-pulse rounded-xl border border-border/60 bg-muted/40" />
      </div>
    );
  }

  if (!course) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Course not found.</p>
          <Link
            href={`/${schoolSlug}/lms`}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-4" />
            Back to Learning Modules
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/${schoolSlug}/lms`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Learning Modules
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 border-b border-border/60 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  course.status === "PUBLISHED"
                    ? "default"
                    : course.status === "DRAFT"
                      ? "secondary"
                      : "outline"
                }
              >
                {course.status}
              </Badge>
              <span className="text-xs font-medium text-muted-foreground">
                {course.class.name}
                {course.section ? ` · Batch / Section ${course.section.name}` : " · All batches"}
                {course.subject ? ` · ${course.subject.name}` : ""}
              </span>
            </div>
            <CardTitle className="text-xl">{course.title}</CardTitle>
            {course.description && (
              <p className="max-w-3xl text-sm text-muted-foreground">
                {course.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {course.status !== "PUBLISHED" ? (
              <Button
                disabled={savingStatus}
                onClick={() => handleStatusChange("PUBLISHED")}
              >
                Publish course
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={savingStatus}
                onClick={() => handleStatusChange("DRAFT")}
              >
                Move to draft
              </Button>
            )}
            <Button variant="outline" onClick={() => setModuleDialogOpen(true)}>
              <FolderPlus className="mr-1.5 size-4" />
              Add module
            </Button>
            <Button variant="outline" onClick={() => setQuizDialogOpen(true)}>
              <FileQuestion className="mr-1.5 size-4" />
              Create exam
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                setAnalyticsOpen(true);
                setAnalyticsLoading(true);
                try {
                  const res = await fetch(`/api/v1/lms/courses/${courseId}/analytics`, {
                    cache: "no-store",
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.message || "Could not load analytics.");
                  setAnalyticsData(json.data);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Could not load analytics.");
                } finally {
                  setAnalyticsLoading(false);
                }
              }}
            >
              <Users className="mr-1.5 size-4" />
              Cohort Analytics
            </Button>
            <Button variant="outline" onClick={() => setAssignmentDialogOpen(true)}>
              <ClipboardCheck className="mr-1.5 size-4" />
              Add assignment
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive"
              onClick={handleDeleteCourse}
              aria-label="Delete course"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-6 pt-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="size-4 text-primary" />
            {course.moduleCount} module{course.moduleCount === 1 ? "" : "s"} ·{" "}
            {course.lessonCount} lesson{course.lessonCount === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileQuestion className="size-4 text-primary" />
            {course.quizzes.length} online exam{course.quizzes.length === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ClipboardCheck className="size-4 text-primary" />
            {course.assignments.length} assignment
            {course.assignments.length === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-4 text-primary" />
            {course.enrolledStudentCount} enrolled learner
            {course.enrolledStudentCount === 1 ? "" : "s"}
          </span>
          {course.teacher && <span>Instructor: {course.teacher.fullName}</span>}
        </CardContent>
      </Card>

      {course.modules.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FolderPlus className="mb-3 size-8 text-primary" />
            <h3 className="text-base font-semibold">Start building learning modules</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Group your uploaded lesson videos, study notes, and resources into structured modules.
            </p>
            <Button className="mt-4" onClick={() => setModuleDialogOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              Add first module
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {course.modules.map((mod, idx) => (
            <Card key={mod.id}>
              <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Module {idx + 1}
                  </p>
                  <CardTitle className="text-base">{mod.title}</CardTitle>
                  {mod.description && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {mod.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLessonDialogModuleId(mod.id)}
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add lesson / video
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDeleteModule(mod.id, mod.title)}
                    aria-label={`Delete module ${mod.title}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="divide-y divide-border/60 p-0">
                {mod.lessons.length === 0 ? (
                  <div className="px-6 py-6 text-sm text-muted-foreground">
                    No lessons in this module yet. Upload a lesson video or add notes.
                  </div>
                ) : (
                  mod.lessons.map((lesson, lIdx) => (
                    <div
                      key={lesson.id}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-secondary">
                          <LessonIcon type={lesson.type} />
                        </span>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">
                              {lIdx + 1}. {lesson.title}
                            </span>
                            <Badge variant="outline" className="text-[11px]">
                              {lesson.type}
                            </Badge>
                            {isUploadedVideoUrl(lesson.videoUrl) && (
                              <Badge variant="secondary" className="text-[11px]">
                                Uploaded video
                              </Badge>
                            )}
                            {lesson.durationMinutes && (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="size-3" />
                                {lesson.durationMinutes} min
                              </span>
                            )}
                          </div>
                          {lesson.content && (
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {lesson.content}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {lesson.videoUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewLesson(lesson)}
                                className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 font-medium text-primary transition-colors hover:bg-primary/20"
                              >
                                <Play className="size-3" />
                                Play video
                              </button>
                            )}
                            {lesson.videoUrl && !isUploadedVideoUrl(lesson.videoUrl) && (
                              <button
                                type="button"
                                disabled={togglingLessonId === lesson.id}
                                onClick={() => handleToggleExternalVideoLink(lesson)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium transition-colors ${
                                  lesson.allowExternalVideoLink
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
                                    : "border-border bg-secondary/60 text-muted-foreground hover:bg-secondary"
                                }`}
                              >
                                <ExternalLink className="size-3" />
                                {lesson.allowExternalVideoLink
                                  ? "Watch on YouTube: Allowed"
                                  : "Watch on YouTube: Hidden"}
                              </button>
                            )}
                            {lesson.resourceUrl && (
                              <a
                                href={lesson.resourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                              >
                                {lesson.resourceLabel || "Study resource"}{" "}
                                <ExternalLink className="size-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          <CheckCircle2 className="size-3.5 text-emerald-600" />
                          {lesson.completedCount ?? 0} / {course.enrolledStudentCount} done
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                          aria-label={`Delete lesson ${lesson.title}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Online Exams Section */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Auto-Graded Assessments
            </p>
            <CardTitle className="text-base">Online Exams &amp; Tests</CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setQuizDialogOpen(true)}
          >
            <Plus className="mr-1 size-3.5" />
            Create online exam
          </Button>
        </CardHeader>

        <CardContent className="divide-y divide-border/60 p-0">
          {course.quizzes.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-muted-foreground">
              No online exams yet. Create an exam with MCQ or True/False questions so learners can take timed tests after watching lessons.
            </div>
          ) : (
            course.quizzes.map((quiz) => (
              <div key={quiz.id} className="space-y-3 px-6 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{quiz.title}</span>
                      <Badge variant="outline" className="text-[11px]">
                        {quiz.questionCount} question
                        {quiz.questionCount === 1 ? "" : "s"} · {quiz.totalMarks} marks
                      </Badge>
                      {quiz.timeLimitMinutes && (
                        <Badge variant="secondary" className="text-[11px]">
                          {quiz.timeLimitMinutes} min
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-[11px]">
                        Pass: {quiz.passingScorePercent}%
                      </Badge>
                    </div>
                    {quiz.instructions && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {quiz.instructions}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span>Max attempts: {quiz.maxAttempts}</span>
                      <span>
                        {quiz.attemptCount} attempt{quiz.attemptCount === 1 ? "" : "s"}
                      </span>
                      <span>{quiz.passCount} passed</span>
                      {quiz.scheduledStartAt && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="size-3.5" />
                          {formatDateTime(quiz.scheduledStartAt)}
                          {quiz.scheduledEndAt
                            ? ` – ${formatDateTime(quiz.scheduledEndAt)}`
                            : ""}
                        </span>
                      )}
                      {quiz.scheduledStartAt && quiz.lockCourseContent && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                          <Lock className="size-3" />
                          Videos &amp; files locked during exam
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAiQuizId(quiz.id);
                        setAiPreviewQuestions([]);
                        setAiFile(null);
                      }}
                    >
                      <Sparkles className="mr-1.5 size-3.5 text-primary" />
                      AI Generate MCQs
                    </Button>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground">
                      <Upload className="size-3.5" />
                      {importingQuizId === quiz.id
                        ? "Importing..."
                        : "Import MCQs (PDF / File)"}
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt,.md,.csv,.xlsx,application/pdf,text/plain,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        className="hidden"
                        disabled={importingQuizId === quiz.id}
                        onChange={(e) => handleImportMcqsFile(quiz.id, e)}
                      />
                    </label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openAddQuestionDialog(quiz.id)}
                    >
                      <Plus className="mr-1 size-3.5" />
                      Add question
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openResultsDialog(quiz)}
                    >
                      <Award className="mr-1.5 size-3.5" />
                      Results ({quiz.attemptCount})
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        setSyncQuizId(quiz.id);
                        setSelectedScheduleId("");
                        try {
                          const res = await fetch(`/api/v1/lms/quizzes/${quiz.id}/sync-gradebook`, {
                            cache: "no-store",
                          });
                          const json = await res.json();
                          if (!res.ok) throw new Error(json.message || "Could not load exam schedules.");
                          setSyncSchedules(json.data ?? []);
                          if (json.data?.[0]?.id) setSelectedScheduleId(json.data[0].id);
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : "Could not load exam schedules.",
                          );
                        }
                      }}
                    >
                      Sync Gradebook
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteQuiz(quiz.id, quiz.title)}
                      aria-label={`Delete online exam ${quiz.title}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {quiz.questions.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-border/60 bg-secondary/20 p-3">
                    {quiz.questions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="flex items-start justify-between gap-3 rounded-md bg-background/80 px-3 py-2 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">
                            Q{qIdx + 1}. {q.prompt}{" "}
                            <span className="text-muted-foreground">
                              ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                            </span>
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {q.options.map((opt, oIdx) => (
                              <span
                                key={`${q.id}-opt-${oIdx}`}
                                className={`rounded px-1.5 py-0.5 ${
                                  oIdx === q.correctOptionIndex
                                    ? "bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-400"
                                    : "bg-secondary text-muted-foreground"
                                }`}
                              >
                                {String.fromCharCode(65 + oIdx)}. {opt}
                              </span>
                            ))}
                          </div>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteQuestion(q.id)}
                          aria-label="Delete question"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Assignments Section */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Written &amp; Project Work
            </p>
            <CardTitle className="text-base">Assignments &amp; Grading</CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAssignmentDialogOpen(true)}
          >
            <Plus className="mr-1 size-3.5" />
            Add assignment
          </Button>
        </CardHeader>

        <CardContent className="divide-y divide-border/60 p-0">
          {course.assignments.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-muted-foreground">
              No assignments yet. Add an assignment so learners can submit work and receive grades.
            </div>
          ) : (
            course.assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{assignment.title}</span>
                    <Badge variant="outline" className="text-[11px]">
                      Max {assignment.maxScore} pts
                    </Badge>
                    {!assignment.allowLateSubmissions && (
                      <Badge variant="secondary" className="text-[11px]">
                        Strict deadline
                      </Badge>
                    )}
                  </div>
                  {assignment.instructions && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {assignment.instructions}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3.5" />
                      Due: {formatDateTime(assignment.dueAt)}
                    </span>
                    <span>
                      {assignment.submissionCount} / {course.enrolledStudentCount}{" "}
                      submitted
                    </span>
                    <span>{assignment.gradedCount} graded</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openGradingDialog(assignment)}
                  >
                    <ClipboardCheck className="mr-1.5 size-3.5" />
                    Grade submissions ({assignment.submissionCount})
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      handleDeleteAssignment(assignment.id, assignment.title)
                    }
                    aria-label={`Delete assignment ${assignment.title}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Add Module Dialog */}
      <Dialog open={moduleDialogOpen} onOpenChange={setModuleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add learning module</DialogTitle>
            <DialogDescription>
              Organize lesson videos and study notes into a module or unit.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddModule} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lms-module-title">Module title</Label>
              <Input
                id="lms-module-title"
                required
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                placeholder="e.g. Module 1: Fundamentals"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lms-module-desc">Summary (optional)</Label>
              <Textarea
                id="lms-module-desc"
                rows={3}
                value={moduleDescription}
                onChange={(e) => setModuleDescription(e.target.value)}
                placeholder="Key topics covered in this module..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModuleDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingModule}>
                {savingModule ? "Saving..." : "Add module"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Lesson / Video Dialog */}
      <Dialog
        open={Boolean(lessonDialogModuleId)}
        onOpenChange={(open) => {
          if (!open) {
            setLessonDialogModuleId(null);
            setUploadedVideoName(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add lesson</DialogTitle>
            <DialogDescription>
              Upload a lesson video (MP4, WebM, MOV up to 150 MB) or add study notes and links.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddLesson} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lms-lesson-title">Lesson title</Label>
              <Input
                id="lms-lesson-title"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="e.g. Lecture 1: Core Concepts"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-lesson-type">Lesson type</Label>
                <select
                  id="lms-lesson-type"
                  value={lessonType}
                  onChange={(e) =>
                    setLessonType(
                      e.target.value as "ARTICLE" | "VIDEO" | "RESOURCE",
                    )
                  }
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="VIDEO">Video lesson</option>
                  <option value="ARTICLE">Study notes / Article</option>
                  <option value="RESOURCE">Resource / Link</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-lesson-duration">Est. minutes (optional)</Label>
                <Input
                  id="lms-lesson-duration"
                  type="number"
                  min={1}
                  max={600}
                  value={lessonDuration}
                  onChange={(e) => setLessonDuration(e.target.value)}
                  placeholder="20"
                />
              </div>
            </div>

            {/* Direct Video Upload */}
            <div className="space-y-2 rounded-xl border border-dashed border-border bg-secondary/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">Upload lesson video</p>
                  <p className="text-[11px] text-muted-foreground">
                    MP4, WebM, or MOV · up to 150 MB
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary">
                  <Upload className="size-3.5" />
                  {uploadingVideo ? "Uploading..." : "Choose video file"}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    disabled={uploadingVideo}
                    onChange={handleVideoFileSelect}
                  />
                </label>
              </div>

              {uploadedVideoName && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Uploaded: {uploadedVideoName}
                </p>
              )}

              {isNativeVideoUrl(lessonVideoUrl) && (
                <video
                  src={lessonVideoUrl}
                  controls
                  preload="metadata"
                  className="max-h-44 w-full rounded-lg bg-black"
                />
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lms-lesson-video">
                Or paste external video URL (YouTube / Vimeo / direct link)
              </Label>
              <Input
                id="lms-lesson-video"
                value={lessonVideoUrl}
                onChange={(e) => {
                  setLessonVideoUrl(e.target.value);
                  setUploadedVideoName(null);
                }}
                placeholder="https://www.youtube.com/watch?v=..."
              />
              {!isUploadedVideoUrl(lessonVideoUrl) && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={lessonAllowExternalVideo}
                    onChange={(e) => setLessonAllowExternalVideo(e.target.checked)}
                    className="size-3.5 rounded border-input"
                  />
                  Allow learners to open &ldquo;Watch on YouTube&rdquo; external link
                </label>
              )}
              {lessonVideoUrl.trim() && !isNativeVideoUrl(lessonVideoUrl) && (
                <div className="pt-1">
                  <LmsVideoPlayer
                    url={lessonVideoUrl.trim()}
                    title={lessonTitle.trim() || "Video preview"}
                    allowExternalVideoLink={lessonAllowExternalVideo}
                  />
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-lesson-resource">Resource URL (PDF / Drive / Doc)</Label>
                <Input
                  id="lms-lesson-resource"
                  type="url"
                  value={lessonResourceUrl}
                  onChange={(e) => setLessonResourceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-lesson-resource-label">Resource button label</Label>
                <Input
                  id="lms-lesson-resource-label"
                  value={lessonResourceLabel}
                  onChange={(e) => setLessonResourceLabel(e.target.value)}
                  placeholder="Download slide deck PDF"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-lesson-content">Lesson notes / summary</Label>
              <Textarea
                id="lms-lesson-content"
                rows={4}
                value={lessonContent}
                onChange={(e) => setLessonContent(e.target.value)}
                placeholder="Write key takeaways, formulas, or reading notes..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLessonDialogModuleId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingLesson || uploadingVideo}>
                {savingLesson ? "Saving..." : "Add lesson"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Online Exam Dialog */}
      <Dialog open={quizDialogOpen} onOpenChange={setQuizDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create online exam</DialogTitle>
            <DialogDescription>
              Conduct timed, auto-graded exams after learners complete the module lessons.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddQuiz} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lms-quiz-title">Exam title</Label>
              <Input
                id="lms-quiz-title"
                required
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder="e.g. Module 1 Assessment Test"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-time">Time limit (min)</Label>
                <Input
                  id="lms-quiz-time"
                  type="number"
                  min={1}
                  max={300}
                  value={quizTimeLimit}
                  onChange={(e) => setQuizTimeLimit(e.target.value)}
                  placeholder="30"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-pass">Passing %</Label>
                <Input
                  id="lms-quiz-pass"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={quizPassingPercent}
                  onChange={(e) => setQuizPassingPercent(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-attempts">Max attempts</Label>
                <Input
                  id="lms-quiz-attempts"
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={quizMaxAttempts}
                  onChange={(e) => setQuizMaxAttempts(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-start">Scheduled start (optional)</Label>
                <Input
                  id="lms-quiz-start"
                  type="datetime-local"
                  value={quizScheduledStartAt}
                  onChange={(e) => setQuizScheduledStartAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-end">Scheduled end (optional)</Label>
                <Input
                  id="lms-quiz-end"
                  type="datetime-local"
                  value={quizScheduledEndAt}
                  onChange={(e) => setQuizScheduledEndAt(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-secondary/25 p-3 text-xs">
              <input
                type="checkbox"
                checked={quizLockCourseContent}
                onChange={(e) => setQuizLockCourseContent(e.target.checked)}
                className="mt-0.5 size-4 rounded border-input"
              />
              <span>
                <span className="font-semibold text-foreground">
                  Lock course videos, PDFs, and files during the exam
                </span>
                <span className="mt-0.5 block text-muted-foreground">
                  While this scheduled exam window is active, students cannot open lesson videos, study notes, or attached PDFs/files.
                </span>
              </span>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-quiz-negative">Negative marks per wrong</Label>
                <Input
                  id="lms-quiz-negative"
                  type="number"
                  min={0}
                  max={50}
                  value={quizNegativeMarks}
                  onChange={(e) => setQuizNegativeMarks(e.target.value)}
                />
              </div>
              <div className="flex flex-col justify-center gap-2 rounded-lg border border-border/70 bg-secondary/15 p-3 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={quizShuffleQuestions}
                    onChange={(e) => setQuizShuffleQuestions(e.target.checked)}
                    className="size-4 rounded border-input"
                  />
                  <span className="font-medium text-foreground">Shuffle question order</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={quizShuffleOptions}
                    onChange={(e) => setQuizShuffleOptions(e.target.checked)}
                    className="size-4 rounded border-input"
                  />
                  <span className="font-medium text-foreground">Shuffle answer options</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={quizShowAnswersAfterSubmit}
                    onChange={(e) => setQuizShowAnswersAfterSubmit(e.target.checked)}
                    className="size-4 rounded border-input"
                  />
                  <span className="font-medium text-foreground">Show correct answers after submit</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-quiz-instructions">Exam instructions (optional)</Label>
              <Textarea
                id="lms-quiz-instructions"
                rows={3}
                value={quizInstructions}
                onChange={(e) => setQuizInstructions(e.target.value)}
                placeholder="Read each question carefully. Results are graded immediately upon submission."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuizDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingQuiz}>
                {savingQuiz ? "Creating..." : "Create exam"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Exam Question Dialog */}
      <Dialog
        open={Boolean(questionDialogQuizId)}
        onOpenChange={(open) => {
          if (!open) setQuestionDialogQuizId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add exam question</DialogTitle>
            <DialogDescription>
              Select the question type, enter answer choices, and mark the correct option.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddQuestion} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-q-type">Question type</Label>
                <select
                  id="lms-q-type"
                  value={questionType}
                  onChange={(e) =>
                    handleQuestionTypeChange(
                      e.target.value as "SINGLE_CHOICE" | "TRUE_FALSE",
                    )
                  }
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="SINGLE_CHOICE">Multiple choice (MCQ)</option>
                  <option value="TRUE_FALSE">True / False</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-q-marks">Marks</Label>
                <Input
                  id="lms-q-marks"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={questionMarks}
                  onChange={(e) => setQuestionMarks(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-q-prompt">Question</Label>
              <Textarea
                id="lms-q-prompt"
                required
                rows={3}
                value={questionPrompt}
                onChange={(e) => setQuestionPrompt(e.target.value)}
                placeholder="Type the exam question here..."
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Options (select the correct answer)</Label>
                {questionType === "SINGLE_CHOICE" && questionOptions.length < 6 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setQuestionOptions((prev) => [...prev, ""])}
                  >
                    <Plus className="mr-1 size-3" />
                    Add option
                  </Button>
                )}
              </div>
              {questionOptions.map((opt, idx) => (
                <div key={`option-${idx}`} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOption"
                    checked={questionCorrectIndex === idx}
                    onChange={() => setQuestionCorrectIndex(idx)}
                    className="size-4"
                    aria-label={`Mark option ${idx + 1} as correct`}
                  />
                  <Input
                    value={opt}
                    disabled={questionType === "TRUE_FALSE"}
                    onChange={(e) =>
                      setQuestionOptions((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item)),
                      )
                    }
                    placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-q-explanation">Answer explanation (optional)</Label>
              <Input
                id="lms-q-explanation"
                value={questionExplanation}
                onChange={(e) => setQuestionExplanation(e.target.value)}
                placeholder="Shown to learners after they submit the exam"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuestionDialogQuizId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingQuestion}>
                {savingQuestion ? "Saving..." : "Add question"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Online Exam Results Dialog */}
      <Dialog
        open={Boolean(resultsQuiz)}
        onOpenChange={(open) => {
          if (!open) setResultsQuiz(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Exam Results: {resultsQuiz?.title}</DialogTitle>
            <DialogDescription>
              Passing score: {resultsQuiz?.passingScorePercent}% · Total marks:{" "}
              {resultsQuiz?.totalMarks}
            </DialogDescription>
          </DialogHeader>

          {loadingAttempts ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Loading exam attempts...
            </div>
          ) : quizAttempts.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No learners have attempted this exam yet.
            </div>
          ) : (
            <div className="divide-y divide-border/60 rounded-xl border border-border/70">
              {quizAttempts.map((attempt) => (
                <div
                  key={attempt.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {attempt.studentName}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({attempt.admissionNo})
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Submitted {formatDateTime(attempt.submittedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold">
                      {attempt.score} / {attempt.maxScore} ({attempt.percentage}%)
                    </span>
                    <Badge variant={attempt.passed ? "default" : "destructive"}>
                      {attempt.passed ? "Passed" : "Failed"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Assignment Dialog */}
      <Dialog open={assignmentDialogOpen} onOpenChange={setAssignmentDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create assignment</DialogTitle>
            <DialogDescription>
              Assign work to learners enrolled in this course and grade their submissions.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddAssignment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lms-assignment-title">Assignment title</Label>
              <Input
                id="lms-assignment-title"
                required
                value={assignmentTitle}
                onChange={(e) => setAssignmentTitle(e.target.value)}
                placeholder="e.g. Module 1 Practice Assignment"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lms-assignment-due">Due date &amp; time (optional)</Label>
                <Input
                  id="lms-assignment-due"
                  type="datetime-local"
                  value={assignmentDueAt}
                  onChange={(e) => setAssignmentDueAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lms-assignment-max">Max score</Label>
                <Input
                  id="lms-assignment-max"
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={assignmentMaxScore}
                  onChange={(e) => setAssignmentMaxScore(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lms-assignment-instructions">Instructions</Label>
              <Textarea
                id="lms-assignment-instructions"
                rows={4}
                value={assignmentInstructions}
                onChange={(e) => setAssignmentInstructions(e.target.value)}
                placeholder="Explain what learners should submit and how it will be graded..."
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={assignmentAllowLate}
                onChange={(e) => setAssignmentAllowLate(e.target.checked)}
                className="size-4 rounded border-input"
              />
              Allow late submissions (marked as Late automatically)
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignmentDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAssignment}>
                {savingAssignment ? "Creating..." : "Create assignment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Grade Submissions Dialog */}
      <Dialog
        open={Boolean(gradingAssignment)}
        onOpenChange={(open) => {
          if (!open) setGradingAssignment(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Submissions: {gradingAssignment?.title}</DialogTitle>
            <DialogDescription>
              Max score: {gradingAssignment?.maxScore} pts · Due:{" "}
              {formatDateTime(gradingAssignment?.dueAt ?? null)}
            </DialogDescription>
          </DialogHeader>

          {loadingSubmissions ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Loading learner submissions...
            </div>
          ) : submissions.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No learners have submitted this assignment yet.
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const draft = gradeDrafts[sub.id] ?? {
                  score: sub.score !== null ? String(sub.score) : "",
                  feedback: sub.feedback ?? "",
                  status: sub.status === "RETURNED" ? "RETURNED" : "GRADED",
                };
                return (
                  <div
                    key={sub.id}
                    className="space-y-3 rounded-xl border border-border/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {sub.studentName}{" "}
                          <span className="font-normal text-muted-foreground">
                            ({sub.admissionNo})
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Submitted {formatDateTime(sub.submittedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {sub.isLate && (
                          <Badge variant="destructive" className="text-[11px]">
                            Late
                          </Badge>
                        )}
                        <Badge
                          variant={
                            sub.status === "GRADED" || sub.status === "RETURNED"
                              ? "default"
                              : "secondary"
                          }
                          className="text-[11px]"
                        >
                          {sub.status}
                        </Badge>
                      </div>
                    </div>

                    {sub.content && (
                      <div className="whitespace-pre-wrap rounded-lg bg-secondary/40 p-3 text-sm">
                        {sub.content}
                      </div>
                    )}

                    {sub.attachmentUrl && (
                      <a
                        href={sub.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        <Link2 className="size-3.5" />
                        {sub.attachmentName || "Open learner attachment"}
                        <ExternalLink className="size-3" />
                      </a>
                    )}

                    <div className="grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-12">
                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-xs">
                          Score (/{gradingAssignment?.maxScore})
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={gradingAssignment?.maxScore ?? 100}
                          value={draft.score}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, score: e.target.value },
                            }))
                          }
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-xs">Status</Label>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [sub.id]: {
                                ...draft,
                                status: e.target.value as "GRADED" | "RETURNED",
                              },
                            }))
                          }
                          className="h-9 w-full appearance-none rounded-md border border-input bg-card px-2.5 pr-8 text-sm text-foreground"
                        >
                          <option value="GRADED">Graded</option>
                          <option value="RETURNED">Returned</option>
                        </select>
                      </div>
                      <div className="space-y-1 sm:col-span-6">
                        <Label className="text-xs">Feedback</Label>
                        <Input
                          value={draft.feedback}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                          placeholder="Optional instructor remarks..."
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        disabled={savingSubmissionId === sub.id}
                        onClick={() => handleSaveGrade(sub.id)}
                      >
                        {savingSubmissionId === sub.id ? "Saving..." : "Save grade"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* In-App Video Player Dialog */}
      <Dialog
        open={Boolean(previewLesson)}
        onOpenChange={(open) => {
          if (!open) setPreviewLesson(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewLesson?.title}</DialogTitle>
            {previewLesson?.durationMinutes && (
              <DialogDescription>
                {previewLesson.durationMinutes} min video lesson
              </DialogDescription>
            )}
          </DialogHeader>

          {previewLesson?.videoUrl && (
            <LmsVideoPlayer
              url={previewLesson.videoUrl}
              title={previewLesson.title}
              allowExternalVideoLink={Boolean(previewLesson.allowExternalVideoLink)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* AI Generate MCQs Dialog */}
      <Dialog
        open={Boolean(aiQuizId)}
        onOpenChange={(open) => {
          if (!open && !aiGenerating && !aiSaving) {
            setAiQuizId(null);
            setAiPreviewQuestions([]);
            setAiFile(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              AI Generate MCQs
            </DialogTitle>
            <DialogDescription>
              Generate MCQs from a topic, an existing course lesson, pasted notes, or a PDF/DOCX/TXT document, then review before adding to the exam.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-topic">Topic (optional)</Label>
                <Input
                  id="ai-mcq-topic"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="e.g. Photosynthesis & Cellular Respiration"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-lesson">Or pick a course lesson</Label>
                <select
                  id="ai-mcq-lesson"
                  value={aiLessonId}
                  onChange={(e) => setAiLessonId(e.target.value)}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="">None</option>
                  {(course?.modules ?? []).flatMap((mod) =>
                    mod.lessons.map((lesson) => (
                      <option key={lesson.id} value={lesson.id}>
                        {mod.title} — {lesson.title}
                      </option>
                    )),
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ai-mcq-file">Upload study document (PDF, DOCX, TXT, MD · max 10 MB)</Label>
              <Input
                id="ai-mcq-file"
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const selected = e.target.files?.[0] ?? null;
                  if (selected && selected.size > 10 * 1024 * 1024) {
                    toast.error("File is too large. Maximum allowed size is 10 MB.");
                    e.target.value = "";
                    setAiFile(null);
                    return;
                  }
                  setAiFile(selected);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ai-mcq-notes">Or paste lesson text / study notes</Label>
              <Textarea
                id="ai-mcq-notes"
                rows={3}
                value={aiSourceText}
                onChange={(e) => setAiSourceText(e.target.value)}
                placeholder="Paste chapter summary, definitions, or key concepts..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-count">Questions</Label>
                <Input
                  id="ai-mcq-count"
                  type="number"
                  min={1}
                  max={30}
                  value={aiCount}
                  onChange={(e) => setAiCount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-difficulty">Difficulty</Label>
                <select
                  id="ai-mcq-difficulty"
                  value={aiDifficulty}
                  onChange={(e) => setAiDifficulty(e.target.value as "EASY" | "MEDIUM" | "HARD")}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-type">Type</Label>
                <select
                  id="ai-mcq-type"
                  value={aiQuestionType}
                  onChange={(e) =>
                    setAiQuestionType(e.target.value as "SINGLE_CHOICE" | "TRUE_FALSE" | "MIXED")
                  }
                  className="h-9 w-full appearance-none rounded-md border border-input bg-card px-3 pr-8 text-sm text-foreground"
                >
                  <option value="SINGLE_CHOICE">Single Choice</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="MIXED">Mixed</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-mcq-marks">Marks each</Label>
                <Input
                  id="ai-mcq-marks"
                  type="number"
                  min={1}
                  max={100}
                  value={aiMarks}
                  onChange={(e) => setAiMarks(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={aiGenerating || aiSaving}
                onClick={async () => {
                  if (!aiQuizId) return;
                  setAiGenerating(true);
                  try {
                    const form = new FormData();
                    if (aiTopic.trim()) form.append("topic", aiTopic.trim());
                    if (aiLessonId) form.append("lessonId", aiLessonId);
                    if (aiSourceText.trim()) form.append("sourceText", aiSourceText.trim());
                    if (aiFile) form.append("file", aiFile);
                    form.append("count", aiCount || "10");
                    form.append("difficulty", aiDifficulty);
                    form.append("questionType", aiQuestionType);
                    form.append("marksPerQuestion", aiMarks || "1");

                    const res = await fetch(`/api/v1/lms/quizzes/${aiQuizId}/generate`, {
                      method: "POST",
                      body: form,
                    });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json.message || "Could not generate MCQs.");
                    setAiPreviewQuestions(json.data?.questions ?? []);
                    toast.success(`Generated ${json.data?.questions?.length ?? 0} MCQ(s) for review.`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not generate MCQs.");
                  } finally {
                    setAiGenerating(false);
                  }
                }}
              >
                <Sparkles className="mr-1.5 size-4" />
                {aiGenerating ? "Generating..." : "Generate Preview"}
              </Button>
            </div>

            {aiPreviewQuestions.length > 0 && (
              <div className="space-y-2.5 border-t border-border/70 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Preview ({aiPreviewQuestions.length} questions)
                </p>
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {aiPreviewQuestions.map((q, idx) => (
                    <div
                      key={`${idx}-${q.prompt.slice(0, 20)}`}
                      className="rounded-lg border border-border/70 bg-secondary/20 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground">
                          Q{idx + 1}. {q.prompt}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setAiPreviewQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Remove generated question"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        Options: {q.options.map((o, i) => (i === q.correctOptionIndex ? `[${o}]` : o)).join(" · ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={aiGenerating || aiSaving}
              onClick={() => {
                setAiQuizId(null);
                setAiPreviewQuestions([]);
                setAiFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={aiPreviewQuestions.length === 0 || aiGenerating || aiSaving}
              onClick={async () => {
                if (!aiQuizId || aiPreviewQuestions.length === 0) return;
                setAiSaving(true);
                try {
                  const res = await fetch(`/api/v1/lms/quizzes/${aiQuizId}/import`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ questions: aiPreviewQuestions }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.message || "Could not add generated MCQs.");
                  toast.success(json.message || "Added generated MCQs to exam.");
                  setAiQuizId(null);
                  setAiPreviewQuestions([]);
                  setAiFile(null);
                  void loadCourse();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Could not add generated MCQs.");
                } finally {
                  setAiSaving(false);
                }
              }}
            >
              {aiSaving
                ? "Adding..."
                : `Add ${aiPreviewQuestions.length} Question${aiPreviewQuestions.length === 1 ? "" : "s"} to Exam`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Course Cohort Analytics Dialog */}
      <Dialog open={analyticsOpen} onOpenChange={setAnalyticsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Course Cohort Analytics</DialogTitle>
            <DialogDescription>
              Track lesson completion, assignment submissions, exam averages, and at-risk students.
            </DialogDescription>
          </DialogHeader>
          {analyticsLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading analytics...</p>
          ) : !analyticsData || analyticsData.students.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No enrolled students found for this course.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="outline">Students: {analyticsData.students.length}</Badge>
                <Badge variant="outline">Lessons: {analyticsData.totalLessons}</Badge>
                <Badge variant="outline">Assignments: {analyticsData.totalAssignments}</Badge>
                <Badge variant={analyticsData.atRiskCount > 0 ? "destructive" : "secondary"}>
                  At Risk: {analyticsData.atRiskCount}
                </Badge>
              </div>
              {analyticsData.lessonEngagement && analyticsData.lessonEngagement.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Lesson Watch &amp; Completion
                  </p>
                  <div className="divide-y rounded-xl border border-border/70">
                    {analyticsData.lessonEngagement.map((le) => (
                      <div
                        key={le.lessonId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground">{le.title}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">Started: {le.startedCount}</Badge>
                          <Badge variant="outline">Completed: {le.completedCount}</Badge>
                          <Badge variant="secondary">Avg Watch: {le.avgWatchPercent}%</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="divide-y rounded-xl border border-border/70">
                {analyticsData.students.map((st) => (
                  <div
                    key={st.studentId}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{st.fullName}</p>
                      <p className="text-muted-foreground">{st.admissionNo}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">Lessons {st.lessonPercent}%</Badge>
                      <Badge variant="outline">
                        Assignments {st.submittedAssignments}/{analyticsData.totalAssignments}
                      </Badge>
                      <Badge variant="outline">
                        Avg Quiz {st.averageQuizPercent !== null ? `${st.averageQuizPercent}%` : "—"}
                      </Badge>
                      {st.atRisk && <Badge variant="destructive">At Risk</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sync Quiz to Gradebook Dialog */}
      <Dialog
        open={Boolean(syncQuizId)}
        onOpenChange={(open) => {
          if (!open && !syncingGradebook) setSyncQuizId(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sync Exam Marks to Gradebook</DialogTitle>
            <DialogDescription>
              Scale each student&apos;s best LMS exam percentage into an official school exam schedule.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="sync-exam-schedule">Exam schedule</Label>
            <select
              id="sync-exam-schedule"
              value={selectedScheduleId}
              onChange={(e) => setSelectedScheduleId(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
            >
              <option value="">Select exam schedule</option>
              {syncSchedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={syncingGradebook}
              onClick={() => setSyncQuizId(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={!selectedScheduleId || syncingGradebook}
              onClick={async () => {
                if (!syncQuizId || !selectedScheduleId) return;
                setSyncingGradebook(true);
                try {
                  const res = await fetch(`/api/v1/lms/quizzes/${syncQuizId}/sync-gradebook`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ examScheduleId: selectedScheduleId }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.message || "Sync failed.");
                  toast.success(json.message || "Marks synced to gradebook.");
                  setSyncQuizId(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Sync failed.");
                } finally {
                  setSyncingGradebook(false);
                }
              }}
            >
              {syncingGradebook ? "Syncing..." : "Sync Marks"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
