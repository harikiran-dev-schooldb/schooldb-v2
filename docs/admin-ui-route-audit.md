# Admin UI route audit

Checked in the local Super Admin session for ABC PUBLIC SCHOOL on 22 December 2026. The browser was restored to `/school/dashboard` after the audit.

## Coverage

- Opened 86 admin destinations found in the live sidebar and dashboard, including two student profiles.
- Opened 42 additional static admin paths found in `src/app/[schoolSlug]/(app)`, including bulk operations and setup subpages.
- Opened record paths with actual demo IDs: exam overview, marks, bulk marks, results, timetable, an individual result and report card, a support query, student profile and journey, an attendance session, a study certificate, and a fee receipt.
- Checked each of these paths at 1920 px and 390 px. None caused document-level horizontal overflow. Pages that initially rendered a loading skeleton were checked again after settling; the primary destinations then had one visible page heading.
- Visually inspected the fee payment history, school analytics, privacy, student academic journey, and fee receipt at phone width.

## Findings

- Privacy & Security rendered two `h1` elements. The section title is now an `h2` under the page title.
- The fee receipt used a large dark header that differed from the requested light design. Its header now uses a compact indigo and teal surface, verified at phone width.
- `/school/attendance/absentees` requires a prepared session and query parameters; opening the bare path intentionally returns the not-found view.
- `/school/academic-structure` is an older path blocked by route access. The enabled page is `/school/setup/academic-structure` and rendered correctly.
- Some admissions and setup helper paths redirect to their parent workflow. Their destination layouts were included in the audit.

## Record-dependent pages

The current demo session did not expose a valid record for every dynamic page. Admission print and undertaking, fee-student ledger, payslip, and teacher detail views were not visually checked with live data. Their parent workflows and the available exam, query, attendance, receipt, certificate, and student details were checked. Teacher-only pages require a teacher session and are outside this admin audit.

## Verification

`npm run typecheck`, `npm run lint` (zero errors, seven existing warnings), and `git diff --check` passed.
