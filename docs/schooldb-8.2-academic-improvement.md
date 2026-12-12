# SchoolDB 8.2 — Academic Improvement Engine

Extend existing exam failure follow-ups rather than create a parallel module.
On web, create an exam failure follow-up, assign an eligible teacher, then edit it
to select a failed numeric assessment and a target above the baseline.
Use next action for the remedial learning activities and due date for review.
Parent contact, escalation, notes and outcomes use existing fields and are now
persisted by the web editor. No automatic parent notification is sent.
One numeric learning plan per follow-up; attendance/grade-only/absent-only
follow-ups can still use the existing non-numeric support workflow.

Evidence uses the current marks from the baseline schedule and latest subsequent
completed numeric exam for the same subject, same school/year/enrollment/class
and applicable section, dated strictly after the IST plan creation day.
Changing baseline or target restarts the measurement window. Missing, absent,
exempted or invalid reassessment marks are unavailable, not zero. Baseline and
reassessment are normalized percentages; target and change are descriptive, not
causal evidence. Exam difficulty can vary. Plans are counted, not unique students.
Existing reported intervention outcomes are not treated as measured improvement.

Existing follow-up list and management analytics show plan counts and outcomes.
Student 360 shows current enrollment plans. Main Android principal reports show
aggregates; teacher More > Academic improvement shows assigned records and can
start support or record already-completed parent contact. Plan creation and full
editing remain on web. Mobile does not cache the follow-up API.

The migration adds three nullable columns and a foreign key, without changing
existing records or marks. No production database write is needed to develop
or test. Existing package and teacher scope checks continue to apply; subject
assignment is checked for plan changes and reassignment and for teacher evidence.
No fee-based risk score, parent contact number or message provider integration.

Release gates: lint, typecheck, unit tests, Prisma validation and migration on
disposable DB, build, Android unit/build, authenticated browser and tenant
authorization checks (including unassigned subject), mobile manual verification.
