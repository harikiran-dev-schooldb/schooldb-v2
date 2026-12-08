# Smart Contact Privacy 2.0 — security foundation (Issue #63)

This is an intentionally incomplete, non-activated phase. Do not merge/deploy as the feature. Existing contact endpoints are NOT yet protected by this policy.

## Main audit (84942f99)
- Web `students/[id]/profile` only nulls protected fields in non-Standard mode; Standard still exposes plaintext.
- Mobile `admin/students/[studentId]` selects student phone, father/mother/guardian phone and linked parent user phone and returns them in two places.
- `teacherClassScope` combines active subject and class assignments; existing student authorization can include old academic years if no year is passed. Contact scope must additionally require the active academic year on both sides.
- `canOwnSchoolVault` identifies only SCHOOL_ADMIN with Principal designation. SUPER_ADMIN is not a contact approver. Existing vault ciphertext API requires an approved device.
- `ApiResponse` already sets private, no-store. This alone does not cover offline stores, direct server component reads or exports.
- CI has disposable PostgreSQL migration/restore tests and Android unit/build/instrumentation jobs. PR verification must include both Android cache tests and authenticated integration tests; public E2E is not a substitute.

## Backend integration contract
Fresh authenticated membership, active linked teacher, school-bound current placement and stored grant must be resolved server-side. Validate selected class/section pairs against the tenant before approving; never accept client role, school, grant, timestamps, or placement. Approval requires recent authentication and school-wide confirmation. No shared key, ciphertext or plaintext fallback when an encrypted record exists, even during partial migration. Rate limit with persistent atomic counters and configurable alerts; append audit before releasing a single field. Serialize revocation/approval/reveal against the same grant row and recheck active membership and placement at reveal time. Audit denials without phone, arbitrary raw request text or token; session/device fingerprints must be derived from trusted context. Failure to write audit means no reveal.

## Rollout blockers
1. Complete route and server component inventory: student list/detail/profile, parent links, student exports/reports, search/options, admissions, attendance, fees, WhatsApp/SMS recipients, support, notification payloads, Android API and Room/cache. Keep existing workflows; use scoped server-side communication rather than leaking numbers.
2. Request/grant/event persistence and a disposable CI verification script are present; validate migration and implement authenticated request/status, approve/reject/revoke and reveal handlers with atomic audit/rate limits and explicit role/scope checks. Validate concurrent revocation and cross-tenant IDs.
3. Add protected web components with 20-second clear, clear on navigation/blur/session change, no storage and accessible eye action; add Principal command centre without removing existing links/metrics; integrate notifications.
4. Android: no persistence of plaintext or revealed number, cache migration/purge and tests for existing installed versions. Render only one ephemeral field.
5. Vault-mediated or per-record delegation needs separate cryptographic design and verification; no non-Principal Vault access in this phase.
6. Run lint/typecheck/unit, authenticated security integration, disposable database migration, web build, Android builds and instrumentation, light/dark review. No merge before completion.

Policy tests are pure authorization unit tests, not evidence that existing routes enforce the policy. Database verification covers tenant-bound relationships, approval binding, duplicate prevention and append-only audit mutation guards; it does not prove application authorization. The audit trigger protects ordinary SQL mutation, not a privileged database owner who can disable triggers or drop the table. Audit records intentionally survive staff deletion; retention/archival needs a separate documented privileged process.
