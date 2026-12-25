package com.schooldb.mobile.family

data class LmsCourseCard(
    val id: String,
    val title: String,
    val description: String?,
    val publishedAt: String?,
    val subjectName: String,
    val teacherName: String?,
    val moduleCount: Int,
    val lessonCount: Int,
    val completedCount: Int,
    val progressPercent: Int,
)

data class LmsCourseContentLock(
    val quizId: String,
    val quizTitle: String,
    val scheduledStartAt: String?,
    val scheduledEndAt: String?,
)

data class LmsCourseDetail(
    val id: String,
    val title: String,
    val description: String?,
    val publishedAt: String?,
    val subjectName: String?,
    val teacherName: String?,
    val className: String?,
    val sectionName: String?,
    val lessonCount: Int,
    val completedCount: Int,
    val progressPercent: Int,
    val contentLockedByExam: LmsCourseContentLock?,
    val modules: List<LmsModuleItem>,
    val assignments: List<LmsAssignmentItem>,
    val quizzes: List<LmsQuizItem>,
)

data class LmsModuleItem(
    val id: String,
    val courseId: String,
    val title: String,
    val description: String?,
    val displayOrder: Int,
    val lessons: List<LmsLessonItem>,
)

data class LmsLessonItem(
    val id: String,
    val moduleId: String,
    val title: String,
    val type: String, // ARTICLE, VIDEO, RESOURCE
    val content: String?,
    val videoUrl: String?,
    val hlsUrl: String?,
    val allowExternalVideoLink: Boolean,
    val resourceUrl: String?,
    val resourceLabel: String?,
    val durationMinutes: Int?,
    val displayOrder: Int,
    val completed: Boolean,
    val completedAt: String?,
)

data class LmsSubmissionItem(
    val id: String,
    val content: String?,
    val attachmentUrl: String?,
    val attachmentName: String?,
    val status: String,
    val isLate: Boolean,
    val score: Int?,
    val feedback: String?,
    val submittedAt: String,
    val gradedAt: String?,
    val gradedByName: String?,
)

data class LmsAssignmentItem(
    val id: String,
    val courseId: String,
    val title: String,
    val instructions: String?,
    val dueAt: String?,
    val maxScore: Int,
    val allowLateSubmissions: Boolean,
    val submission: LmsSubmissionItem?,
)

data class LmsQuizQuestionItem(
    val id: String,
    val prompt: String,
    val type: String, // MCQ, TRUE_FALSE
    val options: List<String>,
    val marks: Int,
    val displayOrder: Int,
)

data class LmsQuizBestAttempt(
    val id: String,
    val score: Int,
    val maxScore: Int,
    val percentage: Int,
    val passed: Boolean,
    val submittedAt: String,
)

data class LmsQuizReviewItem(
    val questionId: String,
    val prompt: String,
    val options: List<String>,
    val selectedOptionIndex: Int?,
    val correctOptionIndex: Int?,
    val isCorrect: Boolean,
    val marksEarned: Int,
    val marksPossible: Int,
    val explanation: String?,
)

data class LmsQuizInProgressAttempt(
    val id: String,
    val startedAt: String,
    val expiresAt: String?,
)

data class LmsQuizItem(
    val id: String,
    val courseId: String,
    val title: String,
    val instructions: String?,
    val timeLimitMinutes: Int?,
    val passingScorePercent: Int,
    val maxAttempts: Int,
    val scheduledStartAt: String?,
    val scheduledEndAt: String?,
    val lockCourseContent: Boolean,
    val negativeMarksPerWrong: Int = 0,
    val showAnswersAfterSubmit: Boolean = true,
    val scheduleState: String,
    val questionCount: Int,
    val totalMarks: Int,
    val attemptsUsed: Int,
    val inProgressAttempt: LmsQuizInProgressAttempt? = null,
    val bestAttempt: LmsQuizBestAttempt?,
    val latestReview: List<LmsQuizReviewItem>?,
    val questions: List<LmsQuizQuestionItem>,
)

data class LmsQuizAttemptResult(
    val id: String,
    val quizId: String,
    val score: Int,
    val maxScore: Int,
    val percentage: Int,
    val passed: Boolean,
    val submittedAt: String,
    val review: List<LmsQuizReviewItem>,
)
