CREATE TYPE "AnnualCalculationMethod" AS ENUM ('WEIGHTED_EXAMS', 'TOTAL_MARKS');

ALTER TABLE "SchoolAnalyticsSetting"
    ADD COLUMN "annualCalculationMethod" "AnnualCalculationMethod" NOT NULL DEFAULT 'WEIGHTED_EXAMS',
    ADD COLUMN "requireEveryAssessmentPass" BOOLEAN NOT NULL DEFAULT true;
