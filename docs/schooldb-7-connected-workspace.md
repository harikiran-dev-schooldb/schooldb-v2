# SchoolDB 7.0 — Connected Workspace (phase 1 candidate)

This incremental candidate extends existing navigation, search, dashboard, data-grid and native themes. No schema, auth, payment, tenant or vault changes.

- Global search: static-route pins and recent page shortcuts, browser-local and scoped to school and membership; re-filter against current route and teacher permissions; never persist record IDs or queries. Enter opens first result. Existing server search remains authoritative.
- Dashboard: actionable queue sorted by severity, route access checks, explicit loading/error states. Existing action counts and endpoints reused.
- Shared web components: compact shell, headers, buttons and dialogs; table density control on shared DataGrid; mobile touch sizes preserved.
- Both Android apps: consistent shape scale; support header and empty state use theme colors rather than fixed light colors.

## Follow-on scope (not implemented here)
Student 360 lifecycle and APAAR/alumni integration, complete admissions/attendance/fee/exam workflow redesign, saved table views and bulk actions, offline synchronization changes, role-specific personalized home screens, broader Android redesign. Audit each existing flow before changing it. Do not duplicate existing modules.

## Release gates
Baseline main 9705f3c3 CI failed public E2E; Android jobs were cancelled. Run lint/typecheck/unit tests, disposable Postgres migration and restore verification, production build, both Android lint/build/unit/instrumentation suites, public and authenticated Playwright, role/package isolation, light/dark and mobile visual checks before merging or deploying. Verify browser preference storage blocked, membership switching, revoked routes, keyboard and screen reader operation. Existing production data and privacy policies must remain unchanged. No deployment or migration is authorized based on this candidate alone.
