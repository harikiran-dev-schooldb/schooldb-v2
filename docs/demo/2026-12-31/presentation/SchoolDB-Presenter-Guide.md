# SchoolDB — Demo Presenter Guide

**Target audience:** Principals, school organisations, teachers and administrative teams  
**Suggested duration:** 15–20 minutes (18 slides)  
**Demo tenant:** ABC Public School (`2026-27`) — **all figures are fictional demonstration data**

## Pre-Demo Checklist
- Confirm dedicated fictional demo accounts (School Admin, Teacher, Student, and multi-child Parent if demonstrating sibling switching).
- Keep real passwords, database consoles, provider dashboards and production records off screen.
- Do **not** trigger real payments, send bulk messages, or modify school records during the presentation.
- Keep `SchoolDB-Demo-Presentation.pdf` open as an offline fallback.

## Verified Screenshots vs. Diagrams
- **Verified live screenshots included (all light theme):** Web School Command Center (`School Admin`), Web Notification Inbox (`School Admin`), Web Activity & Audit Centre (`School Admin`), Android Student Home — Top & Fees/Updates (`STUDENT · Sanjana Kumar · SK`), Android Homework, Timetable, Attendance, Fees & Direct Alerts (`STUDENT`), Android Admin Command Centre & Payment History (`Admin`).
- **Workflow diagrams used (live capture unavailable in this session):** Teacher daily routine (Slide 6), Admissions & enrollment pipeline (Slide 10), Multi-school separation (Slide 15), Proposed rollout (Slide 16).
- **Excluded:** Loading-state Android screenshot (`android-parent-home.png` was a loading skeleton student view), browser chrome, bookmarks bar, PWA install banner and dev tools.

## Slide-by-Slide Notes (15–20 Minutes)

### 1. SchoolDB: A clearer school day. *(0:45)*
- **Say:** Welcome principals, school leaders, teachers and office staff. Frame SchoolDB around a simple goal: helping schools see what needs attention today without duplicating work across registers and chats.
- **Demo cue:** Open with one question: 'Which area takes the most repeated follow-up in your school today — attendance, fees, admissions or parent updates?'
- **Anticipated Q&A:** Q: Is this replacing everything on day one? A: No — we recommend starting with one priority workflow and one pilot group.
- **Sources:** `README.md; school_demo_playbook.md; public/schooldb-brand-logo-horizontal.png`

### 2. Everyday school challenges *(1:00)*
- **Say:** Walk through the five friction points quickly without over-claiming. Treat them as familiar discussion prompts rather than benchmark survey numbers.
- **Demo cue:** Pause after reading the bottom prompt and let the principal or office lead name their top pain point. Tailor the depth of Slides 4–12 to match.
- **Anticipated Q&A:** Q: How many hours a week does SchoolDB save? A: We don't promise fixed percentages — we measure a school's own baseline during the pilot (see Slide 17).
- **Sources:** `school_demo_playbook.md (Section 2 & 3)`

### 3. A workspace for each role *(1:00)*
- **Say:** Emphasize that one shared database does not mean everyone sees everything. Parents never see administrative data, and office roles see only modules enabled for their account.
- **Demo cue:** Use this slide to orient the room before jumping into screenshots.
- **Anticipated Q&A:** Q: Can our accountant see academic marks or student health? A: Staff module access is configurable per role and account and enforced on the server.
- **Sources:** `android/README.md; src/lib/staff-permissions.ts`

### 4. Principal dashboard *(1:30)*
- **Say:** Point out how a principal does not have to ask for a separate Excel summary just to see fee health, attendance mix, or pending leave requests.
- **Demo cue:** During a live demo, click one Action Inbox item (e.g. low attendance or fee collection) without modifying any records.
- **Anticipated Q&A:** Q: Are these real customer numbers? A: No — ABC Public School and all 2,000 student records shown here are fictional demo data.
- **Sources:** `docs/demo/2026-12-31/screenshots/web-dashboard.png`

### 5. Attendance and follow-up *(1:15)*
- **Say:** Highlight the distinction between 'Not recorded' and 'Absent' — shown clearly on day 31 in the Student calendar screenshot. That prevents unfair alerts and misleading percentages.
- **Demo cue:** Point to the green (Present), red (Absent), amber (Leave/Late) and neutral (Not recorded) legend chips.
- **Anticipated Q&A:** Q: What happens when a teacher corrects attendance later? A: Corrections should go through the supported attendance history workflow so changes are traceable.
- **Sources:** `src/features/notifications/events.ts; AttendanceMonthCalendar.kt; attendance_calendar.png`

