# SchoolDB — Enterprise RBAC, Privacy & Authorization Architecture Audit

**Audit Date:** 2027-01-01  
**Mode:** Read-Only Architecture & Security Audit (Phase 1)  
**Target Repository:** `schooldb` (Next.js 16.5.2, Prisma 7.10.1, PostgreSQL/Neon via `@prisma/adapter-pg`, Clerk 7.7.0, Android & Support Android clients)

---

## 1. Executive Baseline

SchoolDB is a production multi-tenant school management platform with substantial existing authorization, tenant-scoping, and privacy infrastructure:

- **Database Schema (`prisma/schema.prisma`)**: 184 models, 92 enums, 128 SQL migrations.
- **Base Roles (`enum Role`)**: Exactly 7 base roles already exist: `SUPER_ADMIN`, `SCHOOL_ADMIN`, `TEACHER`, `ACCOUNTANT`, `RECEPTIONIST`, `PARENT`, `STUDENT`.
- **API & Action Surface**: 434 Next.js App Router API endpoints (`src/app/api/**/route.ts`) and 16 Server Action files (`"use server"`).
- **Middleware (`src/proxy.ts`)**: Clerk middleware enforcing authentication on non-public routes (except `/api/v1/support/*`, which authenticates inside handlers for native Android compatibility), injecting `x-school-method`, `x-school-pathname`, and `x-school-slug`.
- **Mobile Clients**: Unified ERP Android app (`android/`, 151 Kotlin files) and Support Android app (`school-support-android/`, 34 Kotlin files), hydrated via `GET /api/v1/mobile/context`.
- **Automated Test Suite**: 193 unit/policy test files (`tests/*.test.ts`) plus Playwright E2E suites (`e2e/`). *Note: Baseline tests have not yet been executed in this audit session and are therefore not claimed as passing until verified in Phase 2 preflight.*

---

## 2. Existing Architecture Assessment

### 2.1 Authentication & Tenant Resolution
- **Identity Provider**: Clerk (`@clerk/nextjs/server`). Users map to `User.clerkUserId`, with per-school `Membership` records (`@@unique([userId, schoolId])`, `isActive`).
- **School Context (`src/proxy.ts`, `src/lib/auth.ts`, `src/lib/tenant-context.ts`)**:
  - For web pages (`/{schoolSlug}/...`), `proxy.ts` extracts `schoolSlug` from the URL path and sets `x-school-slug` and `x-school-pathname`.
  - For `/api/*` requests, `proxy.ts` sets `x-school-pathname` and preserves any client-provided `x-school-slug` header, falling back to same-origin `Referer` if absent (`src/proxy.ts:84-93`).
  - `requireMembership()` (`src/lib/auth.ts:21-71`) resolves `requestedSchoolSlug` via `requireSchoolSlug(schoolSlug ?? requestHeaders.get("x-school-slug"))`, then queries `prisma.membership.findFirst({ where: { userId, isActive: true, school: { slug: requestedSchoolSlug } } })`.
  - Because every membership lookup verifies `userId + isActive + school.slug` in PostgreSQL, a forged `x-school-slug` cannot grant access to a school the user does not belong to; however, multi-school users can switch tenant context via header if an endpoint trusts a path/body resource ID without scoping its Prisma query by `membership.schoolId`.

### 2.2 Authorization Layers Currently in Place
Currently, authorization is split across **four overlapping mechanisms**:
1. **Base Role & Legacy Permission Map (`src/lib/access-control.ts`)**: Defines `OPERATIONAL_ROLES`, `SELF_SERVICE_ROLES`, and 6 coarse `PERMISSIONS` (`STUDENT_DIRECTORY_READ`, `STUDENT_PRIVATE_READ`, `FEE_READ`, `ATTENDANCE_READ`, `STAFF_READ`, `MANAGE_SCHOOL_PRIVACY`).
2. **Module Permissions & URL-Prefix Policy (`src/lib/staff-permissions.ts`)**: Defines 20 `STAFF_PERMISSION_MODULES`, `NONE`/`VIEW`/`MANAGE` levels, `DEFAULT_ROLE_LEVELS` for `TEACHER`, `ACCOUNTANT`, `RECEPTIONIST`, `ROUTE_MODULES`, and `API_ACCESS_RULES` (prefix-matched against `x-school-pathname` + HTTP method). `Membership.customPermissionsEnabled` + `Membership.permissions` (`String[]`) replace defaults when enabled.
3. **Teacher Feature Switches & Assignment Scoping (`src/lib/teacher-access.ts`, `src/lib/auth.ts`)**: 8 boolean flags on `Teacher` (`studentDetailsAccess`, `feeAccess`, `resultAccess`, `timetableAccess`, `attendanceAccess`, `homeworkAccess`, `examAccess`, `marksEntryAccess`) plus scoped guards (`requireTeacherStudent`, `requireTeacherAllocation`, `requireTeacherTimetable`, `requireTeacherAttendanceSession`, `requireTeacherClassSection`, `requireClassTeacherClassSection`, `requireTeacherExamSchedule`).
4. **Parent/Student Self-Service Isolation (`src/lib/student-access.ts`)**: `listAccessibleStudents` and `requireStudentAccess` enforce `Student.clerkId` (exactly 1 active/alumni student for `STUDENT`) and `ParentStudentLink` (`active: true`, `student.status: "ACTIVE"` for `PARENT`).

