# SchoolDB — Security Risks, Vulnerability Register & Threat Model

**Audit Date:** 2027-01-01  
**Classification Discipline:** Every finding is strictly categorized as **Confirmed Vulnerability**, **Potential Vulnerability Requiring Verification**, **Architectural Limitation**, **Missing Functionality**, or **Optional Security Enhancement**.

---

## 1. Confirmed Vulnerabilities

### CV-01: Principal Privacy Authority & Vault Ownership Coupled to Designation String
- **Category:** Confirmed Vulnerability (High)
- **Status:** Remediated in Phase 3 (Unit & build verified; pending local isolated PostgreSQL 18 DB integration run)
- **Affected Files & Lines:**
  - `src/features/privacy/privacy-policy-core.ts:32-42` (`isPrincipalDesignation`, `canManageSchoolPrivacy`, `canOwnSchoolVault`)
  - `src/features/privacy/principal-succession.service.ts:44-79` (mutates `designation` to `"Principal"` / `"Former Principal"`)
  - `src/features/privacy/vault-authorization.ts:11-34` (`requireCurrentVaultDevice`, `requireCurrentVaultPrincipal`)
  - `src/features/contact-access/policy.ts:15-17` (`canApproveContactAccess`)
  - 38 total call sites across `src/`.
- **Relevant Authorization Logic:** `canOwnSchoolVault` returns `actor.role === "SCHOOL_ADMIN" && normalizeDesignation(actor.designation) === "PRINCIPAL"`.
- **Required Preconditions:** Any workflow that creates, edits, or renames a `SCHOOL_ADMIN` designation to `"Principal"` (or introduces custom designations before decoupling) or any DB/import path that sets `designation = "Principal"`.
- **Expected Security Behavior:** Contact Vault ownership and Principal privacy authority must be governed by an explicit, non-delegable school-scoped authority record/flag independent of any display designation string.
- **Actual Observed Behavior:** Privacy authority is inferred from string matching on `Membership.designation`. While `staff-account.service.ts:106-114` and `:185-193` currently guard against duplicate `"Principal"` accounts, coupling authority to a mutable display string makes custom designation management unsafe and conflates HR titles with cryptographic ownership.
- **Potential Impact:** Privilege escalation to school privacy controller and contact-request approver if designation creation/editing is opened up; accidental loss of legitimate Vault ownership if a Principal's title is edited.
- **Proposed Remediation:** Phase 3 — Introduce explicit, non-delegable privacy authority (e.g., `Membership.isPrivacyAuthority` + `SchoolVault.ownerMembershipId` or `SchoolPrivacyAuthority` constraint), backfill existing active Principals safely, and decouple `canOwnSchoolVault`/`canManageSchoolPrivacy` from `designation`.
- **Regression Tests:** Verify creating/renaming a designation to `"Principal"` grants zero privacy or Vault privileges; verify a `SCHOOL_ADMIN` with `isPrivacyAuthority = true` retains access regardless of display title.

### CV-02: Super Admin Granted School-Level Privacy Management Authority
- **Category:** Confirmed Vulnerability (High)
- **Status:** Remediated in Phase 3 (Unit & build verified; pending local isolated PostgreSQL 18 DB integration run)
- **Affected Files & Lines:**
  - `src/features/privacy/privacy-policy-core.ts:36-38` (`canManageSchoolPrivacy` returns `actor.role === "SUPER_ADMIN" || ...`)
  - `src/lib/access-control.ts:17,23-26` (`SUPER_ADMIN` receives `PERMISSIONS.MANAGE_SCHOOL_PRIVACY`)
  - `src/features/privacy/privacy-policy.ts:88-90` (`updateSchoolPrivacyPolicy` checks `canManageSchoolPrivacy`)
