# SchoolDB — Ask, Report, Act

Report Studio lives on `/{schoolSlug}/reports`. The analytics export button and School Assistant link to it.

## Available workflows

- Attendance support: student/session counts, school late-attendance policy, adjustable threshold and explicit missing-data handling.
- Outstanding fees: current balances on installments due in the selected period, with an optional exact term filter.
- Subject performance: completed numeric assessments, absent/pending counts and explicit denominators. Grade-only assessments are excluded.
- Admissions follow-up: enquiries, current application states and uncompleted enquiry contact tasks. Contact details are excluded.
- Management summary: selected-period and current-ledger metrics with each metric's reporting basis stated.

Users can select and reorder columns, group rows, choose sorting, preview 25 rows per page, and export all matching rows to Excel or CSV. Print / Save PDF uses the browser print dialog and includes all rows. Results are capped at 5,000 rows; larger scopes require narrower filters. Excel includes scope/evidence notes and group summaries. CSV neutralizes formula-like strings.

Plain-language requests prepare visible filters; users generate the report after reviewing them. The constrained parser supports report topics, exact class/section names, attendance thresholds, this month, last month, academic year and two ISO dates. It does not generate arbitrary SQL or send questions/records to an AI provider. Unsupported criteria require explicit filter selection.

## Saved formats and scheduling

Formats belong to their creator and school. Users can save, update or remove them and choose on-demand, weekly or monthly generation. There is a limit of 50 formats per creator per school.

The authenticated `/api/cron/reports` endpoint runs daily at 08:00 IST. Weekly schedules become due seven days after saving/processing; monthly schedules become due on the next month's first day. Each run keeps the saved academic year/class/section and period length, moving the period to end on the previous IST day. Dates must remain within the saved academic year; a new year requires an updated format. Processing is bounded: up to 10 due formats are claimed per run and up to 10 queued exports processed, with remaining work retained for subsequent runs.

Claiming a schedule and creating its export job happen in one transaction. Membership/source permissions are checked before scheduling and generation; downloads recheck source permissions and are restricted to the requesting user. Revoked schedules are disabled. Existing export retention, retry and stale-worker recovery apply. Workbooks expire after seven days and appear in export history. No email or family messages are sent.

## Decisions and observations

The principal briefing links to attendance support, outstanding balances, admission reviews and overdue report reviews, with reporting periods stated.

Authorized administrators can create a confidential `REPORT_REVIEW` workflow with a staff owner, due date, objective and server-generated baseline. Metadata stores report configuration, row count and additive totals rather than raw student rows. The owner can work in Strategic Workflows; the creator can regenerate a follow-up period and record observations in Report Studio. Status changes use the existing workflow history. Differences in row counts or totals are not asserted to establish improvement or causation.

## Deployment and verification

Apply additive migration `20261223180000_report_studio` using the existing migration deployment workflow before serving the updated application. It adds `SavedSchoolReport` and the `REPORT_REVIEW` workflow enum value. No production migration is applied by `npm run build`.

Verification commands:

```sh
npm run typecheck
npm run lint
npm test
npm run validate
npm run check:conflicts
npm run build
```

The report regression tests cover request interpretation, access policy, date validation, allowed columns, grouping/sorting, totals, CSV injection protection and IST scheduling. A synthetic Excel round-trip additionally verified selected columns, full rows, grouping totals, notes and formula-like names stored as text.

Database migration execution, real query results and authenticated browser workflows still require an isolated database and test school. The local PostgreSQL attempt in this implementation session was blocked by the environment's shared-memory permission restriction; Docker was unavailable. These checks are not claimed as passed. No production database changes or deployment were performed.
