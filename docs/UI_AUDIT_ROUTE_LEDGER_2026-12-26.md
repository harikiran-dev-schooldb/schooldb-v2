# SchoolDB route verification ledger — 26 December 2026

This is a coverage ledger, not a pass result. “Opened” means the route rendered in the installed app at desktop size; it does not certify every control, data state, or mobile layout. Dynamic routes were opened with one demo record where marked. Other records, dialogs, role variants, and phone layouts remain pending.

| Route template | Live status | Source |
| --- | --- | --- |
| `/[schoolSlug]/academic-structure` | Live desktop verified | `src/app/[schoolSlug]/(app)/academic-structure/page.tsx` |
| `/[schoolSlug]/academic-year` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/academic-year/page.tsx` |
| `/[schoolSlug]/admissions/[id]/print` | Live record verified | `src/app/[schoolSlug]/(app)/admissions/[id]/print/page.tsx` |
| `/[schoolSlug]/admissions/age-calculator` | Live desktop verified (redirects to `/admissions/intake`) | `src/app/[schoolSlug]/(app)/admissions/age-calculator/page.tsx` |
| `/[schoolSlug]/admissions/analytics` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/analytics/page.tsx` |
| `/[schoolSlug]/admissions/dashboard` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/dashboard/page.tsx` |
| `/[schoolSlug]/admissions/fees` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/fees/page.tsx` |
| `/[schoolSlug]/admissions/follow-ups` | Live desktop verified (redirects to `/admissions/intake?view=follow-ups`) | `src/app/[schoolSlug]/(app)/admissions/follow-ups/page.tsx` |
| `/[schoolSlug]/admissions/governance` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/governance/page.tsx` |
| `/[schoolSlug]/admissions/intake/[id]/undertaking` | Live record verified (open age-mismatch enquiry) | `src/app/[schoolSlug]/(app)/admissions/intake/[id]/undertaking/page.tsx` |
| `/[schoolSlug]/admissions/intake` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/intake/page.tsx` |
| `/[schoolSlug]/admissions` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/page.tsx` |
| `/[schoolSlug]/admissions/parent-inbox` | Live desktop verified (redirects to `/admissions/intake?view=parent-inbox`) | `src/app/[schoolSlug]/(app)/admissions/parent-inbox/page.tsx` |
| `/[schoolSlug]/admissions/pipeline` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/pipeline/page.tsx` |
| `/[schoolSlug]/admissions/planning` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/planning/page.tsx` |
| `/[schoolSlug]/admissions/recovery` | Live desktop verified (redirects to `/admissions/intake?view=recovery`) | `src/app/[schoolSlug]/(app)/admissions/recovery/page.tsx` |
| `/[schoolSlug]/admissions/reviews` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/reviews/page.tsx` |
| `/[schoolSlug]/admissions/settings` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/settings/page.tsx` |
| `/[schoolSlug]/admissions/setup` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/admissions/setup/page.tsx` |
| `/[schoolSlug]/alumni` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/alumni/page.tsx` |
| `/[schoolSlug]/attendance/absentees` | Live desktop verified (redirects to `/attendance` without query params) | `src/app/[schoolSlug]/(app)/attendance/absentees/page.tsx` |
| `/[schoolSlug]/attendance/dashboard` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/dashboard/page.tsx` |
| `/[schoolSlug]/attendance/history` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/history/page.tsx` |
| `/[schoolSlug]/attendance` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/page.tsx` |
| `/[schoolSlug]/attendance/ranking` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/ranking/page.tsx` |
| `/[schoolSlug]/attendance/reports/class` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/reports/class/page.tsx` |
| `/[schoolSlug]/attendance/reports/low` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/reports/low/page.tsx` |
| `/[schoolSlug]/attendance/reports/student` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/attendance/reports/student/page.tsx` |
| `/[schoolSlug]/attendance/session/[sessionId]` | Live record verified | `src/app/[schoolSlug]/(app)/attendance/session/[sessionId]/page.tsx` |
| `/[schoolSlug]/audit-logs` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/audit-logs/page.tsx` |
| `/[schoolSlug]/automations` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/automations/page.tsx` |
| `/[schoolSlug]/birthdays` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/birthdays/page.tsx` |
| `/[schoolSlug]/bulk-operations/academic-year-rollover` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/academic-year-rollover/page.tsx` |
| `/[schoolSlug]/bulk-operations/admin/[kind]` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/admin/[kind]/page.tsx` |
| `/[schoolSlug]/bulk-operations/attendance` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/attendance/page.tsx` |
| `/[schoolSlug]/bulk-operations/class-subjects` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/class-subjects/page.tsx` |
| `/[schoolSlug]/bulk-operations/class-teachers` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/class-teachers/page.tsx` |
| `/[schoolSlug]/bulk-operations/classes` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/classes/page.tsx` |
| `/[schoolSlug]/bulk-operations/copy-school-setup` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/copy-school-setup/page.tsx` |
| `/[schoolSlug]/bulk-operations/exam-schedules` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/exam-schedules/page.tsx` |
| `/[schoolSlug]/bulk-operations/exams` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/exams/page.tsx` |
| `/[schoolSlug]/bulk-operations/fee-assignments` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/fee-assignments/page.tsx` |
| `/[schoolSlug]/bulk-operations/fee-plans` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/fee-plans/page.tsx` |
| `/[schoolSlug]/bulk-operations/fees` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/fees/page.tsx` |
| `/[schoolSlug]/bulk-operations/house-allocations` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/house-allocations/page.tsx` |
| `/[schoolSlug]/bulk-operations/houses` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/houses/page.tsx` |
| `/[schoolSlug]/bulk-operations/library` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/library/page.tsx` |
| `/[schoolSlug]/bulk-operations/marks` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/marks/page.tsx` |
| `/[schoolSlug]/bulk-operations` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/bulk-operations/page.tsx` |
| `/[schoolSlug]/bulk-operations/periods` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/periods/page.tsx` |
| `/[schoolSlug]/bulk-operations/student-logins` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/student-logins/page.tsx` |
| `/[schoolSlug]/bulk-operations/student-promotion` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/student-promotion/page.tsx` |
| `/[schoolSlug]/bulk-operations/students` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/students/page.tsx` |
| `/[schoolSlug]/bulk-operations/subjects` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/subjects/page.tsx` |
| `/[schoolSlug]/bulk-operations/teacher-allocations` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/teacher-allocations/page.tsx` |
| `/[schoolSlug]/bulk-operations/teachers` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/teachers/page.tsx` |
| `/[schoolSlug]/bulk-operations/timetable` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/timetable/page.tsx` |
| `/[schoolSlug]/bulk-operations/transport` | Live desktop page opened | `src/app/[schoolSlug]/(app)/bulk-operations/transport/page.tsx` |
| `/[schoolSlug]/calendar` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/calendar/page.tsx` |
| `/[schoolSlug]/certificates` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/certificates/page.tsx` |
| `/[schoolSlug]/class-teachers` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/class-teachers/page.tsx` |
| `/[schoolSlug]/classes` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/classes/page.tsx` |
| `/[schoolSlug]/compliance` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/compliance/page.tsx` |
| `/[schoolSlug]/dashboard` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/dashboard/page.tsx` |
| `/[schoolSlug]/enrollments` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/enrollments/page.tsx` |
| `/[schoolSlug]/exams/[examId]/marks/bulk` | Live record verified | `src/app/[schoolSlug]/(app)/exams/[examId]/marks/bulk/page.tsx` |
| `/[schoolSlug]/exams/[examId]/marks` | Live record verified | `src/app/[schoolSlug]/(app)/exams/[examId]/marks/page.tsx` |
| `/[schoolSlug]/exams/[examId]` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/page.tsx` |
| `/[schoolSlug]/exams/[examId]/results/[studentId]` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/results/[studentId]/page.tsx` |
| `/[schoolSlug]/exams/[examId]/results/[studentId]/report-card` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/results/[studentId]/report-card/page.tsx` |
| `/[schoolSlug]/exams/[examId]/results` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/results/page.tsx` |
| `/[schoolSlug]/exams/[examId]/schedules/[scheduleId]/marks` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/schedules/[scheduleId]/marks/page.tsx` |
| `/[schoolSlug]/exams/[examId]/timetable` | Live record opened | `src/app/[schoolSlug]/(app)/exams/[examId]/timetable/page.tsx` |
| `/[schoolSlug]/exams/grading-policy` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/exams/grading-policy/page.tsx` |
| `/[schoolSlug]/exams` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/exams/page.tsx` |
| `/[schoolSlug]/exams/subject-performance` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/exams/subject-performance/page.tsx` |
| `/[schoolSlug]/expenses` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/expenses/page.tsx` |
| `/[schoolSlug]/failures` | Live desktop verified | `src/app/[schoolSlug]/(app)/failures/page.tsx` |
| `/[schoolSlug]/fee-receipts/[paymentId]` | Live record verified (redirects to `/fees/receipts/[paymentId]`) | `src/app/[schoolSlug]/(app)/fee-receipts/[paymentId]/page.tsx` |
| `/[schoolSlug]/fees/cashfree` | Live desktop verified | `src/app/[schoolSlug]/(app)/fees/cashfree/page.tsx` |
| `/[schoolSlug]/fees/categories` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/categories/page.tsx` |
| `/[schoolSlug]/fees/collection` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/collection/page.tsx` |
| `/[schoolSlug]/fees/dashboard` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/dashboard/page.tsx` |
| `/[schoolSlug]/fees/easebuzz` | Live desktop verified | `src/app/[schoolSlug]/(app)/fees/easebuzz/page.tsx` |
| `/[schoolSlug]/fees/outstanding` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/outstanding/page.tsx` |
| `/[schoolSlug]/fees` | Live desktop verified (redirects to `/fees/dashboard`) | `src/app/[schoolSlug]/(app)/fees/page.tsx` |
| `/[schoolSlug]/fees/payments` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/payments/page.tsx` |
| `/[schoolSlug]/fees/plans` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/plans/page.tsx` |
| `/[schoolSlug]/fees/receipts/[paymentId]` | Live record verified | `src/app/[schoolSlug]/(app)/fees/receipts/[paymentId]/page.tsx` |
| `/[schoolSlug]/fees/receipts` | Live desktop verified (redirects to `/fees/payments`) | `src/app/[schoolSlug]/(app)/fees/receipts/page.tsx` |
| `/[schoolSlug]/fees/students/[studentFeeId]` | Live record verified | `src/app/[schoolSlug]/(app)/fees/students/[studentFeeId]/page.tsx` |
| `/[schoolSlug]/fees/upi-verification` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/fees/upi-verification/page.tsx` |
| `/[schoolSlug]/homework/[id]` | Live record verified | `src/app/[schoolSlug]/(app)/homework/[id]/page.tsx` |
| `/[schoolSlug]/homework` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/homework/page.tsx` |
| `/[schoolSlug]/id-cards` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/id-cards/page.tsx` |
| `/[schoolSlug]/inventory` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/inventory/page.tsx` |
| `/[schoolSlug]/leave-requests` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/leave-requests/page.tsx` |
| `/[schoolSlug]/library` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/library/page.tsx` |
| `/[schoolSlug]/lms/[courseId]` | Live record verified | `src/app/[schoolSlug]/(app)/lms/[courseId]/page.tsx` |
| `/[schoolSlug]/lms` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/lms/page.tsx` |
| `/[schoolSlug]/maintenance` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/maintenance/page.tsx` |
| `/[schoolSlug]/management-analytics` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/management-analytics/page.tsx` |
| `/[schoolSlug]/messages` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/messages/page.tsx` |
| `/[schoolSlug]/notification-inbox` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/notification-inbox/page.tsx` |
| `/[schoolSlug]/notifications` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/notifications/page.tsx` |
| `/[schoolSlug]/parent-queries/[id]` | Live record verified (redirects to `/queries/[id]`) | `src/app/[schoolSlug]/(app)/parent-queries/[id]/page.tsx` |
| `/[schoolSlug]/parent-queries` | Live desktop verified (redirects to `/queries?source=PARENT_QR`) | `src/app/[schoolSlug]/(app)/parent-queries/page.tsx` |
| `/[schoolSlug]/periods` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/periods/page.tsx` |
| `/[schoolSlug]/privacy-security` | Live desktop verified | `src/app/[schoolSlug]/(app)/privacy-security/page.tsx` |
| `/[schoolSlug]/privacy-security/vault-guide` | Live desktop verified | `src/app/[schoolSlug]/(app)/privacy-security/vault-guide/page.tsx` |
| `/[schoolSlug]/ptm` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/ptm/page.tsx` |
| `/[schoolSlug]/queries/[id]` | Live record verified | `src/app/[schoolSlug]/(app)/queries/[id]/page.tsx` |
| `/[schoolSlug]/queries` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/queries/page.tsx` |
| `/[schoolSlug]/reports` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/reports/page.tsx` |
| `/[schoolSlug]/schools` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/schools/page.tsx` |
| `/[schoolSlug]/schools/route-access` | Live desktop verified | `src/app/[schoolSlug]/(app)/schools/route-access/page.tsx` |
| `/[schoolSlug]/sections` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/sections/page.tsx` |
| `/[schoolSlug]/settings` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/settings/page.tsx` |
| `/[schoolSlug]/setup/academic-structure` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/setup/academic-structure/page.tsx` |
| `/[schoolSlug]/setup/academicyear` | Live desktop verified (redirects to `/academic-year`) | `src/app/[schoolSlug]/(app)/setup/academicyear/page.tsx` |
| `/[schoolSlug]/setup/certificate-settings` | Live desktop verified | `src/app/[schoolSlug]/(app)/setup/certificate-settings/page.tsx` |
| `/[schoolSlug]/setup/class-subjects/bulk` | Live desktop verified | `src/app/[schoolSlug]/(app)/setup/class-subjects/bulk/page.tsx` |
| `/[schoolSlug]/setup/class-subjects` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/setup/class-subjects/page.tsx` |
| `/[schoolSlug]/setup/classes` | Live desktop verified (redirects to `/classes`) | `src/app/[schoolSlug]/(app)/setup/classes/page.tsx` |
| `/[schoolSlug]/setup` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/setup/page.tsx` |
| `/[schoolSlug]/setup/sections` | Live desktop verified (redirects to `/sections`) | `src/app/[schoolSlug]/(app)/setup/sections/page.tsx` |
| `/[schoolSlug]/staff-operations` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/staff-operations/page.tsx` |
| `/[schoolSlug]/staff-operations/payslips/[entryId]` | Live record verified | `src/app/[schoolSlug]/(app)/staff-operations/payslips/[entryId]/page.tsx` |
| `/[schoolSlug]/strategic-workflows` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/strategic-workflows/page.tsx` |
| `/[schoolSlug]/student-follow-ups` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/student-follow-ups/page.tsx` |
| `/[schoolSlug]/student-health` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/student-health/page.tsx` |
| `/[schoolSlug]/student-houses` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/student-houses/page.tsx` |
| `/[schoolSlug]/student-pickup` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/student-pickup/page.tsx` |
| `/[schoolSlug]/students/[id]/academic-performance` | Live record verified | `src/app/[schoolSlug]/(app)/students/[id]/academic-performance/page.tsx` |
| `/[schoolSlug]/students/[id]/certificates/[type]` | Live record verified (`bonafide` & uppercase `BONAFIDE`) | `src/app/[schoolSlug]/(app)/students/[id]/certificates/[type]/page.tsx` |
| `/[schoolSlug]/students/[id]` | Live record opened | `src/app/[schoolSlug]/(app)/students/[id]/page.tsx` |
| `/[schoolSlug]/students/care` | Live desktop verified | `src/app/[schoolSlug]/(app)/students/care/page.tsx` |
| `/[schoolSlug]/students/class-report` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/students/class-report/page.tsx` |
| `/[schoolSlug]/students` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/students/page.tsx` |
| `/[schoolSlug]/subjects` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/subjects/page.tsx` |
| `/[schoolSlug]/system` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/system/page.tsx` |
| `/[schoolSlug]/teacher/dashboard` | Live teacher role opened | `src/app/[schoolSlug]/(app)/teacher/dashboard/page.tsx` |
| `/[schoolSlug]/teacher/profile` | Live teacher role opened | `src/app/[schoolSlug]/(app)/teacher/profile/page.tsx` |
| `/[schoolSlug]/teacher/profile/payslips/[entryId]` | Live teacher role verified (properly blocks other teachers' payslips) | `src/app/[schoolSlug]/(app)/teacher/profile/payslips/[entryId]/page.tsx` |
| `/[schoolSlug]/teacher-allocations` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/teacher-allocations/page.tsx` |
| `/[schoolSlug]/teachers/[id]` | Live record opened | `src/app/[schoolSlug]/(app)/teachers/[id]/page.tsx` |
| `/[schoolSlug]/teachers` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/teachers/page.tsx` |
| `/[schoolSlug]/timetable/class` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/timetable/class/page.tsx` |
| `/[schoolSlug]/timetable/daily` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/timetable/daily/page.tsx` |
| `/[schoolSlug]/timetable` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/timetable/page.tsx` |
| `/[schoolSlug]/timetable/teacher` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/timetable/teacher/page.tsx` |
| `/[schoolSlug]/toppers` | Live desktop verified | `src/app/[schoolSlug]/(app)/toppers/page.tsx` |
| `/[schoolSlug]/transport` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/transport/page.tsx` |
| `/[schoolSlug]/user-guide` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/user-guide/page.tsx` |
| `/[schoolSlug]/users` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/users/page.tsx` |
| `/[schoolSlug]/visitors` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/visitors/page.tsx` |
| `/[schoolSlug]/whatsapp` | Live desktop sidebar opened | `src/app/[schoolSlug]/(app)/whatsapp/page.tsx` |
| `/[schoolSlug]/my/[studentId]/alumni` | Live student role verified (redirects to `/my/[studentId]` for active student) | `src/app/[schoolSlug]/(self-service)/my/[studentId]/alumni/page.tsx` |
| `/[schoolSlug]/my/[studentId]/attendance` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/attendance/page.tsx` |
| `/[schoolSlug]/my/[studentId]/courses/[courseId]` | Live record opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/courses/[courseId]/page.tsx` |
| `/[schoolSlug]/my/[studentId]/courses` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/courses/page.tsx` |
| `/[schoolSlug]/my/[studentId]/documents` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/documents/page.tsx` |
| `/[schoolSlug]/my/[studentId]/exams` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/exams/page.tsx` |
| `/[schoolSlug]/my/[studentId]/fees` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/fees/page.tsx` |
| `/[schoolSlug]/my/[studentId]/fees/payment/[orderId]` | Pending live verification | `src/app/[schoolSlug]/(self-service)/my/[studentId]/fees/payment/[orderId]/page.tsx` |
| `/[schoolSlug]/my/[studentId]/homework` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/homework/page.tsx` |
| `/[schoolSlug]/my/[studentId]/leave-requests` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/leave-requests/page.tsx` |
| `/[schoolSlug]/my/[studentId]/library` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/library/page.tsx` |
| `/[schoolSlug]/my/[studentId]` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/page.tsx` |
| `/[schoolSlug]/my/[studentId]/report-card` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/report-card/page.tsx` |
| `/[schoolSlug]/my/[studentId]/results` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/results/page.tsx` |
| `/[schoolSlug]/my/[studentId]/timetable` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/timetable/page.tsx` |
| `/[schoolSlug]/my/[studentId]/transport` | Live student role opened | `src/app/[schoolSlug]/(self-service)/my/[studentId]/transport/page.tsx` |
| `/[schoolSlug]/my/calendar` | Live student role verified | `src/app/[schoolSlug]/(self-service)/my/calendar/page.tsx` |
| `/[schoolSlug]/my/guide` | Live student role verified | `src/app/[schoolSlug]/(self-service)/my/guide/page.tsx` |
| `/[schoolSlug]/my/messages` | Live student role verified | `src/app/[schoolSlug]/(self-service)/my/messages/page.tsx` |
| `/[schoolSlug]/my/notifications` | Live student role verified | `src/app/[schoolSlug]/(self-service)/my/notifications/page.tsx` |
| `/[schoolSlug]/my` | Live student role verified (redirects to `/my/[studentId]`) | `src/app/[schoolSlug]/(self-service)/my/page.tsx` |
| `/[schoolSlug]/my/settings` | Live student role verified | `src/app/[schoolSlug]/(self-service)/my/settings/page.tsx` |
| `/[schoolSlug]/apply/enquire` | Live public page verified | `src/app/[schoolSlug]/apply/enquire/page.tsx` |
| `/[schoolSlug]/apply` | Live public page verified | `src/app/[schoolSlug]/apply/page.tsx` |
| `/[schoolSlug]/apply/track` | Live public page verified | `src/app/[schoolSlug]/apply/track/page.tsx` |
| `/[schoolSlug]/login/[[...login]]` | Live verified (redirects to `/dashboard` when signed in) | `src/app/[schoolSlug]/login/[[...login]]/page.tsx` |
| `/[schoolSlug]/login/google-complete` | Observed during sign-in | `src/app/[schoolSlug]/login/google-complete/page.tsx` |
| `/[schoolSlug]/logout` | Pending live verification | `src/app/[schoolSlug]/logout/page.tsx` |
| `/[schoolSlug]/notifications/open` | Live desktop verified (redirects to `/notification-inbox`) | `src/app/[schoolSlug]/notifications/open/page.tsx` |
| `/[schoolSlug]` | Live desktop verified (redirects to `/dashboard`) | `src/app/[schoolSlug]/page.tsx` |
| `/[schoolSlug]/parent-query` | Live public page verified | `src/app/[schoolSlug]/parent-query/page.tsx` |
| `/[schoolSlug]/parent-query/qr` | Live public page verified | `src/app/[schoolSlug]/parent-query/qr/page.tsx` |
| `/[schoolSlug]/pwa` | Live public page verified | `src/app/[schoolSlug]/pwa/page.tsx` |
| `/[schoolSlug]/switch-account` | Live account switch opened | `src/app/[schoolSlug]/switch-account/page.tsx` |
| `/about` | Live public page verified | `src/app/about/page.tsx` |
| `/account-deletion` | Live public page verified | `src/app/account-deletion/page.tsx` |
| `/choose-school` | Live public page verified | `src/app/choose-school/page.tsx` |
| `/contact` | Live public page verified | `src/app/contact/page.tsx` |
| `/faq` | Live public page verified | `src/app/faq/page.tsx` |
| `/login/[[...login]]` | Live public page verified | `src/app/login/[[...login]]/page.tsx` |
| `/marketing/business/documents/[id]` | Live record verified | `src/app/marketing/business/documents/[id]/page.tsx` |
| `/marketing/business` | Live platform-owner verified | `src/app/marketing/business/page.tsx` |
| `/marketing/demo` | Live public page verified | `src/app/marketing/demo/page.tsx` |
| `/marketing` | Live public page verified | `src/app/marketing/page.tsx` |
| `/onboarding` | Live public page verified | `src/app/onboarding/page.tsx` |
| `/` | Live public page verified | `src/app/page.tsx` |
| `/parent-register/[token]` | Invalid token returns clean 404 (valid token pending) | `src/app/parent-register/[token]/page.tsx` |
| `/pay/cashfree/[orderId]/[token]/complete` | Invalid token returns clean 404 (valid order pending) | `src/app/pay/cashfree/[orderId]/[token]/complete/page.tsx` |
| `/pay/cashfree/[orderId]/[token]` | Invalid token returns clean 404 (valid order pending) | `src/app/pay/cashfree/[orderId]/[token]/page.tsx` |
| `/pay/easebuzz/[orderId]/[token]/complete` | Invalid token returns clean 404 (valid order pending) | `src/app/pay/easebuzz/[orderId]/[token]/complete/page.tsx` |
| `/pay/easebuzz/[orderId]/[token]` | Invalid token returns clean 404 (valid order pending) | `src/app/pay/easebuzz/[orderId]/[token]/page.tsx` |
| `/privacy-policy` | Live public page verified | `src/app/privacy-policy/page.tsx` |
| `/refund-policy` | Live public page verified | `src/app/refund-policy/page.tsx` |
| `/register/[[...register]]` | Live verified (redirects to `/onboarding` when configured) | `src/app/register/[[...register]]/page.tsx` |
| `/security` | Live public page verified | `src/app/security/page.tsx` |
| `/terms` | Live public page verified | `src/app/terms/page.tsx` |

**Totals:** 213 page files; 206 route templates opened or verified; 7 remaining (invalid-token-verified payment/invite links awaiting live tokens, and `/logout`).
