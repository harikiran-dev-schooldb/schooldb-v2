-- DropIndex
DROP INDEX IF EXISTS "AnnouncementRead_userId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Student_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Class_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentEnrollment_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentEnrollment_studentId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentEnrollment_academicYearId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentEnrollment_schoolId_active_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentEnrollment_academicYearId_classId_sectionId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Subject_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Teacher_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "PayrollRun_schoolId_year_month_idx";

-- DropIndex
DROP INDEX IF EXISTS "TeacherAllocation_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Period_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Timetable_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Timetable_academicYearId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Homework_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Homework_schoolId_academicYearId_idx";

-- DropIndex
DROP INDEX IF EXISTS "FeePlan_schoolId_academicYearId_idx";

-- DropIndex
DROP INDEX IF EXISTS "FeePlanCustomInstallment_feePlanItemId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentFeeInstallment_studentFeeItemId_idx";

-- DropIndex
DROP INDEX IF EXISTS "FeePayment_schoolId_studentEnrollmentId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Exam_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Exam_schoolId_academicYearId_idx";

-- DropIndex
DROP INDEX IF EXISTS "ExamSchedule_examId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentExamMark_schoolId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentExamMark_examScheduleId_idx";

-- DropIndex
DROP INDEX IF EXISTS "StudentActivity_studentId_idx";

-- DropIndex
DROP INDEX IF EXISTS "ClassSubject_academicYearId_classId_idx";

-- DropIndex
DROP INDEX IF EXISTS "ModuleContactRotation_schoolId_keyVersionId_idx";

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AcademicYear_schoolId_active_startDate_idx" ON "AcademicYear"("schoolId", "active", "startDate" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StudentEnrollment_schoolId_academicYearId_classId_sectionId_idx" ON "StudentEnrollment"("schoolId", "academicYearId", "classId", "sectionId", "active");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AttendanceSession_schoolId_academicYearId_attendanceDate_idx" ON "AttendanceSession"("schoolId", "academicYearId", "attendanceDate" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Homework_schoolId_academicYearId_active_assignedDate_idx" ON "Homework"("schoolId", "academicYearId", "active", "assignedDate" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "FeePayment_schoolId_studentEnrollmentId_status_idx" ON "FeePayment"("schoolId", "studentEnrollmentId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Exam_schoolId_active_academicYearId_startDate_idx" ON "Exam"("schoolId", "active", "academicYearId", "startDate" DESC);