### 2.3 Privacy Authority & Contact Vault Cryptography
- **Encryption Architecture**: School-controlled AES-256-GCM Contact Vault (`SchoolVault`, `VaultKeyVersion`, `VaultDevice`, `VaultDeviceKeyEnvelope`, `VaultRecoveryEnvelope` with PBKDF2-SHA-256 @ 310,000 iterations, `EncryptedStudentData`, `EncryptedModuleContact`). Keys are wrapped to approved Principal devices and verified recovery envelopes; the server does not hold plaintext vault decryption keys.
- **Recent Authentication (`src/lib/sensitive-session.ts`)**: 15-minute `AuthenticationEvent` bound to `(schoolId, userId, sessionFingerprint)` verified against Clerk's `sessions.getSession(sessionId)`.
- **Succession & Emergency Revocation**:
  - `src/features/privacy/principal-succession.service.ts`: Cooperative Principal-to-successor device key wrapping under `Serializable` transaction, requiring 2 verified recovery envelopes and no pending key rotation.
  - `src/features/privacy/emergency-access.service.ts`: Principal-initiated emergency deactivation of a staff member, revoking `ContactAccessGrant`, pending requests, `ContactRevealRequest`, `ContactChangeRequest`, `AuthenticationEvent`, `VaultDevice`, and active Clerk sessions.
- **Critical Architectural Coupling**: `canOwnSchoolVault` and `canManageSchoolPrivacy` (`src/features/privacy/privacy-policy-core.ts:32-42`) derive authority from `normalizeDesignation(actor.designation) === "PRINCIPAL"`, and `canManageSchoolPrivacy` also returns `true` for `SUPER_ADMIN`.

### 2.4 Financial Workflows
- Existing models: `FeeCategory`, `FeePlan`, `StudentFee`, `StudentFeeInstallment`, `FeePayment`, `FeePaymentAllocation`, `CashfreePaymentOrder`, `CashfreeRefund`, `DirectUpiPaymentSubmission`, `Expense`, `SalaryStructure`, `PayrollRun`, `PayrollEntry`.
- Current state: `FeePayment` void (`/api/v1/fee-payments/[id]/void`) and `Expense` create/void (`src/features/expenses/actions.ts`) use `requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"])` directly with no maker-checker approval workflow, no configurable amount thresholds, and no self-approval prevention.

### 2.5 Audit Logging
- `AuditLog` (`prisma/schema.prisma`) and `writeAuditLog`/`recordAuditLog` (`src/lib/audit.ts`) capture `schoolId`, `actorUserId`, `actorName`, `actorRole`, `module`, `action`, `entityType`, `entityId`, `summary`, `metadata`, `createdAt`.
- Database-level audit triggers exist in `20261208210000_contact_access_foundation` and `20261211131000_business_statement_audit`.
- Missing fields/controls: `actorDesignation`, `approvalRef`, `correlationId`, `outcome`, centralized PII/secret redaction before write, and logging of authorization denials and ordinary permission changes.

---

## 3. Individual Verification of the 42 API Routes Without Direct `requireRole`/`requireTenant` Calls

All 42 routes flagged in the initial scan were individually inspected. **Zero routes were found to be unauthenticated.**

