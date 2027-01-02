# SchoolDB — Phased RBAC, Privacy & Authorization Implementation Plan

**Execution Rule:** Each phase is independently testable and requires explicit user approval before starting.  
**Production Safety:** Never touch production DB, Neon settings, Clerk production config, Vercel deploys, or existing Vault encryption algorithms without explicit approval. All schema changes must be additive and backward-compatible with deployed web and Android apps.

---

## Phase 1 — Architecture Audit & Planning *(Current — Read-Only)*
- **Status:** Complete upon user review of `docs/rbac/*`.
- **Deliverables:** `ARCHITECTURE_AUDIT.md`, `PERMISSION_MATRIX.md`, `SECURITY_RISKS.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_PROGRESS.md`.

---

## Phase 2 — Critical Authorization & Tenant-Isolation Security Hardening
**Goal:** Eliminate confirmed authorization bypasses (CV-03), establish a verified test baseline, centralize authorization evaluation, and close any cross-tenant IDOR gaps (PV-01, PV-02, PV-03) **without breaking existing permissions or Android clients**.

### Scope & File-Level Plan
1. **Verified Baseline (Preflight):** Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate`, and `npm run build` in local dev to record exact baseline results before editing any code.
2. **Centralized Authorization Engine (`src/lib/authorization/` — new cohesive module, reusing `src/lib/auth.ts` & `src/lib/staff-permissions.ts`):**
   - `src/lib/authorization/types.ts` — Six-layer `AuthContext`, `AuthorizeRequest`, `AuthDecision` (with structured denial reason & permission source for Phase 6 preview).
   - `src/lib/authorization/engine.ts` — Deny-by-default `authorize()` evaluating active user, active membership, school feature flags, base role, non-delegable guards, module permissions, teacher feature switches, and data scope.
   - `src/lib/authorization/scopes.ts` — Centralized scope helpers unifying `teacherClassScope`, `requireTeacherStudent`, and `requireStudentAccess`.
3. **Fix Custom Permission Bypass (`src/lib/auth.ts`, `src/lib/staff-permissions.ts`):**
   - Add `requireRoleStrict(allowedRoles, schoolSlug?)` (non-overridable by `customPermissionsEnabled`) and tighten `requireRole()` / `requirePermission()` so `customPermissionsEnabled` only applies to explicitly `delegable` rules and never overrides admin-only, financial-approval, or privacy routes.
   - Replace unsafe coarse URL-prefix overrides on sensitive routes with explicit resource + action checks.
4. **Tenant Isolation & IDOR Verification:**
   - Audit and harden `src/lib/support-tickets.ts` (`supportActor`), `src/features/students/student-document-access.ts`, self-service `/api/v1/my/**` and `/api/v1/mobile/family/**` routes, and any `findUnique`/`update`/`delete` missing `schoolId: membership.schoolId`.
5. **Database Changes:** **None** in Phase 2 (zero migration risk).
6. **Rollback Strategy:** Pure application-layer changes; revert PR/branch cleanly with zero DB impact.
7. **Security Acceptance Criteria & Tests:**
   - New `tests/authorization-engine.test.ts` and `tests/tenant-isolation.test.ts`.
   - Negative tests proving `customPermissionsEnabled` cannot bypass `requireRoleStrict` or non-delegable endpoints.
   - Negative tests proving multi-school users cannot read/write School B records using School A context or manipulated IDs.
   - All baseline `typecheck`, `lint`, `test`, `validate`, `build` commands pass.

---

## Phase 3 — Independent Privacy Authority, Permission Revocation & Contact Vault Security
**Goal:** Decouple Principal privacy authority from designation strings (CV-01), remove `SUPER_ADMIN` school-privacy bleed (CV-02), centralize immediate permission revocation (CV-04), and harden school-controlled Contact Vault recovery governance while **preserving existing AES-256-GCM cryptography**.

### Scope & File-Level Plan
1. **Additive Schema Migration (`prisma/schema.prisma` + new migration):**
   - Extend `Membership` (avoiding unnecessary new tables) with:
     - `isPrivacyAuthority Boolean @default(false)`
     - `privacyAuthorityGrantedAt DateTime?`
     - `privacyAuthorityGrantedBy String?`
     - `authorizationVersion Int @default(1)` (for immediate cache/session invalidation without killing unrelated Clerk sessions).
   - Add partial unique index in PostgreSQL migration: at most one active `isPrivacyAuthority = true` per `schoolId` (or enforce via `Serializable` transaction + index).
   - Extend `SchoolVault` with optional `ownerMembershipId String?` referencing `Membership(schoolId, id)` for explicit cryptographic ownership binding.
   - **Safe Backfill Migration:** Automatically set `isPrivacyAuthority = true` (and `SchoolVault.ownerMembershipId`) for every existing active `SCHOOL_ADMIN` whose normalized `designation = 'PRINCIPAL'` so **zero** legitimate Principals lose Vault ownership during rollout.
2. **Privacy Authority Decoupling:**
   - Update `src/features/privacy/privacy-policy-core.ts` (`canOwnSchoolVault`, `canManageSchoolPrivacy`), `src/features/privacy/vault-authorization.ts`, `src/features/contact-access/policy.ts`, `src/features/privacy/principal-succession.service.ts`, and `src/lib/access-control.ts`.
   - Separate `canConfigurePlatformPrivacy` (`SUPER_ADMIN`, pre-activation/global flags only) from `canManageSchoolPrivacy` (school Privacy Authority only).
   - Update `principal-succession.service.ts` to transfer `isPrivacyAuthority` and `SchoolVault.ownerMembershipId` atomically instead of relying on renaming `designation` to `"Principal"`.
3. **Centralized Permission Revocation (`src/lib/authorization/revocation.ts`):**
   - Invoked on staff deactivation (`setStaffAccountActive`), role change (`updateStaffAccount`), permission removal (`setStaffPermissions`), teacher assignment changes, and `emergencyRevokeStaffAccess`.
   - On deactivation / membership removal: immediately revoke `ContactAccessGrant`, pending `ContactAccessRequest`/`ContactRevealRequest`/`ContactChangeRequest`, `AuthenticationEvent`, `VaultDevice`, increment `authorizationVersion`, and revoke Clerk sessions.
   - On permission removal / teacher assignment change: increment `authorizationVersion`, invalidate authorization caches, and revoke only affected `ContactAccessGrant`s / sensitive sessions without terminating unrelated login sessions.
4. **Contact Vault Recovery Governance:**
   - Preserve existing AES-256-GCM, `VaultKeyVersion`, `VaultDeviceKeyEnvelope`, and 2-envelope `VaultRecoveryEnvelope` cryptography untouched.
   - Add audited recovery-ceremony workflow (`src/features/privacy/vault-recovery-governance.service.ts`) for Principal resignation/device loss using the school's verified offline recovery envelopes + recent reauthentication + mandatory revocation of former owner's devices and `isPrivacyAuthority`.
5. **Safe Production Migration Deployment & Rollback Sequence:**
   - **Pre-deploy audit (read-only):** Before applying `20270101223000_rbac_phase3_privacy_authority` in staging or production, run read-only SQL checks to identify schools with ambiguous Vault ownership (multiple active `SCHOOL_ADMIN`s with normalized designation `'PRINCIPAL'`, multiple approved `VaultDevice` owners, or conflicting `VaultDevice` owner vs. designation). Never guess or auto-assign ambiguous schools.
   - **Step 1 — Additive Migration First (Zero Downtime):** Apply `npx prisma migrate deploy` while old application instances and existing Android APKs are still serving traffic. All new columns (`Membership.isPrivacyAuthority`, `privacyAuthorityGrantedAt`, `privacyAuthorityGrantedBy`, `authorizationVersion`, `SchoolVault.ownerMembershipId`, `AuthenticationEvent.authorizationVersion`) are additive with safe defaults or nullable, so old Prisma clients and deployed Android clients continue working without error.
   - **Step 2 — Post-Migration Backfill Verification (Read-Only):** Verify that (a) every unambiguous school has `isPrivacyAuthority = true` on the expected `SCHOOL_ADMIN` and matching `SchoolVault.ownerMembershipId` where a vault exists, (b) zero ambiguous schools were misassigned, (c) zero `Membership` rows violate `isPrivacyAuthority = true AND role != 'SCHOOL_ADMIN'`, and (d) encrypted `Student` contact ciphertext and `VaultRecoveryEnvelope` rows are untouched.
   - **Step 3 — Reconcile Ambiguous Schools (If Any):** For any school intentionally left unbackfilled due to ambiguity, complete an audited administrative reconciliation assigning the verified Privacy Authority (`isPrivacyAuthority = true` and `SchoolVault.ownerMembershipId`) before deploying code that fails closed on null `ownerMembershipId`.
   - **Step 4 — Deploy Phase 3 Application Build:** Generate Prisma client (`npx prisma generate`) during build and deploy the new Next.js application. Existing Android clients remain API-compatible because `/api/v1/mobile/context` and existing endpoints preserve all prior response fields.
   - **Step 5 — Rollback Safety:** If the Phase 3 application release must be rolled back, revert the application deployment first while leaving the additive schema columns in place (old application instances ignore the new columns). Never drop columns or run destructive `prisma migrate reset` on production. Any `ownerMembershipId` / `isPrivacyAuthority` data remains intact for re-deployment.
6. **Security Acceptance Criteria & Tests:**
   - `tests/privacy-authority.test.ts`, `tests/permission-revocation.test.ts`, updated `tests/privacy-policy.test.ts` and `tests/principal-succession.test.ts`.
   - Prove renaming/creating a `"Principal"` designation confers zero Vault/privacy rights; prove `SUPER_ADMIN` cannot approve contact requests or mutate active school privacy policy; prove deactivation immediately invalidates grants and sensitive sessions.

---

## Phase 4 — Custom Designations, Permission Templates, Granular Actions & Data Scopes *(Implemented — Pending Local DB Integration Run)*
**Goal:** Enable flexible school-specific designations, reusable permission templates, Layer 5 sensitive action permissions, and Layer 4 data scopes safely (now that privacy authority is decoupled in Phase 3).

### Implemented Scope & Notes
1. **Additive Schema Migration (`20270102000000_rbac_phase4_designations_templates_scopes`):**
   - `SchoolDesignation` and `PermissionTemplate` with composite tenant FKs `(schoolId, designationId)` and `(schoolId, permissionTemplateId)` (`ON DELETE RESTRICT`; archival via `isActive = false`).
   - Additive `Membership` fields: `designationId`, `permissionTemplateId`, `actionPermissions String[] @default([])`, `dataScope Json?` (preserving `designation`, `permissions`, `customPermissionsEnabled`).
   - Deterministic, non-expanding backfill of existing `Membership.designation` strings into `SchoolDesignation` without altering permissions, privacy authority, or `authorizationVersion`.
2. **Backend Services, APIs & UI:**
   - `src/lib/authorization/actions.ts`, `src/lib/authorization/scopes.ts` (schema-backed `OWN`/`ASSIGNED`/`CLASS`/`SECTION`/`SCHOOL`; `DEPARTMENT` explicitly deferred/rejected), `src/lib/authorization/engine.ts`, `src/lib/auth.ts`.
   - `src/features/designations/defaults.ts` (13 default designations, 11 templates) and `src/features/designations/service.ts` (CRUD, live template inheritance with transactional multi-staff `revokeStaffAuthorizations()`, delegation-boundary checks, school-entity scope validation, `AuditLog`).
   - 5 strict-admin API routes under `/api/v1/staff-accounts/{designations,templates,[id]/authorization}` (`requireRoleStrict`), additive `/api/v1/mobile/context`, and `src/features/users/DesignationsAndTemplatesManager.tsx` mounted in `/[schoolSlug]/users`.
3. **Rollback Strategy:** All new tables and nullable columns are additive; revert application code first while keeping additive schema intact.
4. **Verification:** `validate`, `typecheck`, `lint`, `npm test` (739/739 pass), `npm run build`, and `bash -n scripts/run-phase4-db-integration.sh` all passed. Pending local execution of `bash scripts/run-phase4-db-integration.sh` outside the agent sandbox.

---

## Phase 5 — Financial Separation of Duties (SoD)
**Goal:** Implement configurable maker-checker financial approval workflows with transactional, concurrency-safe, idempotent execution and self-approval prevention.

### Scope & File-Level Plan
1. **Additive Schema Migration:**
   - `FinancialApprovalPolicy`: `schoolId (unique)`, `requireConcessionApproval`, `concessionThreshold`, `requireRefundApproval`, `refundThreshold`, `requireReversalApproval`, `requireExpenseApproval`, `expenseThreshold`, `requirePayrollApproval`, `allowSmallSchoolSelfApproval (Boolean @default(false))`, `smallSchoolPolicyAuthorizedBy`, `smallSchoolPolicyAuthorizedAt`.
   - `FinancialApprovalRequest`: `id`, `schoolId`, `operationType` (`CONCESSION`, `REFUND`, `REVERSAL`, `EXPENSE`, `PAYROLL`), `entityType`, `entityId`, `amount (Decimal)`, `payload (Json)`, `reason`, `status` (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `EXECUTED`), `requestedByMembershipId`, `decidedByMembershipId?`, `decidedAt?`, `decisionNote?`, `idempotencyKey (unique per schoolId)`.
2. **Backend Services:**
   - `src/features/finance-governance/service.ts` & `repository.ts` — Request, approve, reject, and execute workflows inside `Serializable` transactions with strict `requestedByMembershipId !== decidedByMembershipId` check (unless explicitly authorized small-school policy is active and audited).
   - Integrate with:
     - `src/app/api/v1/fee-payments/[id]/void/route.ts` (non-destructive reversal/adjustment record).
     - Cashfree/online refunds, fee concessions/waivers/discounts, `src/features/expenses/actions.ts`, and payroll runs.
3. **Rollback Strategy:** Additive tables; existing posted payments/expenses remain untouched.
4. **Security Acceptance Criteria & Tests:**
   - `tests/financial-sod.test.ts` — Accountant can collect fees & request refunds/concessions/reversals, cannot self-approve; concurrent double-approval is idempotent/rejected; small-school override requires explicit policy and writes an audit record.

---

## Phase 6 — Administrative UI & Centralized Audit Improvements
**Goal:** Upgrade centralized audit logging (metadata, sanitization, immutability, denial logging) and deliver clean, light-native/dark-mode-ready governance UIs using SchoolDB's existing design system.

### Scope & File-Level Plan
1. **Centralized Audit Upgrade (`prisma/schema.prisma`, `src/lib/audit.ts`, `src/features/audit-logs/`):**
   - Additive fields on `AuditLog`: `actorDesignation String?`, `approvalRef String?`, `correlationId String?`, `outcome String @default("SUCCESS")`.
   - Add centralized `sanitizeAuditMetadata()` stripping passwords, tokens, keys, recovery secrets, and decrypted phone/contact values before persistence.
   - Add DB-level immutability trigger on `AuditLog` preventing `UPDATE`/`DELETE` (except controlled retention purge role if configured).
   - Log authorization denials for sensitive endpoints and all permission/designation/privacy/financial approval changes.
2. **Administrative UI (`src/features/users/`, `src/features/privacy/`, `src/features/finance-governance/`, `src/app/[schoolSlug]/(app)/settings/`):**
   - Designation & permission template manager.
   - Staff permission override editor (module + data scope + sensitive actions).
   - **Effective Permission Preview** ("Why can/can't this user perform X?" showing base role, designation template, overrides, teacher switches, school feature flags, and privacy restrictions).
   - Financial approval policy settings & Pending Approvals inbox.
   - Enhanced Audit Log viewer with filters for actor, designation, module, outcome, and correlation ID.
3. **Security Acceptance Criteria & Tests:**
   - `tests/audit-sanitization.test.ts`, `tests/effective-permission-preview.test.ts`.
   - Verify secrets/decrypted contacts never appear in `AuditLog`; verify UI never relies on client-side hiding for security.

---

## Phase 7 — Comprehensive Testing & Production Readiness
**Goal:** Full security regression suite, migration/rollback verification on isolated staging DB, performance benchmarking, and production rollout checklist.

### Scope
1. End-to-end backend-bypass security regression tests covering all 7 roles, custom designations, overrides, data scopes, cross-tenant isolation, Parent/Student isolation, Principal-only privacy, Super Admin restrictions, Vault succession/recovery, financial SoD, immediate revocation, and Android API compatibility.
2. Migration dry-run & rollback test on an isolated development/staging database (never production).
3. Query performance & authorization overhead check (ensuring zero N+1 regressions on hot paths).
4. Final `npm run typecheck && npm run lint && npm test && npm run validate && npm run build && npm run security:secrets`.
5. Production migration & rollback runbook ready for explicit user approval.