- **Relevant Authorization Logic:** `canManageSchoolPrivacy` returns `true` for `SUPER_ADMIN`.
- **Required Preconditions:** Authenticated `SUPER_ADMIN` account with membership in a school.
- **Expected Security Behavior:** Platform administration must be separated from school-controlled sensitive privacy operations; `SUPER_ADMIN` must not approve contact requests, own the Vault, or weaken a school's active privacy policy unilaterally.
- **Actual Observed Behavior:** `SUPER_ADMIN` passes `canManageSchoolPrivacy` across 19 call sites (including `updateSchoolPrivacyPolicy`, `privacy-rollout.service.ts`, and `confidential-care-policy.ts`).
- **Potential Impact:** Platform admin can alter school privacy settings or access privacy-gated workflows intended solely for the school's Privacy Authority.
- **Proposed Remediation:** Phase 3 — Split `canConfigurePlatformPrivacy` (global/onboarding pre-activation only) from `canManageSchoolPrivacy` (strictly school Privacy Authority only) and remove `MANAGE_SCHOOL_PRIVACY` from `SUPER_ADMIN` in `access-control.ts`.
- **Regression Tests:** Negative tests confirming `SUPER_ADMIN` receives `403` on school contact-access approval, school privacy policy mutation after activation, and Vault owner operations.

### CV-03: Coarse URL-Prefix Custom Permission Override in `requireRole()` and `requirePermission()`
- **Category:** Confirmed Vulnerability (High)
- **Status:** Remediated & Verified in Phase 2
- **Affected Files & Lines:**
  - `src/lib/auth.ts:115-138` (`requireRole`)
  - `src/lib/auth.ts:143-179` (`requirePermission`)
  - `src/lib/staff-permissions.ts:138-219, 250-272` (`API_ACCESS_RULES`, `permissionPolicyForRequest`)
- **Relevant Authorization Logic:** In `requireRole(allowedRoles)`, if `!allowedRoles.includes(membership.role)`, access is **still granted** whenever `membership.customPermissionsEnabled && policy?.modules.some(m => isModuleEnabledForSchool(...) && hasModuleAccess(membership, m, policy.required))`.
- **Required Preconditions:** A `SCHOOL_ADMIN` enables `customPermissionsEnabled` for a `TEACHER`, `ACCOUNTANT`, or `RECEPTIONIST` and grants `MANAGE` on a broad module (e.g., `FEES`, `STUDENTS`, `ACADEMICS`, `STAFF`).
- **Expected Security Behavior:** Custom module permissions should delegate ordinary operational routes without bypassing non-delegable role restrictions (e.g., admin-only destructive actions, financial approvals, staff permission delegation, or privacy endpoints) or relying solely on broad URL prefix matches.
- **Actual Observed Behavior:** Because `API_ACCESS_RULES` maps entire prefixes (e.g., `/api/v1/fee-`, `/api/v1/operations`, `/api/v1/students`, `/api/v1/teachers`) to `MANAGE`, any route under those prefixes calling `requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"])` is bypassed by a non-admin with `customPermissionsEnabled` and module `MANAGE`! Even `requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ)` can be bypassed if the pathname maps to `STUDENTS:VIEW`.
- **Potential Impact:** Horizontal/vertical privilege escalation for delegated staff into admin-only sub-endpoints under shared URL prefixes (e.g., voiding payments, modifying grading/academic setup, accessing private student fields, or bulk operations).
- **Proposed Remediation:** Phase 2 — Introduce explicit `delegable?: boolean` / `requireRoleOnly()` (non-overridable) vs. centralized `authorize({ module, action, scope, nonDelegable })` so non-delegable role checks, sensitive financial actions, and privacy checks can **never** be bypassed by `customPermissionsEnabled` or URL prefix matching.
- **Regression Tests:** Verify a `TEACHER`/`RECEPTIONIST` with `customPermissionsEnabled = true` and `STUDENTS:MANAGE` / `FEES:MANAGE` is rejected (`403`) on non-delegable admin endpoints and sensitive actions.

### CV-04: Incomplete Revocation on Ordinary Staff Deactivation and Permission Removal
- **Category:** Confirmed Vulnerability (Medium-High)
- **Status:** Remediated in Phase 3 (Unit & build verified; pending local isolated PostgreSQL 18 DB integration run)
- **Affected Files & Lines:**
  - `src/features/users/staff-account.service.ts:252-289` (`setStaffAccountActive`)
  - `src/features/users/staff-account.service.ts:291-327` (`setStaffPermissions`)
