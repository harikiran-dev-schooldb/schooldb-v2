# Phase 5 development increment: fee concession governance

**Update:** Refund and reversal approvals have since been implemented in development. See [refund/reversal details](PHASE5_REFUNDS_REVERSALS.md) for current scope, tests and compatibility changes. The remaining-work notes below describe the earlier concession checkpoint.

Status: **Partially implemented. Phase 5 is not complete or production-ready.**

## Architecture and scope

Reuses GovernancePolicy, GovernanceRequest, AuditLog, effective permission resolution, route restrictions, and serializable transaction retries. No extra base roles, encryption changes, or production mutations. The additive migration adds a nonnegative monetary policy threshold and JSON financial request payload. Existing admissions and attendance kinds retain their constraints and behavior.

Implemented: installment concession request/reject/approve-and-apply; school-scoped inbox API and page (`/{schoolSlug}/fees/approvals`); policy API; live account/permission validation; independent approver; duplicate pending-request handling; optimistic resource revision validation; atomic amount updates, item totals, activity and audit; concurrent single decision.

Accountants must request concessions even with FEES:MANAGE. An active SCHOOL_ADMIN with finance access, different user identity from the maker, can decide. Super Admin cannot decide school financial requests. School administrators retain direct concessions unless the school enables the policy at or above its threshold. No policy record is created automatically; this preserves existing administrator behavior. Self-approval exceptions are deliberately not implemented in this increment.

The existing APPROVED status means the financial concession was applied in the same transaction. It is not a separately executable authorization ticket. Repeating a decision returns a conflict and cannot reapply it. Duplicate identical pending submissions return the existing request. Once resolved, another submission represents a new request. Expired requests can be rejected to clear the pending key; they cannot be approved.

## API and compatibility

PATCH /api/v1/student-fee-installments/{id}/concession retains its input. Accountant requests now return HTTP 202 with `{approvalRequired:true, requestId}` instead of applying a concession immediately. This is an intentional security behavior change. The web dialog recognizes it. Deployed Android clients must be verified against the new pending response before production rollout; compatibility is not certified.

GET /api/v1/finance-governance returns at most 100 recent requests; accountants see their own, school administrators see their school's requests. POST /api/v1/finance-governance/{id} accepts `{decision:"APPROVED"|"REJECTED"}`. PATCH /api/v1/finance-governance accepts `{enabled:boolean, threshold:number}` for school administrators. Pending requests block policy changes. No arbitrary financial payload is accepted from decision clients.

## Remaining Phase 5 work

- Cashfree refund authorization and durable provider retry/outbox design; manual payment reversals and other initiation paths.
- Expense requests/approvals and voiding controls.
- Payroll: no existing payroll workflow was found; architecture and accounting integration remain necessary.
- Discounts, scholarships, fee-plan/bulk adjustments, and sensitive export controls.
- Configurable delegated approvers, independently authorized small-school exceptions, recent-auth requirements for policy changes, policy UI and navigation, pagination.
- Full HTTP/web/Android regression, complete positive and negative finance matrix, audit retention/access protections (Phase 6).

Existing refund/reversal/expense behavior is unchanged and **does not yet meet Phase 5 separation-of-duties requirements**. Do not treat the concession increment as a platform-wide financial control.

## Migration, verification and rollback

Never apply to production without approval. Test with:

```
RUN_FINANCIAL_INTEGRATION=1 bash scripts/run-phase4-db-integration.sh
npm run validate
npm run typecheck
npm run lint
npm test
npm run build
```

The integration runner applies migration history only in a uniquely named disposable localhost database, tests historical Phase 4 and current-schema regressions, then tests finance and cleans up. Financial tests include independent approval denial, cross-school denial, concurrent reject/approve single winner, idempotent pending submission, balance totals, single activity record, stale revision rollback, and inactive-account rejection.

Rollback application changes only after resolving/exporting pending financial requests. Retain the additive columns and audit/request history; dropping them destroys approval evidence and is not the recommended rollback. Disabling the new code also restores the old accountant concession vulnerability, so operational access restrictions are required during any rollback. No existing payments or fees are backfilled or deleted.

## Files in this increment

- `prisma/schema.prisma` and `prisma/migrations/20270102010000_financial_governance/migration.sql`
- `src/features/finance-governance/{core,policy,service}.ts` and `ApprovalInbox.tsx`
- `src/app/api/v1/finance-governance/route.ts` and `[id]/route.ts`
- `src/app/[schoolSlug]/(app)/fees/approvals/page.tsx`
- Existing installment concession route and `ConcessionDialog.tsx`
- `src/lib/staff-permissions.ts` (explicit API access classification)
- `tests/financial-sod.test.ts`, `scripts/test-phase5-db-integration.ts`, and optional financial verification in the existing Phase 4 isolated runner
- This document and `IMPLEMENTATION_PROGRESS.md`

Phase 5 checks: 743 unit tests passed; schema validation and TypeScript passed; isolated PostgreSQL Phase 4 historical/current checks and financial checks passed. Final lint/build results are recorded in the implementation progress log.
