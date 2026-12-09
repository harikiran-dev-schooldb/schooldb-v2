ALTER TABLE "AdmissionApplication"
  ADD COLUMN "entranceScore" INTEGER,
  ADD COLUMN "entranceMaxScore" INTEGER,
  ADD COLUMN "entranceEvaluation" TEXT,
  ADD COLUMN "interviewScore" INTEGER,
  ADD COLUMN "interviewMaxScore" INTEGER,
  ADD COLUMN "interviewEvaluation" TEXT;
ALTER TABLE "AdmissionApplication"
  ADD CONSTRAINT "AdmissionApplication_entrance_score_check" CHECK (("entranceScore" IS NULL AND "entranceMaxScore" IS NULL) OR ("entranceScore" IS NOT NULL AND "entranceMaxScore" IS NOT NULL AND "entranceMaxScore" > 0 AND "entranceScore" >= 0 AND "entranceScore" <= "entranceMaxScore")),
  ADD CONSTRAINT "AdmissionApplication_interview_score_check" CHECK (("interviewScore" IS NULL AND "interviewMaxScore" IS NULL) OR ("interviewScore" IS NOT NULL AND "interviewMaxScore" IS NOT NULL AND "interviewMaxScore" > 0 AND "interviewScore" >= 0 AND "interviewScore" <= "interviewMaxScore"));