| # | Route | Methods | Guard / Mechanism Invoked | Classification |
|---|---|---|---|---|
| 01 | `api/v1/alumni/[id]/route.ts` | `PATCH` | `requireAlumniAccess` (`@/features/alumni/service`) | Protected by delegated service authorization |
| 02 | `api/v1/alumni/route.ts` | `GET, POST` | `requireAlumniAccess` (`@/features/alumni/service`) | Protected by delegated service authorization |
| 03 | `api/v1/attendance/session/[id]/correction/route.ts` | `POST` | `requireTeacherAttendanceSession` (`@/lib/auth`) | Protected by delegated service authorization |
| 04 | `api/v1/attendance/session/[id]/route.ts` | `GET` | `requireTeacherAttendanceSession`, `requireTeacherFeatureAccess` | Protected by delegated service authorization |
| 05 | `api/v1/attendance/session/[id]/unlock-request/route.ts` | `POST` | `requireTeacherAttendanceSession`, `requireTeacherFeatureAccess` | Protected by delegated service authorization |
| 06 | `api/v1/automation-actions/approve/route.ts` | `POST` | `requireAutomationAccess` (`@/features/automation/access`) | Protected by delegated service authorization |
| 07 | `api/v1/automation-rules/[id]/preview/route.ts` | `GET` | `requireAutomationAccess` | Protected by delegated service authorization |
| 08 | `api/v1/automation-rules/[id]/route.ts` | `PATCH, DELETE` | `requireAutomationAccess` | Protected by delegated service authorization |
| 09 | `api/v1/automation-rules/[id]/run/route.ts` | `POST` | `requireAutomationAccess` | Protected by delegated service authorization |
| 10 | `api/v1/automation-rules/pause/route.ts` | `PATCH` | `requireAutomationAccess` | Protected by delegated service authorization |
| 11 | `api/v1/automation-rules/route.ts` | `GET, POST` | `requireAutomationAccess` | Protected by delegated service authorization |
| 12 | `api/v1/communications/org/route.ts` | `GET` | `requirePlatformOwner` (`@/lib/business-owner`) | Protected by alternative authentication |
| 13 | `api/v1/contact-access/route.ts` | `GET, POST` | `contactAccessWorkspace` & service handlers (`@/features/contact-access/service`) | Protected by delegated service authorization |
| 14 | `api/v1/contact-changes/route.ts` | `GET, POST` | `change.service.ts` handlers (`requireTenant`, `canOwnSchoolVault`) | Protected by delegated service authorization |
| 15 | `api/v1/contact-delivery/route.ts` | `GET, POST` | `delivery.service.ts` handlers (`requireTenant`, `canOwnSchoolVault`) | Protected by delegated service authorization |
| 16 | `api/v1/exams/[examId]/failures/route.ts` | `GET` | `requireExamFailureAccess` (`@/features/exams/services/exam-failure-access`) | Protected by delegated service authorization |
| 17 | `api/v1/exams/[examId]/subject-performance/route.ts` | `GET` | `requireExamPerformanceAccess` | Protected by delegated service authorization |
| 18 | `api/v1/exams/failure-options/route.ts` | `GET` | `requireExamFailureAccess` | Protected by delegated service authorization |
| 19 | `api/v1/exams/schedules/[scheduleId]/marks/route.ts` | `GET, PUT` | `requireTeacherExamSchedule`, `requireTeacherFeatureAccess` | Protected by delegated service authorization |
| 20 | `api/v1/my/alumni/[studentId]/route.ts` | `GET, PATCH` | `getOwnAlumniProfile` / `updateOwnAlumniProfile` (`@/features/alumni/self-service`) | Protected by delegated service authorization |
| 21 | `api/v1/notifications/route.ts` | `GET, PATCH` | `notificationContext` (`@/features/notifications/service`) | Protected by delegated service authorization |
| 22 | `api/v1/privacy/data-retention/route.ts` | `GET, PATCH` | `dataRetentionSnapshot` / `updateDataRetentionPolicy` | Protected by delegated service authorization |
| 23 | `api/v1/privacy/emergency-revocation/route.ts` | `POST` | `emergencyRevokeStaffAccess` (`requireTenant`, `canOwnSchoolVault`, `requireSensitiveSession`) | Protected by delegated service authorization |
| 24 | `api/v1/privacy/principal-succession/route.ts` | `POST` | `requestSuccessionDevice` / `transferPrincipalVaultOwnership` | Protected by delegated service authorization |
| 25 | `api/v1/student-follow-ups/[id]/route.ts` | `PATCH` | `requireStudentFollowUpAccess` | Protected by delegated service authorization |
| 26 | `api/v1/student-follow-ups/options/route.ts` | `GET` | `requireStudentFollowUpAccess` | Protected by delegated service authorization |
| 27 | `api/v1/student-follow-ups/route.ts` | `GET, POST` | `requireStudentFollowUpAccess` | Protected by delegated service authorization |
| 28 | `api/v1/students/[id]/documents/[documentId]/download/route.ts` | `GET` | `requireStudentDocumentAccess` (`@/features/students/student-document-access`) | Protected by delegated service authorization |
| 29–42 | `api/v1/support/*` (14 routes: `analytics`, `devices`, `staff`, `students`, `tickets`, `tickets/[id]`, `tickets/[id]/attachments`, `tickets/[id]/attachments/[attachmentId]`, `tickets/[id]/delivery/retry`, `tickets/[id]/draft`, `tickets/[id]/messages`, `tickets/bulk`, `tickets/updates`, `tickets/workspace`) | `GET, POST, PATCH, DELETE` | `supportActor` + `visibleTicket` / `ticketVisibility` (`@/lib/support-tickets`) | Protected by alternative authentication (native Support Android bearer verification; `Requires further verification` in Phase 2 for tenant/action edge cases inside `supportActor`) |

