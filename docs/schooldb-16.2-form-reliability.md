# SchoolDB 16.2 — staged reliability improvements

- Fee-plan financial links lock existing schedules and assigned fees against destructive edits. Unlinked plan edits may create complete custom schedules within one serializable transaction.
- Web manual-payment retry identity survives reloads in the same browser tab. The user can recover an existing receipt or cancel the request with an atomic UUID tombstone. Only a UUID and salted fingerprint are stored, not raw payment details. This is not a cross-device retry mechanism.
- Shared form guards cover student, teacher, enrollment and academic-year dialogs. Shared field labels/errors and date inputs improve accessibility. Fee plans use the existing searchable combobox.
- Main Android homework date selection uses the Material date picker and administrative dropdowns can be searched. Support Android student filter dropdowns can be searched.
- Bulk payment balance changes use the existing serializable transaction helper. Import still uses row-level outcomes, not whole-batch atomicity.
- Added real repository integration tests against the disposable CI database. No production data migration is needed.

Remaining review: all other forms and programmatic navigation; Cashfree retry identity beyond the open dialog; broader secure drafts; authenticated/public browser and emulator verification; post-commit notification/audit recovery and bulk import idempotency. Do not claim a comprehensive rollout until all applicable tests and remaining screens are reviewed.
