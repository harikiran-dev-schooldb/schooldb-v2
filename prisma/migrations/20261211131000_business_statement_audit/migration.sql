-- Statement-level evidence of committed business mutations, including SQL writes.
-- No row values, contact data, credentials, or inferred human actor are stored.
-- A business action can also emit an attributed application audit event.
CREATE FUNCTION public.schooldb_audit_business_statement()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  source_query text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    source_query := 'SELECT "schoolId", id FROM audit_new';
  ELSIF TG_OP = 'DELETE' THEN
    source_query := 'SELECT "schoolId", id FROM audit_old';
  ELSE
    -- Include both tenant scopes if an administrative operation moves a row.
    source_query := 'SELECT "schoolId", id FROM audit_old UNION SELECT "schoolId", id FROM audit_new';
  END IF;
  EXECUTE
    'INSERT INTO public."AuditLog" (id, "schoolId", "actorName", "actorRole", module, action, "entityType", summary, metadata, "createdAt")
     SELECT ''db_'' || gen_random_uuid()::text, changes."schoolId",
       ''Database (unattributed)'', ''SYSTEM'', $1, $2, $3,
       format(''Database %s affected %s record(s) in %s.'', lower($4), count(*), $3),
       jsonb_build_object(''source'', ''DATABASE_STATEMENT'', ''affectedRows'', count(*)),
       timezone(''UTC'', clock_timestamp())
     FROM (' || source_query || ') changes
     JOIN public."School" school ON school.id = changes."schoolId"
     GROUP BY changes."schoolId"'
    USING TG_ARGV[0], 'DB_' || TG_OP, TG_TABLE_NAME, TG_OP;
  RETURN NULL;
END;
$$;

DO $$
DECLARE
  target record;
BEGIN
  FOR target IN SELECT * FROM (VALUES
    ('Student', 'STUDENTS'),
    ('StudentEnrollment', 'STUDENTS'),
    ('StudentHouse', 'STUDENTS'),
    ('StudentFollowUp', 'STUDENTS'),
    ('StudentProfileImageRequest', 'STUDENTS'),
    ('StudentDocument', 'STUDENT_RECORDS'),
    ('StudentApaarWorkflow', 'STUDENT_RECORDS'),
    ('StudentComplianceConsent', 'STUDENT_RECORDS'),
    ('AlumniProfile', 'STUDENT_RECORDS'),
    ('CertificateIssue', 'STUDENT_RECORDS'),
    ('AdmissionApplication', 'ADMISSIONS'),
    ('AdmissionEnquiry', 'ADMISSIONS'),
    ('AdmissionDocument', 'ADMISSIONS'),
    ('AdmissionContactTask', 'ADMISSIONS'),
    ('Teacher', 'STAFF'),
    ('TeacherAllocation', 'STAFF'),
    ('ClassTeacherAssignment', 'STAFF'),
    ('StaffAttendance', 'STAFF'),
    ('StaffLeaveRequest', 'STAFF'),
    ('SalaryStructure', 'STAFF'),
    ('PayrollRun', 'STAFF'),
    ('PayrollEntry', 'STAFF'),
    ('LeaveRequest', 'STAFF'),
    ('Membership', 'STAFF'),
    ('Attendance', 'ATTENDANCE'),
    ('AttendanceSession', 'ATTENDANCE'),
    ('AttendanceComplianceCase', 'ATTENDANCE'),
    ('AttendanceComplianceNotice', 'ATTENDANCE'),
    ('FeeCategory', 'FEES'),
    ('FeePlan', 'FEES'),
    ('StudentFee', 'FEES'),
    ('FeePayment', 'FEES'),
    ('DirectUpiPaymentSubmission', 'FEES'),
    ('CashfreePaymentOrder', 'FEES'),
    ('CashfreeRefund', 'FEES'),
    ('AcademicYear', 'ACADEMICS'),
    ('AcademicPeriod', 'ACADEMICS'),
    ('AcademicBranch', 'ACADEMICS'),
    ('Class', 'ACADEMICS'),
    ('ClassSubject', 'ACADEMICS'),
    ('Syllabus', 'ACADEMICS'),
    ('Subject', 'ACADEMICS'),
    ('Period', 'ACADEMICS'),
    ('Timetable', 'ACADEMICS'),
    ('Exam', 'ACADEMICS'),
    ('ExamSchedule', 'ACADEMICS'),
    ('StudentExamMark', 'ACADEMICS'),
    ('House', 'ACADEMICS'),
    ('Homework', 'HOMEWORK'),
    ('Announcement', 'COMMUNICATION'),
    ('SchoolCalendarEvent', 'COMMUNICATION'),
    ('ParentTeacherThread', 'COMMUNICATION'),
    ('ParentTeacherMessage', 'COMMUNICATION'),
    ('WhatsappCampaign', 'COMMUNICATION'),
    ('Expense', 'OPERATIONS'),
    ('InventoryItem', 'OPERATIONS'),
    ('InventoryMovement', 'OPERATIONS'),
    ('LibraryCategory', 'OPERATIONS'),
    ('LibraryBook', 'OPERATIONS'),
    ('LibraryBookCopy', 'OPERATIONS'),
    ('LibraryLoan', 'OPERATIONS'),
    ('TransportVehicle', 'OPERATIONS'),
    ('TransportRoute', 'OPERATIONS'),
    ('TransportStop', 'OPERATIONS'),
    ('StudentTransportAssignment', 'OPERATIONS'),
    ('MaintenanceTicket', 'OPERATIONS'),
    ('VisitorLog', 'OPERATIONS'),
    ('PickupAuthorization', 'OPERATIONS'),
    ('StudentHealthRecord', 'OPERATIONS'),
    ('StudentHealthVisit', 'OPERATIONS'),
    ('GovernancePolicy', 'GOVERNANCE'),
    ('GovernanceRequest', 'GOVERNANCE'),
    ('ComplianceDeadline', 'GOVERNANCE'),
    ('StrategicWorkflow', 'GOVERNANCE'),
    ('SupportTicket', 'SUPPORT'),
    ('SupportTicketMessage', 'SUPPORT'),
    ('SupportTicketAttachment', 'SUPPORT')
  ) AS tables(table_name, module_name)
  LOOP
    EXECUTE format('CREATE TRIGGER schooldb_audit_insert AFTER INSERT ON public.%I REFERENCING NEW TABLE AS audit_new FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement(%L)', target.table_name, target.module_name);
    EXECUTE format('CREATE TRIGGER schooldb_audit_update AFTER UPDATE ON public.%I REFERENCING OLD TABLE AS audit_old NEW TABLE AS audit_new FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement(%L)', target.table_name, target.module_name);
    EXECUTE format('CREATE TRIGGER schooldb_audit_delete AFTER DELETE ON public.%I REFERENCING OLD TABLE AS audit_old FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement(%L)', target.table_name, target.module_name);
  END LOOP;
END;
$$;
