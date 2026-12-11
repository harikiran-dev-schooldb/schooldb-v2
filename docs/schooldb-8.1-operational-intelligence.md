# SchoolDB 8.1 — Operational decision intelligence

## What's new

- Principal daily brief: current intervention deadlines, current fee ledger and
  due balances, admissions creation-cohort conversion, and scheduled teacher
  workloads. The brief is accessible from the existing command centre.
- Student 360 Overview: active-year attendance calculated using the existing
  attendance calculator, completed exam evidence, comparable score change and
  up to ten open interventions. No fee-based academic risk scores. New panel
  available only to authorized administrators.
- Main Android Reports: optional aggregate decision brief and score-change
  counts from the existing API. The new fields are independently gated by
  module and route permissions. Older API responses omit the new panel.
- Demo reset preflight: read-only inventory via npm run demo:reset:preflight.
  Requires DATABASE_URL and DEMO_RESET_EXPECTED_SCHOOL_ID; checks the exact
  /demo tenant identity. It cannot execute or authorize a reset.

## Definitions

The principal brief uses IST as-of dates, not the selected historical end date,
for currently unpaid balances and open tasks. Admission cohorts use creation
dates and current stages; section-filtered admissions and class-filtered
whole-school staffing are intentionally unavailable. Financial overdue age
bands overlap. Teacher weekly slots count timetable records, not worked hours.
Exam comparisons are descriptive, not causal or teacher-effectiveness scores.

## Verification

Executed the four operational queries against the existing demo tenant and
against a nonexistent tenant with a demo year (all zero counts). Executed the
student exam query against one synthetic enrolled student. Ran the inventory
query: 500 synthetic student records, 102 other student records (not authorized
for reset), 27,788 synthetic marks, 77,500 synthetic attendance records and
990 synthetic payment records. No database writes or schema changes made.

New pure unit tests cover IST midnight, unavailable ratios and incomplete
numeric scores. Full CI, actual two-tenant authorization, browser tests,
Android build and emulator testing are required before release. The existing
Support Android ticket app has no new decision-intelligence UI.

## Reset release boundary

Prefix inventory is not proof of deletion eligibility. A real reset requires a
reviewed tenant-scoped snapshot, dependency analysis, isolated restore rehearsal,
credential and provider isolation, explicit operator approval and verification.
No reset endpoint, destructive command or outbound delivery action is included.
