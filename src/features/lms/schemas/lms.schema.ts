import { z } from "zod";

export const lmsCourseStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const lmsLessonTypeSchema = z.enum(["ARTICLE", "VIDEO", "RESOURCE"]);

const optionalUrl = z
  .string()
  .trim()
  .max(1000, "URL is too long.")
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "Must be a valid http:// or https:// URL.",
  )
  .optional()
  .nullable();

const optionalVideoUrl = z
  .string()
  .trim()
  .max(1000, "Video URL is too long.")
  .refine(
    (val) =>
      !val ||
      /^https?:\/\/.+/i.test(val) ||
      val.startsWith("/api/v1/lms/media/videos?key="),
    "Upload a video file or provide a valid http:// or https:// video URL.",
  )
  .optional()
  .nullable();

export const createLmsCourseSchema = z.object({
  title: z.string().trim().min(2, "Course title is required.").max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  academicYearId: z.string().trim().min(1).optional().nullable(),
  classId: z.string().trim().min(1, "Select a class or batch."),
  sectionId: z.string().trim().optional().nullable(),
  subjectId: z.string().trim().optional().nullable(),
  teacherId: z.string().trim().optional().nullable(),
  status: lmsCourseStatusSchema.default("DRAFT"),
});

export const updateLmsCourseSchema = createLmsCourseSchema.partial();

export const createLmsModuleSchema = z.object({
  title: z.string().trim().min(2, "Module title is required.").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
});

export const updateLmsModuleSchema = createLmsModuleSchema.partial();

export const createLmsLessonSchema = z.object({
  title: z.string().trim().min(2, "Lesson title is required.").max(200),
  type: lmsLessonTypeSchema.default("VIDEO"),
  content: z.string().trim().max(20000).optional().nullable(),
  videoUrl: optionalVideoUrl,
  allowExternalVideoLink: z.boolean().default(false),
  resourceUrl: optionalUrl,
  resourceLabel: z.string().trim().max(200).optional().nullable(),
  durationMinutes: z.coerce.number().int().min(1).max(600).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  published: z.boolean().default(true),
});

export const updateLmsLessonSchema = createLmsLessonSchema.partial();

export const toggleLessonProgressSchema = z.object({
  lessonId: z.string().trim().min(1, "Lesson ID is required."),
  completed: z.boolean().optional(),
  watchPercent: z.coerce.number().int().min(0).max(100).optional(),
  watchedSeconds: z.coerce.number().int().min(0).max(86400).optional(),
});

export const lmsSubmissionStatusSchema = z.enum(["SUBMITTED", "GRADED", "RETURNED"]);

export const createLmsAssignmentSchema = z.object({
  title: z.string().trim().min(2, "Assignment title is required.").max(200),
  instructions: z.string().trim().max(10000).optional().nullable(),
  dueAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      "Invalid due date.",
    ),
  maxScore: z.coerce.number().int().min(1).max(1000).default(100),
  allowLateSubmissions: z.boolean().default(true),
  published: z.boolean().default(true),
});

export const updateLmsAssignmentSchema = createLmsAssignmentSchema.partial();

export const submitLmsAssignmentSchema = z
  .object({
    content: z.string().trim().max(20000).optional().nullable(),
    attachmentUrl: optionalUrl,
    attachmentName: z.string().trim().max(200).optional().nullable(),
  })
  .refine(
    (data) => Boolean(data.content?.trim() || data.attachmentUrl?.trim()),
    "Provide a written answer or attach a link before submitting.",
  );

export const gradeLmsSubmissionSchema = z.object({
  score: z.coerce.number().int().min(0).max(1000).nullable(),
  feedback: z.string().trim().max(5000).optional().nullable(),
  status: lmsSubmissionStatusSchema.default("GRADED"),
});

export const lmsQuizQuestionTypeSchema = z.enum(["SINGLE_CHOICE", "TRUE_FALSE"]);

const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), "Invalid date/time.");

