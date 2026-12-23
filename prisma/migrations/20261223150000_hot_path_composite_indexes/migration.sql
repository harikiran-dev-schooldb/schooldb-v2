-- Additive hot-path composite indexes for Attendance, StudentFeeInstallment,
-- StudentExamMark, and AnnouncementRead to reduce sequential scans and read rows.
CREATE INDEX IF NOT EXISTS "AnnouncementRead_userId_announcementId_idx"
  ON "AnnouncementRead" ("userId", "announcementId");

CREATE INDEX IF NOT EXISTS "Attendance_sessionId_status_idx"
  ON "Attendance" ("sessionId", "status");

CREATE INDEX IF NOT EXISTS "StudentFeeInstallment_studentFeeItemId_status_dueDate_idx"
  ON "StudentFeeInstallment" ("studentFeeItemId", "status", "dueDate");

CREATE INDEX IF NOT EXISTS "StudentExamMark_schoolId_studentEnrollmentId_status_idx"
  ON "StudentExamMark" ("schoolId", "studentEnrollmentId", "status");
