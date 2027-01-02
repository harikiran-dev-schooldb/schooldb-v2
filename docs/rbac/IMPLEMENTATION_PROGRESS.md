# SchoolDB — RBAC & Privacy Upgrade Implementation Progress

**Last Updated:** 2027-01-02  
**Current Active Phase:** Phases 1–7 implemented in local working tree; local validation pass verified (761/761 unit tests, `validate`, `typecheck`, `lint`, `build` all exit 0). External pre-production gates (staging migration dry run, gateway sandbox, Clerk HTTP E2E, Android test suite) remain pending before production approval.  
**Production Safety Status:** Zero production DB mutations, zero Neon/Clerk production changes, zero key rotations, zero commits/pushes, zero Vercel deploys. Pre-existing uncommitted `android/.version-code` preserved untouched. Full Phase 3 checkpoint archive (tracked + untracked files) saved at `/tmp/schooldb-phase3-checkpoint.tar.gz` alongside `/tmp/schooldb-phase2-phase3-backup.tar.gz` and `/tmp/schooldb-phase2-checkpoint.patch`.

---

## Phase Tracker

| Phase | Name | Status | Approval State | Verification Gate |
|---|---|---|---|---|
| **Phase 1** | Architecture Audit & Planning | **Completed** | Approved | 5 planning docs under `docs/rbac/` |
| **Phase 2** | Critical Authorization & Tenant-Isolation Security Hardening | **Completed** | Approved & Verified | `validate` ✅, `typecheck` ✅, `lint` ✅, `test` ✅ (710/710 pass), `build` ✅ |
| **Phase 3** | Independent Privacy Authority, Permission Revocation & Contact Vault Security | **Completed & Verified** | Approved & Accepted | `validate` ✅, `typecheck` ✅, `lint` ✅, `test` ✅ (723/723 pass), `build` ✅, **Isolated PostgreSQL 18.4 DB integration ✅** (4 historical + 16 regression checks) |
| **Phase 4** | Custom Designations, Permission Templates, Granular Actions & Data Scopes | **Completed & Verified** | Approved (Dev Only) | `validate` ✅, `typecheck` ✅, `lint` ✅, `test` ✅ (739/739 pass), `build` ✅, **Isolated PostgreSQL 18.4 DB integration ✅** (3 historical + 7 service/security checks) |
| **Phase 5** | Financial Separation of Duties (Concessions, Refunds/Reversals, Expenses/Payroll, Financial Exports) | **Implemented in Working Tree** | Authorized (Dev Only) | Migrations `20270102010000`, `20270102020000`, `20270102040000`; integration scripts wired in `run-phase4-db-integration.sh` (`RUN_FINANCIAL_INTEGRATION=1`) |
| **Phase 6** | Administrative UI & Centralized Audit Governance | **Implemented in Working Tree** | Dev Only | Migration `20270102030000_audit_governance`, `audit-context.ts`, `audit-extension.ts`, `audit-sanitization.ts`, `SavedPermissionPreview.tsx`, `scripts/test-phase6-audit.ts` |
| **Phase 7** | Comprehensive Security Regression & Production Readiness | **Implemented in Working Tree** | Dev Only (Staging/Prod Pending) | `scripts/test-phase7-readiness.ts`, `docs/rbac/VERIFIED_ROLE_MATRIX.md`; `validate` ✅, `typecheck` ✅, `lint` ✅, `test` ✅ (**761/761 pass**), `build` ✅ |

---

## Verification Results (Baseline → Phase 2 → Phase 3 → Phase 4)

| Command | Pre-Phase 2 | Post-Phase 2 | Post-Phase 3 | Post-Phase 4 |
|---|---|---|---|---|
| `npm run validate` | Exit 0 | Exit 0 | Exit 0 | **Exit 0** (Prisma schema valid, 0 warnings) |
| `npm run typecheck` | Exit 0 | Exit 0 | Exit 0 | **Exit 0** (0 TypeScript errors) |
| `npm run lint` | Exit 0 | Exit 0 | Exit 0 | **Exit 0** (0 ESLint errors, 0 warnings) |
| `npm test` | 697 pass, 0 fail | 710 pass, 0 fail | 723 pass, 0 fail | **739 pass, 0 fail** (+16 new Phase 4 unit tests) |
| `npm run build` | Not run pre-edit | Exit 0 | Exit 0 | **Exit 0** (Next.js 16.5.2 webpack build + 260/260 static pages) |
| `bash -n scripts/run-phase4-db-integration.sh` | N/A | N/A | N/A | **Exit 0** |
| Phase 3 PostgreSQL 18.4 Integration (`bash scripts/run-phase3-db-integration.sh`) | N/A | N/A | **Passed locally** (128+1 migrations, 8 backfill scenarios, 16/16 assertions) | **Resume rerun passed: 4 historical + 16 regression checks** |
| Phase 4 PostgreSQL 18.4 Integration (`bash scripts/run-phase4-db-integration.sh`) | N/A | N/A | N/A | **Resume run passed: 3 historical + 7 service/security checks** |

