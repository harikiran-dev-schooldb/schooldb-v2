"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileQuestion,
  FileText,
  Link2,
  Lock,
  Play,
  Send,
  Timer,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  LmsLessonItem,
  LmsModuleItem,
  StudentAssignmentItem,
  StudentAssignmentSubmission,
  StudentCourseContentLock,
  StudentQuizAttemptResult,
  StudentQuizItem,
} from "../types";
import { LmsVideoPlayer } from "./LmsVideoPlayer";

type StudentCourseReaderProps = {
  schoolSlug: string;
  studentId: string;
  course: {
    id: string;
    title: string;
    description: string | null;
    subject: { id: string; name: string } | null;
    teacher: { id: string; fullName: string } | null;
    contentLockedByExam?: StudentCourseContentLock | null;
    modules: LmsModuleItem[];
    assignments: StudentAssignmentItem[];
    quizzes: StudentQuizItem[];
  };
};

function formatDateTime(iso: string | null) {
  if (!iso) return "No due date";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function StudentCourseReader({
  schoolSlug,
  studentId,
  course,
}: StudentCourseReaderProps) {
  const contentLock = course.contentLockedByExam ?? null;
  const isContentLocked = Boolean(contentLock);
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const [activeTab, setActiveTab] = useState<"lessons" | "exams" | "assignments">(
    isContentLocked ? "exams" : "lessons",
  );

  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(allLessons.map((l) => [l.id, Boolean(l.completed)])),
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    allLessons[0]?.id ?? null,
  );
  const [savingId, setSavingId] = useState<string | null>(null);

  // Assignments state
  const [assignments, setAssignments] = useState<StudentAssignmentItem[]>(
    course.assignments,
  );
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(
    course.assignments[0]?.id ?? null,
  );
  const [answerContent, setAnswerContent] = useState<string>(
    course.assignments[0]?.submission?.content ?? "",
  );
  const [attachmentUrl, setAttachmentUrl] = useState<string>(
    course.assignments[0]?.submission?.attachmentUrl ?? "",
  );
  const [attachmentName, setAttachmentName] = useState<string>(
    course.assignments[0]?.submission?.attachmentName ?? "",
  );
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  // Online Exams state
  const [quizzes, setQuizzes] = useState<StudentQuizItem[]>(course.quizzes);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(
    course.quizzes[0]?.id ?? null,
  );
  const [takingQuizId, setTakingQuizId] = useState<string | null>(null);
  const [quizStartedAt, setQuizStartedAt] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [latestResult, setLatestResult] = useState<StudentQuizAttemptResult | null>(
    null,
  );
  const autoSubmittedRef = useRef(false);

  const activeLesson: LmsLessonItem | null =
    allLessons.find((l) => l.id === selectedLessonId) ?? allLessons[0] ?? null;
  const activeAssignment: StudentAssignmentItem | null =
    assignments.find((a) => a.id === selectedAssignmentId) ??
    assignments[0] ??
    null;
  const activeQuiz: StudentQuizItem | null =
    quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0] ?? null;

  const totalLessons = allLessons.length;
  const completedCount = allLessons.filter((l) => completedMap[l.id]).length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const submitExam = useCallback(
    async (quizId: string) => {
      setSubmittingQuiz(true);
      try {
        const qs = new URLSearchParams({ schoolSlug });
        const res = await fetch(
          `/api/v1/my/lms/${encodeURIComponent(studentId)}/quizzes/${encodeURIComponent(quizId)}/attempt?${qs.toString()}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              answers: quizAnswers,
              startedAt: quizStartedAt ?? undefined,
            }),
          },
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Could not submit exam.");
        const result: StudentQuizAttemptResult = json.data;
        setLatestResult(result);
        setTakingQuizId(null);
        setRemainingSeconds(null);
        setQuizzes((prev) =>
          prev.map((q) => {
            if (q.id !== quizId) return q;
            const prevBest = q.bestAttempt;
            const isBetter =
              !prevBest ||
              result.percentage > prevBest.percentage ||
              (result.percentage === prevBest.percentage &&
                result.score > prevBest.score);
            return {
              ...q,
              attemptsUsed: q.attemptsUsed + 1,
              bestAttempt: isBetter
                ? {
                    id: result.id,
                    score: result.score,
                    maxScore: result.maxScore,
                    percentage: result.percentage,
                    passed: result.passed,
                    submittedAt: result.submittedAt,
                  }
                : prevBest,
              latestReview: result.review,
            };
          }),
        );
        toast.success(
          result.passed
            ? `Exam passed! Score: ${result.score}/${result.maxScore} (${result.percentage}%).`
            : `Exam submitted. Score: ${result.score}/${result.maxScore} (${result.percentage}%).`,
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not submit exam.");
      } finally {
        setSubmittingQuiz(false);
      }
    },
    [quizAnswers, quizStartedAt, schoolSlug, studentId],
  );

  // Live countdown timer while taking an exam
  useEffect(() => {
    if (!takingQuizId || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current && !submittingQuiz) {
        autoSubmittedRef.current = true;
        toast.info("Time is up! Submitting your exam automatically.");
        void submitExam(takingQuizId);
      }
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [takingQuizId, remainingSeconds, submitExam, submittingQuiz]);

  const [startingQuizId, setStartingQuizId] = useState<string | null>(null);

  async function startQuiz(quiz: StudentQuizItem) {
    setStartingQuizId(quiz.id);
    try {
      const qs = new URLSearchParams({ schoolSlug });
      const res = await fetch(
        `/api/v1/my/lms/${encodeURIComponent(studentId)}/quizzes/${encodeURIComponent(quiz.id)}/start?${qs.toString()}`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not start exam.");
      const session = json.data as { startedAt: string; expiresAt: string | null };
      autoSubmittedRef.current = false;
      setSelectedQuizId(quiz.id);
      setTakingQuizId(quiz.id);
      setQuizStartedAt(session.startedAt);
      setQuizAnswers({});
      setLatestResult(null);
      if (session.expiresAt) {
        const secs = Math.max(
          0,
          Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
        );
        setRemainingSeconds(secs);
      } else {
        setRemainingSeconds(quiz.timeLimitMinutes ? quiz.timeLimitMinutes * 60 : null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start exam.");
    } finally {
      setStartingQuizId(null);
    }
  }

  function selectAssignment(item: StudentAssignmentItem) {
    setSelectedAssignmentId(item.id);
    setAnswerContent(item.submission?.content ?? "");
    setAttachmentUrl(item.submission?.attachmentUrl ?? "");
    setAttachmentName(item.submission?.attachmentName ?? "");
  }

  const lastWatchSyncRef = useRef<{ lessonId: string; at: number; maxPct: number }>({
    lessonId: "",
    at: 0,
    maxPct: 0,
  });

  const reportWatchProgress = useCallback(
    async (lessonId: string, watchPercent: number, watchedSeconds: number) => {
      const now = Date.now();
      const prev = lastWatchSyncRef.current;
      const isNewLesson = prev.lessonId !== lessonId;
      const isMilestone = watchPercent >= 90 && prev.maxPct < 90;
      const elapsed = now - prev.at;
      if (!isNewLesson && !isMilestone && elapsed < 10_000) {
        return;
      }
      lastWatchSyncRef.current = {
        lessonId,
        at: now,
        maxPct: isNewLesson ? watchPercent : Math.max(prev.maxPct, watchPercent),
      };
      try {
        const qs = new URLSearchParams({ schoolSlug });
        const res = await fetch(
          `/api/v1/my/lms/${encodeURIComponent(studentId)}/progress?${qs.toString()}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lessonId, watchPercent, watchedSeconds }),
          },
        );
        if (res.ok && watchPercent >= 90) {
          setCompletedMap((m) => ({ ...m, [lessonId]: true }));
        }
      } catch {
        // ignore background progress sync failure
      }
    },
    [schoolSlug, studentId],
  );

  async function toggleComplete(lessonId: string) {
    const nextCompleted = !completedMap[lessonId];
    setSavingId(lessonId);
    try {
      const qs = new URLSearchParams({ schoolSlug });
      const res = await fetch(
        `/api/v1/my/lms/${encodeURIComponent(studentId)}/progress?${qs.toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId, completed: nextCompleted }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not update progress.");
      setCompletedMap((prev) => ({ ...prev, [lessonId]: nextCompleted }));
      toast.success(
        nextCompleted ? "Lesson marked as completed." : "Lesson marked as incomplete.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update progress.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleSubmitAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAssignment) return;
    setSubmittingAssignment(true);
    try {
      const qs = new URLSearchParams({ schoolSlug });
      const res = await fetch(
        `/api/v1/my/lms/${encodeURIComponent(studentId)}/assignments/${encodeURIComponent(activeAssignment.id)}/submit?${qs.toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: answerContent.trim() || null,
            attachmentUrl: attachmentUrl.trim() || null,
            attachmentName: attachmentName.trim() || null,
          }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not submit assignment.");
      const submission: StudentAssignmentSubmission = json.data;
      setAssignments((prev) =>
        prev.map((a) => (a.id === activeAssignment.id ? { ...a, submission } : a)),
      );
      toast.success("Assignment submitted.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not submit assignment.",
      );
    } finally {
      setSubmittingAssignment(false);
    }
  }



  return (
    <div className="space-y-5">
      <div>
        <Link
          href={`/${schoolSlug}/my/${studentId}/courses`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Courses
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge className="border-primary/20 bg-secondary/70 text-primary">{course.subject?.name || "General"}</Badge>
            <span className="text-xs font-semibold text-muted-foreground">
              {completedCount} of {totalLessons} lessons completed ({progressPercent}%)
            </span>
          </div>
          <CardTitle className="mt-2 text-xl">{course.title}</CardTitle>
          {course.teacher && (
            <p className="text-xs text-muted-foreground">
              Instructor: {course.teacher.fullName}
            </p>
          )}
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-4">
            <Button
              size="sm"
              variant={activeTab === "lessons" ? "default" : "outline"}
              disabled={isContentLocked}
              onClick={() => setActiveTab("lessons")}
            >
              {isContentLocked ? (
                <Lock className="mr-1.5 size-4" />
              ) : (
                <BookOpen className="mr-1.5 size-4" />
              )}
              Lessons &amp; Videos ({totalLessons})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "exams" ? "default" : "outline"}
              onClick={() => setActiveTab("exams")}
            >
              <FileQuestion className="mr-1.5 size-4" />
              Online Exams ({quizzes.length})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "assignments" ? "default" : "outline"}
              onClick={() => setActiveTab("assignments")}
            >
              <ClipboardCheck className="mr-1.5 size-4" />
              Assignments ({assignments.length})
            </Button>
          </div>
        </CardHeader>
      </Card>

      {contentLock && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 text-sm text-amber-950 dark:text-amber-200">
          <Lock className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Course videos, PDFs, and study files are locked during &ldquo;{contentLock.quizTitle}&rdquo;
            </p>
            <p className="text-xs opacity-90">
              Complete your scheduled online exam in the Online Exams tab.
              {contentLock.scheduledEndAt
                ? ` Access to lessons and study materials will automatically unlock after ${formatDateTime(contentLock.scheduledEndAt)}.`
                : " Access will unlock once the exam window closes."}
            </p>
          </div>
        </div>
      )}

      {activeTab === "lessons" ? (isContentLocked ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Lock className="size-7 text-amber-600" />
            <p className="text-sm font-semibold">Lessons, videos, and files are temporarily locked</p>
            <p className="max-w-md text-xs text-muted-foreground">
              An online exam is currently in progress for this course. Switch to the Online Exams tab to take your exam.
            </p>
            <Button size="sm" className="mt-2" onClick={() => setActiveTab("exams")}>
              Go to Online Exams
            </Button>
          </CardContent>
        </Card>
      ) :
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            {course.modules.map((mod, idx) => (
              <Card key={mod.id}>
                <CardHeader className="pb-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Module {idx + 1}
                  </p>
                  <CardTitle className="text-sm">{mod.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 pt-0">
                  {mod.lessons.map((lesson) => {
                    const done = Boolean(completedMap[lesson.id]);
                    const selected = activeLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                          selected
                            ? "bg-primary/10 font-semibold text-primary"
                            : "hover:bg-secondary/70"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="line-clamp-1 flex-1">{lesson.title}</span>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-8">
            {activeLesson ? (
              <Card>
                <CardHeader className="flex flex-col gap-3 border-b border-border/60 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{activeLesson.type}</Badge>
                      {activeLesson.durationMinutes && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="size-3.5" />
                          {activeLesson.durationMinutes} min
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-lg">{activeLesson.title}</CardTitle>
                  </div>

                  <Button
                    size="sm"
                    variant={completedMap[activeLesson.id] ? "secondary" : "default"}
                    disabled={savingId === activeLesson.id}
                    onClick={() => toggleComplete(activeLesson.id)}
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {completedMap[activeLesson.id] ? "Completed" : "Mark as complete"}
                  </Button>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  {activeLesson.videoUrl && (
                    <LmsVideoPlayer
                      url={activeLesson.videoUrl}
                      title={activeLesson.title}
                      allowExternalVideoLink={Boolean(
                        activeLesson.allowExternalVideoLink,
                      )}
                      onWatchProgress={(pct, secs) =>
                        void reportWatchProgress(activeLesson.id, pct, secs)
                      }
                    />
                  )}

                  {activeLesson.content && (
                    <div className="whitespace-pre-wrap text-sm leading-7 text-foreground/90">
                      {activeLesson.content}
                    </div>
                  )}

                  {activeLesson.resourceUrl && (
                    <div className="rounded-xl border border-border/70 bg-secondary/30 p-4">
                      <a
                        href={activeLesson.resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                      >
                        <Link2 className="size-4" />
                        {activeLesson.resourceLabel || "Open attached study material"}
                        <ExternalLink className="size-3.5" />
                      </a>
                    </div>
                  )}

                  {!activeLesson.content &&
                    !activeLesson.videoUrl &&
                    !activeLesson.resourceUrl && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <FileText className="size-4" />
                        No additional lesson notes were added for this item.
                      </div>
                    )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  This course does not have any published lessons yet.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      ) : activeTab === "exams" ? (
        quizzes.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No online exams have been published for this course yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-4">
              {quizzes.map((quiz) => {
                const selected = activeQuiz?.id === quiz.id;
                return (
                  <button
                    key={quiz.id}
                    type="button"
                    disabled={Boolean(takingQuizId && takingQuizId !== quiz.id)}
                    onClick={() => {
                      setSelectedQuizId(quiz.id);
                      setLatestResult(null);
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border/70 bg-card hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold">{quiz.title}</span>
                      {quiz.bestAttempt ? (
                        <Badge
                          variant={quiz.bestAttempt.passed ? "default" : "destructive"}
                          className="shrink-0 text-[10px]"
                        >
                          {quiz.bestAttempt.percentage}% ·{" "}
                          {quiz.bestAttempt.passed ? "Passed" : "Failed"}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          Not taken
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {quiz.questionCount} questions · {quiz.totalMarks} marks
                      {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ""}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8">
              {activeQuiz && (
                <Card>
                  <CardHeader className="border-b border-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {activeQuiz.questionCount} questions · {activeQuiz.totalMarks}{" "}
                          marks
                        </Badge>
                        <Badge variant="secondary">
                          Pass: {activeQuiz.passingScorePercent}%
                        </Badge>
                        <Badge variant="secondary">
                          Attempts: {activeQuiz.attemptsUsed} / {activeQuiz.maxAttempts}
                        </Badge>
                      </div>
                      {takingQuizId === activeQuiz.id && remainingSeconds !== null && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            remainingSeconds <= 60
                              ? "bg-destructive/15 text-destructive"
                              : "bg-primary/10 text-primary"
                          }`}
                        >
                          <Timer className="size-3.5" />
                          {formatCountdown(remainingSeconds)}
                        </span>
                      )}
                    </div>
                    <CardTitle className="mt-1 text-lg">{activeQuiz.title}</CardTitle>
                    {activeQuiz.instructions && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                        {activeQuiz.instructions}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    {takingQuizId === activeQuiz.id ? (
                      <div className="space-y-5">
                        {activeQuiz.questions.map((q, qIdx) => (
                          <div
                            key={q.id}
                            className="space-y-3 rounded-xl border border-border/70 p-4"
                          >
                            <p className="text-sm font-semibold">
                              Q{qIdx + 1}. {q.prompt}{" "}
                              <span className="font-normal text-muted-foreground">
                                ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                              </span>
                            </p>
                            <div className="space-y-2">
                              {q.options.map((opt, oIdx) => {
                                const checked = quizAnswers[q.id] === oIdx;
                                return (
                                  <label
                                    key={`${q.id}-choice-${oIdx}`}
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                                      checked
                                        ? "border-primary bg-primary/10 font-medium"
                                        : "border-border/60 hover:bg-secondary/40"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`quiz-q-${q.id}`}
                                      checked={checked}
                                      onChange={() =>
                                        setQuizAnswers((prev) => ({
                                          ...prev,
                                          [q.id]: oIdx,
                                        }))
                                      }
                                      className="size-4"
                                    />
                                    <span>
                                      {String.fromCharCode(65 + oIdx)}. {opt}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ))}

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                          <span className="text-xs text-muted-foreground">
                            Answered {Object.keys(quizAnswers).length} of{" "}
                            {activeQuiz.questions.length} questions
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              disabled={submittingQuiz}
                              onClick={() => {
                                setTakingQuizId(null);
                                setRemainingSeconds(null);
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              disabled={submittingQuiz}
                              onClick={() => submitExam(activeQuiz.id)}
                            >
                              <Send className="mr-1.5 size-4" />
                              {submittingQuiz ? "Grading..." : "Submit exam"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {(latestResult?.quizId === activeQuiz.id ||
                          activeQuiz.bestAttempt) && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/30 p-4">
                            <div className="flex items-center gap-3">
                              <Award className="size-7 text-primary" />
                              <div>
                                <p className="text-sm font-semibold">
                                  {latestResult?.quizId === activeQuiz.id
                                    ? `Latest Score: ${latestResult.score} / ${latestResult.maxScore} (${latestResult.percentage}%)`
                                    : `Best Score: ${activeQuiz.bestAttempt!.score} / ${activeQuiz.bestAttempt!.maxScore} (${activeQuiz.bestAttempt!.percentage}%)`}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Submitted{" "}
                                  {formatDateTime(
                                    latestResult?.quizId === activeQuiz.id
                                      ? latestResult.submittedAt
                                      : activeQuiz.bestAttempt!.submittedAt,
                                  )}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant={
                                (latestResult?.quizId === activeQuiz.id
                                  ? latestResult.passed
                                  : activeQuiz.bestAttempt!.passed)
                                  ? "default"
                                  : "destructive"
                              }
                            >
                              {(latestResult?.quizId === activeQuiz.id
                                ? latestResult.passed
                                : activeQuiz.bestAttempt!.passed)
                                ? "Passed"
                                : "Did not pass"}
                            </Badge>
                          </div>
                        )}

                        {activeQuiz.scheduledStartAt && (
                          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <CalendarClock className="size-3.5" />
                            Exam window: {formatDateTime(activeQuiz.scheduledStartAt)}
                            {activeQuiz.scheduledEndAt
                              ? ` – ${formatDateTime(activeQuiz.scheduledEndAt)}`
                              : ""}
                          </p>
                        )}

                        {activeQuiz.questions.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            Questions have not been added to this exam yet.
                          </p>
                        ) : activeQuiz.scheduleState === "UPCOMING" ? (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                            This exam is scheduled to start on{" "}
                            {formatDateTime(activeQuiz.scheduledStartAt)}.
                          </p>
                        ) : activeQuiz.scheduleState === "ENDED" ? (
                          <p className="text-xs text-muted-foreground">
                            The scheduled window for this exam ended on{" "}
                            {formatDateTime(activeQuiz.scheduledEndAt)}.
                          </p>
                        ) : activeQuiz.attemptsUsed < activeQuiz.maxAttempts ? (
                          <Button
                            disabled={startingQuizId === activeQuiz.id}
                            onClick={() => void startQuiz(activeQuiz)}
                          >
                            <Play className="mr-1.5 size-4" />
                            {startingQuizId === activeQuiz.id
                              ? "Starting..."
                              : activeQuiz.inProgressAttempt
                                ? "Resume exam"
                                : activeQuiz.attemptsUsed > 0
                                  ? "Retake exam"
                                  : "Start exam"}
                          </Button>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            You have used all {activeQuiz.maxAttempts} allowed attempt(s)
                            for this exam.
                          </p>
                        )}

                        {(() => {
                          const reviewItems =
                            latestResult?.quizId === activeQuiz.id
                              ? latestResult.review
                              : activeQuiz.latestReview;
                          if (!reviewItems || reviewItems.length === 0) return null;
                          return (
                            <div className="space-y-3 border-t border-border/60 pt-4">
                              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Answer Review
                              </p>
                              {reviewItems.map((item, idx) => (
                                <div
                                  key={item.questionId}
                                  className="space-y-2 rounded-xl border border-border/70 p-3.5 text-sm"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="font-medium">
                                      Q{idx + 1}. {item.prompt}
                                    </p>
                                    {item.isCorrect ? (
                                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                                    ) : (
                                      <XCircle className="size-4 shrink-0 text-destructive" />
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Your answer:{" "}
                                    <span className="font-medium text-foreground">
                                      {item.selectedOptionIndex !== null
                                        ? item.options[item.selectedOptionIndex] ?? "—"
                                        : "Not answered"}
                                    </span>
                                    {item.correctOptionIndex !== null ? (
                                      <>
                                        {" · "}
                                        Correct answer:{" "}
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                          {item.options[item.correctOptionIndex]}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="ml-2 text-muted-foreground">
                                        · Answer key hidden
                                      </span>
                                    )}
                                  </p>
                                  {item.explanation && (
                                    <p className="rounded-md bg-secondary/40 px-2.5 py-1.5 text-xs text-muted-foreground">
                                      {item.explanation}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )
      ) : assignments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No assignments have been posted for this course yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {assignments.map((item) => {
              const selected = activeAssignment?.id === item.id;
              const sub = item.submission;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectAssignment(item)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border/70 bg-card hover:bg-secondary/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold">{item.title}</span>
                    {sub ? (
                      <Badge
                        variant={
                          sub.status === "GRADED" || sub.status === "RETURNED"
                            ? "default"
                            : "secondary"
                        }
                        className="shrink-0 text-[10px]"
                      >
                        {sub.status === "GRADED" && sub.score !== null
                          ? `${sub.score}/${item.maxScore}`
                          : sub.status}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        Pending
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarClock className="size-3.5" />
                    {formatDateTime(item.dueAt)}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            {activeAssignment && (
              <Card>
                <CardHeader className="border-b border-border/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline">Max {activeAssignment.maxScore} pts</Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarClock className="size-3.5" />
                      Due: {formatDateTime(activeAssignment.dueAt)}
                    </span>
                  </div>
                  <CardTitle className="mt-1 text-lg">
                    {activeAssignment.title}
                  </CardTitle>
                  {activeAssignment.instructions && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {activeAssignment.instructions}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  {activeAssignment.submission && (
                    <div className="space-y-2 rounded-xl border border-border/70 bg-secondary/30 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              activeAssignment.submission.status === "GRADED" ||
                              activeAssignment.submission.status === "RETURNED"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {activeAssignment.submission.status}
                          </Badge>
                          {activeAssignment.submission.isLate && (
                            <Badge variant="destructive">Late</Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          Submitted {formatDateTime(activeAssignment.submission.submittedAt)}
                        </span>
                      </div>

                      {activeAssignment.submission.score !== null && (
                        <p className="text-sm font-semibold">
                          Score: {activeAssignment.submission.score} /{" "}
                          {activeAssignment.maxScore}
                        </p>
                      )}

                      {activeAssignment.submission.feedback && (
                        <div className="text-sm text-foreground/90">
                          <span className="font-semibold">Instructor feedback: </span>
                          {activeAssignment.submission.feedback}
                        </div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleSubmitAssignment} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="student-assignment-answer">Your answer</Label>
                      <Textarea
                        id="student-assignment-answer"
                        rows={5}
                        value={answerContent}
                        onChange={(e) => setAnswerContent(e.target.value)}
                        placeholder="Write your response or solution here..."
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="student-assignment-url">
                          Attachment link (Google Drive / PDF URL)
                        </Label>
                        <Input
                          id="student-assignment-url"
                          type="url"
                          value={attachmentUrl}
                          onChange={(e) => setAttachmentUrl(e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="student-assignment-name">
                          Attachment label (optional)
                        </Label>
                        <Input
                          id="student-assignment-name"
                          value={attachmentName}
                          onChange={(e) => setAttachmentName(e.target.value)}
                          placeholder="e.g. Lab Report PDF"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" disabled={submittingAssignment}>
                        <Send className="mr-1.5 size-4" />
                        {submittingAssignment
                          ? "Submitting..."
                          : activeAssignment.submission
                            ? "Update submission"
                            : "Submit assignment"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
