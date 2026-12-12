# SchoolDB 10.0 — unified operations release candidate

This is an incremental, backward-compatible release spanning the 9.0–10.0 roadmap. It does not replace the existing modules or introduce an unrestricted rule language.

- 9.0: disabled-by-default new automation rules with approval, read-only candidate previews, per-rule count-confirmed approval, school pause, overdue/candidate conditions, source revalidation and retry claims. Existing rules are not rewritten. Scheduling uses the existing daily IST worker (08:15), not an arbitrary hourly scheduler. Pausing prevents new claims, not messages already dispatched to providers. A preview shows counts, not a recipient-by-recipient audit.
- 9.1: posted receipt totals, unmatched allocation review, payment-provider exceptions and pending UPI verification. These are review indicators, not bank settlement reconciliation or automatic corrections.
- 9.2: shared seven-day parent/student agenda on web and Android, per-child audience filtering, student fee deadlines excluded from the new agenda.
- 9.3: parameterized tenant-scoped evidence, role and route gates, placement-based exam selection, explicit unavailable states, claim leases, and disposable PostgreSQL fixtures. Delivery remains best-effort with provider-specific idempotency limitations.
- 10.0: a unified operations review on the existing dashboard and Android principal command centre, linking to existing modules. Academic signals are suggestions; teacher assignment remains manual. Native review is read-only; existing workflows perform mutations. No new native approval editor or redesigned parent messaging.

No production data changes are part of this PR. Migrations only add configuration columns with backward-compatible defaults. New unit and disposable database tests run in existing CI. Public/authenticated browser and emulator checks are separate gates; verify those results before rollout.
