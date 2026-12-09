# SchoolDB 7.0 — Connected Workspace (incremental phases 1–6)

This incremental candidate extends existing navigation, search, dashboard, data-grid and native themes. No schema, auth, payment, tenant or vault changes.

- Global search: static-route pins and recent page shortcuts, browser-local and scoped to school and membership; re-filter against current route and teacher permissions; never persist record IDs or queries. Enter opens first result. Existing server search remains authoritative.
- Dashboard: actionable queue sorted by severity, route access checks, explicit loading/error states. Existing action counts and endpoints reused.
- Shared web components: compact shell, headers, buttons and dialogs; table density control on shared DataGrid; mobile touch sizes preserved.
- Both Android apps: consistent shape scale; support header and empty state use theme colors rather than fixed light colors.

## Phase 2
- Existing Student 360 profile uses a compact identity header, directory shortcut, fewer duplicate identity/contact panels, retry and cancelled-request handling.
- Shared tabs use theme tokens for dark and light mode. Shared data grid supports opt-in column visibility; student contact and guardian columns can be hidden in the current view without altering permissions or exports.
- Student directory handles API failures with retry and clears failed results. Admissions panels and detail dialogs are compacted.
- No new sensitive data, endpoint, database migration or authorization change.

## Phase 3 — Daily operations
- Attendance search includes roll number and status/exception filters; bulk marking still applies to the full register.
- Fee collection supports outstanding-only display, stale-request cancellation and explicit retry; payment endpoints unchanged.
- Marks grid supports incomplete/search filtering, accessible input names, sticky header, and partial-save reporting. Save still applies to all loaded students.
- Compact admissions pipeline and bulk operation list reuse existing validated workflows.

## Phase 4 — Lifecycle and compliance
- Alumni directory retry, clear filters and theme-aware controls; alumni self-service theme and unchanged-form guard.
- APAAR stage filter, identity search and pagination over the existing API response; initial load failure distinguished from missing academic year.
- Student activity type filtering and next-page retry without discarding already loaded history.

## Phase 5 — Android workspaces
- Main native role and admin headers, status-bar appearance, navigation sizing, and default-network connectivity status.
- Support inbox, work panel, navigation and offline visibility; existing queued writes and authentication unchanged.

## Phase 6 — Personalized and resilient workspace
- Dashboard reads permitted pinned/recent shortcuts; local display save/restore/reset on the student table.
- Web offline status is informational, not a new offline write queue.
- Marks request generation guards and all-settled subject save reporting; fee dialog starts with the selected installment or the earliest unpaid prerequisite in its fee plan.

## Connected lifecycle follow-up
- Authorized student profiles link to the selected student in APAAR and alumni. Alumni candidate and profile queries retain tenant scope, and graduation still requires explicit confirmation. Added recovery for an empty first page of filtered activity and separated exam metadata loading from the marks grid.

## Remaining release scope
These are incremental improvements to existing flows, not a complete screen-by-screen redesign. Full saved filters and bulk editing across every table, complete Android screen redesign, and offline synchronization protocol changes are not included. No new schema or permission changes. Performance, visual and end-to-end behavior remain unverified.

## Release gates
Baseline main 9705f3c3 CI failed public E2E; Android jobs were cancelled. Run lint/typecheck/unit tests, disposable Postgres migration and restore verification, production build, both Android lint/build/unit/instrumentation suites, public and authenticated Playwright, role/package isolation, light/dark and mobile visual checks before merging or deploying. Verify browser preference storage blocked, membership switching, revoked routes, keyboard and screen reader operation. Existing production data and privacy policies must remain unchanged. Phase 1 was merged at owner direction without waiting for successful validation. Phases 2–6 were committed without waiting for validation at owner direction; this is not evidence of production readiness.

## Additional workspace improvements
- Teacher, fee plan and fee category tables now opt into membership-scoped saved display settings, with optional columns and density controls. Teacher search resets pagination, cancels superseded requests and exposes errors for retry.
- Shared CSV import preserves the selected date format, blocks repeat submission of an attempted file until reset, reports partial batch risk, and includes downloadable validation errors and a bounded sticky preview. Existing backend validation and confirmation remain unchanged.

- Bulk administration now separates server dry-run and confirmed import, previews the first ten mapped rows, prevents overlapping operations and surfaces history errors. Main Android exposes manual retry through the existing pending-action queue; Support ticket cards use theme colors. No new offline write types or backend mutation semantics were introduced.

## Extended personalization and sync safeguards
- Saved density settings added to academic-year, class, section, subject, period, enrollment and allocation tables. Student status/gender/RTE filter preferences are explicitly saved per membership; search text and record identifiers remain excluded.
- Existing main Android pending writes now bind replay to their originating account and school, keep non-retryable rejected actions for review, stop retrying other-account work and surface review counts. No new mutation types or automatic replay of rejected actions. A dedicated reconciliation/resolve screen and end-to-end verification remain outstanding.

## Offline review and further native polish
- Teacher sync banner now opens a scoped offline review dialog showing safe operation labels, timestamps and rejection categories, never raw queued payloads. Users can explicitly remove a rejected local copy after verifying the server record; rejected writes are never automatically replayed. This is manual reconciliation, not automatic conflict merging.
- Fee plan status/frequency filters can be saved locally per membership. Search and record IDs are excluded. Family student cards and Support conversation detail use theme-aware colors and compact layouts. Full runtime and accessibility verification remain outstanding.