- **Relevant Authorization Logic:** `setStaffAccountActive` only updates `membership.isActive`; `setStaffPermissions` only updates `customPermissionsEnabled` and `permissions`.
- **Required Preconditions:** A staff member holds an active `ContactAccessGrant`, pending `ContactRevealRequest`, or active `AuthenticationEvent` (sensitive session), and is deactivated or has permissions removed via the standard staff UI (rather than `emergencyRevokeStaffAccess`).
- **Expected Security Behavior:** Deactivating a staff account must immediately revoke active contact grants, pending contact requests/reveals, sensitive `AuthenticationEvent`s, and trusted `VaultDevice`s, and invalidate authorization caches. Removing sensitive module permissions must revoke affected grants/caches without unnecessarily terminating unrelated sessions.
- **Actual Observed Behavior:** Only `emergencyRevokeStaffAccess` performs cascade revocation; ordinary deactivation leaves `ContactAccessGrant`s unrevoked (re-enabling the account could resurrect stale grants) and leaves `AuthenticationEvent`s live until expiry, and does not write an audit log for `setStaffPermissions`.
- **Potential Impact:** Stale contact grants and sensitive session tokens remain valid after administrative changes; missing audit trail for permission modifications.
- **Proposed Remediation:** Phase 3 — Centralize revocation in a shared `revokeStaffAuthorizations()` service invoked by `setStaffAccountActive`, `updateStaffAccount`, `setStaffPermissions`, teacher assignment updates, and `emergencyRevokeStaffAccess`.
- **Regression Tests:** Verify deactivation immediately revokes `ContactAccessGrant`, `AuthenticationEvent`, and `VaultDevice`, and that permission removal takes effect on the very next web/Android API call.

---

## 2. Potential Vulnerabilities Requiring Verification (Phase 2 Audit)

### PV-01: Client-Supplied `x-school-slug` Header & Cross-Tenant IDOR Surface
- **Affected Files & Lines:** `src/proxy.ts:86-93`, `src/lib/auth.ts:42-44`.
- **Observation:** `proxy.ts` preserves an incoming `x-school-slug` header on `/api/*` requests. While `requireMembership` verifies the user has an active membership in that school, if a user belongs to **two schools** (e.g., `school-a` and `school-b`), any endpoint that queries a resource by `id` without `schoolId: membership.schoolId` (or via nested Prisma relations) could allow cross-tenant access.
- **Verification Plan (Phase 2):** Audit all 434 API routes and 16 server actions for missing `schoolId` predicates on `findUnique`/`update`/`delete` and nested queries; verify `supportActor` (`src/lib/support-tickets.ts`) and document download routes (`api/v1/students/[id]/documents/[documentId]/download`).

### PV-02: Native Support API (`api/v1/support/*`) Independent Auth Surface
- **Affected Files & Lines:** `src/proxy.ts:47,55`, `src/lib/support-tickets.ts` (14 routes).
- **Observation:** `proxy.ts` intentionally bypasses Clerk navigation protection for `/api/v1/support/*` so `supportActor()` can verify native Android bearer tokens.
- **Verification Plan (Phase 2):** Audit `supportActor()`, `visibleTicket()`, and `ticketVisibility()` for strict school isolation, active-membership checks, and role/action boundaries.

### PV-03: Self-Service Parent/Student Endpoints & Downloads
- **Affected Files & Lines:** `src/lib/student-access.ts`, `src/app/api/v1/my/**`, `src/app/api/v1/mobile/family/**`, `src/app/api/v1/students/[id]/documents/[documentId]/download/route.ts`.
- **Verification Plan (Phase 2):** Confirm every self-service route, report download, and notification feed validates `studentId` against `requireStudentAccess` and never leaks sibling/peer or other-school records via query params or cached responses.

---

## 3. Architectural Limitations