### 6. Teacher daily routine *(1:00)*
- **Say:** Be transparent that we did not invent a teacher screenshot here because no teacher account was signed in during capture. Walk left-to-right across a teacher's morning.
- **Demo cue:** When presenting live to teachers, log into a dedicated Teacher demo account and show one connected journey instead of clicking every menu.
- **Anticipated Q&A:** Q: Does the entire app work offline? A: No — only teacher attendance, homework and marks have offline write queues. Read-only dashboards cache for up to 24 hours.
- **Sources:** `android/README.md; android/app/src/main/java/com/schooldb/mobile/teacher/`

### 7. Student and parent experience *(1:15)*
- **Say:** Be strictly accurate: these screenshots are from a STUDENT account (Sanjana Kumar, SK). Highlight the calm priority order — Today & Homework at the top, Fees & School updates right below — with school-specific branding.
- **Demo cue:** Explain clearly that multi-child switching and direct parent-to-teacher messaging are implemented in the shared family workspace, but a linked parent account was not captured in this session.
- **Anticipated Q&A:** Q: Can parents switch between siblings in different classes? A: Yes — switching refreshes child-scoped data and clears previous-child details during loading. Verify with a multi-child parent demo account before pilot.
- **Sources:** `FamilyHomeScreen.kt; FamilyViewModel.kt; home_light.png; home_fees_updates.png`

### 8. Homework and learning *(1:00)*
- **Say:** Walk through how the Learning hub keeps Homework, Results, Timetable, Exams and Courses one tap apart. Emphasize the honest difference between family-reported completion ('Mark done') and teacher grading.
- **Demo cue:** Mention clearly that persistence for 'Mark done' requires deploying the additive HomeworkCompletion Prisma migration before the pilot.
- **Anticipated Q&A:** Q: Does tapping 'Mark done' submit an assignment to be graded? A: No — regular homework completion is a family/student progress toggle. Graded LMS submissions live inside Courses & LMS.
- **Sources:** `prisma/migrations/20261231070000_homework_completion/; FamilyDashboardScreen.kt; learning_homework.png`

### 9. Fees and receipts *(1:15)*
- **Say:** Show how families and accountants read the exact same balances and receipts. Explicitly point out that ABC Public School has online payments disabled in this demo — no real payment is attempted during presentations.
- **Demo cue:** Explain that Cashfree/Easebuzz gateways are optional and school-configured; when enabled, a confirmation dialog and idempotency key protect against duplicate orders.
- **Anticipated Q&A:** Q: Do families get receipts for cash payments too? A: Yes — receipts posted at the office appear in payment history alongside online payments.
- **Sources:** `fees_receipts.png; public/product-screenshots/admin-payments.png; FamilyViewModel.kt`

### 10. Admissions and enrollment *(1:00)*
- **Say:** Explain that admissions connects directly to the student directory and fee ledger without re-typing details after approval. Reassure leaders that SchoolDB never makes automatic accept/reject decisions.
- **Demo cue:** During a live school visit, open a prepared enquiry and quote rather than converting a live application mid-meeting.
- **Anticipated Q&A:** Q: Does the system auto-reject underage applicants? A: No — age policy checks surface for staff review; human admissions officers make the decision.
- **Sources:** `docs/school-administration-v2.md; school_demo_playbook.md (Section 3 & 4)`

### 11. Communication and notifications *(1:15)*
- **Say:** Point out the contrast directly on screen: admins see one clean grouped summary card per real attendance date with one-click 'Open attendance', while students/families continue receiving direct fee, leave and notice alerts.
- **Demo cue:** Reassure teachers and parents: student absence alerts still go directly to the linked student and parent just as before.
- **Anticipated Q&A:** Q: Does the bell badge still say 62 when two days are unread? A: No — the updated bell & inbox count grouped cards (1 per day-wise summary, 1 per support thread, 1 per regular notice).
- **Sources:** `src/features/notifications/service.ts; NotificationMenu.tsx; web-notification-inbox.png; announcements.png`

### 12. Supporting school operations *(1:00)*
- **Say:** Schools do not need to enable every module on day one. Show how the same platform can grow into visitors, pickup safety, library, transport, inventory and leave without adopting six disconnected apps.
- **Demo cue:** Point to the Android Command Centre showing live queues (overdue academic follow-ups, attendance follow-ups, admissions review) — all fictional demo counts.
- **Anticipated Q&A:** Q: Are these included in every school plan? A: Module access depends on the school's enabled configuration and role permissions.
- **Sources:** `src/app/[schoolSlug]/(app)/; public/product-screenshots/admin-command-center.png`