---

## 4. Requirement-by-Requirement Classification

| Requirement | Classification | Rationale |
|---|---|---|
| 1. Existing architecture & repo audit | **Already implemented** (Phase 1) | Completed read-only; documented in `docs/rbac/`. |
| 2. Preserve 7 base roles | **Already implemented** | `enum Role` matches exact 7 roles. |
| 3. Flexible designation management | **Missing** | Currently free-text `Membership.designation` + 6 hardcoded presets. Blocked behind Phase 3 (privacy decoupling). |
| 4. Six-layer authorization architecture | **Partially implemented** | Layers 1, 3, partial 4, partial 6 exist; Layers 2 & 5 missing; Layers 1/3/4/6 not unified. |
| 5. Centralized authorization enforcement | **Requires architectural review** | Overlapping guards in `auth.ts`, `access-control.ts`, `staff-permissions.ts`, `teacher-access.ts`; coarse URL-prefix override in `requireRole`/`requirePermission`. |
| 6. Strict multi-tenant isolation | **Requires security improvement** | Strong app-layer `schoolId` conventions, but needs systematic IDOR audit, explicit server-side context verification, and RLS feasibility assessment (see Section 5). |
| 7. Strengthen Principal privacy authority | **Requires security improvement** | Coupled to `designation === "PRINCIPAL"` string; `SUPER_ADMIN` included in `canManageSchoolPrivacy`. |
| 8. Contact Vault ownership transfer & recovery | **Requires architectural review** | Cooperative succession & 2-envelope recovery exist; non-cooperative recovery requires cryptographic review without weakening AES-256-GCM zero-knowledge guarantees. |
| 9. Financial separation of duties | **Missing** | No maker-checker approvals, thresholds, or self-approval blocks for voids, refunds, concessions, expenses, or payroll. |
| 10. Centralized audit logging | **Partially implemented** | `AuditLog` exists; lacks designation, correlation ID, approval ref, outcome, centralized redaction, and auth-denial logging. |
| 11. Administrative UI | **Partially implemented** | Basic staff/privacy UIs exist; missing designation/template editor, scope/action config, effective-permission preview, and financial approval inbox. |
| 12. Immediate permission revocation | **Requires security improvement** | Implemented in `emergencyRevokeStaffAccess`, missing from ordinary staff deactivation, role change, and permission edits. |
| 13. Parent & Student isolation | **Partially implemented** | `student-access.ts` is solid; requires negative IDOR coverage across downloads, reports, search, and mobile family APIs. |
| 14. Database migrations & production safety | **Already implemented** | Additive Prisma migration pipeline and validation scripts exist. |
| 15. Automated security & regression testing | **Partially implemented** | 193 unit tests exist; missing cross-tenant, action-level, SoD, revocation, and backend-bypass regression suites. |

---

## 5. PostgreSQL Row-Level Security (RLS) Feasibility Evaluation

Before assuming PostgreSQL RLS is mandatory, we evaluated it against SchoolDB's actual runtime stack (`src/lib/prisma.ts`, Neon PostgreSQL, Prisma 7.10.1, `@prisma/adapter-pg`):

