-- CreateEnum
CREATE TYPE "LmsQuizQuestionType" AS ENUM ('SINGLE_CHOICE', 'TRUE_FALSE');

-- CreateTable
CREATE TABLE "LmsQuiz" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "instructions" TEXT,
    "timeLimitMinutes" INTEGER,
    "passingScorePercent" INTEGER NOT NULL DEFAULT 40,
    "maxAttempts" INTEGER NOT NULL DEFAULT 1,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LmsQuiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LmsQuizQuestion" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "type" "LmsQuizQuestionType" NOT NULL DEFAULT 'SINGLE_CHOICE',
    "options" JSONB NOT NULL,
    "correctOptionIndex" INTEGER NOT NULL,
    "marks" INTEGER NOT NULL DEFAULT 1,
    "explanation" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LmsQuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LmsQuizAttempt" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "percentage" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LmsQuizAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LmsQuiz_schoolId_courseId_createdAt_idx" ON "LmsQuiz"("schoolId", "courseId", "createdAt");

-- CreateIndex
CREATE INDEX "LmsQuiz_courseId_published_idx" ON "LmsQuiz"("courseId", "published");

-- CreateIndex
CREATE INDEX "LmsQuizQuestion_quizId_displayOrder_idx" ON "LmsQuizQuestion"("quizId", "displayOrder");

-- CreateIndex
CREATE INDEX "LmsQuizQuestion_schoolId_quizId_idx" ON "LmsQuizQuestion"("schoolId", "quizId");

-- CreateIndex
CREATE INDEX "LmsQuizAttempt_schoolId_quizId_submittedAt_idx" ON "LmsQuizAttempt"("schoolId", "quizId", "submittedAt" DESC);

-- CreateIndex
CREATE INDEX "LmsQuizAttempt_schoolId_studentId_quizId_idx" ON "LmsQuizAttempt"("schoolId", "studentId", "quizId");

-- AddForeignKey
ALTER TABLE "LmsQuiz" ADD CONSTRAINT "LmsQuiz_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuiz" ADD CONSTRAINT "LmsQuiz_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "LmsCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuizQuestion" ADD CONSTRAINT "LmsQuizQuestion_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuizQuestion" ADD CONSTRAINT "LmsQuizQuestion_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "LmsQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuizAttempt" ADD CONSTRAINT "LmsQuizAttempt_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuizAttempt" ADD CONSTRAINT "LmsQuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "LmsQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LmsQuizAttempt" ADD CONSTRAINT "LmsQuizAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
