import type {
  LmsCourseStatus,
  LmsLessonType,
  LmsQuizQuestionType,
  LmsSubmissionStatus,
} from "@/generated/prisma/client";

export type LmsCourseSummary = {
  id: string;
  title: string;
  description: string | null;
  status: LmsCourseStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  academicYear: { id: string; name: string } | null;
  class: { id: string; name: string };
  section: { id: string; name: string } | null;
  subject: { id: string; name: string } | null;
  teacher: { id: string; fullName: string } | null;
  moduleCount: number;
  lessonCount: number;
};

export type LmsLessonItem = {
  id: string;
  moduleId: string;
  title: string;
  type: LmsLessonType;
  content: string | null;
  videoUrl: string | null;
  hlsUrl?: string | null;
  allowExternalVideoLink: boolean;
  resourceUrl: string | null;
  resourceLabel: string | null;
  durationMinutes: number | null;
  displayOrder: number;
  published: boolean;
  completedCount?: number;
  completed?: boolean;
  completedAt?: string | null;
};

export type LmsModuleItem = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  displayOrder: number;
  lessons: LmsLessonItem[];
};

export type LmsAssignmentItem = {
  id: string;
  courseId: string;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  maxScore: number;
  allowLateSubmissions: boolean;
  published: boolean;
  createdAt: string;
  submissionCount: number;
  gradedCount: number;
};

export type LmsSubmissionItem = {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  content: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: LmsSubmissionStatus;
  isLate: boolean;
  score: number | null;
  feedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
  gradedByName: string | null;
};

export type StudentAssignmentSubmission = {
  id: string;
  content: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: LmsSubmissionStatus;
  isLate: boolean;
  score: number | null;
  feedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
  gradedByName: string | null;
};

export type StudentAssignmentItem = {
  id: string;
  courseId: string;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  maxScore: number;
  allowLateSubmissions: boolean;
  submission: StudentAssignmentSubmission | null;
};

export type LmsQuizQuestionItem = {
  id: string;
  quizId: string;
  prompt: string;
  type: LmsQuizQuestionType;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation: string | null;
  displayOrder: number;
};

export type LmsQuizItem = {
  id: string;
  courseId: string;
  title: string;
  instructions: string | null;
  timeLimitMinutes: number | null;
  passingScorePercent: number;
  maxAttempts: number;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  lockCourseContent: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  negativeMarksPerWrong: number;
  showAnswersAfterSubmit: boolean;
  published: boolean;
  createdAt: string;
  questionCount: number;
  totalMarks: number;
  attemptCount: number;
  passCount: number;
  questions: LmsQuizQuestionItem[];
};

export type LmsQuizAttemptItem = {
  id: string;
  quizId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string;
};

export type StudentQuizQuestion = {
  id: string;
  prompt: string;
  type: LmsQuizQuestionType;
  options: string[];
  marks: number;
  displayOrder: number;
};

export type StudentQuizReviewItem = {
  questionId: string;
  prompt: string;
  options: string[];
  selectedOptionIndex: number | null;
  correctOptionIndex: number | null;
  isCorrect: boolean;
  marksEarned: number;
  marksPossible: number;
  explanation: string | null;
};

export type StudentQuizAttemptResult = {
  id: string;
  quizId: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
  review: StudentQuizReviewItem[];
};

export type StudentCourseContentLock = {
  quizId: string;
  quizTitle: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
};

export type StudentQuizItem = {
  id: string;
  courseId: string;
  title: string;
  instructions: string | null;
  timeLimitMinutes: number | null;
  passingScorePercent: number;
  maxAttempts: number;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  lockCourseContent: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  negativeMarksPerWrong: number;
  showAnswersAfterSubmit: boolean;
  scheduleState: "OPEN" | "UPCOMING" | "ENDED";
  questionCount: number;
  totalMarks: number;
  attemptsUsed: number;
  inProgressAttempt: {
    id: string;
    startedAt: string;
    expiresAt: string | null;
  } | null;
  bestAttempt: {
    id: string;
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    submittedAt: string;
  } | null;
  latestReview: StudentQuizReviewItem[] | null;
  questions: StudentQuizQuestion[];
};

export type LmsCourseDetail = LmsCourseSummary & {
  enrolledStudentCount: number;
  modules: LmsModuleItem[];
  assignments: LmsAssignmentItem[];
  quizzes: LmsQuizItem[];
};

export type LmsOptionsData = {
  academicYears: Array<{ id: string; name: string; active: boolean }>;
  classes: Array<{
    id: string;
    name: string;
    sections: Array<{ id: string; name: string }>;
  }>;
  subjects: Array<{ id: string; name: string }>;
  teachers: Array<{ id: string; fullName: string }>;
};

export type StudentCourseCard = {
  id: string;
  title: string;
  description: string | null;
  publishedAt: string | null;
  subjectName: string;
  teacherName: string | null;
  moduleCount: number;
  lessonCount: number;
  completedCount: number;
  progressPercent: number;
};