| Dimension | Assessment |
|---|---|
| **Connection Pooling (`pg.Pool` + Neon)** | `src/lib/prisma.ts` uses a shared `pg.Pool` (`max: 5` on Vercel, `10` locally) with `@prisma/adapter-pg`. Session-level `SET app.current_school_id` is **unsafe** under pooled connections because state leaks across requests unless strictly wrapped in `BEGIN; SET LOCAL ...; COMMIT;` transactions. |
| **Prisma Client Ergonomics** | Enforcing `SET LOCAL` requires wrapping **every** read and write query in an interactive `$transaction` via a Prisma Client extension, which increases round-trips on Neon serverless, complicates existing `Serializable` transactions (`vault.service.ts`, `principal-succession.service.ts`), and interacts with `serverContactExtension`. |
| **Background Jobs & Platform Admin** | 10+ `/api/cron/*` routes, webhooks (`/api/v1/webhooks/*`, `/api/v1/public/payments/cashfree/webhook`), and `SUPER_ADMIN` / `requirePlatformOwner` cross-school operations require a `BYPASSRLS` role or explicit system-context switching, adding operational risk if credentials are misconfigured. |
| **Migrations & Neon** | Prisma migrations run as the database owner (which bypasses RLS unless `FORCE ROW LEVEL SECURITY` is set, which in turn breaks migration/backfill scripts). Requires dual DB roles (`app_user` vs. `migration_owner`). |
| **Performance** | Adding `SET LOCAL` transactions around every `GET` request adds latency on Neon and can hurt query plans if policies join parent tables. |

**Recommendation (Do NOT implement RLS without separate approval):**  
Prioritize **hardened application-layer tenant isolation** in Phase 2 (centralized `authorize()` context, Prisma tenant-scoping lint/guardrail helpers, composite `(schoolId, id)` unique keys where missing, and automated cross-tenant IDOR regression tests). Revisit PostgreSQL RLS only as an optional Phase 7+ defense-in-depth proposal using a dedicated non-owner Neon role and scoped `SET LOCAL` transactions if commercial compliance (e.g., SOC 2 / enterprise school contract) specifically mandates database-enforced RLS.

---

## 6. Verified Baseline & Validation Commands

Existing validation commands in `package.json`:
- `npm run typecheck` (`tsc --noEmit`)
- `npm run lint` (`eslint`)
- `npm test` (`node --experimental-strip-types --test tests/*.test.ts`)
- `npm run validate` (`prisma validate`)
- `npm run build` (`prisma generate && node scripts/generate-server-contact-models.mjs && next build --webpack`)
- `npm run security:secrets` (`node scripts/scan-secrets.mjs`)

**Baseline & Verification Status:** Executed and verified through Phase 4 (`npm run validate`, `npm run typecheck`, `npm run lint`, `npm test` — 739/739 pass, `npm run build` — exit 0). Isolated PostgreSQL 18.4 Phase 3 integration passed locally (128+1 migrations, 8 backfill scenarios, 16/16 assertions); Phase 4 isolated PostgreSQL integration (`scripts/run-phase4-db-integration.sh`) is implemented and syntax-checked, pending local execution outside the agent sandbox.

---

## 7. Phase 4 Schema & Architecture Updates (2027-01-02)
- **Additive Models:** Added school-scoped `SchoolDesignation` and `PermissionTemplate` with composite tenant foreign keys `(schoolId, designationId)` and `(schoolId, permissionTemplateId)` (`ON DELETE RESTRICT`) on `Membership`, plus additive `actionPermissions String[] @default([])` and `dataScope Json?`.
- **Single-Query Authorization Hydration:** `requireMembership()` (`src/lib/auth.ts`) includes `schoolDesignation` and `permissionTemplate` in the cached membership query (zero N+1 overhead).
- **Schema-Backed Data Scopes Only:** Implemented `OWN`, `ASSIGNED`, `CLASS`, `SECTION`, and `SCHOOL` in `src/lib/authorization/scopes.ts`; explicitly deferred and rejected `DEPARTMENT` because `prisma/schema.prisma` contains no `Department` model or column.
- **Mobile Compatibility:** `GET /api/v1/mobile/context` extended strictly additively with `designationId`, `permissionTemplateId`, `permissionTemplateName`, `effectivePermissionSource`, `actionPermissions`, and `dataScope`.