export const createLmsQuizSchema = z
  .object({
    title: z.string().trim().min(2, "Exam title is required.").max(200),
    instructions: z.string().trim().max(10000).optional().nullable(),
    timeLimitMinutes: z.coerce.number().int().min(1).max(300).optional().nullable(),
    passingScorePercent: z.coerce.number().int().min(1).max(100).default(40),
    maxAttempts: z.coerce.number().int().min(1).max(20).default(1),
    scheduledStartAt: optionalIsoDate,
    scheduledEndAt: optionalIsoDate,
    lockCourseContent: z.boolean().default(true),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    negativeMarksPerWrong: z.coerce.number().int().min(0).max(50).default(0),
    showAnswersAfterSubmit: z.boolean().default(true),
    published: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (!data.scheduledStartAt || !data.scheduledEndAt) return true;
      return Date.parse(data.scheduledEndAt) > Date.parse(data.scheduledStartAt);
    },
    {
      message: "Exam end time must be after start time.",
      path: ["scheduledEndAt"],
    },
  );

export const updateLmsQuizSchema = z
  .object({
    title: z.string().trim().min(2, "Exam title is required.").max(200).optional(),
    instructions: z.string().trim().max(10000).optional().nullable(),
    timeLimitMinutes: z.coerce.number().int().min(1).max(300).optional().nullable(),
    passingScorePercent: z.coerce.number().int().min(1).max(100).optional(),
    maxAttempts: z.coerce.number().int().min(1).max(20).optional(),
    scheduledStartAt: optionalIsoDate,
    scheduledEndAt: optionalIsoDate,
    lockCourseContent: z.boolean().optional(),
    shuffleQuestions: z.boolean().optional(),
    shuffleOptions: z.boolean().optional(),
    negativeMarksPerWrong: z.coerce.number().int().min(0).max(50).optional(),
    showAnswersAfterSubmit: z.boolean().optional(),
    published: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (!data.scheduledStartAt || !data.scheduledEndAt) return true;
      return Date.parse(data.scheduledEndAt) > Date.parse(data.scheduledStartAt);
    },
    {
      message: "Exam end time must be after start time.",
      path: ["scheduledEndAt"],
    },
  );

export const createLmsQuizQuestionSchema = z
  .object({
    prompt: z.string().trim().min(2, "Question prompt is required.").max(5000),
    type: lmsQuizQuestionTypeSchema.default("SINGLE_CHOICE"),
    options: z
      .array(z.string().trim().min(1, "Option cannot be empty.").max(500))
      .min(2, "Provide at least 2 options.")
      .max(6, "Maximum 6 options allowed."),
    correctOptionIndex: z.coerce.number().int().min(0),
    marks: z.coerce.number().int().min(1).max(100).default(1),
    explanation: z.string().trim().max(2000).optional().nullable(),
    displayOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine(
    (data) => data.correctOptionIndex < data.options.length,
    "Correct option must match one of the provided options.",
  );

export const submitLmsQuizAttemptSchema = z.object({
  answers: z.record(z.string(), z.coerce.number().int().min(0)),
  startedAt: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), "Invalid start time."),
});

export type CreateLmsCourseInput = z.infer<typeof createLmsCourseSchema>;
export type UpdateLmsCourseInput = z.infer<typeof updateLmsCourseSchema>;
export type CreateLmsModuleInput = z.infer<typeof createLmsModuleSchema>;
export type UpdateLmsModuleInput = z.infer<typeof updateLmsModuleSchema>;
export type CreateLmsLessonInput = z.infer<typeof createLmsLessonSchema>;
export type UpdateLmsLessonInput = z.infer<typeof updateLmsLessonSchema>;
export type ToggleLessonProgressInput = z.infer<typeof toggleLessonProgressSchema>;
export type CreateLmsAssignmentInput = z.infer<typeof createLmsAssignmentSchema>;
export type UpdateLmsAssignmentInput = z.infer<typeof updateLmsAssignmentSchema>;
export type SubmitLmsAssignmentInput = z.infer<typeof submitLmsAssignmentSchema>;
export type GradeLmsSubmissionInput = z.infer<typeof gradeLmsSubmissionSchema>;
export type CreateLmsQuizInput = z.infer<typeof createLmsQuizSchema>;
export type UpdateLmsQuizInput = z.infer<typeof updateLmsQuizSchema>;
export type CreateLmsQuizQuestionInput = z.infer<typeof createLmsQuizQuestionSchema>;
export type SubmitLmsQuizAttemptInput = z.infer<typeof submitLmsQuizAttemptSchema>;