### AL-01: Contact Vault Non-Cooperative Recovery Cryptographic Boundary
- **Affected Files:** `src/features/privacy/vault.service.ts`, `src/features/privacy/vault-crypto.ts`, `src/features/privacy/principal-succession.service.ts`.
- **Threat Model Analysis:**
  - The Contact Vault uses client-side AES-256-GCM with keys wrapped to approved Principal devices (`VaultDeviceKeyEnvelope`) and 2 offline recovery arrangements (`VaultRecoveryEnvelope`, PBKDF2-SHA-256 @ 310k iterations).
  - **Strength:** SchoolDB servers and `SUPER_ADMIN` cannot decrypt student contact data.
  - **Limitation:** If a Principal resigns uncooperatively or loses all devices, recovery **requires** the school's offline recovery credentials (passphrases/recovery kits held by school governance). Without those recovery credentials, no server-side workflow can decrypt existing ciphertext without breaking zero-knowledge guarantees.
  - **Policy:** Never introduce server-held escrow keys or Super Admin decryption bypasses. Phase 3 will document and harden the school-controlled recovery-kit ceremony (independent school governance verification + reauthentication + mandatory former-owner device revocation + key rotation) while preserving the existing AES-256-GCM cryptography intact.

### AL-02: Dual Competing Authorization Modules
- **Affected Files:** `src/lib/access-control.ts` vs. `src/lib/staff-permissions.ts` vs. `src/lib/teacher-access.ts`.
- **Impact:** Split mental model makes it easy for new endpoints to check one system and miss another. Phase 2 will unify evaluation behind a single `authorize()` entrypoint that composes all 6 layers cleanly.

---

## 4. Missing Functionality

- **MF-01 (Financial Separation of Duties):** Direct `FeePayment` voids (`src/app/api/v1/fee-payments/[id]/void/route.ts`), `Expense` posting/voiding (`src/features/expenses/actions.ts`), refunds, concessions/waivers, and `PayrollRun` approvals lack maker-checker workflows, amount thresholds, and self-approval blocks (Phase 5).
- **MF-02 (Flexible Designations & Permission Templates):** **Implemented in Phase 4** (school-scoped `SchoolDesignation` and `PermissionTemplate` with composite tenant FKs, delegation-boundary checks, and live-inheritance revocation; pending local PostgreSQL 18 DB integration run).
- **MF-03 (Action-Level Permissions & Data Scope Configuration):** **Implemented in Phase 4** (granular action matrix excluding Phase 5 `FEES:APPROVE`/`FEES:REJECT`, and schema-backed `OWN`/`ASSIGNED`/`CLASS`/`SECTION`/`SCHOOL` scopes; `DEPARTMENT` scope explicitly deferred due to absence of `Department` model in `prisma/schema.prisma`).
- **MF-04 (Audit Log Metadata & Redaction):** `AuditLog` lacks `actorDesignation`, `approvalRef`, `correlationId`, `outcome`, centralized PII/secret sanitization, and denial logging (Phase 6).
- **MF-05 (Administrative Governance UI):** **Partially Implemented in Phase 4** (Designation/Template manager and Effective Permission Preview added in `src/features/users/DesignationsAndTemplatesManager.tsx`; Financial approval inbox and enhanced Audit Log viewer remain for Phase 5/6).

---

## 5. Optional Security Enhancements

- **OE-01 (PostgreSQL RLS):** Deferred per feasibility assessment in `ARCHITECTURE_AUDIT.md` Section 5; requires separate approval and dual Neon DB roles.
- **OE-02 (Step-up Reauthentication for High-Value Financial Approvals):** Configurable recent-auth (`requireSensitiveSession`) threshold for refunds/reversals above a school-defined amount (Phase 5 optional toggle).

---

## 6. Phase 3 & Phase 4 Security Verification Status (2027-01-02)
- **CV-01, CV-02, CV-04 (Phase 3):** Confirmed remediated and verified via unit tests (723/723) and local PostgreSQL 18.4 integration suite (128+1 migrations, 8 backfill scenarios, 16/16 live DB assertions).
- **Phase 4 Invariants Verified:** Designations, permission templates, granular action permissions, and data scopes cannot grant Privacy Authority, Vault ownership, contact approval, `SUPER_ADMIN` privacy access, or Phase 5 financial approval rights (`FEES:APPROVE`, `FEES:REJECT`). Cross-school designation/template assignment is blocked at both service layer and PostgreSQL composite FK layer.
