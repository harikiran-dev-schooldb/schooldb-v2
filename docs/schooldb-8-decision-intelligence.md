# SchoolDB 8.0 — Decision Intelligence (phase 1)

## Workspaces

- Existing Management Analytics: academic decision panel, completed-result pass
  rates, pending entries, matched-student score changes and current intervention
  queue. Uses the existing report academic-year/class/section/date filters.
- Existing Presentation Mode: demo-only role-based guided walkthrough, fixed
  2026-06-12 through 2026-12-11 synthetic exam evidence, and no write actions.
  Restricted to the existing authorized super-admin presentation route.
- Operational links navigate to existing workspaces. They are not read-only
  presentation mode. End screen sharing before navigating into internal records.

## Evidence definitions and safety

- The last twelve completed, active examinations in the selected period are
  shown in chronological order. A missing assessment entry is pending, an
  absence is a failed subject, an exemption does not count as a failure.
  Present grade-only entries pass subject completion; numeric score comparisons
  exclude grade-only assessments and exemptions.
- Improvement/decline counts are for matching active enrollments with complete
  numeric results in the first and last eligible examination, with a five-point
  difference. Comparisons do not establish causation or teacher effectiveness.
- Current open intervention counts use current active enrollment scope and
  are independent of historical report dates. Fees do not affect academic risk.
- The new panel and data query rely on server-side tenant resolution and both
  report and learning entitlements. Follow-up counts and links require the
  existing follow-up route permission.
- The presentation tour does not execute any payment, notification or reset.
  It does not disable such actions elsewhere in the normal application.
- No schema migration or changes to authentication, vault or Android are included.

## Demo data maintenance

500 synthetic active students, 45 sections, 4 completed exams, 27,788 existing
marks. The chronological failure percentages are 57.8, 52.2, 47.4 and 42.2.
All 180 section/exam combinations are within 40–60%. Maintenance updates were
restricted to demo-school synthetic unlocked exam IDs. Related synthetic
follow-ups and timeline snapshots were reconciled, and the actual maintenance
was audited. No real messages or payments were initiated.

## Verification and release gates

Executed the decision query against Neon using school-wide and LKG scopes,
and a nonexistent tenant with a valid demo year; no data returned for the
nonexistent tenant. Production demo maintenance verification was transactional.
Before release, run TypeScript, ESLint, unit tests, production build, and
authenticated browser tests for disabled module access, actual two-tenant
isolation, empty/pending/grade-only exams, filtered scopes and responsive
light/dark UI. Full local/remote CI is not yet verified. Audit PR #73 is separate.
Android integration, reset tooling, individual student risk profiles and
expanded admissions/finance intelligence are subsequent phases.
