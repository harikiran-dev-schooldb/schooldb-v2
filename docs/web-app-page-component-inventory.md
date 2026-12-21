# Web app page and UI file inventory

Generated from `src/app`, `src/components`, and `src/features`. Counts are source files, not live records or every parameter value of a dynamic route.

- **Pages:** 204 Next.js `page.*` files
- **Shared UI files:** 116 TSX/JSX files in `src/components`
- **Feature UI files:** 322 TSX/JSX files in `src/features`
- **Combined UI files:** 438 (includes one feature hook written in TSX)

## Pages

### School staff and admin (152)

- `/[schoolSlug]/academic-structure` — `src/app/[schoolSlug]/(app)/academic-structure/page.tsx`
- `/[schoolSlug]/academic-year` — `src/app/[schoolSlug]/(app)/academic-year/page.tsx`
- `/[schoolSlug]/admissions/[id]/print` — `src/app/[schoolSlug]/(app)/admissions/[id]/print/page.tsx`
- `/[schoolSlug]/admissions/age-calculator` — `src/app/[schoolSlug]/(app)/admissions/age-calculator/page.tsx`
- `/[schoolSlug]/admissions/analytics` — `src/app/[schoolSlug]/(app)/admissions/analytics/page.tsx`
- `/[schoolSlug]/admissions/dashboard` — `src/app/[schoolSlug]/(app)/admissions/dashboard/page.tsx`
- `/[schoolSlug]/admissions/fees` — `src/app/[schoolSlug]/(app)/admissions/fees/page.tsx`
- `/[schoolSlug]/admissions/follow-ups` — `src/app/[schoolSlug]/(app)/admissions/follow-ups/page.tsx`
- `/[schoolSlug]/admissions/governance` — `src/app/[schoolSlug]/(app)/admissions/governance/page.tsx`
- `/[schoolSlug]/admissions/intake/[id]/undertaking` — `src/app/[schoolSlug]/(app)/admissions/intake/[id]/undertaking/page.tsx`
- `/[schoolSlug]/admissions/intake` — `src/app/[schoolSlug]/(app)/admissions/intake/page.tsx`
- `/[schoolSlug]/admissions` — `src/app/[schoolSlug]/(app)/admissions/page.tsx`
- `/[schoolSlug]/admissions/parent-inbox` — `src/app/[schoolSlug]/(app)/admissions/parent-inbox/page.tsx`
- `/[schoolSlug]/admissions/pipeline` — `src/app/[schoolSlug]/(app)/admissions/pipeline/page.tsx`
- `/[schoolSlug]/admissions/planning` — `src/app/[schoolSlug]/(app)/admissions/planning/page.tsx`
- `/[schoolSlug]/admissions/recovery` — `src/app/[schoolSlug]/(app)/admissions/recovery/page.tsx`
- `/[schoolSlug]/admissions/reviews` — `src/app/[schoolSlug]/(app)/admissions/reviews/page.tsx`
- `/[schoolSlug]/admissions/settings` — `src/app/[schoolSlug]/(app)/admissions/settings/page.tsx`
- `/[schoolSlug]/admissions/setup` — `src/app/[schoolSlug]/(app)/admissions/setup/page.tsx`
- `/[schoolSlug]/alumni` — `src/app/[schoolSlug]/(app)/alumni/page.tsx`
- `/[schoolSlug]/attendance/absentees` — `src/app/[schoolSlug]/(app)/attendance/absentees/page.tsx`
- `/[schoolSlug]/attendance/dashboard` — `src/app/[schoolSlug]/(app)/attendance/dashboard/page.tsx`
- `/[schoolSlug]/attendance/history` — `src/app/[schoolSlug]/(app)/attendance/history/page.tsx`
- `/[schoolSlug]/attendance` — `src/app/[schoolSlug]/(app)/attendance/page.tsx`
- `/[schoolSlug]/attendance/ranking` — `src/app/[schoolSlug]/(app)/attendance/ranking/page.tsx`
- `/[schoolSlug]/attendance/reports/class` — `src/app/[schoolSlug]/(app)/attendance/reports/class/page.tsx`
- `/[schoolSlug]/attendance/reports/low` — `src/app/[schoolSlug]/(app)/attendance/reports/low/page.tsx`
- `/[schoolSlug]/attendance/reports/student` — `src/app/[schoolSlug]/(app)/attendance/reports/student/page.tsx`
- `/[schoolSlug]/attendance/session/[sessionId]` — `src/app/[schoolSlug]/(app)/attendance/session/[sessionId]/page.tsx`
- `/[schoolSlug]/audit-logs` — `src/app/[schoolSlug]/(app)/audit-logs/page.tsx`
- `/[schoolSlug]/automations` — `src/app/[schoolSlug]/(app)/automations/page.tsx`
- `/[schoolSlug]/birthdays` — `src/app/[schoolSlug]/(app)/birthdays/page.tsx`
- `/[schoolSlug]/bulk-operations/academic-year-rollover` — `src/app/[schoolSlug]/(app)/bulk-operations/academic-year-rollover/page.tsx`
- `/[schoolSlug]/bulk-operations/admin/[kind]` — `src/app/[schoolSlug]/(app)/bulk-operations/admin/[kind]/page.tsx`
- `/[schoolSlug]/bulk-operations/attendance` — `src/app/[schoolSlug]/(app)/bulk-operations/attendance/page.tsx`
- `/[schoolSlug]/bulk-operations/class-subjects` — `src/app/[schoolSlug]/(app)/bulk-operations/class-subjects/page.tsx`
- `/[schoolSlug]/bulk-operations/class-teachers` — `src/app/[schoolSlug]/(app)/bulk-operations/class-teachers/page.tsx`
- `/[schoolSlug]/bulk-operations/classes` — `src/app/[schoolSlug]/(app)/bulk-operations/classes/page.tsx`
- `/[schoolSlug]/bulk-operations/copy-school-setup` — `src/app/[schoolSlug]/(app)/bulk-operations/copy-school-setup/page.tsx`
- `/[schoolSlug]/bulk-operations/exam-schedules` — `src/app/[schoolSlug]/(app)/bulk-operations/exam-schedules/page.tsx`
- `/[schoolSlug]/bulk-operations/exams` — `src/app/[schoolSlug]/(app)/bulk-operations/exams/page.tsx`
- `/[schoolSlug]/bulk-operations/fee-assignments` — `src/app/[schoolSlug]/(app)/bulk-operations/fee-assignments/page.tsx`
- `/[schoolSlug]/bulk-operations/fee-plans` — `src/app/[schoolSlug]/(app)/bulk-operations/fee-plans/page.tsx`
- `/[schoolSlug]/bulk-operations/fees` — `src/app/[schoolSlug]/(app)/bulk-operations/fees/page.tsx`
- `/[schoolSlug]/bulk-operations/house-allocations` — `src/app/[schoolSlug]/(app)/bulk-operations/house-allocations/page.tsx`
- `/[schoolSlug]/bulk-operations/houses` — `src/app/[schoolSlug]/(app)/bulk-operations/houses/page.tsx`
- `/[schoolSlug]/bulk-operations/library` — `src/app/[schoolSlug]/(app)/bulk-operations/library/page.tsx`
- `/[schoolSlug]/bulk-operations/marks` — `src/app/[schoolSlug]/(app)/bulk-operations/marks/page.tsx`
- `/[schoolSlug]/bulk-operations` — `src/app/[schoolSlug]/(app)/bulk-operations/page.tsx`
- `/[schoolSlug]/bulk-operations/periods` — `src/app/[schoolSlug]/(app)/bulk-operations/periods/page.tsx`
- `/[schoolSlug]/bulk-operations/student-logins` — `src/app/[schoolSlug]/(app)/bulk-operations/student-logins/page.tsx`
- `/[schoolSlug]/bulk-operations/student-promotion` — `src/app/[schoolSlug]/(app)/bulk-operations/student-promotion/page.tsx`
- `/[schoolSlug]/bulk-operations/students` — `src/app/[schoolSlug]/(app)/bulk-operations/students/page.tsx`
- `/[schoolSlug]/bulk-operations/subjects` — `src/app/[schoolSlug]/(app)/bulk-operations/subjects/page.tsx`
- `/[schoolSlug]/bulk-operations/teacher-allocations` — `src/app/[schoolSlug]/(app)/bulk-operations/teacher-allocations/page.tsx`
- `/[schoolSlug]/bulk-operations/teachers` — `src/app/[schoolSlug]/(app)/bulk-operations/teachers/page.tsx`
- `/[schoolSlug]/bulk-operations/timetable` — `src/app/[schoolSlug]/(app)/bulk-operations/timetable/page.tsx`
- `/[schoolSlug]/bulk-operations/transport` — `src/app/[schoolSlug]/(app)/bulk-operations/transport/page.tsx`
- `/[schoolSlug]/calendar` — `src/app/[schoolSlug]/(app)/calendar/page.tsx`
- `/[schoolSlug]/certificates` — `src/app/[schoolSlug]/(app)/certificates/page.tsx`
- `/[schoolSlug]/class-teachers` — `src/app/[schoolSlug]/(app)/class-teachers/page.tsx`
- `/[schoolSlug]/classes` — `src/app/[schoolSlug]/(app)/classes/page.tsx`
- `/[schoolSlug]/compliance` — `src/app/[schoolSlug]/(app)/compliance/page.tsx`
- `/[schoolSlug]/dashboard` — `src/app/[schoolSlug]/(app)/dashboard/page.tsx`
- `/[schoolSlug]/enrollments` — `src/app/[schoolSlug]/(app)/enrollments/page.tsx`
- `/[schoolSlug]/exams/[examId]/marks/bulk` — `src/app/[schoolSlug]/(app)/exams/[examId]/marks/bulk/page.tsx`
- `/[schoolSlug]/exams/[examId]/marks` — `src/app/[schoolSlug]/(app)/exams/[examId]/marks/page.tsx`
- `/[schoolSlug]/exams/[examId]` — `src/app/[schoolSlug]/(app)/exams/[examId]/page.tsx`
- `/[schoolSlug]/exams/[examId]/results/[studentId]` — `src/app/[schoolSlug]/(app)/exams/[examId]/results/[studentId]/page.tsx`
- `/[schoolSlug]/exams/[examId]/results/[studentId]/report-card` — `src/app/[schoolSlug]/(app)/exams/[examId]/results/[studentId]/report-card/page.tsx`
- `/[schoolSlug]/exams/[examId]/results` — `src/app/[schoolSlug]/(app)/exams/[examId]/results/page.tsx`
- `/[schoolSlug]/exams/[examId]/schedules/[scheduleId]/marks` — `src/app/[schoolSlug]/(app)/exams/[examId]/schedules/[scheduleId]/marks/page.tsx`
- `/[schoolSlug]/exams/[examId]/timetable` — `src/app/[schoolSlug]/(app)/exams/[examId]/timetable/page.tsx`
- `/[schoolSlug]/exams/grading-policy` — `src/app/[schoolSlug]/(app)/exams/grading-policy/page.tsx`
- `/[schoolSlug]/exams` — `src/app/[schoolSlug]/(app)/exams/page.tsx`
- `/[schoolSlug]/exams/subject-performance` — `src/app/[schoolSlug]/(app)/exams/subject-performance/page.tsx`
- `/[schoolSlug]/expenses` — `src/app/[schoolSlug]/(app)/expenses/page.tsx`
- `/[schoolSlug]/failures` — `src/app/[schoolSlug]/(app)/failures/page.tsx`
- `/[schoolSlug]/fee-receipts/[paymentId]` — `src/app/[schoolSlug]/(app)/fee-receipts/[paymentId]/page.tsx`
- `/[schoolSlug]/fees/categories` — `src/app/[schoolSlug]/(app)/fees/categories/page.tsx`
- `/[schoolSlug]/fees/collection` — `src/app/[schoolSlug]/(app)/fees/collection/page.tsx`
- `/[schoolSlug]/fees/dashboard` — `src/app/[schoolSlug]/(app)/fees/dashboard/page.tsx`
- `/[schoolSlug]/fees/outstanding` — `src/app/[schoolSlug]/(app)/fees/outstanding/page.tsx`
- `/[schoolSlug]/fees/payments` — `src/app/[schoolSlug]/(app)/fees/payments/page.tsx`
- `/[schoolSlug]/fees/plans` — `src/app/[schoolSlug]/(app)/fees/plans/page.tsx`
- `/[schoolSlug]/fees/receipts/[paymentId]` — `src/app/[schoolSlug]/(app)/fees/receipts/[paymentId]/page.tsx`
- `/[schoolSlug]/fees/receipts` — `src/app/[schoolSlug]/(app)/fees/receipts/page.tsx`
- `/[schoolSlug]/fees/students/[studentFeeId]` — `src/app/[schoolSlug]/(app)/fees/students/[studentFeeId]/page.tsx`
- `/[schoolSlug]/fees/upi-verification` — `src/app/[schoolSlug]/(app)/fees/upi-verification/page.tsx`
- `/[schoolSlug]/homework/[id]` — `src/app/[schoolSlug]/(app)/homework/[id]/page.tsx`
- `/[schoolSlug]/homework` — `src/app/[schoolSlug]/(app)/homework/page.tsx`
- `/[schoolSlug]/id-cards` — `src/app/[schoolSlug]/(app)/id-cards/page.tsx`
- `/[schoolSlug]/inventory` — `src/app/[schoolSlug]/(app)/inventory/page.tsx`
- `/[schoolSlug]/leave-requests` — `src/app/[schoolSlug]/(app)/leave-requests/page.tsx`
- `/[schoolSlug]/library` — `src/app/[schoolSlug]/(app)/library/page.tsx`
- `/[schoolSlug]/maintenance` — `src/app/[schoolSlug]/(app)/maintenance/page.tsx`
- `/[schoolSlug]/management-analytics` — `src/app/[schoolSlug]/(app)/management-analytics/page.tsx`
- `/[schoolSlug]/messages` — `src/app/[schoolSlug]/(app)/messages/page.tsx`
- `/[schoolSlug]/notification-inbox` — `src/app/[schoolSlug]/(app)/notification-inbox/page.tsx`
- `/[schoolSlug]/notifications` — `src/app/[schoolSlug]/(app)/notifications/page.tsx`
- `/[schoolSlug]/parent-queries/[id]` — `src/app/[schoolSlug]/(app)/parent-queries/[id]/page.tsx`
- `/[schoolSlug]/parent-queries` — `src/app/[schoolSlug]/(app)/parent-queries/page.tsx`
- `/[schoolSlug]/periods` — `src/app/[schoolSlug]/(app)/periods/page.tsx`
- `/[schoolSlug]/presentation` — `src/app/[schoolSlug]/(app)/presentation/page.tsx`
- `/[schoolSlug]/privacy-security` — `src/app/[schoolSlug]/(app)/privacy-security/page.tsx`
- `/[schoolSlug]/privacy-security/vault-guide` — `src/app/[schoolSlug]/(app)/privacy-security/vault-guide/page.tsx`
- `/[schoolSlug]/queries/[id]` — `src/app/[schoolSlug]/(app)/queries/[id]/page.tsx`
- `/[schoolSlug]/queries` — `src/app/[schoolSlug]/(app)/queries/page.tsx`
- `/[schoolSlug]/reports` — `src/app/[schoolSlug]/(app)/reports/page.tsx`
- `/[schoolSlug]/schools` — `src/app/[schoolSlug]/(app)/schools/page.tsx`
- `/[schoolSlug]/schools/route-access` — `src/app/[schoolSlug]/(app)/schools/route-access/page.tsx`
- `/[schoolSlug]/sections` — `src/app/[schoolSlug]/(app)/sections/page.tsx`
- `/[schoolSlug]/settings` — `src/app/[schoolSlug]/(app)/settings/page.tsx`
- `/[schoolSlug]/setup/academic-structure` — `src/app/[schoolSlug]/(app)/setup/academic-structure/page.tsx`
- `/[schoolSlug]/setup/academicyear` — `src/app/[schoolSlug]/(app)/setup/academicyear/page.tsx`
- `/[schoolSlug]/setup/certificate-settings` — `src/app/[schoolSlug]/(app)/setup/certificate-settings/page.tsx`
- `/[schoolSlug]/setup/class-subjects/bulk` — `src/app/[schoolSlug]/(app)/setup/class-subjects/bulk/page.tsx`
- `/[schoolSlug]/setup/class-subjects` — `src/app/[schoolSlug]/(app)/setup/class-subjects/page.tsx`
- `/[schoolSlug]/setup/classes` — `src/app/[schoolSlug]/(app)/setup/classes/page.tsx`
- `/[schoolSlug]/setup` — `src/app/[schoolSlug]/(app)/setup/page.tsx`
- `/[schoolSlug]/setup/sections` — `src/app/[schoolSlug]/(app)/setup/sections/page.tsx`
- `/[schoolSlug]/staff-operations` — `src/app/[schoolSlug]/(app)/staff-operations/page.tsx`
- `/[schoolSlug]/staff-operations/payslips/[entryId]` — `src/app/[schoolSlug]/(app)/staff-operations/payslips/[entryId]/page.tsx`
- `/[schoolSlug]/strategic-workflows` — `src/app/[schoolSlug]/(app)/strategic-workflows/page.tsx`
- `/[schoolSlug]/student-follow-ups` — `src/app/[schoolSlug]/(app)/student-follow-ups/page.tsx`
- `/[schoolSlug]/student-health` — `src/app/[schoolSlug]/(app)/student-health/page.tsx`
- `/[schoolSlug]/student-houses` — `src/app/[schoolSlug]/(app)/student-houses/page.tsx`
- `/[schoolSlug]/student-pickup` — `src/app/[schoolSlug]/(app)/student-pickup/page.tsx`
- `/[schoolSlug]/students/[id]/academic-performance` — `src/app/[schoolSlug]/(app)/students/[id]/academic-performance/page.tsx`
- `/[schoolSlug]/students/[id]/certificates/[type]` — `src/app/[schoolSlug]/(app)/students/[id]/certificates/[type]/page.tsx`
- `/[schoolSlug]/students/[id]` — `src/app/[schoolSlug]/(app)/students/[id]/page.tsx`
- `/[schoolSlug]/students/care` — `src/app/[schoolSlug]/(app)/students/care/page.tsx`
- `/[schoolSlug]/students/class-report` — `src/app/[schoolSlug]/(app)/students/class-report/page.tsx`
- `/[schoolSlug]/students` — `src/app/[schoolSlug]/(app)/students/page.tsx`
- `/[schoolSlug]/subjects` — `src/app/[schoolSlug]/(app)/subjects/page.tsx`
- `/[schoolSlug]/system` — `src/app/[schoolSlug]/(app)/system/page.tsx`
- `/[schoolSlug]/teacher/dashboard` — `src/app/[schoolSlug]/(app)/teacher/dashboard/page.tsx`
- `/[schoolSlug]/teacher/profile` — `src/app/[schoolSlug]/(app)/teacher/profile/page.tsx`
- `/[schoolSlug]/teacher/profile/payslips/[entryId]` — `src/app/[schoolSlug]/(app)/teacher/profile/payslips/[entryId]/page.tsx`
- `/[schoolSlug]/teacher-allocations` — `src/app/[schoolSlug]/(app)/teacher-allocations/page.tsx`
- `/[schoolSlug]/teachers/[id]` — `src/app/[schoolSlug]/(app)/teachers/[id]/page.tsx`
- `/[schoolSlug]/teachers` — `src/app/[schoolSlug]/(app)/teachers/page.tsx`
- `/[schoolSlug]/timetable/class` — `src/app/[schoolSlug]/(app)/timetable/class/page.tsx`
- `/[schoolSlug]/timetable/daily` — `src/app/[schoolSlug]/(app)/timetable/daily/page.tsx`
- `/[schoolSlug]/timetable` — `src/app/[schoolSlug]/(app)/timetable/page.tsx`
- `/[schoolSlug]/timetable/teacher` — `src/app/[schoolSlug]/(app)/timetable/teacher/page.tsx`
- `/[schoolSlug]/toppers` — `src/app/[schoolSlug]/(app)/toppers/page.tsx`
- `/[schoolSlug]/transport` — `src/app/[schoolSlug]/(app)/transport/page.tsx`
- `/[schoolSlug]/user-guide` — `src/app/[schoolSlug]/(app)/user-guide/page.tsx`
- `/[schoolSlug]/users` — `src/app/[schoolSlug]/(app)/users/page.tsx`
- `/[schoolSlug]/visitors` — `src/app/[schoolSlug]/(app)/visitors/page.tsx`
- `/[schoolSlug]/whatsapp` — `src/app/[schoolSlug]/(app)/whatsapp/page.tsx`