---

## Completed Tasks (Phase 4)
- [x] **Preservation & Phase 3 Checkpoint:** Preserved all Phase 2 & Phase 3 changes and uncommitted `android/.version-code`; created complete Phase 3 checkpoint archive `/tmp/schooldb-phase3-checkpoint.tar.gz` (tracked + untracked files).
- [x] **Additive Schema & Non-Expanding Backfill Migration (`prisma/schema.prisma`, `prisma/migrations/20270102000000_rbac_phase4_designations_templates_scopes/migration.sql`):**
  - Preserved exact 7 base roles in `enum Role` unchanged.
  - Added school-scoped `PermissionTemplate` and `SchoolDesignation` models with composite tenant FKs `(schoolId, permissionTemplateId)` and `(schoolId, designationId)` using `ON DELETE RESTRICT` (preventing cross-school assignment while preserving non-null `schoolId`; archival uses `isActive = false`).
  - Added additive `Membership` fields: `designationId String?`, `permissionTemplateId String?`, `actionPermissions String[] @default([])`, `dataScope Json?` while preserving `designation String?`, `permissions String[]`, and `customPermissionsEnabled`.
  - Deterministic, non-expanding backfill maps existing non-empty `Membership.designation` strings into `SchoolDesignation` rows without modifying `customPermissionsEnabled`, `permissions`, `actionPermissions`, `permissionTemplateId`, `isPrivacyAuthority`, or `authorizationVersion`.
  - Regenerated Prisma client and `src/features/privacy/server-contact-models.ts`.
- [x] **Central Authorization Engine, Granular Actions & Data Scopes:**
  - `src/lib/authorization/actions.ts`: Valid resource→actions matrix (`VIEW`, `CREATE`, `UPDATE`, `DELETE`, `APPROVE`, `REJECT`, `EXPORT`, `IMPORT`, `ASSIGN`, `LOCK`, `UNLOCK`, `PUBLISH`, `ARCHIVE`), backward-compatible derivation from `VIEW`/`MANAGE`, deny-by-default for unknown resources/actions, explicitly excluding Phase 5 financial approval actions (`FEES:APPROVE`, `FEES:REJECT`) and privacy/vault actions.
  - `src/lib/authorization/scopes.ts`: Schema-backed `DATA_SCOPE_LEVELS` (`OWN`, `ASSIGNED`, `CLASS`, `SECTION`, `SCHOOL`), explicit `DEFERRED_DATA_SCOPES = ["DEPARTMENT"]` rejection (no `Department` model/column in `prisma/schema.prisma`), `normalizeDataScope`, `isScopeWithinCeiling`, `didScopeNarrow`, `isResourceInDataScope`, `buildStudentScopeWhere`, `buildClassSectionScopeWhere`.
  - `src/lib/authorization/types.ts` & `src/lib/authorization/engine.ts`: Deterministic `resolveEffectivePermissions()` precedence (`ADMIN_ROLE` / `SELF_SERVICE_ROLE` / `STAFF_OVERRIDE` > `PERMISSION_TEMPLATE` > `BASE_ROLE`), granular action evaluation, data scope evaluation, preserving all Phase 2 & Phase 3 security invariants.
  - `src/lib/auth.ts` & `src/features/reports/report-export.service.ts`: Single-query `schoolDesignation` + `permissionTemplate` projection in `requireMembership()` (zero N+1), plus `toAuthorizationActor`, `getEffectivePermissionsForMembership`, and `requireGranularAction`.
- [x] **Designations, Permission Templates, Revocation & Mobile Compatibility:**
  - `src/features/designations/defaults.ts`: 13 default school designations, 11 role-derived permission templates, `validateDelegationBoundary`, `didPermissionsNarrow`.
  - `src/features/designations/service.ts`: `ensureSchoolDefaults`, designation CRUD, template CRUD/duplicate/archive with live-inheritance multi-staff transactional `revokeStaffAuthorizations()`, `updateStaffAuthorizationProfile()` with school-entity validation for `classIds`/`sectionIds`, delegation-boundary enforcement, and `AuditLog`.
  - 5 strict-admin API routes (`requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"])` under `ROLE_ONLY` `/api/v1/staff-accounts`):
    - `src/app/api/v1/staff-accounts/designations/route.ts`
    - `src/app/api/v1/staff-accounts/designations/[id]/route.ts`
    - `src/app/api/v1/staff-accounts/templates/route.ts`
    - `src/app/api/v1/staff-accounts/templates/[id]/route.ts`
    - `src/app/api/v1/staff-accounts/[id]/authorization/route.ts`
  - `src/app/api/v1/mobile/context/route.ts`: Strictly additive response fields (`designationId`, `permissionTemplateId`, `permissionTemplateName`, `effectivePermissionSource`, `actionPermissions`, `dataScope`) preserving full Android backward compatibility.
