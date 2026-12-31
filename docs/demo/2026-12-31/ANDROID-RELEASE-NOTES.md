# Android release notes

Candidate: SchoolDB 4.1.0. The working tree currently sets version code 168 (HEAD tracks 167). Confirm the Play Console's next unused code before release. This is a release-note draft, not a published release or release-readiness sign-off.

## Google Play “What's new”

A refreshed SchoolDB experience for families and school teams.
• New student and parent home with attendance, homework and school updates.
• Easier Learning navigation for homework, results, exams and timetable.
• Mark homework complete and track progress.
• Linked parents can message their child’s class teacher.
• Clearer grouped notifications and unread badges.
• Improved school branding, light/dark styling and motion preferences.
• Added Hindi and Telugu text for new family features.

## Detailed customer notes

### A clearer family workspace
A new home brings the child's school and class, attendance, next lesson, homework and updates together. The bottom navigation now separates Home, Learning, Attendance, Fees and More.

### Learning and homework
Find homework, results, timetable and exams under Learning. Families can mark homework complete or undo that status. This is self-reported task tracking, not a teacher grade or verified assessment.

### Parent–teacher conversations
Linked parent accounts can start conversations with their child's assigned class teacher, read replies and see unread conversations. Availability depends on account role, an active child link and teacher assignment. Student sessions do not gain parent messaging.

### Less notification clutter
Attendance summaries and homework updates group related notices. Staff unread counts use the same grouping across the supported web and Android views. Self-service accounts retain individual notification counts.

### A consistent appearance
Updated school branding, coordinated workspace components, light/dark colors, reduced-motion support and Hindi/Telugu text for new family features.

## Internal release gates
- Ship the compatible backend and apply prisma/migrations/20261231070000_homework_completion/migration.sql through the normal reviewed migration process before the app uses completion writes.
- Test linked parents with multiple children, including siblings sharing a section. Verify thread history and link-revocation policy.
- Confirm the signed release APK/AAB version, package, signing identity and server configuration. Unit checks do not validate the release binary.
- Verify messaging, homework completion/undo and notification read state on a device after refresh/relaunch. Do not send messages or mark homework in a real school merely to test release notes.
- Verify school-specific online payment and notification settings. Screenshots show online payments disabled for the demo school, so do not advertise universal payment availability.
- The Jarvis microphone fixes are WEB changes and should not be advertised as new Android voice recognition.
- Do not promise universal offline writes, complete encryption, certified compliance or measured time savings from this release.
