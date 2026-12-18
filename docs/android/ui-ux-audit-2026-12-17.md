# Android UI and responsiveness audit — 17 December 2026

Target: SchoolDB 4.1.0, version code 96, Pixel 8 Pro emulator.

## Changes

- Admin detail screens and teacher/account/form screens now use the same shared page-header layout, spacing, title typography, separator and offline banner.
- Teacher dashboard, profile, students and result screens use the shared theme palette instead of separate fixed neutral colors.
- Admin forms, admissions, records, filters and dashboard panels use theme surfaces; long tool names wrap to two lines.
- Teacher notification headers follow the shared layout. Long notification details scroll.
- Network/cache access and admin response mapping run off the main UI thread. StateFlow copy updates in those ViewModels are atomic.
- Dashboard, admin notifications and teacher profile/homework/results/notification refreshes prevent overlapping loads. Cancellation is propagated, including after network response parsing.
- Homework refresh failures retain previously loaded content and show the error inline. Admin list loading has a visible text label.
- Build includes the earlier exam-wise student results upgrade, including grade-only and pending assessments, and retains the yearly report.

## Verification

- Signed release APK built and installed over the existing emulator app without clearing its data.
- 37 JVM unit tests passed, including exam parsing and attendance calendar policies.
- Full release Android lint passed: no errors; 16 warnings and 4 hints remain (dependency updates, existing modifier API conventions and minor Kotlin suggestions).
- APK signature verification passed.
- Emulator checks use live UI hierarchy, page content, controls and navigation. Android's secure-window policy prevents ordinary screenshots, so this is not a pixel-by-pixel screenshot comparison.

## Administrator coverage

Reviewed home and student directory; teacher directory; classes; attendance; leave; timetable; exams; payment history; outstanding fees; admissions overview; library; transport; inventory; birthdays; school calendar; staff attendance; visitors; student health; student pickup; maintenance; strategic workflows; principal command centre; homework composer; announcement list; and parent queries.

Checked report tabs: Overview, Attendance, Fees, Academics and Operations. Empty states were exercised where the school has no matching records. No forms were submitted, messages sent, payments initiated or records edited.

Student profile calendar and exam/year result switching were checked during the preceding build-95 verification. Their code remains included.

## Student coverage

Checked the linked student's Home, Attendance calendar, Homework, Results, More, Class timetable, Exams, Report card, School calendar, Notifications, School transport, My library, Documents, Leave requests and Fees. Verified both populated pages and empty library/document/leave/calendar states. The leave form and fee selection controls were inspected without submitting requests or initiating payments.

## Access and scope

The emulator provides administrator and student profiles. Teacher pages receive the shared-component and code fixes and compile successfully, but no linked teacher profile is available for authenticated live navigation. Parent-only, accountant-only and receptionist-only behavior cannot be independently verified through these two profiles.

This audit does not establish that every intermittent slowdown is eliminated. Cold network requests, large reports and remote-service latency can still take time; frame samples are emulator observations, not a physical-device benchmark.

## Navigation follow-up — 18 December 2026

The administrator bottom navigation now shows Home, Attendance, Fees, Reports and More, subject to role permissions. Students and Queries remain available from More. Earlier saved Students or Queries tab selection migrates to More. Build 97 contains this navigation change.