- [x] **Administration UI:**
  - `src/features/users/DesignationsAndTemplatesManager.tsx` (light-native with dark-mode support, zero dark hero banners; tabs for Designations, Templates, and Assign & Preview with Effective Permission Preview).
  - Mounted in `src/app/[schoolSlug]/(app)/users/page.tsx` for `SUPER_ADMIN` and `SCHOOL_ADMIN`.
- [x] **Tests & Isolated PostgreSQL 18 Integration Suite:**
  - New unit tests: `tests/designations-and-templates.test.ts`, `tests/action-permissions.test.ts`, `tests/data-scopes.test.ts` (all passing; 739/739 total).
  - New isolated DB integration runner: `scripts/run-phase4-db-integration.sh` (hardened with `host(inet_server_addr())`, ambient env scrubbing, `DB_CREATED`, `KEEP_DB_ON_FAIL`, strict `< PHASE4_MIGRATION` filter) + `scripts/test-phase4-db-integration.ts` (5 live DB assertions).

---

## Resume Verification — Reported Integration Failures

- Fixed the historical Phase 3 owner-deletion assertion to accept PostgreSQL `restrict_violation` (`23001`) as well as `foreign_key_violation` (`23503`), while requiring the exact `SchoolVault_schoolId_ownerMembershipId_fkey` constraint. The database restriction is unchanged.
- Replaced the `ApiError` constructor parameter property with an explicit typed field assignment, preserving its API and allowing Node 22 strip-only TypeScript execution.
- Actual isolated local PostgreSQL reruns passed: Phase 3 **4 historical + 16 current-schema checks**; Phase 4 **3 historical + 7 service/security checks**. Both runners exited 0 and cleaned up their temporary databases.
- `npm test`: **739 passed, 0 failed**. `npm run typecheck` and `npm run validate`: **exit 0**.
- `npm run lint` and `npm run build`: **exit 0**. Build used the installed WASM fallback because the native SWC package is missing; compilation, TypeScript, and page generation completed successfully. `git diff --check`: **exit 0**.
- No production migrations, deployments, encryption changes, or production data mutations were performed.

## Next Session Resume Point

Phase 4 database verification is complete. Phases 5–7 remain pending; the broader enterprise upgrade is not yet complete. The next implementation phase is financial separation of duties.

## Phase 5 — Development increment in progress

User authorized Phase 5 development; production and encryption remain excluded. Fee-concession governance is implemented using the existing governance models. Phase 5 remains **partial**: refunds, reversals, expenses, payroll, exports and exception policies remain outstanding. See [Phase 5 scope, compatibility and migration notes](PHASE5_FINANCIAL_GOVERNANCE.md). Do not infer financial-governance completion from the earlier Phase 4 checkpoint.

### Phase 5 concession increment — actual verification

- `npm run validate`: exit 0.
- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0 after correcting inbox initialization to load on the server.
- `npm test`: 743 passed, 0 failed.
- `npm run build`: exit 0 (native SWC missing; installed WASM fallback succeeded).
- `RUN_FINANCIAL_INTEGRATION=1 bash scripts/run-phase4-db-integration.sh`: exit 0; historical Phase 4 checks, current-schema regression and financial integration checks all passed. PostgreSQL emitted a pg driver concurrent-query deprecation warning; compatibility with future pg@9 requires review.
- `git diff --check`: exit 0.
- Migration applied only in runner-created temporary localhost databases; no production deployment/migration and no encryption changes.

Next implementation work remains Phase 5 refund/reversal orchestration, expense approvals, financial exports, payroll architecture and small-school exception governance. No additional approval is needed for authorized reversible development work; production and encryption restrictions remain in force.

## Phase 5 — Refund and payment reversal increment

Implemented school-scoped independent approvals for manual reversals and Cashfree refunds, durable refund commands, live-authorized leased dispatch, atomic and idempotent provider reconciliation, dispatch outcome auditing, and inbox controls. Existing payments/allocations and legacy refund records are preserved. No production or encryption operations performed. See [refund/reversal scope, migration, rollout and rollback](PHASE5_REFUNDS_REVERSALS.md). Phase 5 remains partial; expenses, payroll, exports and exception policies remain outstanding.

Actual verification: `RUN_FINANCIAL_INTEGRATION=1 bash scripts/run-phase4-db-integration.sh` exited 0 (3 historical Phase 4 checks, 7 current-schema groups, concession checks and 10 new payment approval groups). `npm test`: **747 passed, 0 failed**. `npm run lint`, `npm run typecheck`, `npm run validate`, `npm run build`, `bash -n scripts/run-phase4-db-integration.sh` and `git diff --check`: **exit 0**. Build used the installed WASM fallback because native SWC is absent. The existing pg concurrent-query deprecation warning remains a future-driver compatibility issue. No real provider transport was used by the isolated suites. Gateway sandbox, HTTP end-to-end and Android verification remain pending before production approval.
