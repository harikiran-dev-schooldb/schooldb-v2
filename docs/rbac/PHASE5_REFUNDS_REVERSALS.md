# Phase 5: refund and payment reversal approvals

Development implementation; no production migrations, deployments, gateway requests or encryption changes performed.

## Assessment and implementation

The existing payment void API initiated Cashfree refunds or reversed manual payments immediately. The reversal algorithm already retained payment/allocation records. Cashfree already had pending refund records, provider identities, webhook reconciliation and staff reconciliation. However, refund creation could race, provider status and ledger changes committed separately, and reconciliation could initiate a refund without checking current staff authorization.

Implemented in order:

1. Reuse GovernanceRequest kinds FINANCIAL_REFUND and FINANCIAL_REVERSAL, existing effective permissions and serializable transaction retries.
2. Turn the existing void endpoint into a request endpoint. Every refund/reversal requires independent school approval; these operations have no threshold or self-approval exception in this increment.
3. Apply manual reversals, activity and approval audit in one transaction using the extracted existing reversal algorithm. Preserve payments and allocations. Reject mismatched tenant/enrollment allocations, allocation totals and negative resulting balances rather than clamping inconsistent data.
4. On refund approval, create exactly one CashfreeRefund command linked to the school-scoped approval. No provider call occurs in the transaction. A PENDING or successful existing refund blocks new requests for that payment.
5. Dispatch explicitly through the inbox/API, with a two-minute renewable-after-expiry lease and a stable providerRefundId derived from the request ID. Revalidate maker, approver and executor membership, module/action permission, scope and payment revision before dispatch. Release with a matching lease token and audit returned/uncertain outcomes without exception text. A crashed process leaves a lease that can expire.
6. Reconcile provider status, ledger balances, activity and refund audit atomically. Repeated confirmations cannot debit twice, and delayed non-success responses cannot downgrade SUCCESS. Reconciliation is observation only; it cannot initiate or retry money movement.

The existing governance status and pending-key CHECK constraints remain unchanged. APPROVED means applied for concessions/manual reversals, and authorized/persisted for gateway refund commands. Refund execution state is the existing CashfreeRefund.status. Failed/cancelled provider refunds require reconciliation and, if another attempt is appropriate, a new independent request; uncertain PENDING commands must reuse their existing identity.

## Authorization matrix

All allowed operations require active school membership, effective FEES:MANAGE and FEES:UPDATE and the existing finance route restriction (`fees/collection`), plus applicable data scope. Explicit custom denial overrides module defaults.

| Base role | Submit refund/reversal | Decide | Dispatch approved refund |
|---|---|---|---|
| School Admin | Yes | Other maker only | Yes |
| Accountant | Yes | No | Yes |
| Super Admin | No through API | No | No |
| Teacher | No | No | No |
| Receptionist | No | No | No |
| Parent | No | No | No |
| Student | No | No | No |

Designations and ordinary templates cannot grant financial approval authority. Requests expire for approval after 24 hours; expired requests can be rejected. Approvals bind the payment revision. Dispatch also requires that the original payment revision and current authorization remain valid. A provider-confirmed transfer is reconciled even if a staff account was subsequently revoked; reconciliation records an already external effect, rather than authorizing a new transfer.

## API and user compatibility

- Existing POST `/api/v1/fee-payments/{id}/void` retains `{reason}` but intentionally returns HTTP 202 with `{approvalRequired:true, requestId}`. It no longer reverses or refunds immediately. Super Admin platform access does not authorize school refund requests.
- Existing POST `/api/v1/finance-governance/{id}` accepts APPROVED/REJECTED for the new kinds as well as concessions.
- New POST `/api/v1/finance-governance/{id}/execute` dispatches/retries an independently approved refund. Caller cannot supply amount, payment ID or refund reason.
- The existing financial inbox at `/{schoolSlug}/fees/approvals` shows amounts and refund state, and provides dispatch/retry controls. The payment dialog now explains approval and shows the pending response message.
- Scheduled reconciliation and provider webhooks only observe provider state. They cannot dispatch a newly approved or uncertain refund.

