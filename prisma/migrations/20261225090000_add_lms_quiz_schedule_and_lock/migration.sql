-- AlterTable
ALTER TABLE "LmsQuiz" ADD COLUMN "scheduledStartAt" TIMESTAMP(3),
ADD COLUMN "scheduledEndAt" TIMESTAMP(3),
ADD COLUMN "lockCourseContent" BOOLEAN NOT NULL DEFAULT true;
