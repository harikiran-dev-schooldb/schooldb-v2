# SchoolDB 5.1 — Governance foundation

The first enforced workflow is admission approval. Existing approval behavior remains unchanged until an administrator saves an enabled school policy.

Open Admissions → Approval Inbox. Administrators can enable independent approval, nominate an active administrator account (for example the Principal), or permit any different administrator, and set the escalation deadline (1–168 hours). A Principal designation alone does not grant extra permissions.

Use the existing Admissions approve action to submit a request. A different active authorized administrator must decide it. The application stays in its original status until approval. The checker cannot approve a request submitted by their own account, including Super Admins. Existing entrance, interview, document and capacity rules still apply. Changes since submission require rejection or cancellation and resubmission. Staff see their own requests; administrators see their school's requests only. Decisions require a reason. Policy changes require resolving pending requests. A maker or administrator can cancel a request; cancellation never approves an application.

Request and decision writes and governance audit entries are transactional. Existing admission notification mechanisms run only after actual approval. Daily overdue alerts use the existing protected push-delivery cron; one generic alert per overdue request, only for schools with the admissions and notification inbox routes enabled. Delivery requires the existing cron configuration and push credentials. No automatic approval or escalation to a different checker.

The new tables are additive. No existing school settings or historical records are updated by the migration. Android APIs retain the existing admission response format with an additive approvalRequested flag; no Android source or version code changes in this PR.

Scope limitation: this release enforces a single approval type, admissions. Fee concessions, receipt voids, staff leave, attendance corrections, certificates, expenses, multi-step routing and a cross-module principal dashboard are not yet integrated. The principal governance dashboard reports approval activity, not all school performance metrics.

Before production activation: verify tenant isolation, disabled policy behavior, administrator and maker permissions, concurrent decisions, stale records, audit entries, successful existing approval, and cron deduplication in a disposable school. Never test with real parent contact information.
