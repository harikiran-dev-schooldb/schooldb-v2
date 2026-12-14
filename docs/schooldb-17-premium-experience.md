# SchoolDB 17.0 — Premium Experience Engine (implementation and release gates)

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

## Extended implementation

- Main Android administrator student filters, admissions and audience composer, and teacher homework allocation now use the same shared picker as family and support.
- Web exams, results, annual report, fee account and fee-plan editor have compact responsive surfaces; the report retains its print-light layout and existing logo.
- Google school/profile choice and account switching use semantic theme tokens and existing school logos where provided; Android account switching clearly identifies the active profile.
- Teacher academic improvement displays existing evidence counts in readable metric tiles.
- Public browser tests capture synthetic account chooser screenshots in both themes and check layout and touch target geometry. No real login is redeemed, and no production records are modified.

## Remaining work

This branch covers recent and high-impact shared components but is not evidence of a screen-by-screen visual audit. Remaining administrator, teacher, student, and support screens need device-level review, including forms, dashboards, receipt/print layouts and permission-dependent empty states. Capture and approve visual baselines on representative devices before declaring 17.0 complete. The screenshot attachments are review evidence, not approved pixel-comparison baselines.

## Universal sign-in and shared primitive follow-up

- Universal Google login now shares the existing school sign-in orbit illustration, SchoolDB logo, indigo/violet visual language and themed authentication card. The illustration uses descriptive module labels, not fabricated live school statistics. At narrow viewport widths the decorative hero is omitted to prioritize the form. The original Google start, workspace redemption, Android callback and school-specific OTP paths are retained.
- Tenant and school chooser authentication surfaces and WhatsApp fields use semantic colors. The existing Google mark is shared. No login policy or tenant branding logic changed.
- Shared web primitives: compact table cells and bounded scroll containers, viewport-bounded dropdowns and minimum mobile targets, reduced-motion dialog transitions, destructive button dark contrast, textarea validation state, and shrinkable cards. These changes affect screens already using these primitives; they are not proof of a complete screen-level audit.
- Main Android sign-in scrolls with the keyboard inset and exposes heading semantics. Standalone support headings expose accessibility semantics and status pills retain their colored indicators while using readable theme text.
- New public Playwright checks cover light/dark universal login, responsive hero visibility, action geometry, school-specific URL and mocked Google navigation. Test results are pending; captured screenshots must be reviewed on the actual test run. Do not treat earlier CI success as verification of later commits.

## Manual verification

Use the existing CI workflow on branch `schooldb-17-premium-experience` with `run_android_emulators=true`. Configure the staging test account and base URL for the exact candidate; never use production student data for the authenticated tests. Ensure the self-hosted Linux and macOS runners are available and the dedicated emulator ports are free. Review the full CI stage summary and compare light/dark screenshots before merging. The full role-by-role screen audit remains open until device-level review is completed.
