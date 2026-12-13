# SchoolDB 16.1 — staged form safety rollout

This branch includes PR #87 and the initial financial and form-safety changes. It is not a completed all-form rollout.

- Fee-plan creation: custom schedules are submitted with the plan and validated against the selected school's academic year, with a single transaction for the plan, items and schedules. Existing legacy custom-installment endpoint remains available.
- Manual payment: optional UUID header, actor/school/payload-bound retry receipt stored in the existing table in the same transaction as the payment and balance changes. Existing callers without a key remain supported. Web payment dialog reuses the same key while open; it does not persist keys after reload.
- Web: fee-plan close and unload protection, accessible labels for initial fields, active-year default, submission lock.
- Main Android: reusable back guard for announcement, homework and ticket replies.
- Support Android: confirmation before leaving a nonempty new-ticket draft, retaining the existing in-memory draft.

Release gates: lint, typecheck, unit tests, disposable PostgreSQL verification, production build, public and authenticated browser tests, both Android builds and instrumentation. Add integration tests for payment replay, simultaneous retries, tenant isolation, and rollback before release. Broader form inventory, date-picker/dropdown standardization, legacy/custom edit flows, bulk import behavior, persistent retry identity, post-commit side-effect recovery, and remaining Android/web screens still need review. No production database changes are part of this branch.
