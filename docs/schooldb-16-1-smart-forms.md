# Smart Forms 16.1 reconciliation

This reconciles PR #88 with current main (16.2, admission reuse, paid-class correction, historical term snapshots, protected contact responses, and dashboard polish). Current main is authoritative for the payment replay/recovery protocol, receipt context, fee-plan structure, navigation, and existing native admin picker. Older alternative implementations are intentionally not restored.

Residual changes: existing 16.2 navigation guard bridged to eight legacy forms and controlled dialogs; single-select field accessibility; public admission duplicate-submit and navigation guards; strict academic year/student dates and bounded installment/payment input; legacy custom installment creation uses existing schedule validation and serializable transactions, refusing changes to linked or generated schedules; teacher native date/unsaved form controls; required markers in admin/support forms. Added validation tests and the original unsaved-dialog browser scenario.

No production data writes or migrations. Older source claims of atomic payment audit/notification behavior are not carried forward. Remaining broad form audit, manual browser/device verification and notification recovery remain separate work. CI must pass before merge.