### Student and parent self service (20)

- `/[schoolSlug]/my/[studentId]/alumni` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/alumni/page.tsx`
- `/[schoolSlug]/my/[studentId]/attendance` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/attendance/page.tsx`
- `/[schoolSlug]/my/[studentId]/documents` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/documents/page.tsx`
- `/[schoolSlug]/my/[studentId]/exams` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/exams/page.tsx`
- `/[schoolSlug]/my/[studentId]/fees` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/fees/page.tsx`
- `/[schoolSlug]/my/[studentId]/fees/payment/[orderId]` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/fees/payment/[orderId]/page.tsx`
- `/[schoolSlug]/my/[studentId]/homework` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/homework/page.tsx`
- `/[schoolSlug]/my/[studentId]/leave-requests` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/leave-requests/page.tsx`
- `/[schoolSlug]/my/[studentId]/library` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/library/page.tsx`
- `/[schoolSlug]/my/[studentId]` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/page.tsx`
- `/[schoolSlug]/my/[studentId]/report-card` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/report-card/page.tsx`
- `/[schoolSlug]/my/[studentId]/results` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/results/page.tsx`
- `/[schoolSlug]/my/[studentId]/timetable` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/timetable/page.tsx`
- `/[schoolSlug]/my/[studentId]/transport` — `src/app/[schoolSlug]/(self-service)/my/[studentId]/transport/page.tsx`
- `/[schoolSlug]/my/calendar` — `src/app/[schoolSlug]/(self-service)/my/calendar/page.tsx`
- `/[schoolSlug]/my/guide` — `src/app/[schoolSlug]/(self-service)/my/guide/page.tsx`
- `/[schoolSlug]/my/messages` — `src/app/[schoolSlug]/(self-service)/my/messages/page.tsx`
- `/[schoolSlug]/my/notifications` — `src/app/[schoolSlug]/(self-service)/my/notifications/page.tsx`
- `/[schoolSlug]/my` — `src/app/[schoolSlug]/(self-service)/my/page.tsx`
- `/[schoolSlug]/my/settings` — `src/app/[schoolSlug]/(self-service)/my/settings/page.tsx`

### School public and authentication (12)

- `/[schoolSlug]/apply/enquire` — `src/app/[schoolSlug]/apply/enquire/page.tsx`
- `/[schoolSlug]/apply` — `src/app/[schoolSlug]/apply/page.tsx`
- `/[schoolSlug]/apply/track` — `src/app/[schoolSlug]/apply/track/page.tsx`
- `/[schoolSlug]/login/[[...login]]` — `src/app/[schoolSlug]/login/[[...login]]/page.tsx`
- `/[schoolSlug]/login/google-complete` — `src/app/[schoolSlug]/login/google-complete/page.tsx`
- `/[schoolSlug]/logout` — `src/app/[schoolSlug]/logout/page.tsx`
- `/[schoolSlug]/notifications/open` — `src/app/[schoolSlug]/notifications/open/page.tsx`
- `/[schoolSlug]` — `src/app/[schoolSlug]/page.tsx`
- `/[schoolSlug]/parent-query` — `src/app/[schoolSlug]/parent-query/page.tsx`
- `/[schoolSlug]/parent-query/qr` — `src/app/[schoolSlug]/parent-query/qr/page.tsx`
- `/[schoolSlug]/pwa` — `src/app/[schoolSlug]/pwa/page.tsx`
- `/[schoolSlug]/switch-account` — `src/app/[schoolSlug]/switch-account/page.tsx`

### Public and platform (20)

- `/about` — `src/app/about/page.tsx`
- `/account-deletion` — `src/app/account-deletion/page.tsx`
- `/choose-school` — `src/app/choose-school/page.tsx`
- `/contact` — `src/app/contact/page.tsx`
- `/faq` — `src/app/faq/page.tsx`
- `/login/[[...login]]` — `src/app/login/[[...login]]/page.tsx`
- `/marketing/business/documents/[id]` — `src/app/marketing/business/documents/[id]/page.tsx`
- `/marketing/business` — `src/app/marketing/business/page.tsx`
- `/marketing/demo` — `src/app/marketing/demo/page.tsx`
- `/marketing` — `src/app/marketing/page.tsx`
- `/onboarding` — `src/app/onboarding/page.tsx`
- `/` — `src/app/page.tsx`
- `/parent-register/[token]` — `src/app/parent-register/[token]/page.tsx`
- `/pay/cashfree/[orderId]/[token]/complete` — `src/app/pay/cashfree/[orderId]/[token]/complete/page.tsx`
- `/pay/cashfree/[orderId]/[token]` — `src/app/pay/cashfree/[orderId]/[token]/page.tsx`
- `/privacy-policy` — `src/app/privacy-policy/page.tsx`
- `/refund-policy` — `src/app/refund-policy/page.tsx`
- `/register/[[...register]]` — `src/app/register/[[...register]]/page.tsx`
- `/security` — `src/app/security/page.tsx`
- `/terms` — `src/app/terms/page.tsx`

## Shared UI files

### branding (2)

- `src/components/branding/SchoolDbIdentity.tsx`
- `src/components/branding/SchoolLogo.tsx`

### bulk (2)

- `src/components/bulk/BulkCsvImport.tsx`
- `src/components/bulk/BulkDateFormatSelector.tsx`

### common (54)

- `src/components/common/ConfirmDialog.tsx`
- `src/components/common/CreateUpdateView.tsx`
- `src/components/common/EmptyState.tsx`
- `src/components/common/Loading.tsx`
- `src/components/common/PageHeader.tsx`
- `src/components/common/PaginationBar.tsx`
- `src/components/common/SearchInput.tsx`
- `src/components/common/StatCard.tsx`
- `src/components/common/StatusBadge.tsx`
- `src/components/common/WorkspaceFilterSelect.tsx`
- `src/components/common/WorkspaceMetricCard.tsx`
- `src/components/common/actions/ActionMenu.tsx`
- `src/components/common/badges/StatusBadge.tsx`
- `src/components/common/cards/SectionCard.tsx`
- `src/components/common/combobox/RemoteCombobox.tsx`
- `src/components/common/crud/ClearFiltersButton.tsx`
- `src/components/common/crud/ConfirmDialog.tsx`
- `src/components/common/crud/CreateButton.tsx`
- `src/components/common/crud/CrudActionItem.tsx`
- `src/components/common/crud/CrudActions.tsx`
- `src/components/common/crud/CrudDialog.tsx`
- `src/components/common/crud/CrudToolbar.tsx`
- `src/components/common/crud/DeleteButton.tsx`
- `src/components/common/feedback/EmptyState.tsx`
- `src/components/common/feedback/ErrorState.tsx`
- `src/components/common/feedback/LoadingSpinner.tsx`
- `src/components/common/feedback/TableSkeleton.tsx`
- `src/components/common/forms/DateInput.tsx`
- `src/components/common/forms/FormField.tsx`
- `src/components/common/forms/NumberInput.tsx`
- `src/components/common/forms/SubmitButton.tsx`
- `src/components/common/forms/TimeInput.tsx`
- `src/components/common/forms/form-field-context.tsx`
- `src/components/common/forms/form-protection.tsx`
- `src/components/common/layout/PageContainer.tsx`
- `src/components/common/layout/PageHeader.tsx`
- `src/components/common/layout/PageTitle.tsx`
- `src/components/common/select/AcademicBranchSelect.tsx`
- `src/components/common/select/AcademicYearSelect.tsx`
- `src/components/common/select/BloodGroupSelect.tsx`
- `src/components/common/select/CategorySelect.tsx`
- `src/components/common/select/ClassSelect.tsx`
- `src/components/common/select/GenderSelect.tsx`
- `src/components/common/select/HouseSelect.tsx`
- `src/components/common/select/PeriodSelect.tsx`
- `src/components/common/select/ReligionSelect.tsx`
- `src/components/common/select/SearchableStudentSelect.tsx`
- `src/components/common/select/SectionSelect.tsx`
- `src/components/common/select/StudentSelect.tsx`
- `src/components/common/select/StudentStatusSelect.tsx`
- `src/components/common/select/SubjectSelect.tsx`
- `src/components/common/select/SyllabusSelect.tsx`
- `src/components/common/select/TeacherAllocationSelect.tsx`
- `src/components/common/select/TeacherSelect.tsx`

### datagrid (8)

- `src/components/datagrid/DataGrid.tsx`
- `src/components/datagrid/DataGridColumnHeader.tsx`
- `src/components/datagrid/DataGridEmpty.tsx`
- `src/components/datagrid/DataGridFilters.tsx`
- `src/components/datagrid/DataGridLoading.tsx`
- `src/components/datagrid/DataGridPagination.tsx`
- `src/components/datagrid/DataGridSearch.tsx`
- `src/components/datagrid/DataGridToolbar.tsx`

### layout (9)

- `src/components/layout/AccountSwitchTransition.tsx`
- `src/components/layout/AppHeader.tsx`
- `src/components/layout/AppShell.tsx`
- `src/components/layout/AppSidebar.tsx`
- `src/components/layout/MobileNavigationDock.tsx`
- `src/components/layout/PersonalDashboardLayout.tsx`
- `src/components/layout/PersonalWorkspaceShortcuts.tsx`
- `src/components/layout/WorkspaceConnectionBanner.tsx`
- `src/components/layout/WorkspaceEntryTransition.tsx`

### public-site (6)

- `src/components/public-site/BrandMotion.tsx`
- `src/components/public-site/BrandShowcase.tsx`
- `src/components/public-site/BrandUpgrades.tsx`
- `src/components/public-site/InteractiveFaqExplorer.tsx`
- `src/components/public-site/LivePhoneScreens.tsx`
- `src/components/public-site/PublicSiteShell.tsx`

### pwa (3)

- `src/components/pwa/PwaControlCenter.tsx`
- `src/components/pwa/PwaRegistration.tsx`
- `src/components/pwa/ShareButton.tsx`

### self-service (6)

- `src/components/self-service/PrintReportButton.tsx`
- `src/components/self-service/SelfServiceHeader.tsx`
- `src/components/self-service/SelfServicePage.tsx`
- `src/components/self-service/StudentContextHeader.tsx`
- `src/components/self-service/StudentWorkspaceNav.tsx`
- `src/components/self-service/WorkspaceFilters.tsx`

### theme (2)

- `src/components/theme/ThemeProvider.tsx`
- `src/components/theme/ThemeToggle.tsx`

### ui (24)

- `src/components/ui/alert-dialog.tsx`
- `src/components/ui/avatar.tsx`
- `src/components/ui/badge.tsx`
- `src/components/ui/button.tsx`
- `src/components/ui/card.tsx`
- `src/components/ui/checkbox.tsx`
- `src/components/ui/command.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/ui/dropdown-menu.tsx`
- `src/components/ui/input-group.tsx`
- `src/components/ui/input.tsx`
- `src/components/ui/label.tsx`
- `src/components/ui/popover.tsx`
- `src/components/ui/radio-group.tsx`
- `src/components/ui/segmented-switch.tsx`
- `src/components/ui/select.tsx`
- `src/components/ui/separator.tsx`
- `src/components/ui/sheet.tsx`
- `src/components/ui/skeleton.tsx`
- `src/components/ui/sonner.tsx`
- `src/components/ui/switch.tsx`
- `src/components/ui/table.tsx`
- `src/components/ui/tabs.tsx`
- `src/components/ui/textarea.tsx`

## Feature UI files

### academic-years (7)

- `src/features/academic-years/columns.tsx`
- `src/features/academic-years/components/AcademicYearActions.tsx`
- `src/features/academic-years/components/AcademicYearDialog.tsx`
- `src/features/academic-years/components/AcademicYearForm.tsx`
- `src/features/academic-years/components/AcademicYearTable.tsx`
- `src/features/academic-years/components/AcademicYearToolbar.tsx`
- `src/features/academic-years/components/AddAcademicYearButton.tsx`

### admissions (20)

- `src/features/admissions/AdmissionAgeSettings.tsx`
- `src/features/admissions/AdmissionCalculator.tsx`
- `src/features/admissions/AdmissionDocumentUpload.tsx`
- `src/features/admissions/AdmissionGovernanceSetting.tsx`
- `src/features/admissions/AdmissionIntake.tsx`
- `src/features/admissions/AdmissionIntakeControls.tsx`
- `src/features/admissions/AdmissionLifecycleControls.tsx`
- `src/features/admissions/AdmissionMeritPanel.tsx`
- `src/features/admissions/AdmissionNumberSettings.tsx`
- `src/features/admissions/AdmissionPlanningEditor.tsx`
- `src/features/admissions/AdmissionReviewActions.tsx`
- `src/features/admissions/AdmissionSurface.tsx`
- `src/features/admissions/AdmissionTracker.tsx`
- `src/features/admissions/AdmissionWorkspaceUI.tsx`
- `src/features/admissions/AdmissionYearSettings.tsx`
- `src/features/admissions/AdmissionsRegister.tsx`
- `src/features/admissions/CancellationSettlement.tsx`
- `src/features/admissions/CancelledAdmissionsRegister.tsx`
- `src/features/admissions/PublicAdmissionForm.tsx`
- `src/features/admissions/PublicEnquiryForm.tsx`

### alumni (2)

- `src/features/alumni/AlumniHub.tsx`
- `src/features/alumni/AlumniSelfService.tsx`

### attendance (16)

- `src/features/attendance/columns.tsx`
- `src/features/attendance/components/AbsenteeSelectionPage.tsx`
- `src/features/attendance/components/AttendanceDashboard.tsx`
- `src/features/attendance/components/AttendanceHeader.tsx`
- `src/features/attendance/components/AttendanceHistory.tsx`
- `src/features/attendance/components/AttendancePage.tsx`
- `src/features/attendance/components/AttendanceRankingPage.tsx`
- `src/features/attendance/components/AttendanceSummary.tsx`
- `src/features/attendance/components/BulkAbsenteeMarker.tsx`
- `src/features/attendance/components/ClassAttendanceReport.tsx`
- `src/features/attendance/components/LowAttendanceReport.tsx`
- `src/features/attendance/components/MarkAttendance.tsx`
- `src/features/attendance/components/SelfServiceAttendanceCalendar.tsx`
- `src/features/attendance/components/StudentAttendanceReport.tsx`
- `src/features/attendance/components/StudentAttendanceRow.tsx`
- `src/features/attendance/components/TakeAttendanceButton.tsx`

### audiences (2)

- `src/features/audiences/AudienceSelector.tsx`
- `src/features/audiences/PublicationStatusControl.tsx`

### auth (11)

- `src/features/auth/components/AccountProvisioningPanel.tsx`
- `src/features/auth/components/AccountSecurityPanel.tsx`
- `src/features/auth/components/AccountSwitcher.tsx`
- `src/features/auth/components/AuthOrbitHero.tsx`
- `src/features/auth/components/GoogleLoginComplete.tsx`
- `src/features/auth/components/GoogleSignInIcon.tsx`
- `src/features/auth/components/OTPLogin.tsx`
- `src/features/auth/components/PremiumSignIn.tsx`
- `src/features/auth/components/SchoolSignInTransition.tsx`
- `src/features/auth/components/TenantOtpSignIn.tsx`
- `src/features/auth/components/UniversalGoogleLogin.tsx`

### automation (1)

- `src/features/automation/AutomationCenter.tsx`

### bulk (2)

- `src/features/bulk/AcademicYearRollover.tsx`
- `src/features/bulk/BulkAdminImport.tsx`

### calendar (1)

- `src/features/calendar/CalendarEventForm.tsx`

### class-subjects (1)

- `src/features/class-subjects/components/ClassSubjectsPage.tsx`

### class-teachers (1)

- `src/features/class-teachers/ClassTeacherManager.tsx`

### classes (7)

- `src/features/classes/columns.tsx`
- `src/features/classes/components/AddClassButton.tsx`
- `src/features/classes/components/ClassActions.tsx`
- `src/features/classes/components/ClassDialog.tsx`
- `src/features/classes/components/ClassForm.tsx`
- `src/features/classes/components/ClassTable.tsx`
- `src/features/classes/components/ClassToolbar.tsx`

### compliance (2)

- `src/features/compliance/ComplianceAutomationPanel.tsx`
- `src/features/compliance/ComplianceHub.tsx`

### contact-access (4)

- `src/features/contact-access/ContactAccessWorkspace.tsx`
- `src/features/contact-access/ContactChangeInbox.tsx`
- `src/features/contact-access/ContactChangeRequestForm.tsx`
- `src/features/contact-access/ContactDeliveryInbox.tsx`

### exams (21)

- `src/features/exams/components/AcademicIntelligencePanel.tsx`
- `src/features/exams/components/BulkExamMarksPage.tsx`
- `src/features/exams/components/CreateExamDialog.tsx`
- `src/features/exams/components/CreateExamScheduleDialog.tsx`
- `src/features/exams/components/EditExamScheduleDialog.tsx`
- `src/features/exams/components/ExamDetailsPage.tsx`
- `src/features/exams/components/ExamList.tsx`
- `src/features/exams/components/ExamMarksPage.tsx`
- `src/features/exams/components/ExamResultsPage.tsx`
- `src/features/exams/components/ExamStatusControl.tsx`
- `src/features/exams/components/ExamTimetablePage.tsx`
- `src/features/exams/components/FailuresPage.tsx`
- `src/features/exams/components/GradingPolicyPage.tsx`
- `src/features/exams/components/MarksEntryPage.tsx`
- `src/features/exams/components/MarksPasteDialog.tsx`
- `src/features/exams/components/ResultsAnalyticsNav.tsx`
- `src/features/exams/components/StudentReportCardPage.tsx`
- `src/features/exams/components/StudentResultDetailsPage.tsx`
- `src/features/exams/components/StudentYearlyPerformanceReport.tsx`
- `src/features/exams/components/SubjectPerformancePage.tsx`
- `src/features/exams/components/ToppersPage.tsx`

### expenses (2)

- `src/features/expenses/ExpenseForm.tsx`
- `src/features/expenses/VoidExpenseButton.tsx`

### fee-collection (3)

- `src/features/fee-collection/components/FeeCollectionHeader.tsx`
- `src/features/fee-collection/components/StudentSearchCard.tsx`
- `src/features/fee-collection/components/StudentSearchResults.tsx`

### fee-payments (5)

- `src/features/fee-payments/components/PaymentHistoryFilters.tsx`
- `src/features/fee-payments/components/PaymentHistorySummary.tsx`
- `src/features/fee-payments/components/PaymentHistoryTable.tsx`
- `src/features/fee-payments/components/VoidPaymentDialog.tsx`
- `src/features/fee-payments/containers/PaymentHistoryContainer.tsx`

### fees (23)

- `src/features/fees/columns.tsx`
- `src/features/fees/components/AddFeeCategoryButton.tsx`
- `src/features/fees/components/AddFeePlanButton.tsx`
- `src/features/fees/components/FeeAgingCard.tsx`
- `src/features/fees/components/FeeCategoryActions.tsx`
- `src/features/fees/components/FeeCategoryDialog.tsx`
- `src/features/fees/components/FeeCategoryForm.tsx`
- `src/features/fees/components/FeeCategoryTable.tsx`
- `src/features/fees/components/FeeCollectionCards.tsx`
- `src/features/fees/components/FeeDashboardContainer.tsx`
- `src/features/fees/components/FeeDashboardHeader.tsx`
- `src/features/fees/components/FeeInstallmentsDialog.tsx`
- `src/features/fees/components/FeePlanActions.tsx`
- `src/features/fees/components/FeePlanDialog.tsx`
- `src/features/fees/components/FeePlanForm.tsx`
- `src/features/fees/components/FeePlanTable.tsx`
- `src/features/fees/components/FeePlanToolbar.tsx`
- `src/features/fees/components/FeeSummaryCard.tsx`
- `src/features/fees/components/InstallmentStatusCard.tsx`
- `src/features/fees/components/ManualFeeReminderButton.tsx`
- `src/features/fees/components/PaymentModesCard.tsx`
- `src/features/fees/components/RecentPaymentsTable.tsx`
- `src/features/fees/fee-plan-columns.tsx`

### homework (8)

- `src/features/homework/columns.tsx`
- `src/features/homework/components/AddHomeworkButton.tsx`
- `src/features/homework/components/HomeworkActions.tsx`
- `src/features/homework/components/HomeworkDetails.tsx`
- `src/features/homework/components/HomeworkDialog.tsx`
- `src/features/homework/components/HomeworkForm.tsx`
- `src/features/homework/components/HomeworkStatusControl.tsx`
- `src/features/homework/components/HomeworkTable.tsx`

### leave-requests (3)

- `src/features/leave-requests/CancelLeaveRequest.tsx`
- `src/features/leave-requests/LeaveDecisionControl.tsx`
- `src/features/leave-requests/LeaveRequestForm.tsx`

### library (1)

- `src/features/library/LibraryManager.tsx`

### notifications (2)

- `src/features/notifications/AnnouncementForm.tsx`
- `src/features/notifications/NotificationMenu.tsx`

### online-payments (10)

- `src/features/online-payments/components/CashfreeReconciliationPanel.tsx`
- `src/features/online-payments/components/DirectUpiDialog.tsx`
- `src/features/online-payments/components/DirectUpiSettingsCard.tsx`
- `src/features/online-payments/components/DirectUpiVerificationTable.tsx`
- `src/features/online-payments/components/OnlineFeeCheckout.tsx`
- `src/features/online-payments/components/PaymentStatusCard.tsx`
- `src/features/online-payments/components/PublicCashfreeCheckout.tsx`
- `src/features/online-payments/components/PublicPaymentStatus.tsx`
- `src/features/online-payments/components/StaffCashfreeQrDialog.tsx`
- `src/features/online-payments/components/StudentCashfreeQrDialog.tsx`

### operations (12)

- `src/features/operations/HealthManager.tsx`
- `src/features/operations/InventoryManager.tsx`
- `src/features/operations/MaintenanceManager.tsx`
- `src/features/operations/ManagementAnalytics.tsx`
- `src/features/operations/OperationsManager.tsx`
- `src/features/operations/OperationsModulePage.tsx`
- `src/features/operations/PickupManager.tsx`
- `src/features/operations/StaffAttendanceCards.tsx`
- `src/features/operations/StaffAttendanceReport.tsx`
- `src/features/operations/StaffOperationsManager.tsx`
- `src/features/operations/VisitorManager.tsx`
- `src/features/operations/shared.tsx`

### parent-teacher (1)

- `src/features/parent-teacher/ParentTeacherInbox.tsx`

### periods (7)

- `src/features/periods/columns.tsx`
- `src/features/periods/components/AddPeriodButton.tsx`
- `src/features/periods/components/PeriodActions.tsx`
- `src/features/periods/components/PeriodDialog.tsx`
- `src/features/periods/components/PeriodForm.tsx`
- `src/features/periods/components/PeriodTable.tsx`
- `src/features/periods/components/PeriodToolbar.tsx`

### privacy (12)

- `src/features/privacy/ContactInventoryPanel.tsx`
- `src/features/privacy/ContactMigrationPanel.tsx`
- `src/features/privacy/DataRetentionPanel.tsx`
- `src/features/privacy/MigrationReadinessPanel.tsx`
- `src/features/privacy/ModuleContactPreviewPanel.tsx`
- `src/features/privacy/ParentRegistrationPage.tsx`
- `src/features/privacy/PrivacyAssurancePanel.tsx`
- `src/features/privacy/PrivacyRolloutPanel.tsx`
- `src/features/privacy/PrivacySecurityCenter.tsx`
- `src/features/privacy/StudentContactVaultCard.tsx`
- `src/features/privacy/VaultActivationPanel.tsx`
- `src/features/privacy/VaultKeyRotationPanel.tsx`

### reports (12)

- `src/features/reports/AnalyticsSettingsPanel.tsx`
- `src/features/reports/AnalyticsTabsShell.tsx`
- `src/features/reports/DecisionIntelligencePanel.tsx`
- `src/features/reports/FeeTermHistory.tsx`
- `src/features/reports/MultiYearPanel.tsx`
- `src/features/reports/OperationalIntelligencePanel.tsx`
- `src/features/reports/ReportExportButton.tsx`
- `src/features/reports/ReportExportCenter.tsx`
- `src/features/reports/ReportExportHistory.tsx`
- `src/features/reports/ReportPageActions.tsx`
- `src/features/reports/ReportsFilters.tsx`
- `src/features/reports/StudentJourneyPanel.tsx`

### school-assistant (1)

- `src/features/school-assistant/SchoolAssistantPanel.tsx`

### schools (2)

- `src/features/schools/SchoolAdministration.tsx`
- `src/features/schools/SchoolRouteAccessManager.tsx`

### search (1)

- `src/features/search/GlobalSearch.tsx`

### sections (7)

- `src/features/sections/columns.tsx`
- `src/features/sections/components/AddSectionButton.tsx`
- `src/features/sections/components/SectionActions.tsx`
- `src/features/sections/components/SectionDialog.tsx`
- `src/features/sections/components/SectionForm.tsx`
- `src/features/sections/components/SectionTable.tsx`
- `src/features/sections/components/SectionToolbar.tsx`

### settings (5)

- `src/features/settings/AccountSettingsPage.tsx`
- `src/features/settings/ManagedProfileImageUploader.tsx`
- `src/features/settings/PendingProfileImageApprovals.tsx`
- `src/features/settings/ProfileImageUploader.tsx`
- `src/features/settings/StaffEmailVerification.tsx`

### strategic-workflows (3)

- `src/features/strategic-workflows/EarlyWarningScanButton.tsx`
- `src/features/strategic-workflows/StrategicWorkflowForm.tsx`
- `src/features/strategic-workflows/StrategicWorkflowUpdateForm.tsx`

### student-enrollments (9)

- `src/features/student-enrollments/columns.tsx`
- `src/features/student-enrollments/components/AddStudentEnrollmentButton.tsx`
- `src/features/student-enrollments/components/PromotionFileImport.tsx`
- `src/features/student-enrollments/components/StudentEnrollmentActions.tsx`
- `src/features/student-enrollments/components/StudentEnrollmentDialog.tsx`
- `src/features/student-enrollments/components/StudentEnrollmentForm.tsx`
- `src/features/student-enrollments/components/StudentEnrollmentTable.tsx`
- `src/features/student-enrollments/components/StudentEnrollmentToolbar.tsx`
- `src/features/student-enrollments/hooks/useStudentEnrollmentTable.tsx`

### student-fees (14)

- `src/features/student-fees/components/ConcessionDialog.tsx`
- `src/features/student-fees/components/FeeCollectionContainer.tsx`
- `src/features/student-fees/components/FeeReceipt.tsx`
- `src/features/student-fees/components/FeeTermsCard.tsx`
- `src/features/student-fees/components/OutstandingFeesContainer.tsx`
- `src/features/student-fees/components/OutstandingFeesSearch.tsx`
- `src/features/student-fees/components/OutstandingFeesSummary.tsx`
- `src/features/student-fees/components/OutstandingFeesTable.tsx`
- `src/features/student-fees/components/PendingFeesPage.tsx`
- `src/features/student-fees/components/PendingFeesTable.tsx`
- `src/features/student-fees/components/RecordFeePaymentDialog.tsx`
- `src/features/student-fees/components/SelectedStudentCard.tsx`
- `src/features/student-fees/components/StudentFeeLedger.tsx`
- `src/features/student-fees/components/StudentFeeSearch.tsx`

### student-follow-ups (3)

- `src/features/student-follow-ups/components/StudentFollowUpLink.tsx`
- `src/features/student-follow-ups/components/StudentFollowUpsPage.tsx`
- `src/features/student-follow-ups/components/TeacherFollowUpsPanel.tsx`

### students (31)

- `src/features/students/columns.tsx`
- `src/features/students/components/AddStudentButton.tsx`
- `src/features/students/components/StudentActions.tsx`
- `src/features/students/components/StudentClassReport.tsx`
- `src/features/students/components/StudentDialog.tsx`
- `src/features/students/components/StudentDirectorySummary.tsx`
- `src/features/students/components/StudentForm.tsx`
- `src/features/students/components/StudentStatusDialog.tsx`
- `src/features/students/components/StudentTable.tsx`
- `src/features/students/components/StudentToolbar.tsx`
- `src/features/students/components/certificates/CancelCertificateButton.tsx`
- `src/features/students/components/certificates/CertificateIssueActions.tsx`
- `src/features/students/components/certificates/CertificateRegisterFilters.tsx`
- `src/features/students/components/certificates/CertificateSettingsForm.tsx`
- `src/features/students/components/id-cards/IdCardFilters.tsx`
- `src/features/students/components/id-cards/StudentIdCard.tsx`
- `src/features/students/components/profile/ConfidentialStudentCare.tsx`
- `src/features/students/components/profile/PrintDocumentButton.tsx`
- `src/features/students/components/profile/StudentActivityTab.tsx`
- `src/features/students/components/profile/StudentAttendanceTab.tsx`
- `src/features/students/components/profile/StudentDecisionPanel.tsx`
- `src/features/students/components/profile/StudentDetailsTab.tsx`
- `src/features/students/components/profile/StudentDocumentsTab.tsx`
- `src/features/students/components/profile/StudentEnrollmentTab.tsx`
- `src/features/students/components/profile/StudentFeeTab.tsx`
- `src/features/students/components/profile/StudentOverallReport.tsx`
- `src/features/students/components/profile/StudentOverviewTab.tsx`
- `src/features/students/components/profile/StudentParents.tsx`
- `src/features/students/components/profile/StudentProfile.tsx`
- `src/features/students/components/profile/StudentProfileHeader.tsx`
- `src/features/students/components/profile/StudentResultsTab.tsx`

### subjects (7)

- `src/features/subjects/columns.tsx`
- `src/features/subjects/components/AddSubjectButton.tsx`
- `src/features/subjects/components/SubjectActions.tsx`
- `src/features/subjects/components/SubjectDialog.tsx`
- `src/features/subjects/components/SubjectForm.tsx`
- `src/features/subjects/components/SubjectTable.tsx`
- `src/features/subjects/components/SubjectToolbar.tsx`

### teacher-allocations (7)

- `src/features/teacher-allocations/columns.tsx`
- `src/features/teacher-allocations/components/AddTeacherAllocationButton.tsx`
- `src/features/teacher-allocations/components/TeacherAllocationActions.tsx`
- `src/features/teacher-allocations/components/TeacherAllocationDialog.tsx`
- `src/features/teacher-allocations/components/TeacherAllocationForm.tsx`
- `src/features/teacher-allocations/components/TeacherAllocationTable.tsx`
- `src/features/teacher-allocations/components/TeacherAllocationToolbar.tsx`

### teachers (8)

- `src/features/teachers/columns.tsx`
- `src/features/teachers/components/AddTeacherButton.tsx`
- `src/features/teachers/components/TeacherActions.tsx`
- `src/features/teachers/components/TeacherDialog.tsx`
- `src/features/teachers/components/TeacherForm.tsx`
- `src/features/teachers/components/TeacherTable.tsx`
- `src/features/teachers/components/TeacherToolbar.tsx`
- `src/features/teachers/components/profile/TeacherProfile.tsx`

### timetable (16)

- `src/features/timetable/columns.tsx`
- `src/features/timetable/components/AddTimetableButton.tsx`
- `src/features/timetable/components/ClassTimetable.tsx`
- `src/features/timetable/components/ClassTimetableContainer.tsx`
- `src/features/timetable/components/DailyTimetableContainer.tsx`
- `src/features/timetable/components/TeacherTimetable.tsx`
- `src/features/timetable/components/TeacherTimetableContainer.tsx`
- `src/features/timetable/components/TimetableActions.tsx`
- `src/features/timetable/components/TimetableCell.tsx`
- `src/features/timetable/components/TimetableDialog.tsx`
- `src/features/timetable/components/TimetableFilters.tsx`
- `src/features/timetable/components/TimetableForm.tsx`
- `src/features/timetable/components/TimetableGrid.tsx`
- `src/features/timetable/components/TimetableTable.tsx`
- `src/features/timetable/components/TimetableToolbar.tsx`
- `src/features/timetable/generator/TimetableGenerator.tsx`

### transport (1)

- `src/features/transport/TransportManager.tsx`

### unified-operations (1)

- `src/features/unified-operations/UnifiedOperationsPanel.tsx`

### user-guide (1)

- `src/features/user-guide/RoleUserGuide.tsx`

### users (3)

- `src/features/users/StaffAccessHealth.tsx`
- `src/features/users/StaffAccountActions.tsx`
- `src/features/users/StaffUsersDirectory.tsx`

### whatsapp (3)

- `src/features/whatsapp/RetryCampaignButton.tsx`
- `src/features/whatsapp/SendCampaignButton.tsx`
- `src/features/whatsapp/WhatsappCampaignForm.tsx`
