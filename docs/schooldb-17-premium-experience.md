# SchoolDB 17.0 — Premium Experience Engine (phase 1)

## Scope

- Web self-service filters reuse the existing local-options RemoteCombobox and preserve the existing URL filter policy.
- Android family and embedded/standalone support workspaces reuse WorkspaceOptionPicker from the existing shared Android source tree.
- Attendance calendars improve date selection, typography and spacing without changing attendance calculation or missing-record semantics.
- Support inbox, cards and page headings use existing theme surfaces.
- No schema, data migration, API authorization, authentication, branding or payment changes are included.

## Release gates

Do not merge until the changed head has passed the existing web and Android CI, including lint, typecheck, unit tests, build, security checks, and both Android builds. Manually dispatch CI with Android emulator instrumentation enabled; run authenticated browser tests against an authorized synthetic school. Do not bypass failed or skipped required checks.

## Visual review matrix (not yet executed)

Compare screenshots against the current production UI using synthetic data only. Check light/dark, compact phones (320–393 CSS px or dp), tablets, desktop, 200% web zoom and Android large font settings. Verify keyboard/focus, long labels, empty and loading states, overflow, selected states, disabled controls and navigation.

- Web student overview, attendance, homework, examinations, results, report cards, fees, timetable, documents, library, leave and calendar.
- Android student/parent equivalent screens, plus administrator and teacher workflows.
- Support inbox, ticket conversation, updates, profile and analytics.
- Login, account selection, school logos, permission-dependent navigation, forms, validation and unsaved changes.

The new Android picker instrumentation tests cover search, selection, cancel, empty options and both themes. The web date-selection unit tests cover stale dates and missing records. These are not a substitute for screenshot baselines or authenticated visual review.

## Remaining work

Phase 1 is targeted, not an exhaustive screen redesign. Review remaining admin/teacher/support screens and legacy controls, then address verified inconsistencies using shared components. Capture and approve visual baselines on representative devices before declaring 17.0 complete.
