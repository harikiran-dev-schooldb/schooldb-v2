# SchoolDB 7.3 implementation report

Status date: 11 December 2026 (IST)  
Branch: `codex/schooldb-7.3-enterprise-privacy`  
Draft PR: [#72](https://github.com/harikiran-dev-schooldb/schooldb-v2/pull/72)  
Production activation: **disabled**  
Merged/deployed: **no**

## Implemented

### 7.3.1 — encrypted contact sharing

- Principal-mediated, one-field encrypted delivery binds recipient membership, Clerk session fingerprint, school, student, field, key version, request and ephemeral recipient key.
- Principal browsers decrypt only the requested Vault field and re-encrypt it to an ephemeral RSA-3072 staff key. The server stores only encrypted delivery material.
- Grants support assigned, selected and school-wide scope; null expiry means “Never expires — until revoked”. Every reveal revalidates active membership, module permission, current assignment, grant and session.
- Delivery is one-time, no-store, hidden after at most 30 seconds and concealed on focus/tab loss. Android cache/offline guards and both apps' `FLAG_SECURE` protections remain active.
- Production delivery remains release-gated. SchoolDB does not claim it can erase information that a recipient copied or photographed.

### 7.3.2 — maker-checker contact changes

- Staff can request add, correct, replace or remove operations for allowlisted contact fields, with mandatory reason, batch limits and expected-record revision.
- Requests are encrypted to approved Principal devices. The Principal sees decrypted current/proposed values only in the protected browser and approves or rejects.
- Compare-and-swap revision checks prevent stale overwrite. Existing plaintext and encrypted copies are preserved; no migration deletes production data.

### 7.3.3 — session-bound authorization

- Sensitive events bind to the exact Clerk session fingerprint and expire after the existing recent-authentication window.
- Vault, privacy policy, rollout, changes, succession, retention and emergency access operations require fresh active tenant membership and recent session evidence.
- Emergency staff revocation disables membership, grants, pending requests/reveals, sensitive-session events and trusted Vault devices, then requests Clerk session revocation. Provider follow-up is surfaced if Clerk is unavailable.

### 7.3.4 — centralized privacy boundary

- A database-backed school boundary activates for encrypted/no-collection policy, approved rollout, emergency hold or the existing synthetic preview.
- Reviewed student CRUD, search, support roster, compliance, mobile admin/teacher, student/teacher exports, comprehensive reports, bulk writes and full snapshots mask contacts, remove phone search predicates or fail closed.
- API routes have explicit permission or role-only classifications; CI rejects unclassified routes.

### 7.3.5 — safe history

- Student activity and audit views/exports use privacy-safe structured projections. Phone-like values, emails, recovery material, ciphertext and arbitrary sensitive metadata are redacted.
- Contact access has a dedicated Principal view with decision, scope, field, session/device hints, pagination limits and append-only database events.

### 7.3.6 — privacy alerts

- Existing durable in-app/push delivery is reused for requests, approvals, rejections, revocations, contact changes and security events.
- School-specific reveal/denial thresholds, escalation membership, notification enablement and hourly deduplication are stored in PostgreSQL.
- Encrypted and legacy reveal paths contribute to anomaly counts. Payloads contain no contact values, keys, recovery codes or authentication secrets.

### 7.3.7 — Privacy & Security workspace

- Web workspace combines readiness, Vault/recovery/devices, encrypted delivery, contact changes, migration, key rotation, rollout, audit and non-destructive retention controls.
- Responsive/light/dark behavior uses existing shared components. Main and Support Android retain secure-window and Android 8+ requirements, but the new succession, retention and maker-checker experiences are not complete native Android interfaces.

### 7.3.8 — controlled rollout

- Eight school-scoped states are versioned and append-only. Transitions are sequential, recently authenticated and readiness-gated.
- Emergency hold never exposes legacy contacts or restores revoked grants.
- Activation remains code-locked. Independent protocol review, provider recovery drill, credential rotation and exposure audit are explicit false readiness gates.

### 7.3.9 — CI and production readiness

- Routine CI builds debug/release variants, runs JVM tests and debug/release lint, and compiles instrumentation APKs for both Android apps without starting emulators. Optional emulator jobs report skipped unless manually enabled.
- Tracked-file credential scanning and a ten-class production rotation policy are enforced. Production rotation requires dated external evidence.
- Disposable PostgreSQL migration, tenant-isolation, contact-constraint and dump/restore checks are in CI. Restore queries are pg 9 compatible.
- Production dependency audit reports zero vulnerabilities. No release-candidate dependency was introduced.

## Additional enterprise controls

- Principal succession registers a successor device, validates RSA-3072 fingerprint and active key version, requires two verified recovery copies and no pending rotation, wraps the existing key to the successor, and transfers designation atomically without changing ciphertext or recovery envelopes.
- School retention policy supports legal hold and candidate counts. Automatic deletion is database-locked off.
- Secret/PITR/independent-review procedures are in `docs/schooldb-7.3-security-operations.md`.

## Database migrations

- `20261210130000_sensitive_session_binding`
- `20261210140000_school_privacy_rollout`
- `20261210150000_encrypted_contact_delivery`
- `20261210160000_principal_contact_changes`
- `20261211110000_school_data_retention`
- `20261211120000_school_privacy_alert_settings`

All are additive and backward-compatible. An empty disposable PostgreSQL cluster applied all 97 repository migrations successfully. No production database was accessed.

## Verification results

Passed locally:

- Conflict scan, tracked secret scan and rotation-policy validation.
- Prisma generation, validation and all 97 migrations.
- TypeScript, full ESLint and production Next.js build (223 static/dynamic page entries collected).
- 449/449 Node unit and regression tests.
- Production dependency audit: 0 vulnerabilities.
- Vault tenant isolation, contact approval/indefinite expiry/revocation, contact write guards, revision fences and append-only events.
- Isolated dump/restore comparison: 148 tables, matching migration history and critical record counts.
- Main Android and Support Android: debug/release builds, JVM unit tests, debug/release lint and instrumentation APK compilation.
- Public Playwright: 63/65 in the full matrix; all 13 tests passed on iPhone 16 WebKit, iPhone 17 WebKit, Android Chromium and tablet Chromium. Eleven of thirteen desktop Chromium tests passed.

Failed or skipped, and not claimed as passed:

- Two desktop Chromium checkbox tests crash the local macOS Playwright target; both reproduced on two retries and passed in the four other browser/device projects.
- Authenticated Principal, teacher, staff and parent browser suites were not run because synthetic Clerk storage states/credentials are unavailable locally.
- Android emulator execution was intentionally skipped; APK compilation passed.
- GitHub Actions hosted jobs did not start (runner ID 0, zero steps) because GitHub reports a failed account payment or spending-limit issue.
- Provider PITR, real production credential rotation and independent cryptographic review remain unverified external gates.

## Deployment status

- SchoolDB 7.3 has no Vercel preview or production deployment and has not been promoted.
- The existing SchoolDB 7.2 production deployment for `main` commit `54c700f1` reports `READY` in Vercel, and `https://schooldb.co.in/` redirected to `https://www.schooldb.co.in/` with HTTP 200 during a read-only health check on 11 December 2026.
- This production health result does not validate the unmerged 7.3 branch.

## Rollback

1. Put the affected school in Emergency Protection Hold; do not switch it back to unmediated legacy exposure.
2. Revoke affected memberships, grants, sessions and devices; finish any Clerk provider follow-up.
3. Roll back application deployment to the previous known-good build while preserving all additive tables and migration receipts.
4. Do not reverse migrations by deleting encrypted records, recovery envelopes, audit events or legacy plaintext.
5. Reconcile encrypted-copy revisions and recovery on a synthetic/staging school before resuming at Privacy Preparation.

## Release decision

Do not merge, deploy or activate production privacy yet. Resolve GitHub billing/runner availability, execute remote CI, provide authenticated role fixtures, resolve or independently reproduce the desktop Chromium crash, complete native Android privacy workflows, perform the provider PITR drill and credential rotation, and obtain independent protocol review. Activation must remain `false` until every mandatory gate has evidence.