### 13. Privacy and access *(1:15)*
- **Say:** Principals respect honesty on security far more than hype. Read the Contact Vault scope carefully: only contacts explicitly saved in the Contact Vault use client-side encryption.
- **Demo cue:** Explain that existing plaintext records, exports, backups, identity/medical/document modules and authorised devices all require separate operational controls.
- **Anticipated Q&A:** Q: Does that mean nobody can ever breach our data? A: No software can guarantee zero breaches, and we do not claim external security certification. We focus on clear boundaries, permissions and verifiable evidence.
- **Sources:** `docs/privacy-assurance-phase1.md`

### 14. Audit and accountability *(1:15)*
- **Say:** Look right inside the screenshot — SchoolDB itself labels the nuances plainly: 'not a new password or OTP verification' and 'no human actor is attributed'. Walk principals through filtering by user, role, module and date range.
- **Demo cue:** Explain why audit logs help review day-to-day accountability, while honestly stating coverage is selective and not tamper-proof against database owners.
- **Anticipated Q&A:** Q: Are these logs legally immutable? A: No — database owners control the underlying storage. Treat them as operational review evidence, not immutable forensic logs.
- **Sources:** `docs/demo/2026-12-31/screenshots/web-audit.png; src/app/[schoolSlug]/(app)/audit-logs/`

### 15. School organisations *(0:45)*
- **Say:** For trusts and school groups, emphasise strong school-level isolation: separate branding, academic years, payment configs, permissions and data.
- **Demo cue:** Be careful not to promise consolidated multi-campus analytics dashboards unless verified for that specific engagement.
- **Anticipated Q&A:** Q: Can one principal switch between two branches? A: Yes, if they hold active memberships in both schools — switching reloads that school's own branding and permissions.
- **Sources:** `docs/school-administration-v2.md; android/support-workspace/.../SchoolBranding.kt`

### 16. Proposed rollout *(0:45)*
- **Say:** Position this as a calm, collaborative proposal rather than a rigid vendor schedule. One class and one office workflow beats trying to roll out 15 modules overnight.
- **Demo cue:** Ask whether the school prefers starting with attendance, fees, admissions or parent updates.
- **Anticipated Q&A:** Q: How long does onboarding take? A: It depends on data readiness and which workflow comes first. We agree on concrete milestones after discovery.
- **Sources:** `school_demo_playbook.md (Section 1 & 3)`

### 17. Pilot success measures *(0:45)*
- **Say:** Avoid invented ROI numbers. Agreeing on 4 observable measures builds trust with correspondents and school boards who want evidence from their own staff.
- **Demo cue:** Suggest recording a quick baseline note in Week 1 before switching on the pilot group.
- **Anticipated Q&A:** Q: What results have other schools seen? A: We prefer evaluating directly against your own baseline rather than quoting unverified averages.
- **Sources:** `school_demo_playbook.md (Pilot evaluation)`

### 18. Next step *(0:45)*
- **Say:** Close cleanly with the four concrete choices. Write down the school's chosen workflow, owner, first group and review date before leaving the room.
- **Demo cue:** Leave behind the PDF copy and concise presenter guide if requested; keep credentials and live production data private.
- **Anticipated Q&A:** Q: What happens after we pick these four? A: We configure a scoped pilot environment, review permissions with the owner, and schedule the first practice session.
- **Sources:** `school_demo_playbook.md (Section 2 & 5)`

## Accuracy & Security Guardrails
- **Contact Vault:** Client-side encryption applies **only** to contact records explicitly saved in the supported Contact Vault. Existing plaintext fields, exports, backups, and identity/medical/document modules need separate controls.
- **Audit logs:** Coverage is selective; session observations are **not** exact password/OTP login timestamps; database-level events may lack human attribution and overlap application events; logs are **not** tamper-proof against database owners.
- **Offline scope:** On Android, teacher attendance, homework and marks support offline queueing. Other writes require connectivity.
- **Homework completion:** The `Mark done` toggle tracks family/student-reported completion (`HomeworkCompletion`), not teacher grading. The database migration must be deployed with the compatible backend for live persistence.
- **Parent-specific flows:** Do not label a Student screenshot as a Parent account. Verify multi-child switching and 1:1 teacher messages with a dedicated linked-parent account before a customer pilot.
- **No unsupported claims:** Do not quote invented customers, testimonials, pricing, savings percentages, ROI, certifications, guaranteed breach prevention, or consolidated multi-school reporting.
