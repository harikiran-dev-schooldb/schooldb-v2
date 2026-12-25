-- CreateEnum
CREATE TYPE "LmsQuizAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED');

-- AlterTable
ALTER TABLE "LmsQuiz" ADD COLUMN "shuffleQuestions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "shuffleOptions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "negativeMarksPerWrong" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "showAnswersAfterSubmit" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "LmsQuizAttempt" ADD COLUMN "status" "LmsQuizAttemptStatus" NOT NULL DEFAULT 'SUBMITTED',
ADD COLUMN "expiresAt" TIMESTAMP(3);