Android response-envelope shape is retained, but existing clients must handle the intentional HTTP 202/pending result before production rollout. Android end-to-end compatibility is not yet certified. The low-level unused immediate void/refund service methods were removed to avoid retaining an alternate initiating path.

## Database, rollout and rollback

Additive migration: `20270102020000_financial_payment_approvals`.

Adds a nullable unique approvalRequestId and lease fields to CashfreeRefund; adds GovernanceRequest school/id uniqueness and a composite tenant FK from refund to request with RESTRICT deletion. Existing refund records retain NULL approval references and remain observable through reconciliation. No balances, accounts, payment history or encryption keys are backfilled or modified by migration.

Before production approval, inventory legacy PENDING refunds and resolve uncertain provider state. Legacy refunds with no approval cannot be newly dispatched by the new path; this is an intentional security restriction. They must be reconciled at the provider and handled through a reviewed school-authorized process, not silently grandfathered into new transfer authority. Do not run old refund-initiating application/background versions alongside the new workflow.

Roll back application code only after stopping dispatch and assessing pending commands. Keep the additive columns, refund identities and approval/audit history. Old application versions can reinstate immediate reversal and background refund-initiation bypasses, so a rollback requires an operational block on those paths. Never delete pending refund records to retry a transfer. Never drop the new columns as a routine rollback.

## Verification and limits

Run `RUN_FINANCIAL_INTEGRATION=1 bash scripts/run-phase4-db-integration.sh`. The runner uses a disposable localhost database, applies the migration chain and runs the historical/current Phase 4, concession, and new payment suites. The 10 payment groups exercise concurrent duplicate submissions, independent-role/tenant/scope/action denials, concurrent reversal approvals, original payment/allocation retention, stale/expired requests, concurrent refund approvals, tenant FK, approver deactivation, dispatch leases, simulated transport uncertainty, stable retry identities, lease recovery, concurrent confirmations, monotonic SUCCESS and atomic ledger-error rollback. No gateway transport is used by database tests.

Unit tests additionally exercise dispatch short-circuiting, token-bound cleanup on uncertainty, completed-command replay and the read-only reconciliation boundary. HTTP end-to-end tests and a gateway sandbox exercise remain required before production rollout. Local tests establish local concurrency properties; they do not certify a provider's network-level exactly-once guarantee. Retry logic first reads provider refunds and then reuses the same provider identity. An in-flight external call cannot be recalled by later permission revocation; authorization is checked immediately before claiming dispatch.

Phase 5 remains partial: expenses, payroll, sensitive exports, policy exception/delegation configuration and broader client verification remain outstanding. Financial refund/reversal thresholds and self-approval exceptions are deliberately not offered here.

## Files in this increment

- `prisma/schema.prisma`, additive payment approval migration
- `src/features/finance-governance/access.ts`, `core.ts`, `payment-core.ts`, `policy.ts`, `refund-dispatch.ts`, `service.ts`, `ApprovalInbox.tsx`
- Existing fee-payment void route and new finance-governance execute route
- Existing fee-payments repository/service, extracted `src/features/fee-payments/reversal-core.ts`
- Existing Cashfree service, extracted `src/features/online-payments/refund-reconciliation-core.ts`
- Existing payment dialog and financial approvals page
- Generated contact relation metadata (schema relations only; no cryptographic behavior change)
- `scripts/test-phase5-payment-approvals.ts`, optional financial runner invocation, `tests/refund-dispatch.test.ts`
- RBAC progress and financial scope documentation

### Actual verification results

- Disposable PostgreSQL integration runner: exit 0; historical/current Phase 4, concessions and all 10 payment approval groups passed.
- Unit tests: 747 passed, 0 failed.
- Prisma validation, TypeScript, ESLint, production build: exit 0.
- Shell syntax and diff whitespace checks: exit 0.
- Build completed using existing WASM fallback; pg emitted the existing concurrent-query deprecation warning. Neither dependency behavior was changed in this increment.
